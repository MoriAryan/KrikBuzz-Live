# KrikBuzz Live

A real-time, mobile-first cricket match centre with live WebSocket ball streaming, ordered reconnect replay, over predictions & leaderboard, moderated fan chat, and data-grounded AI commentary & Q&A.

Built solo for **AccioJob India AI Open — Round 2 (Full Stack Developer · Build)**.

> **Every ball. Every moment. Every fan.**

---

## Live Links & Demo Credentials

- **Frontend (Web App):** https://krikbuzz-byaryan.vercel.app
- **Backend API Base (REST):** https://krikbuzz-live-backend-780w.onrender.com/api
- **WebSocket Endpoint:** `wss://krikbuzz-live-backend-780w.onrender.com/ws?matchId=demo&since=0`
- **Health Endpoint:** https://krikbuzz-live-backend-780w.onrender.com/api/health
- **GitHub Repository:** https://github.com/MoriAryan/KrikBuzz-Live

> **Note for automated contract runners:** The UI (Vercel) and API/WebSocket server (Render) run on separate hosts. Run REST `/api/*` and WebSocket `/ws` tests against `https://krikbuzz-live-backend-780w.onrender.com`.

### Test Logins (Seeded)
| Role | Email | Password | Permissions |
| --- | --- | --- | --- |
| **Fan** | `fan@krikbuzz.live` | `Fan@12345` | View, predict, chat, ask AI |
| **Admin** | `admin@krikbuzz.live` | `Admin@12345` | All fan permissions + trigger `POST /api/matches/:id/simulate` |

*(You can also sign up any new fan account via `/signup` or `POST /api/auth/signup`.)*

---

## Project Structure

```text
KrikBuzz/
├── Backend/
│   ├── src/
│   │   ├── constants.js              # DB name, enums, buckets, points, rate limits
│   │   ├── db/index.js               # Mongoose connection
│   │   ├── models/                   # 6 models: User, Match, Innings, Delivery, Prediction, Message
│   │   ├── middlewares/              # auth (verifyJWT/optionalJWT/requireRole), rateLimit, errorHandler
│   │   ├── controllers/              # health, auth, match, prediction, chat, ask
│   │   ├── routes/                   # Mounted under /api (exact contract JSON)
│   │   ├── services/                 # scoring (pure), simulator, prediction, ai
│   │   ├── ws/hub.js                 # WebSocket hub + 300-ball ring buffer + replay ordering
│   │   ├── utils/                    # asyncHandler, ApiError, authCookie, ballFormatter
│   │   ├── scripts/                  # seed.js, test-contract.js, test-ws-load.js
│   │   └── tests/core.test.js        # Built-in node:test unit tests
│   ├── .env.example
│   └── package.json
├── Frontend/
│   ├── src/
│   │   ├── lib/                      # apiFetch wrapper, cricket badge helpers
│   │   ├── context/AuthContext.jsx   # Dual-mode Bearer + httpOnly cookie session
│   │   ├── hooks/useMatchSocket.js   # Auto-reconnect WS client with seq dedup
│   │   ├── components/               # Navbar, ScoreboardCard, BallFeed, ConnectionBadge, PredictionsPanel, LeaderboardPanel, ChatPanel, AskMatchPanel, ErrorBoundary
│   │   └── pages/                    # HomePage, MatchCentrePage, LoginPage, SignupPage
│   ├── vercel.json                   # SPA rewrite for client-side routes
│   ├── .env.example
│   └── package.json
├── ARCHITECTURE.md                   # System diagram, 6-model schema, flows, trade-offs, 100k scaling
└── README.md
```

---

## Feature Status

