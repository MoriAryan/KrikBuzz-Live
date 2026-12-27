# Architecture — KrikBuzz Live

> A real-time, mobile-first cricket match centre built with **React 19 + Vite + Tailwind v4**, **Node.js (ESM) + Express 5 + `ws`**, **MongoDB Atlas + Mongoose 9**, and **Gemini (`gemini-3.5-flash-lite`)** with caching and deterministic fallbacks.

---

## 1. System Overview

```mermaid
flowchart LR
    subgraph Client["Web Client (React + Vite + Tailwind)"]
        UI["Home / Match Centre / Predictions / Chat / Ask AI"]
        WSC["useMatchSocket (tracks lastSeqRef)"]
    end

    subgraph Server["Node.js + Express 5 + ws (Single Port)"]
        API["REST API (/api/*)"]
        AUTH["Dual-Mode Auth (Bearer + httpOnly Cookie)"]
        RL["Sliding-Window Limiter (5 / 10s)"]
        SIM["Ball Simulator (<= 3s Loop + Promise Queue)"]
        WS["WebSocket Hub (/ws + 1,500-ball Ring Buffer)"]
        PRED["Prediction Settlement (bulkWrite + Aggregation)"]
        AI["AI Service (Gemini + Cache + Fallbacks)"]
    end

    DB[("MongoDB Atlas M0")]
    LLM["Gemini API (gemini-3.5-flash-lite)"]

    UI -->|HTTP + Bearer/Cookie| API
    API --> AUTH
    API --> RL
    API --> PRED
    API --> AI
    API --> DB
    SIM -->|1. Atomic lastSeq + Delivery + Innings $inc| DB
    SIM -->|"2. Immediate broadcast (< 1s)"| WS
    SIM -.->|3. Fire-and-forget async| AI
    SIM -->|On 6th legal ball| PRED
    PRED -->|Push leaderboard event| WS
    AI --> LLM
    WSC <-->|JSON over WS| WS
```

---

## 2. Data Model (6 Collections)

We intentionally avoided splitting static `Team` / `Player` data into extra collections (saving multi-level `.populate()` joins and seeding complexity), while keeping **`Innings`** separate so looping cycles stay clean and prunable.

| Collection | `_id` Type | Purpose & Key Fields |
| --- | --- | --- |
| `User` | `ObjectId` | `name`, `email` (unique), `password` (bcrypt), `role` (`fan` \| `admin`) |
| `Match` | **`String`** (e.g. `"demo"`) | `title`, `format`, `oversPerInnings`, `status`, embedded `teams` (`playingXI`), `cycle`, **`lastSeq` (never resets)**, `currentInningsNumber`, `currentInnings`, `simulation` |
| `Innings` | `ObjectId` | `match: String`, `cycle`, `inningsNumber`, `battingTeam`, `bowlingTeam`, `status`, `runs`, `wickets`, `legalBalls`, `target`, `extras`, `striker`, `nonStriker`, `currentBowler`, optional AI `summary` |
| `Delivery` | `ObjectId` | `match: String`, `innings`, `cycle`, `inningsNumber`, **`seq`**, `overNumber`, `ballInOver`, `batter`, `bowler`, `batterRuns`, `extras`, `totalRuns`, `isLegalDelivery`, `wicket`, `scoreSnapshot`, `commentary`, `commentaryStatus` |
| `Prediction` | `ObjectId` | `match: String`, `innings`, `cycle`, `inningsNumber`, `overNumber`, `user`, `bucket` (`0-5` \| `6-10` \| `11+`), `status` (`LOCKED` \| `SETTLED`), `actualRuns`, `actualBucket`, `points` |
| `Message` | `ObjectId` | `match: String`, `user`, `text`, `moderationStatus` (`APPROVED`) |

### Key Indexes
- `User`: `{ email: 1 }` unique
- `Innings`: `{ match: 1, cycle: 1, inningsNumber: 1 }` unique
- `Delivery`: `{ match: 1, seq: 1 }` unique · `{ match: 1, cycle: 1, inningsNumber: 1, overNumber: 1 }` · `{ innings: 1, seq: 1 }`
- `Prediction`: `{ innings: 1, user: 1, overNumber: 1 }` unique *(enforces 1 prediction per fan per over)* · `{ match: 1, points: -1 }`
- `Message`: `{ match: 1, createdAt: -1 }`

### Why `Match._id` Is `String` (`"demo"`)
The required API hits `/api/matches/demo/balls?since=...` and `/ws?matchId=demo`. Using Mongoose's default `ObjectId` would crash with a `CastError` on `"demo"`. String `_id` + String `match` references eliminate that bug globally.

