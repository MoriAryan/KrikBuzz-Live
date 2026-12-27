import { WebSocket, WebSocketServer } from "ws";
import { Match } from "../models/match.model.js";
import { Delivery } from "../models/delivery.model.js";
import { formatBall } from "../utils/ballFormatter.js";

// Hold full retained demo history (last ~3 cycles ≈ 700 balls; cap safely at 1,500 balls ≈ < 1.5 MB RAM)
const MAX_BUFFER_SIZE = 1500;
const MAX_WS_CONNECTIONS = 500; // 10x the 50-client requirement
const MAX_WS_PER_IP = 120; // >2x the 50-client single-IP test; stops one IP exhausting all 500 slots
const MAX_WS_PAYLOAD_BYTES = 4096; // 4 KB — prevents oversized frame memory attacks
const MAX_PENDING_LIVE = 250; // slow-socket queue cap (closes cleanly for retry instead of silent drop)
const MAX_BUFFERED_AMOUNT = 512 * 1024; // 512 KB backpressure guard
const REPLAY_BATCH_SIZE = 50;

// matchId -> Set<ClientState>
const rooms = new Map();
// ip -> active socket count
const ipCounts = new Map();
// matchId -> { events: Array<{ event, serializedReplay }>, earliestSeq: number, latestSeq: number }
const recentBuffers = new Map();
// Cached match IDs so 50 concurrent connects don't run 50 redundant Match.exists() queries
const knownMatches = new Set();
// Singleflight map so 50 simultaneous cache-miss replays share ONE MongoDB query
const inflightReplays = new Map();

let wss = null;
let heartbeatTimer = null;

function getClientIp(req) {
    const forwarded = req.headers?.["x-forwarded-for"];
    if (typeof forwarded === "string" && forwarded.trim()) {
        return forwarded.split(",")[0].trim();
    }
    return req.socket?.remoteAddress || "unknown";
}

function getOrCreateRoom(matchId) {
    if (!rooms.has(matchId)) {
        rooms.set(matchId, new Set());
    }
    return rooms.get(matchId);
}

function getTotalClientCount() {
    let total = 0;
    for (const room of rooms.values()) {
        total += room.size;
    }
    return total;
}

function ensureBuffer(matchId) {
    if (!recentBuffers.has(matchId)) {
        recentBuffers.set(matchId, {
            events: [],
            earliestSeq: 0,
            latestSeq: 0,
        });
    }
    return recentBuffers.get(matchId);
}

function pushToRingBuffer(matchId, ballEvent) {
    const buf = ensureBuffer(matchId);
    const last = buf.events[buf.events.length - 1];
    if (last && ballEvent.seq <= last.event.seq) return;

    const replayPayload = { ...ballEvent, replay: true };
    delete replayPayload.emittedAt;
    buf.events.push({
        event: ballEvent,
        serializedReplay: JSON.stringify(replayPayload),
    });

    if (buf.events.length > MAX_BUFFER_SIZE) {
        buf.events.shift();
    }
    buf.earliestSeq = buf.events[0]?.event.seq || 0;
    buf.latestSeq = buf.events[buf.events.length - 1]?.event.seq || 0;
}

// Keep buffered replay entries in sync when async AI commentary updates a recent ball
export function updateBufferedCommentary(matchId, seq, commentary, commentaryStatus) {
    const buf = recentBuffers.get(matchId);
    if (!buf) return;

    for (let i = buf.events.length - 1; i >= 0; i--) {
        if (buf.events[i].event.seq === seq) {
            const updatedEvent = {
                ...buf.events[i].event,
                commentary,
                commentaryStatus,
            };
            const replayPayload = { ...updatedEvent, replay: true };
            delete replayPayload.emittedAt;
            buf.events[i] = {
                event: updatedEvent,
                serializedReplay: JSON.stringify(replayPayload),
            };
            return;
        }
    }
}

