# Expanded paper API: gaps found while building the frontend

Recorded 5 December 2026 against `stockbot.expanded-paper-api.v1`
(SHA-256 `a2d232bd…6dda`). The backend was not edited. Each item says what the
frontend does today and what would remove the workaround.

1. **Approved policy IDs cannot be discovered.** `POST /option-trials` needs
   feature, calendar, instrument-manifest and paper policy UUIDs, but no
   endpoint lists them and preflight does not return them. The start form asks
   the operator to paste them (they are not secrets). _Wanted:_ return the
   matching approved IDs from `/preflight` or `/setups`.
2. **Preflight never says "ready".** `can_create` and `can_start` are fixed to
   `false` by the contract. The UI treats "no blockers, preparation current, no
   unresolved or existing cycle session" as a clean check and lets the backend
   decide at each step. _Wanted:_ a positive readiness field, or documentation
   that this is intentional.
3. **Many payloads are open objects.** Untyped in the contract: preparation
   `items`, decision `items`, audit `events`, report `fills`/`positions`/
   `ledger`/`settlements`, `measurement`, and `assessment`. The UI reads fields
   defensively from backend source (for example fill `instrument_key`, `side`,
   `units`, `price`, `filled_at`). Decision list rows have no `available_at`
   (only `latest_decision` does). _Wanted:_ typed schemas for these.
4. **No reason-code catalogue.** Decision `reasons` are raw codes. The UI keeps
   a small code-to-sentence map and falls back to a humanized code.
5. **No replay marker.** Only `fixture_only` exists, so the UI can separate
   synthetic from real-feed sessions but cannot identify replays. _Wanted:_ an
   explicit provenance field (`SYNTHETIC`/`REPLAY`/`REAL_FEED`).
6. **No candle history.** The chart is built from last-price readings the
   browser takes from `/market-data/quotes` while the page is open, only for
   real-feed sessions whose scoped keys include an index instrument. It empties
   on reload. _Wanted:_ a scoped spot-candle endpoint.
7. **Pending decisions are bare IDs** (`D01`–`D06`) with no title or status.
8. **Pinned REST contract is older than the backend's.** The frontend's
   `contracts/backend-openapi.json` is 0.1.3; the backend now publishes 0.2.0
   with the expanded paths. The expanded contract is pinned separately
   (`contracts/expanded-paper-api-v1.json`) rather than replacing it.
9. **No seed path for primary or holding sessions.** The backend has no
   non-test way to create a primary/open-position session in a throwaway
   database, so those states were verified with contract-typed fixtures.