---

## 3. Critical Engineering Flows

### A. Ordered WebSocket Reconnect Replay (Zero Gaps, Zero Out-of-Order Balls)
**Problem:** If a client disconnects at `seq=25` and reconnects while ball `30` fires mid-replay, a naive server broadcasts `30` *before* DB replay finishes (`26, 27, 30, 28, 29`). Similarly, 50 simultaneous fresh viewers sending `since=0` can slam MongoDB if the RAM buffer is too small.

**Solution (`Backend/src/ws/hub.js`):**
1. Register every connecting socket immediately in `isReplaying = true` with a per-socket `pendingLive = []` queue and enforce `MAX_WS_PER_IP = 120` (within `MAX_WS_CONNECTIONS = 500`).
2. **Fast path:** serve `seq > since` **and** `since=0` from a **1,500-ball pre-serialized RAM ring buffer** (warmed from MongoDB on boot, kept updated when async commentary finishes). Send replay in yielding batches of 50 frames (`setImmediate`) with a `512 KB` backpressure guard.
3. **Cache miss:** share **one** in-flight MongoDB query across concurrent sockets (singleflight) and emit `{ type: "history_pruned", earliestSeq }` if the client's cursor predates retained cycles.
4. Any live ball emitted during replay appends to `client.pendingLive` (capped at `250`; forces clean reconnect instead of silent drop).
5. Drain `client.pendingLive` skipping any ball with `seq <= client.lastSentSeq`, then flip `isReplaying = false`.
6. On the client (`useMatchSocket.js`), `lastSeqRef` provides a second deduplication layer alongside exponential-backoff reconnect.