// Returns pre-serialized replay items from RAM.
// Treats since=0 as "all retained history currently in RAM" so 50 fresh viewers never slam MongoDB.
function getMissedFromBuffer(matchId, since) {
    const buf = recentBuffers.get(matchId);
    if (!buf || buf.events.length === 0) return null;

    if (since === 0) {
        return buf.events;
    }

    // If the cursor is older than the earliest retained delivery, caller falls back to DB / emits resync notice
    if (since < buf.earliestSeq - 1) {
        return null;
    }

    return buf.events.filter((item) => item.event.seq > since);
}

// Singleflight DB query: coalesces simultaneous cache-miss replays into one MongoDB read
async function loadMissedFromDbShared(matchId, since) {
    const key = `${matchId}:${since}`;
    if (inflightReplays.has(key)) {
        return inflightReplays.get(key);
    }

    const promise = (async () => {
        const docs = await Delivery.find({
            match: matchId,
            seq: { $gt: since },
        })
            .sort({ seq: 1 })
            .limit(MAX_BUFFER_SIZE)
            .lean();

        return docs.map((d) => {
            const event = {
                type: "ball",
                ...formatBall(d),
                replay: true,
            };
            return {
                event,
                serializedReplay: JSON.stringify(event),
            };
        });
    })().finally(() => {
        inflightReplays.delete(key);
    });

    inflightReplays.set(key, promise);
    return promise;
}

function removeClient(matchId, client) {
    if (client.removed) return;
    client.removed = true;

    const room = rooms.get(matchId);
    if (room) {
        room.delete(client);
        if (room.size === 0) {
            rooms.delete(matchId);
        }
    }

    const ipCount = ipCounts.get(client.ip) || 0;
    if (ipCount <= 1) {
        ipCounts.delete(client.ip);
    } else {
        ipCounts.set(client.ip, ipCount - 1);
    }
}

