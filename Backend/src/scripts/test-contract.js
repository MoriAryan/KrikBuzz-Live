/**
 * End-to-end API contract verification against the required Round 2 spec.
 *
 * Usage:
 *   node src/scripts/test-contract.js
 *   BASE_URL=https://your-render-app.onrender.com node src/scripts/test-contract.js
 */

const BASE = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const API = `${BASE}/api`;
const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL || "admin@krikbuzz.live";
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || "Admin@12345";

function check(label, cond, detail = "") {
    if (!cond) {
        console.error(`FAIL: ${label}${detail ? " — " + detail : ""}`);
        process.exit(1);
    }
    console.log(`PASS: ${label}${detail ? " — " + detail : ""}`);
}

async function req(path, opts = {}) {
    const res = await fetch(`${API}${path}`, {
        ...opts,
        headers: {
            "Content-Type": "application/json",
            ...(opts.headers || {}),
        },
    });
    const data = await res.json().catch(() => null);
    return { status: res.status, headers: res.headers, data };
}

async function main() {
    console.log(`Running contract tests against ${API}\n`);

    // 1. Health
    const health = await req("/health");
    check("GET /api/health -> { status: 'ok' }", health.status === 200 && health.data?.status === "ok");

    // 2. Signup (attempt role escalation — must still get role=fan)
    const email = `contract-${Date.now()}@test.local`;
    const signup = await req("/auth/signup", {
        method: "POST",
        body: JSON.stringify({
            name: "Contract Tester",
            email,
            password: "Password123",
            role: "admin",
        }),
    });
    check(
        "POST /api/auth/signup -> 201 { token, user(fan) }",
        signup.status === 201 && Boolean(signup.data?.token) && signup.data?.user?.role === "fan"
    );
    const fanToken = signup.data.token;
    const fanHeaders = { Authorization: `Bearer ${fanToken}` };

    // 3. Login
    const login = await req("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password: "Password123" }),
    });
    check("POST /api/auth/login -> 200 { token, user }", login.status === 200 && Boolean(login.data?.token));

    // 4. Matches & balls?since
    const matches = await req("/matches");
    const hasDemo = (matches.data?.matches || []).some((m) => m._id === "demo");
    check("GET /api/matches includes 'demo'", matches.status === 200 && hasDemo);

    const balls = await req("/matches/demo/balls?since=0");
    const seqs = (balls.data?.balls || []).map((b) => b.seq);
    const ascending = seqs.every((s, i) => i === 0 || s > seqs[i - 1]);
    check("GET /api/matches/demo/balls?since=0 ascending", balls.status === 200 && ascending, `count=${seqs.length}`);

    // 5. Predictions (auth, invalid bucket, valid next over, duplicate 409)
    const predUnauth = await req("/matches/demo/predictions", {
        method: "POST",
        body: JSON.stringify({ innings: 1, over: 19, bucket: "6-10" }),
    });
    check("POST /predictions unauth -> 401", predUnauth.status === 401);

    const detail = await req("/matches/demo");
    const innNum = detail.data?.currentInnings?.inningsNumber || 1;
    const curOver = detail.data?.currentOver?.overNumber || 1;
    const maxOvers = detail.data?.match?.oversPerInnings || 20;
    const openOver = Math.min(maxOvers, curOver + 1);

    const predBad = await req("/matches/demo/predictions", {
        method: "POST",
        headers: fanHeaders,
        body: JSON.stringify({ innings: innNum, over: openOver, bucket: "99+" }),
    });
    check("POST /predictions invalid bucket -> 400", predBad.status === 400);

    if (curOver < maxOvers) {
        const predOk = await req("/matches/demo/predictions", {
            method: "POST",
            headers: fanHeaders,
            body: JSON.stringify({ innings: innNum, over: openOver, bucket: "6-10" }),
        });
        check("POST /predictions valid -> 201", predOk.status === 201, `I${innNum} Ov${openOver}`);

        const predDup = await req("/matches/demo/predictions", {
            method: "POST",
            headers: fanHeaders,
            body: JSON.stringify({ innings: innNum, over: openOver, bucket: "11+" }),
        });
        check("POST /predictions duplicate -> 409", predDup.status === 409);
    }

    // 6. Leaderboard
    const lb = await req("/matches/demo/leaderboard");
    check("GET /api/matches/demo/leaderboard -> 200", lb.status === 200 && Array.isArray(lb.data?.leaderboard));

    // 7. Chat (401, 201, 422, 429)
    const chatUnauth = await req("/matches/demo/chat", {
        method: "POST",
        body: JSON.stringify({ text: "hello" }),
    });
    check("POST /chat unauth -> 401", chatUnauth.status === 401);

    const chatOk = await req("/matches/demo/chat", {
        method: "POST",
        headers: fanHeaders,
        body: JSON.stringify({ text: "Great match everyone!" }),
    });
    check("POST /chat clean -> 201", chatOk.status === 201);

    const chatAbuse = await req("/matches/demo/chat", {
        method: "POST",
        headers: fanHeaders,
        body: JSON.stringify({ text: "shut up you fucking idiot" }),
    });
    check("POST /chat abusive -> 422", chatAbuse.status === 422);

    // Exhaust 5/10s window
    await req("/matches/demo/chat", { method: "POST", headers: fanHeaders, body: JSON.stringify({ text: "Ping 1" }) });
    await req("/matches/demo/chat", { method: "POST", headers: fanHeaders, body: JSON.stringify({ text: "Ping 2" }) });
    await req("/matches/demo/chat", { method: "POST", headers: fanHeaders, body: JSON.stringify({ text: "Ping 3" }) });
    const chat429 = await req("/matches/demo/chat", {
        method: "POST",
        headers: fanHeaders,
        body: JSON.stringify({ text: "Ping 4" }),
    });
    check("POST /chat burst -> 429", chat429.status === 429);

    // 8. Ask the Match (grounded + refusal)
    const ask = await req("/matches/demo/ask", {
        method: "POST",
        body: JSON.stringify({ question: "Who is the top scorer?" }),
    });
    check("POST /ask -> 200 { answer }", ask.status === 200 && typeof ask.data?.answer === "string", ask.data?.answer);

    // 9. Admin simulate RBAC
    const simUnauth = await req("/matches/demo/simulate", { method: "POST" });
    check("POST /simulate unauth -> 401", simUnauth.status === 401);

    const simFan = await req("/matches/demo/simulate", { method: "POST", headers: fanHeaders });
    check("POST /simulate fan -> 403", simFan.status === 403);

    const adminLogin = await req("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
    });
    check("admin login -> 200 role=admin", adminLogin.status === 200 && adminLogin.data?.user?.role === "admin");

    const simAdmin = await req("/matches/demo/simulate", {
        method: "POST",
        headers: { Authorization: `Bearer ${adminLogin.data.token}` },
    });
    check("POST /simulate admin -> 200", simAdmin.status === 200 && typeof simAdmin.data?.ball?.seq === "number", `seq=${simAdmin.data?.ball?.seq}`);

    console.log("\nALL CONTRACT TESTS PASSED.");
}

main().catch((err) => {
    console.error("Contract test failed:", err);
    process.exit(1);
});
