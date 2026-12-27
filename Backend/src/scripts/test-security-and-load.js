import WebSocket from "ws";

/**
 * Security & REST load smoke benchmark.
 * Usage:
 *   node src/scripts/test-security-and-load.js
 *   BASE_URL=https://your-render-app.onrender.com node src/scripts/test-security-and-load.js
 */

const BASE = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const WS_BASE = BASE.replace(/^http/, "ws");
const API = `${BASE}/api`;
const PARALLEL_READS = Number(process.env.LOAD_REQUESTS || 50);

function check(label, cond, detail = "") {
    if (!cond) {
        console.error(`FAIL: ${label}${detail ? " — " + detail : ""}`);
        process.exit(1);
    }
    console.log(`PASS: ${label}${detail ? " — " + detail : ""}`);
}

function percentile(sorted, p) {
    if (!sorted.length) return 0;
    const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
    return sorted[idx];
}

async function main() {
    console.log(`Security & load benchmark against ${API}\n`);

    // 1. Security headers check
    const healthRes = await fetch(`${API}/health`);
    check(
        "x-powered-by header hidden",
        !healthRes.headers.get("x-powered-by")
    );
    check(
        "X-Content-Type-Options: nosniff",
        healthRes.headers.get("x-content-type-options") === "nosniff"
    );
    check(
        "X-Frame-Options: DENY",
        healthRes.headers.get("x-frame-options") === "DENY"
    );
    check(
        "Referrer-Policy set",
        Boolean(healthRes.headers.get("referrer-policy"))
    );

    // 2. Auth responses send Cache-Control: no-store
    const authRes = await fetch(`${API}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: { $ne: "" }, password: "x" }),
    });
    check(
        "NoSQL operator object rejected with 400 (not 500)",
        authRes.status === 400,
        `status=${authRes.status}`
    );
    check(
        "Auth response sends Cache-Control: no-store",
        authRes.headers.get("cache-control")?.includes("no-store")
    );

    // 3. Malformed JSON -> 400 (not 500)
    const badJson = await fetch(`${API}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{not-valid-json",
    });
    check("Malformed JSON rejected with 400", badJson.status === 400, `status=${badJson.status}`);

    // 4. Oversized name/password -> 400
    const longSignup = await fetch(`${API}/auth/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            name: "A".repeat(200),
            email: "long@test.local",
            password: "Password123",
        }),
    });
    check("Oversized signup name rejected with 400", longSignup.status === 400, `status=${longSignup.status}`);

    // 5. Invalid WS matchId rejected cleanly
    const badWsClosed = await new Promise((resolve) => {
        const ws = new WebSocket(`${WS_BASE}/ws?matchId=../../etc/passwd&since=0`);
        const timer = setTimeout(() => resolve(false), 3000);
        ws.on("close", (code) => {
            clearTimeout(timer);
            resolve(code === 1008);
        });
        ws.on("error", () => {});
    });
    check("Path-traversal WS matchId rejected with 1008", badWsClosed);

    // 6. Oversized WS frame (> 4 KB) closes socket cleanly without crashing server
    const oversizeClosed = await new Promise((resolve) => {
        const ws = new WebSocket(`${WS_BASE}/ws?matchId=demo&since=999999999`);
        const timer = setTimeout(() => {
            ws.terminate();
            resolve(false);
        }, 4000);
        ws.on("open", () => {
            ws.send("X".repeat(16384));
        });
        ws.on("close", (code) => {
            clearTimeout(timer);
            resolve(code === 1009);
        });
        ws.on("error", () => {});
    });
    check("Oversized WS frame (> 4 KB) closed with 1009", oversizeClosed);

    // 7. Server still healthy after attack probes
    const afterRes = await fetch(`${API}/health`);
    check("Server healthy after security probes", afterRes.status === 200);

    // 8. Concurrent REST read latency benchmark
    const latencies = [];
    let okCount = 0;
    await Promise.all(
        Array.from({ length: PARALLEL_READS }, async () => {
            const t0 = Date.now();
            const r = await fetch(`${API}/matches`);
            latencies.push(Date.now() - t0);
            if (r.status === 200) okCount += 1;
        })
    );
    latencies.sort((a, b) => a - b);
    const p50 = percentile(latencies, 50);
    const p95 = percentile(latencies, 95);
    const max = latencies[latencies.length - 1];
    check(
        `${PARALLEL_READS} concurrent GET /api/matches all 200`,
        okCount === PARALLEL_READS,
        `p50=${p50}ms p95=${p95}ms max=${max}ms`
    );

    console.log("\nALL SECURITY & LOAD CHECKS PASSED.");
}

main().catch((err) => {
    console.error("Security/load test failed:", err);
    process.exit(1);
});
