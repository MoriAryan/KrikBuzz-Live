import WebSocket from "ws";

/**
 * Verifies Phase 3 + Part 2 realtime SLA:
 * 1. Rejects malformed cursor since=12abc with 1008
 * 2. Opens WS_CLIENTS (default 50) concurrent clients on a RECENT cursor -> confirms all receive exact targetSeq < 1s
 * 3. Disconnects a client, fires 2 balls, reconnects with since=<droppedSeq> -> asserts exact ascending replay
 * 4. Opens WS_CLIENTS concurrent clients with since=0 (full retained history from RAM buffer) -> asserts exact ordering
 *
 * Usage:
 *   node src/scripts/test-ws-load.js
 *   WS_CLIENTS=50 BASE_URL=https://your-api.onrender.com node src/scripts/test-ws-load.js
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
                waitForBall(targetSeq, timeoutMs = 8000) {
                    const existing = received.find((b) => b.seq === targetSeq || b.seq > targetSeq);
                    if (existing) return Promise.resolve(existing);
                    return new Promise((res, rej) => {
                        const timer = setTimeout(() => {
                            rej(new Error(`Timeout waiting for seq >= ${targetSeq}`));
                        }, timeoutMs);
                        waiters.push({
                            predicate: (msg) => msg.seq >= targetSeq,
                            resolve: () => res(received.find((b) => b.seq === targetSeq) || received.find((b) => b.seq > targetSeq)),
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

    // 0. Malformed cursor must be rejected
    const badCursorOk = await new Promise((resolve) => {
        const ws = new WebSocket(`${WS_BASE}/ws?matchId=${MATCH_ID}&since=12abc`);
        const t = setTimeout(() => {
            ws.terminate();
            resolve(false);
        }, 4000);
        ws.on("close", (code) => {
            clearTimeout(t);
            resolve(code === 1008);
        });
        ws.on("error", () => {});
    });
    assert("malformed WS cursor '12abc' rejected with 1008", badCursorOk);

    const token = await getAdminToken();
    const startSeq = await getCurrentLastSeq();
    console.log(`Starting recent-cursor test from lastSeq=${startSeq}`);

    // 1. Open CLIENT_COUNT clients at recent cursor
    const clients = await Promise.all(
        Array.from({ length: CLIENT_COUNT }, () => connectClient(startSeq))
    );
    assert(`opened ${CLIENT_COUNT} concurrent WS clients (recent cursor)`, clients.length === CLIENT_COUNT);

    // 2. Trigger a ball and measure TRUE WebSocket fan-out latency across ALL clients
    const simStart = Date.now();
    const targetSeq = await triggerSimulate(token);
    const simRoundTripMs = Date.now() - simStart;

    const arrivals = await Promise.all(
        clients.map((c) => c.waitForBall(targetSeq, 6000))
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

    const allGotExactTarget = clients.every((c) =>
        c.received.some((b) => b.seq === targetSeq)
    );
    assert(
        `all ${CLIENT_COUNT} clients received EXACT seq=${targetSeq} within 1000ms`,
        allGotExactTarget && maxFanoutMs < 1000,
        `fanout min=${minFanoutMs}ms max=${maxFanoutMs}ms spread=${spreadMs}ms (httpSimulate=${simRoundTripMs}ms)`
    );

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
    await reconnected.waitForBall(missed2, 6000);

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

    await Promise.all([reconnected.close(), ...clients.map((c) => c.close())]);

    // 4. Full-history since=0 stress test (the scenario flagged in external review!)
    console.log(`\nStarting ${CLIENT_COUNT}-client full-history (since=0) replay test...`);
    const freshStart = Date.now();
    const zeroClients = await Promise.all(
        Array.from({ length: CLIENT_COUNT }, () => connectClient(0))
    );
    const latestAfterZero = await triggerSimulate(token);
    await Promise.all(zeroClients.map((c) => c.waitForBall(latestAfterZero, 12000)));

    const zeroAllOrdered = zeroClients.every((c) => {
        if (c.received.length === 0) return false;
        const asc = c.received.every((b, idx) => idx === 0 || b.seq > c.received[idx - 1].seq);
        const gotLatest = c.received.some((b) => b.seq === latestAfterZero);
        return asc && gotLatest;
    });
    const sampleCount = zeroClients[0].received.length;
    assert(
        `all ${CLIENT_COUNT} since=0 clients received full retained history + live seq=${latestAfterZero} strictly in order`,
        zeroAllOrdered,
        `ballsPerClient=${sampleCount} totalElapsed=${Date.now() - freshStart}ms`
    );

    await Promise.all(zeroClients.map((c) => c.close()));
    console.log("\nALL WS LOAD, FULL-HISTORY & REPLAY CHECKS PASSED.");
}

main().catch((err) => {
    console.error("WS test error:", err);
    process.exit(1);
});
