# StockBOT Frontend

The independent React/TypeScript frontend for StockBOT. It consumes the
versioned backend OpenAPI contract and contains no trading logic or backend
source imports. Shared architecture plans are in [`../docs/`](../docs/README.md).

The current backtest workspace runs the synthetic `PLATFORM_DEMO` pipeline and
shows immutable inputs, demo metrics, equity/drawdown, nested placeholder legs,
signals and events. These outputs use `DEMO_UNITS` and are not financial P&L.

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
The development-only `/dev/system` page checks the Phase 1 backend foundation.

## Contract workflow

The committed `contracts/` snapshot is the pinned backend contract. To adopt a
new backend version explicitly:

```bash
BACKEND_WEBSOCKET_PATH=../stockBOT-backend/contracts/websocket-v1.json \
  BACKEND_OPENAPI_PATH=../stockBOT-backend/contracts/openapi.json \
  pnpm contract:sync
pnpm contract:generate
pnpm contract:check
```

`contract:check` independently verifies the pinned REST and WebSocket
checksums, their declared versions, generated REST types, and the WebSocket
demo-safety invariants.

## MVP safety boundary

`PLATFORM_DEMO` remains a synthetic, non-financial `DEMO_UNITS` fixture. The
Library and Studio also support Bull Call Spread V1 with an immutable
derivatives bundle, option contracts, and historical option-close execution.
Its INR outcomes are prominently labelled estimates because configurable
slippage is applied to OHLC closes; they are not executable bid/ask fills.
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

## Model 2 paper simulation

With Docker Desktop running and the backend's existing `.env` and private Upstox
token file configured, run `bash scripts/start-paper-local.sh` from this checkout.
Open `http://localhost:5173/` and use the existing access-key sign-in.
The script starts missing default local PostgreSQL and Redis services using the
existing Compose volumes, migrates the configured database, and starts the API, live runtime,
and frontend. Keep the terminal open; Ctrl+C stops those processes. A current
backend-prepared expiry setup and an eligible market window are required for a
real-feed session. Credentials remain on the backend.

### Controlled-price integration environment

Run `bash scripts/start-paper-test.sh`, then open
`http://127.0.0.1:5174/` and sign in with your existing local access key.
Docker Desktop must be running. This uses a separate PostgreSQL container and
API on port 8001; it does not connect to Upstox or your normal saved sessions.
The normal app may stay running. The different hostname also separates cookies.

Click **Start continuous feed**. The simulator creates a session through the real
backend API and starts a loopback WebSocket sending six Upstox-format instrument
updates every second. Click **Start session** in the standard session controls;
the accelerated clock reaches entry in about 10 seconds. Watch the quote table,
positions and account. Refreshing the page does not stop the simulator.

**Move to target** advances to expiry morning and injects synthetic completed bars
to trigger the strategy's target logic. **Disconnect feed** closes the upstream
socket and records a gap. **Reconnect feed** starts a new connection generation;
then explicitly **Resume and acknowledge gaps** using the standard session
button. The recovery policy attempts to close the open position. The normal feed
card uses the real calendar and can show MARKET CLOSED; the clearly labelled
simulator panel reports the synthetic stream and accelerated clock separately.

The WebSocket uses the real Upstox packet reader, protobuf decoder and normalizer.
Synthetic metadata and completed candle events are supplied directly by the test
harness; Upstox authorization/REST endpoints are not emulated. This does not
validate Upstox availability, real liquidity or trading performance.

Ctrl+C stops the test stack. Start the script again for a fresh isolated database
and another scenario; stopping with an open position does not fabricate an exit.
Stopped test containers are retained for inspection.

## Expanded paper trial (Models 2/4/5/6 and monthly hedge)

Open `/paper/models` (sidebar: **Paper trading**, also the home page). It reads the backend's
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
BACKEND_EXPANDED_OPENAPI_PATH=../stockBOT-backend/contracts/paper-trial/expanded-api-v1.json pnpm contract:sync:expanded
pnpm contract:generate
```

Known contract gaps are in `docs/expanded-paper-contract-gaps.md`.
