import WebSocket from "ws";

/**
 * Verifies Phase 3 realtime SLA:
 * 1. Opens 50 concurrent WebSocket clients against /ws?matchId=demo&since=<lastSeq>
 * 2. Triggers a ball (via admin POST /simulate) and confirms ALL 50 clients receive it < 1s
 * 3. Disconnects a client, fires 2 balls, reconnects with since=<droppedSeq>,
 *    and verifies ALL missed balls arrive strictly in order with zero gaps/duplicates.
 *
 * Usage:
 *   node src/scripts/test-ws-load.js
 *   BASE_URL=https://your-api.onrender.com node src/scripts/test-ws-load.js
 */

const HTTP_BASE = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const WS_BASE = HTTP_BASE.replace(/^http/, "ws");
const CLIENT_COUNT = Number(process.env.WS_CLIENTS || 50);
const MATCH_ID = process.env.MATCH_ID || "demo";

const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL || "admin@krikbuzz.live";
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || "Admin@12345";

function assert(label, cond, detail = "") {
    if (!cond) {
        console.error(`FAIL: ${label} ${detail}`);
        process.exit(1);
    }
    console.log(`PASS: ${label}${detail ? " — " + detail : ""}`);
}

async function getAdminToken() {
    const res = await fetch(`${HTTP_BASE}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
    });
    const data = await res.json();
    if (!res.ok || !data.token) {
        throw new Error(`Admin login failed (${res.status}): ${data?.message}`);
    }
    return data.token;
}

async function getCurrentLastSeq() {
    const res = await fetch(`${HTTP_BASE}/api/matches/${MATCH_ID}`);
    const data = await res.json();
    if (!res.ok) throw new Error(`Match fetch failed (${res.status})`);
    return data.match?.lastSeq || 0;
}

async function triggerSimulate(token) {
    const res = await fetch(`${HTTP_BASE}/api/matches/${MATCH_ID}/simulate`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (!res.ok) throw new Error(`Simulate failed (${res.status}): ${data?.message}`);
    return data.ball.seq;
}

function connectClient(since) {
    return new Promise((resolve, reject) => {
        const ws = new WebSocket(`${WS_BASE}/ws?matchId=${MATCH_ID}&since=${since}`);
        const received = [];
        const waiters = [];

        ws.on("message", (raw) => {
            const msg = JSON.parse(raw.toString());
            if (msg.type === "ball") {
                received.push({
                    seq: msg.seq,
                    replay: Boolean(msg.replay),
                    emittedAt: msg.emittedAt || null,
                    at: Date.now(),
                });
                for (let i = waiters.length - 1; i >= 0; i--) {
                    if (waiters[i].predicate(msg)) {
                        const [w] = waiters.splice(i, 1);
                        clearTimeout(w.timer);
                        w.resolve(msg);
                    }
                }
            }
        });

        ws.once("open", () => {
            resolve({
                ws,
                received,
                waitForBall(targetSeq, timeoutMs = 4000) {
                    const existing = received.find((b) => b.seq >= targetSeq);
                    if (existing) return Promise.resolve(existing);
                    return new Promise((res, rej) => {
                        const timer = setTimeout(() => {
                            rej(new Error(`Timeout waiting for seq >= ${targetSeq}`));
                        }, timeoutMs);
                        waiters.push({
                            predicate: (msg) => msg.seq >= targetSeq,
                            resolve: () => res(received.find((b) => b.seq >= targetSeq)),
                            timer,
                        });
                    });
                },
                close() {
                    return new Promise((res) => {
                        if (ws.readyState === WebSocket.CLOSED) return res();
                        ws.once("close", res);
                        ws.close();
                    });
                },
            });
        });

        ws.once("error", reject);
    });
}

async function main() {
    console.log(`Testing ${CLIENT_COUNT} concurrent WS clients on ${WS_BASE}/ws?matchId=${MATCH_ID}`);

    const token = await getAdminToken();
    const startSeq = await getCurrentLastSeq();
    console.log(`Starting from lastSeq=${startSeq}`);

    // 1. Open 50 clients
    const clients = await Promise.all(
        Array.from({ length: CLIENT_COUNT }, () => connectClient(startSeq))
    );
    assert(`opened ${CLIENT_COUNT} concurrent WS clients`, clients.length === CLIENT_COUNT);

    // 2. Trigger a ball and measure TRUE WebSocket fan-out latency across ALL 50 clients
    const simStart = Date.now();
    const targetSeq = await triggerSimulate(token);
    const simRoundTripMs = Date.now() - simStart;

    const arrivals = await Promise.all(
        clients.map((c) => c.waitForBall(targetSeq, 5000))
    );

    const emittedAt = arrivals.find((a) => a.emittedAt)?.emittedAt;
    const fanoutLatencies = emittedAt
        ? arrivals.map((a) => Math.max(0, a.at - emittedAt))
        : arrivals.map((a) => a.at - simStart);
    const maxFanoutMs = Math.max(...fanoutLatencies);
    const minFanoutMs = Math.min(...fanoutLatencies);
    const spreadMs =
        Math.max(...arrivals.map((a) => a.at)) -
        Math.min(...arrivals.map((a) => a.at));

    assert(
        `all ${CLIENT_COUNT} clients received seq=${targetSeq} within 1000ms`,
        maxFanoutMs < 1000,
        `fanout min=${minFanoutMs}ms max=${maxFanoutMs}ms spread=${spreadMs}ms (httpSimulate=${simRoundTripMs}ms)`
    );

    // Verify strictly ascending seq & zero duplicates on every client
    const allOrdered = clients.every((c) =>
        c.received.every((b, idx) => idx === 0 || b.seq > c.received[idx - 1].seq)
    );
    assert(`zero duplicate or out-of-order balls across all ${CLIENT_COUNT} clients`, allOrdered);

    // 3. Reconnect replay test
    const dropAtSeq = targetSeq;
    const droppedClient = clients.pop();
    await droppedClient.close();

    const missed1 = await triggerSimulate(token);
    const missed2 = await triggerSimulate(token);

    const reconnected = await connectClient(dropAtSeq);
    await reconnected.waitForBall(missed2, 5000);

    const replayedSeqs = reconnected.received.map((b) => b.seq);
    const hasExpected =
        replayedSeqs.includes(missed1) && replayedSeqs.includes(missed2);
    const replayStrictlyAsc = replayedSeqs.every(
        (s, idx) => s > dropAtSeq && (idx === 0 || s > replayedSeqs[idx - 1])
    );

    assert(
        "reconnecting client received all missed balls strictly in order",
        hasExpected && replayStrictlyAsc,
        `since=${dropAtSeq} -> received=[${replayedSeqs.join(",")}]`
    );

    // Close all sockets cleanly
    await Promise.all([reconnected.close(), ...clients.map((c) => c.close())]);
    console.log("\nALL WS LOAD & REPLAY CHECKS PASSED.");
}

main().catch((err) => {
    console.error("WS test error:", err);
    process.exit(1);
});