| Area | Status | Notes |
| --- | --- | --- |
| **M1** Auth & roles (`fan`/`admin`) | Done | Dual-mode Bearer + `httpOnly` cookie, server-enforced roles, signup always forces `fan` |
| **M2** Live feed & data model | Done | Rotating `demo` match (≤ 3 s/ball, archives completed matches, retains 3 delivery cycles & latest 4 completed matches, Free Hit after no-ball) |
| **M3** Realtime WebSocket & replay | Done | `/ws?matchId=<id>&since=<seq>`, 1,500-ball pre-serialized RAM buffer (`since=0` from RAM), singleflight DB coalescing, yielding batches, per-IP cap (`120`) |
| **M4** Predictions & leaderboard | Done | `0-5`, `6-10`, `11+`, locked on 1st ball, unique index (`409` dup), 10/3/0 scoring, mid-over end settlement + `VOID` unplayed overs, live WS leaderboard |
| **M5** Fan chat | Done | Realtime WS broadcast, sliding-window 5 valid msgs / 10 s (`429`), normalized hybrid AI moderation (`422`) |
| **M6** AI commentary & Ask the Match | Done | Score-free cached commentary (1 call/min only when viewers connected) + DB-grounded Ask AI (player stats, 1st innings, last over, future refusals) |
| **M7** Product quality & tests | Done | Live WS homepage score, mobile-first dark UI, arrow-key ARIA tabs, ErrorBoundary, unit + contract + 50-client recent & `since=0` WS tests |
| **G1** Redis pub/sub multi-instance | Design documented | See `ARCHITECTURE.md` §4 (100k fans) |
| **G2** AI innings summary (3 highlights) | Done | Grounded summary saved to `Innings.summary` + pushed live via WS `"innings_summary"` |
| **Bonus** Wicket alerts (in-tab) | Done | Opt-in toggle using Browser `Notification` API (when tab is open) + in-app toast fallback on live wickets |
| **Bonus** PWA offline scorecard | Done | `manifest.webmanifest`, `sw.js` (app shell only — never caches `/api` or `/ws`), `localStorage` offline match list & scorecard fallback |
| **Bonus** Voice "Ask the Match" | Done | Single-shot Web Speech API mic toggle in `AskMatchPanel` (auto-hides if unsupported) |

---

## Required API & WebSocket Contract

| Method / Protocol | Endpoint | Auth | Response |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | `{ "status": "ok" }` |
| `POST` | `/api/auth/signup` | Public | `201 { token, user }` *(sets cookie)* |
| `POST` | `/api/auth/login` | Public | `200 { token, user }` *(sets cookie)* |
| `POST` | `/api/auth/logout` | Public | Clears auth cookie |
| `GET` | `/api/auth/me` | Auth | `{ user }` |
| `GET` | `/api/matches` | Public | `{ matches: [...] }` |
| `GET` | `/api/matches/:id` | Public | Match detail, stats, current over, recent balls |
| `GET` | `/api/matches/:id/balls?since=<seq>` | Public | `{ balls: [...] }` strictly ascending |
| `WS` | `/ws?matchId=<id>&since=<seq>` | Public | `{ type: "ball", seq, ... }` ordered replay → live |
| `POST` | `/api/matches/:id/predictions` | Auth | `201` prediction (`409` locked/duplicate) |
| `GET` | `/api/matches/:id/predictions/me` | Auth | User predictions & total points |
| `GET` | `/api/matches/:id/leaderboard` | Public | `{ leaderboard: [...] }` |
| `GET` | `/api/matches/:id/chat` | Public | `{ messages: [...] }` (last 50 approved) |
| `POST` | `/api/matches/:id/chat` | Auth | `201` message (`422` abusive, `429` > 5/10s) |
| `POST` | `/api/matches/:id/ask` | Optional Auth | `{ "answer": "..." }` grounded in DB facts |
| `POST` | `/api/matches/:id/simulate` | **Admin only** | `200` generated ball (`403` fan, `401` guest) |

---

## Local Setup

### 1. Backend
```bash
cd Backend
npm install
cp .env.example .env   # Fill MONGODB_URI, ACCESS_TOKEN_SECRET, optional GEMINI_API_KEY
npm run seed           # Idempotent: creates demo match, fixtures, admin & fan users
npm run dev            # Runs at http://localhost:3000
```