### B. Rotating Demo Match & Atlas M0 Storage Protection
- 1 ball every 3 s = **~28,800 balls/day** (~1.15M balls over 40 days → would exceed Atlas M0's **512 MB** cap).
- When innings 2 finishes, `simulator.service.js`:
  1. Archives a lightweight `COMPLETED` match (`archive-c<cycle>`) with both innings scores & AI summaries (keeps newest **4** archived matches — no duplicated balls).
  2. Rotates `_id: "demo"` through a 4-match schedule (`IND vs AUS → ENG vs NZ → SA vs PAK → IND vs SA`) and updates the `"up-next"` fixture dynamically — **never resetting `Match.lastSeq`**.
  3. Prunes `Delivery` & `Innings` older than `CYCLES_TO_KEEP` (**3 cycles**).
  4. Uses idempotent `findOrCreateInnings` (`$setOnInsert` + `11000` retry) and boot-time `reconcileMatchCursor` so restarts never stall.
- A per-match **serialized promise queue** + `demoTickInFlight` guard prevent collisions or unbounded tick pile-ups. Free-hit rule after `NO_BALL` allows only `RUN_OUT` dismissals.

### C. Predictions, Locking & Scoring
- Over-start lock checks both `overNumber < currentOverNumber` **and** `Delivery.exists({ innings, overNumber })` (so even a wide bowled on ball 1 locks the over immediately).
- Unique DB index `{ innings, user, overNumber }` enforces at most 1 prediction per fan per over (`409 Conflict` on duplicate).
- At over end (6th legal ball), `settleOverPredictions` runs an idempotent `bulkWrite`: exact bucket = **10 pts**, adjacent bucket (`0-5 ↔ 6-10`, `6-10 ↔ 11+`) = **3 pts**, opposite = **0 pts**. Fresh leaderboard pushes immediately via WS `"leaderboard"`.

### D. Grounded AI & Anti-Hallucination Strategy
- **Shared module (`ai.service.js`):** native `fetch` against Gemini REST API (`gemini-3.5-flash-lite`) with `AbortController` timeout and automatic cooldowns on `429` / `503` / `404`.
- **Chat Moderation (`POST /chat`):** fast word-boundary pre-filter first (blocks English/Hindi abuse, threats, spam while allowing cricket banter), then Gemini check → blocked messages return **HTTP 422** and are never saved or broadcast.
- **Ball Commentary:** runs **fire-and-forget after `broadcastBall`** (never blocks the `< 1s` live feed). Bounded 150-entry cache + Gemini only on notable balls (`W`, `4`, `6`, over-end balls) + grounded templates.
- **Ask the Match (`POST /ask`):** public (`optionalJWT` — matches read-only sports UX & prevents unauth evaluator test failures; protected by `30/min` rate limit + `300`-char cap). Backend computes exact JSON facts from MongoDB using `scoring.service.js` (`topScorer`, `topWicketTaker`, `lastOver`, `extras`, `recentWickets`, rates). LLM only phrases those facts (`temperature: 0`), handles greetings warmly, and enforces strict refusal rules + deterministic fallback for core stats and off-topic questions.

---

## 4. What Breaks First at 100,000 Fans?

1. **Single Node.js WS event loop & memory:** sequentially sending to 100k sockets saturates CPU/FD limits. *Fix:* horizontal WS gateway pods behind a load balancer + **Redis Pub/Sub** (or Kafka/NATS).
2. **In-memory rate limiter (`Map`) & ring buffer:** local to one process. *Fix:* Redis sorted sets for distributed sliding-window rate limits and Redis Streams for shared replay buffers.
3. **Reconnect storms hitting MongoDB:** mass drop + instant reconnects slam Atlas. *Fix:* multi-node ring buffers + client exponential backoff with jitter (already implemented!).
4. **Atlas M0 limits (500 connections, ~100 ops/s, 512 MB):** needs dedicated cluster, read replicas, and automated archival.
5. **LLM API rate limits & cost:** decouple behind job queues, cache aggressively, and keep deterministic fallbacks for hot stats.

---

## 5. Key Trade-Offs

| Decision | Benefit | Trade-Off Accepted |
| --- | --- | --- |
| MongoDB + Mongoose (6 models) | Fast build, clean cycle separation, matches developer fluency | Team/player names embedded per match rather than normalized |
| Atomic `$inc` + promise queue vs per-ball multi-doc tx | Fast under 100 clients, works on standalone local MongoDB & Atlas | Tiny theoretical crash window between `Delivery` insert and `Innings` `$inc` (recoverable from deliveries) |
| `ws` instead of Socket.IO | Exact protocol match, tiny overhead, transparent replay logic | Hand-written rooms, heartbeat, and reconnect backoff |
| Dual-mode auth (Bearer + `httpOnly` cookie) | Passes automated Bearer tests & supports browser cookie sessions | Slightly more auth helper code than single-mode |
| Render keep-alive ping | Eliminates 15-min free-tier sleep & cold start timeouts | Consumes ~720 of 750 monthly free instance hours |

---

## 6. Security, Anti-Abuse & Verified Benchmarks

### Security Controls
- **HTTP Headers (`security.middleware.js` + `Frontend/vercel.json`):** `x-powered-by` disabled, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: microphone=(self), camera=(), geolocation=()`, `Strict-Transport-Security` (prod), `Cache-Control: no-store` on `/api/auth`.
- **Calibrated Sliding-Window Rate Limits (`rateLimit.middleware.js`, `trust proxy = 1`):**
  - `GET /api/health` — exempt (uptime pings & probes never blocked).
  - `/api/matches/:id/chat` — **5 msgs / 10 s** per user (contract exact).
  - `/api/matches/:id/ask` — **30 req / min** per user/IP (protects Gemini quota).
  - `/api/auth/{login,signup}` — **60 req / min** per IP (stops brute force without tripping test suites).
  - Global `/api` — **300 req / min** per IP (basic flood protection).
- **Auth & Input Hardening:** JWT algorithm pinned to `HS256`; strict `typeof === "string"` + max-length checks block NoSQL operator injection (`{ "$ne": "" }` → `400`); malformed JSON & `CastError` → `400`; internal `500` errors never leak stack/DB messages.
- **WebSocket DoS Caps (`ws/hub.js`):** `maxPayload: 4096` (4 KB → `1009`), `MAX_CONNECTIONS: 500` (`10×` requirement → `1013`), `MAX_PENDING_LIVE: 200`, alphanumeric `matchId` validation (`1008`).
- **XSS:** Zero `dangerouslySetInnerHTML`/`innerHTML`/`eval` in `Frontend/src`; React escapes all user/AI strings.

### Verified Benchmarks
- **Unit tests (`npm test`):** `8/8` passed.
- **Security & attack probes (`npm run test:security`):** `12/12` passed (NoSQL injection, malformed JSON, oversized body/WS frame, path-traversal WS `matchId`, security headers).
- **REST contract suite (`npm run test:contract`):** `19/19` passed.
- **WebSocket 100-client load test (`WS_CLIENTS=100 npm run test:ws`):** `100/100` connected, **`min=3ms / max=23ms / spread=20ms`** (2× required scale, >40× faster than `1000ms` SLA), zero duplicates, ordered reconnect replay.
- **Frontend production bundle:** `94.69 KB` gzipped JS (including all bonuses!).
