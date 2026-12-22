# KrikBuzz Live

A real-time, mobile-first cricket match centre built for **India AI Open — Round 2 (Full Stack Developer · Build)**.

> Every ball. Every moment. Every fan.

## Planned Features

- [x] Express 5 + Mongoose 9 backend skeleton & health endpoint (`GET /api/health`)
- [x] 6-model MongoDB schema (`User`, `Match`, `Innings`, `Delivery`, `Prediction`, `Message`)
- [ ] Auth & role-based access (`fan` / `admin` JWT Bearer auth)
- [ ] Always-live `demo` ball simulator (≤ 3s per ball, looping cycles)
- [ ] WebSocket hub (`/ws?matchId=<id>&since=<seq>`) with ordered catch-up replay
- [ ] Over predictions (`0-5`, `6-10`, `11+`), locking, scoring (10/3/0), leaderboard
- [ ] Realtime fan chat (5 msgs / 10s rate limit, AI moderation HTTP 422)
- [ ] Grounded AI commentary (non-blocking) & Ask the Match
- [ ] Mobile-first React + Vite + Tailwind frontend

## Tech Stack

- **Backend:** Node.js (ESM), Express 5, `ws`, MongoDB Atlas + Mongoose 9
- **Auth:** `bcrypt` + `jsonwebtoken` (Bearer token)
- **Frontend:** React + Vite + Tailwind CSS *(upcoming)*
- **AI:** Single LLM provider with caching & deterministic fallbacks *(upcoming)*

## Project Structure

```text
KrikBuzz/
├── Backend/    # Express 5 + Mongoose 9 API (and upcoming ws hub)
└── Frontend/   # React 19 + Vite 8 + Tailwind CSS v4 app
```

## Local Setup

### Backend
```bash
cd Backend
npm install
cp .env.example .env   # fill in your values
npm run dev
```

Verify the backend health endpoint:

```bash
curl http://localhost:3000/api/health
# {"status":"ok"}
```

### Frontend
```bash
cd Frontend
npm install
npm run dev
```

The Vite dev server proxies `/api` → `http://localhost:3000` and `/ws` → `ws://localhost:3000`.
For production, set `VITE_API_BASE_URL` (see `Frontend/.env.example`).

## Notes

- `.env`, `node_modules`, and private scratch/notes folders are excluded via `.gitignore`.
- Detailed architecture, test logins, contract checks, and AI usage log will be added before final submission.