### 2. Frontend
```bash
cd Frontend
npm install
cp .env.example .env   # Optional locally (Vite proxies /api and /ws -> 127.0.0.1:3000)
npm run dev            # Runs at http://localhost:5173 (or next free port)
```

---

## Verification & Tests

```bash
# Unit tests (cricket math, prediction scoring, moderation, Ask grounding, rate limiter)
cd Backend && npm test

# Full REST contract test (works against localhost or deployed BASE_URL)
npm run test:contract
# BASE_URL=https://your-api.onrender.com npm run test:contract

# 100-client (2x requirement) WebSocket fan-out (< 1s) & reconnect replay test
WS_CLIENTS=100 npm run test:ws

# Security headers, attack probes & 50-concurrent REST benchmark
npm run test:security

# Frontend lint & production build
cd ../Frontend && npm run lint && npm run build
```

---

## Deployment Notes (Keep Awake Until 31 Jan)

1. **Backend → Render:** Root directory `Backend`, Build `npm install`, Start `node src/index.js`.
   - Set env vars: `NODE_ENV=production`, `MONGODB_URI`, strong 32+ char `ACCESS_TOKEN_SECRET`, `ACCESS_TOKEN_EXPIRY=7d`, `CORS_ORIGIN=https://<your-vercel-domain>`, `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-3.5-flash-lite`.
   - Configure a free uptime ping (e.g. UptimeRobot / cron-job.org) every **10–14 min** hitting `/api/health` so Render's free tier does not spin down after 15 min idle.
2. **Frontend → Vercel:** Root directory `Frontend`, env var `VITE_API_BASE_URL=https://<your-render-domain>`. `Frontend/vercel.json` handles SPA rewrites on refresh.

---

## AI Usage Log

This project followed a vertical-slice engineering plan (**architecture → core models → auth → simulator → WS replay → predictions → chat/AI → tests/docs**) using AI tools transparently as a pair programmer while reviewing, testing, and verifying every module:

- **Planning & Design:** Used ChatGPT, Gemini, and Claude for architecture review and trade-off checks (e.g., String `_id` for `"demo"`, avoiding per-ball multi-doc transactions, Atlas M0 512 MB cycle pruning, and free-tier Gemini/Render limits).
- **Coding Assistance:** Used Antigravity to scaffold and iterate on features in **Chai aur Backend** coding style (Express 5 + Mongoose 9 + modular controllers/services), then ran unit, contract, and 50-client WS load tests to verify behavior.
- **Bugs Caught & Verified Independently:**
  - Switched `GEMINI_MODEL` from deprecated `gemini-2.0-flash` (`404`) to active `gemini-3.5-flash-lite` (`200`) and added `404`/`503`/`429` cooldown circuit-breakers.
  - Added a 1,500-ball pre-serialized RAM ring buffer + singleflight DB coalescing after 50-client `since=0` replay contention was caught in independent review.
  - Fixed stale AI commentary cache bug by caching score-free phrasing and appending real `(over, score)` dynamically; throttled commentary to 1 call/min only when viewers are connected.
  - Fixed mid-over prediction lockouts (`overCompleted || inningsEnded` + `VOID` status for unplayed overs) and removed `express.urlencoded` to block cross-site form CSRF against cookie auth.
  - Fixed Ask fallback ordering (refusals/future → 1st innings → last over → named player → team totals), normalized obfuscated abuse (`f u c k`, `fuuuck`, `b1tch`, `chutiye`), and guarded `POST /simulate` by `simulation.enabled`.
  - Fixed Mongoose 9 `ObjectId._id` self-getter quirk in `formatChatMessage` so freshly posted messages return the real sender name.
  - Used `Delivery.exists({ innings, overNumber })` for prediction locking so an illegal 1st ball (wide/no-ball) still locks the over immediately.