function safeSend(ws, serialized) {
    if (ws.readyState !== WebSocket.OPEN) return false;
    if (ws.bufferedAmount > MAX_BUFFERED_AMOUNT) {
        return false;
    }
    try {
        ws.send(serialized);
        return true;
    } catch {
        return false;
    }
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

// Broadcasts any JSON event to every client subscribed to matchId
// Pre-serializes ONCE so 50–500 clients share the same JSON string
export function broadcast(matchId, event) {
    const room = rooms.get(matchId);
    if (!room || room.size === 0) return 0;

    const serialized = JSON.stringify(event);
    let sent = 0;

    for (const client of room) {
        if (client.isReplaying) {
            if (client.pendingLive.length < MAX_PENDING_LIVE) {
                client.pendingLive.push({ event, serialized });
            } else {
                // Force clean reconnect from client's lastSeq instead of silently dropping events
                rejectAndClose(
                    client.ws,
                    1013,
                    "Slow consumer",
                    "Connection fell behind — please reconnect to catch up."
                );
                removeClient(matchId, client);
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

// Yields to the event loop between batches so 50 simultaneous full-history replays never block live broadcasts
async function sendReplayAndDrain(client, missedItems) {
    const { ws } = client;

    // 1. Send missed balls strictly in ascending seq order in yielding batches
    for (let i = 0; i < missedItems.length; i++) {
        if (client.removed || ws.readyState !== WebSocket.OPEN) {
            removeClient(client.matchId, client);
            return;
        }

        const item = missedItems[i];
        if (safeSend(ws, item.serializedReplay)) {
            client.lastSentSeq = item.event.seq;
        } else {
            rejectAndClose(ws, 1013, "Backpressure", "Slow connection — please reconnect.");
            removeClient(client.matchId, client);
            return;
        }

        if ((i + 1) % REPLAY_BATCH_SIZE === 0 && i + 1 < missedItems.length) {
            await new Promise((resolve) => setImmediate(resolve));
        }
    }

    // 2. Drain any live events buffered during replay (skip duplicates!)
    const queued = client.pendingLive;
    client.pendingLive = [];

    for (const item of queued) {
        if (client.removed || ws.readyState !== WebSocket.OPEN) {
            removeClient(client.matchId, client);
            return;
        }
        if (item.event.type === "ball" && typeof item.event.seq === "number") {
            if (item.event.seq <= client.lastSentSeq) continue;
            if (safeSend(ws, item.serialized)) {
                client.lastSentSeq = item.event.seq;
            }
        } else {
            safeSend(ws, item.serialized);
        }
    }

    // 3. Switch socket to direct live streaming
    client.isReplaying = false;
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
    const sinceStr = rawSince === null || rawSince === "" ? "0" : rawSince.trim();

    if (getTotalClientCount() >= MAX_WS_CONNECTIONS) {
        rejectAndClose(
            ws,
            1013,
            "Server at capacity",
            "Stadium is at full capacity right now — please retry shortly."
        );
        return;
    }

    const ip = getClientIp(req);
    if ((ipCounts.get(ip) || 0) >= MAX_WS_PER_IP) {
        rejectAndClose(
            ws,
            1013,
            "Too many connections",
            "Too many live connections from this network — please retry shortly."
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

    if (!/^\d+$/.test(sinceStr) || !Number.isSafeInteger(Number(sinceStr))) {
        rejectAndClose(
            ws,
            1008,
            "Invalid since",
            "Query param 'since' must be a non-negative safe integer"
        );
        return;
    }
    const since = Number(sinceStr);

    // Register client immediately in replaying state BEFORE any async work
    const client = {
        ws,
        matchId,
        ip,
        isReplaying: true,
        pendingLive: [],
        lastSentSeq: since,
        isAlive: true,
        removed: false,
    };

    const room = getOrCreateRoom(matchId);
    room.add(client);
    ipCounts.set(ip, (ipCounts.get(ip) || 0) + 1);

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
        // Fast path: match verified + missed balls (including since=0!) served straight from RAM
        if (knownMatches.has(matchId)) {
            const buffered = getMissedFromBuffer(matchId, since);
            if (buffered !== null) {
                await sendReplayAndDrain(client, buffered);
                return;
            }
        } else {
            const matchExists = await Match.exists({ _id: matchId });
            if (!matchExists) {
                rejectAndClose(ws, 1008, "Match not found", `Match "${matchId}" not found`);
                removeClient(matchId, client);
                return;
            }
            knownMatches.add(matchId);
        }

        // Notify client if their cursor predates the retained history window
        const buf = recentBuffers.get(matchId);
        if (since > 0 && buf && buf.earliestSeq > 1 && since < buf.earliestSeq - 1) {
            safeSend(
                ws,
                JSON.stringify({
                    type: "history_pruned",
                    matchId,
                    earliestSeq: buf.earliestSeq,
                })
            );
        }

        // Shared singleflight MongoDB query on cache miss
        const missedItems = await loadMissedFromDbShared(matchId, since);
        await sendReplayAndDrain(client, missedItems);
    } catch (err) {
        console.error(`WS replay failed for match "${matchId}":`, err.message);
        rejectAndClose(ws, 1011, "Replay error", "Failed to replay missed balls");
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
            .limit(MAX_BUFFER_SIZE)
            .lean();

        const buf = ensureBuffer(matchId);
        buf.events = [];

        // Store ascending by seq with pre-serialized replay strings
        for (const d of latest.reverse()) {
            const event = {
                type: "ball",
                ...formatBall(d),
                replay: false,
            };
            pushToRingBuffer(matchId, event);
        }

        console.log(
            `Warmed WS ring buffer for "${matchId}" (${buf.events.length} balls, seq ${buf.earliestSeq}..${buf.latestSeq})`
        );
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
    ipCounts.clear();
    recentBuffers.clear();
    knownMatches.clear();
    inflightReplays.clear();
}
