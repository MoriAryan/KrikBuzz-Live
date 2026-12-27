import { WebSocket, WebSocketServer } from "ws";
import { Match } from "../models/match.model.js";
import { Delivery } from "../models/delivery.model.js";
import { formatBall } from "../utils/ballFormatter.js";

const RING_BUFFER_SIZE = 300;
const MAX_WS_CONNECTIONS = 500; // 10x the 50-client requirement; stops socket-flood OOM
const MAX_WS_PAYLOAD_BYTES = 4096; // 4 KB — prevents oversized frame memory attacks
const MAX_PENDING_LIVE = 200; // caps queued events for slow replaying sockets

// matchId -> Set<ClientState>
const rooms = new Map();
// matchId -> recent formatted balls sorted ascending by seq (fast replay without hammering Atlas M0)
const recentBuffers = new Map();
// Cached match IDs so 50 concurrent connects don't run 50 redundant Match.exists() queries
const knownMatches = new Set();

let wss = null;
let heartbeatTimer = null;

function getTotalClientCount() {
    let total = 0;
    for (const room of rooms.values()) {
        total += room.size;
    }
    return total;
}

function getOrCreateRoom(matchId) {
    if (!rooms.has(matchId)) {
        rooms.set(matchId, new Set());
    }
    return rooms.get(matchId);
}

function pushToRingBuffer(matchId, ballEvent) {
    if (!recentBuffers.has(matchId)) {
        recentBuffers.set(matchId, []);
    }
    const buf = recentBuffers.get(matchId);
    const last = buf[buf.length - 1];
    if (last && ballEvent.seq <= last.seq) return;

    buf.push(ballEvent);
    if (buf.length > RING_BUFFER_SIZE) {
        buf.shift();
    }
}

// Returns missed balls from RAM if `since` is covered by the buffer, otherwise null (fallback to MongoDB)
function getMissedFromBuffer(matchId, since) {
    const buf = recentBuffers.get(matchId);
    if (!buf || buf.length === 0) return null;

    const firstSeq = buf[0].seq;
    // Buffer covers `since` only if there cannot be a missing gap before buf[0]
    if (since < firstSeq - 1) return null;

    return buf.filter((b) => b.seq > since);
}

function removeClient(matchId, client) {
    const room = rooms.get(matchId);
    if (!room) return;
    room.delete(client);
    if (room.size === 0) {
        rooms.delete(matchId);
    }
}

function safeSend(ws, serialized) {
    if (ws.readyState !== WebSocket.OPEN) return false;
    try {
        ws.send(serialized);
        return true;
    } catch {
        return false;
    }
}

// Broadcasts any JSON event to every client subscribed to matchId
// Pre-serializes ONCE so 50+ clients share the same JSON string
export function broadcast(matchId, event) {
    const room = rooms.get(matchId);
    if (!room || room.size === 0) return 0;

    const serialized = JSON.stringify(event);
    let sent = 0;

    for (const client of room) {
        // Key replay-ordering guarantee:
        // If a socket is still replaying missed balls, buffer live events
        // so they never overtake older replayed balls.
        if (client.isReplaying) {
            if (client.pendingLive.length < MAX_PENDING_LIVE) {
                client.pendingLive.push(event);
            }
            continue;
        }

        if (event.type === "ball" && typeof event.seq === "number") {
            if (event.seq <= client.lastSentSeq) continue;
            if (safeSend(client.ws, serialized)) {
                client.lastSentSeq = event.seq;
                sent += 1;
            }
        } else if (safeSend(client.ws, serialized)) {
            sent += 1;
        }
    }

    return sent;
}

export function broadcastBall(matchId, ball, innings = null) {
    const event = {
        type: "ball",
        ...ball,
        replay: false,
        emittedAt: Date.now(),
        ...(innings ? { inningsState: innings } : {}),
    };
    pushToRingBuffer(matchId, event);
    return broadcast(matchId, event);
}

function sendReplayAndDrain(client, missedEvents) {
    const { ws } = client;

    // 1. Send missed balls strictly in ascending seq order
    for (const ball of missedEvents) {
        const payload = { ...ball, replay: true };
        if (safeSend(ws, JSON.stringify(payload))) {
            client.lastSentSeq = ball.seq;
        } else {
            removeClient(client.matchId, client);
            return;
        }
    }

    // 2. Drain any live events buffered during replay (skip duplicates!)
    const queued = client.pendingLive;
    client.pendingLive = [];

    for (const event of queued) {
        if (event.type === "ball" && typeof event.seq === "number") {
            if (event.seq <= client.lastSentSeq) continue;
            if (safeSend(ws, JSON.stringify(event))) {
                client.lastSentSeq = event.seq;
            }
        } else {
            safeSend(ws, JSON.stringify(event));
        }
    }

    // 3. Switch socket to direct live streaming
    client.isReplaying = false;
}

function rejectAndClose(ws, code, reason, message) {
    const payload = JSON.stringify({ type: "error", message });
    const forceTimer = setTimeout(() => {
        try {
            ws.terminate();
        } catch {
            // already closed
        }
    }, 1000);
    forceTimer.unref?.();

    if (ws.readyState !== WebSocket.OPEN) {
        clearTimeout(forceTimer);
        return;
    }

    try {
        ws.send(payload, () => {
            try {
                ws.close(code, reason);
            } catch {
                ws.terminate();
            }
        });
    } catch {
        clearTimeout(forceTimer);
        ws.terminate();
    }
}

