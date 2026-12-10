# StockBOT Frontend

The independent React/TypeScript frontend for StockBOT. It has one page:
paper trading (`/paper/models`), which consumes the versioned backend
`stockbot.expanded-paper-api.v1` contract and contains no trading logic or
backend source imports. Shared architecture plans are in
[`../docs/`](../docs/README.md).

The older research screens (backtests, Studio, Library, datasets, experiments,
comparisons and the original Model 2 pages) were removed from the website on
2026-12-10. Old links redirect to paper trading. The backend keeps its backtest
APIs for historical reproducibility.

## Setup

Node 22 and pnpm 10 are required.

```bash
corepack enable
pnpm install --frozen-lockfile
pnpm dev
```

Copy `.env.example` to `.env.local` to set the public API and WebSocket URLs.
Keep the UI, API, and WebSocket hostnames identical in local development (the
defaults consistently use `localhost`). Mixing `localhost` and `127.0.0.1`
prevents the browser from sending the strict HttpOnly session cookie.

The access key is submitted once to the backend and is never written to local
storage, application configuration, or the JavaScript bundle. Every protected
REST request includes the HttpOnly session cookie. The backend protects browser
mutations by validating the browser-supplied `Origin`; there is no frontend
CSRF token to store. An expired session clears in-memory query data and returns
the user to the unlock screen.

## Production container

The production image serves the Vite build through nginx with SPA routing,
no-cache runtime configuration, and baseline static security headers. Runtime
configuration is mandatory, contains no secret, and accepts secure endpoints
only:

```bash
docker build -t stockbot-frontend:0.1.0 .
docker run --rm -p 8080:80 \
  -e STOCKBOT_API_BASE_URL=https://stockbot.example.com \
  -e STOCKBOT_WEBSOCKET_URL=wss://stockbot.example.com/api/v1/ws \
  stockbot-frontend:0.1.0
```

The API and WebSocket URLs must use the same hostname so the session boundary
is predictable. Configure that browser origin in the backend CORS/origin
allowlist. TLS termination may sit in front of this container. Never place an
access key or server secret in a `VITE_*` variable or runtime config.

## Contract workflow

The only pinned backend contract is `contracts/expanded-paper-api-v1.json`
(see [Expanded paper trial](#expanded-paper-trial-models-2456-and-monthly-hedge)).
`contract:check` verifies its checksum and route list, regenerates
`src/api/generated/expanded-paper.d.ts` and fails if anything changed.

Broker integration and live trading are intentionally absent.

## Verification

```bash
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test:coverage
pnpm contract:check
pnpm build
```

## Local paper trading stack

With Docker Desktop running and the backend's existing `.env` and private Upstox
token file configured, run `bash scripts/start-paper-local.sh` from this checkout.
Open `http://localhost:5173/` and use the existing access-key sign-in.
The script starts missing default local PostgreSQL and Redis services using the
existing Compose volumes, migrates the configured database, and starts the API, live runtime,
and frontend. Keep the terminal open; Ctrl+C stops those processes. A current
backend-prepared expiry setup and an eligible market window are required for a
real-feed session. Credentials remain on the backend.

## Expanded paper trial (Models 2/4/5/6 and monthly hedge)

Open `/paper` (sidebar: **Paper trading**, also the home page). It has three
tabs: **Today** (one card per current trial and a "Needs your attention"
area), **Start a trial** (`/paper/start`) and **Reports** (`/paper/reports`).
Older `/paper/models` links redirect. Label changes are listed in
`docs/paper-trading-wording.md`. It reads the backend's
`stockbot.expanded-paper-api.v1` contract: filters, setup availability and
preflight, starting a session, pause/resume/stop/flatten, feed and decision
status, positions with fills, settlement, daily/period/comparison/measurement/
assessment reports, audit CSV download and a spot chart. Sessions are saved by
the backend, so reopening the browser restores them; an interrupted start or
operator request is saved in this browser and replayed with its original
idempotency key. Blocked setups (open partner decisions D01–D06) are shown as
blocked. Credentials never enter the frontend.

Start the backend with the commands in
`../stockBOT-backend/docs/expanded-paper-frontend-handoff.md`, then run
`pnpm dev --host localhost` and use `localhost` for both the page and the API.

The contract is pinned in `contracts/expanded-paper-api-v1.json`. To update it:

```bash
BACKEND_EXPANDED_OPENAPI_PATH=../stockBOT-backend/contracts/paper-trial/expanded-api-v1.json pnpm contract:sync
pnpm contract:generate
```

Known contract gaps are in `docs/expanded-paper-contract-gaps.md`.