async function handleConnection(ws, req) {
    let url;
    try {
        url = new URL(req.url || "/ws", "http://localhost");
    } catch {
        rejectAndClose(ws, 1008, "Invalid URL", "Invalid URL");
        return;
    }

    const matchId = (url.searchParams.get("matchId") || "").trim();
    const rawSince = url.searchParams.get("since");
    const since =
        rawSince === null || rawSince === "" ? 0 : Number.parseInt(rawSince, 10);

    if (getTotalClientCount() >= MAX_WS_CONNECTIONS) {
        rejectAndClose(
            ws,
            1013,
            "Server at capacity",
            "Stadium is at full capacity right now — please retry shortly."
        );
        return;
    }

    if (!matchId || matchId.length > 64 || !/^[a-zA-Z0-9_-]+$/.test(matchId)) {
        rejectAndClose(
            ws,
            1008,
            "Invalid matchId",
            "Query param 'matchId' is required and must be alphanumeric"
        );
        return;
    }

    if (Number.isNaN(since) || since < 0) {
        rejectAndClose(
            ws,
            1008,
            "Invalid since",
            "Query param 'since' must be a non-negative integer"
        );
        return;
    }

    // Register client immediately in replaying state BEFORE any async DB query
    const client = {
        ws,
        matchId,
        isReplaying: true,
        pendingLive: [],
        lastSentSeq: since,
        isAlive: true,
    };

    const room = getOrCreateRoom(matchId);
    room.add(client);

    ws.on("pong", () => {
        client.isAlive = true;
    });
    ws.on("close", () => {
        removeClient(matchId, client);
    });
    ws.on("error", () => {
        removeClient(matchId, client);
    });

    try {
        // Fast path: match verified + missed balls covered by in-memory ring buffer
        if (knownMatches.has(matchId)) {
            const buffered = getMissedFromBuffer(matchId, since);
            if (buffered !== null) {
                sendReplayAndDrain(client, buffered);
                return;
            }
        } else {
            const matchExists = await Match.exists({ _id: matchId });
            if (!matchExists) {
                safeSend(
                    ws,
                    JSON.stringify({ type: "error", message: `Match "${matchId}" not found` })
                );
                ws.close(1008, "Match not found");
                removeClient(matchId, client);
                return;
            }
            knownMatches.add(matchId);
        }

        // Fallback path: query MongoDB for all missed balls strictly after `since`
        const missedDeliveries = await Delivery.find({
            match: matchId,
            seq: { $gt: since },
        })
            .sort({ seq: 1 })
            .lean();

        if (ws.readyState !== WebSocket.OPEN) {
            removeClient(matchId, client);
            return;
        }

        const formattedMissed = missedDeliveries.map((d) => ({
            type: "ball",
            ...formatBall(d),
            replay: true,
        }));

        sendReplayAndDrain(client, formattedMissed);
    } catch (err) {
        console.error(`WS replay failed for match "${matchId}":`, err.message);
        safeSend(
            ws,
            JSON.stringify({ type: "error", message: "Failed to replay missed balls" })
        );
        ws.close(1011, "Replay error");
        removeClient(matchId, client);
    }
}

export async function warmMatchBuffer(matchId) {
    try {
        const matchExists = await Match.exists({ _id: matchId });
        if (!matchExists) return;
        knownMatches.add(matchId);

        const latest = await Delivery.find({ match: matchId })
            .sort({ seq: -1 })
            .limit(RING_BUFFER_SIZE)
            .lean();

        // Store ascending by seq
        const buf = latest.reverse().map((d) => ({
            type: "ball",
            ...formatBall(d),
            replay: false,
        }));
        recentBuffers.set(matchId, buf);
        console.log(`Warmed WS ring buffer for "${matchId}" (${buf.length} balls)`);
    } catch (err) {
        console.warn(`Could not warm WS ring buffer for "${matchId}":`, err.message);
    }
}

export function initWebSocketHub(server) {
    if (wss) return wss;

    wss = new WebSocketServer({
        server,
        path: "/ws",
        maxPayload: MAX_WS_PAYLOAD_BYTES,
        // Small JSON ball payloads benefit from skipping zlib compression (saves free-tier CPU & tail latency)
        perMessageDeflate: false,
    });
    wss.on("connection", handleConnection);

    // Heartbeat every 30s to clean up half-open/dead sockets
    heartbeatTimer = setInterval(() => {
        for (const [matchId, room] of rooms.entries()) {
            for (const client of room) {
                if (!client.isAlive) {
                    client.ws.terminate();
                    removeClient(matchId, client);
                    continue;
                }
                client.isAlive = false;
                if (client.ws.readyState === WebSocket.OPEN) {
                    client.ws.ping();
                }
            }
        }
    }, 30000);

    console.log("WebSocket hub attached at /ws");
    return wss;
}

export function getRoomClientCount(matchId) {
    return rooms.get(matchId)?.size || 0;
}

export function closeWebSocketHub() {
    if (heartbeatTimer) {
        clearInterval(heartbeatTimer);
        heartbeatTimer = null;
    }
    if (wss) {
        wss.close();
        wss = null;
    }
    rooms.clear();
    recentBuffers.clear();
    knownMatches.clear();
}
