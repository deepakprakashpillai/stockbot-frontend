# Expanded paper API: contract gaps

Frontend pinned to contract **1.1.0** (SHA-256 `bd9c2384…9c0e`, 22 paths).
The backend was not edited. First recorded 5 December 2026 against 1.0.0.

## Closed by 1.1.0 (workarounds removed)

1. Approved policy IDs: preflight `policy_candidates` pre-fills the draft from
   `selection`, otherwise the operator picks from lists. Manual paste remains
   only for a kind with no approved candidate.
2. Readiness: the UI uses `readiness.eligible` (and shows `blocking` and
   `deferred_to_start`). `can_create`/`can_start` are ignored (deprecated).
3. Typed rows for preparations, decisions (with `available_at`), audit events
   and report fills/positions/ledger/settlements. Defensive field reads removed.
4. Reason codes and pending decisions come from `GET /catalogue`; unknown codes
   are shown verbatim.
5. Provenance comes from `provenance` (`SYNTHETIC`/`REAL_FEED`). Replays are
   never saved as sessions, so none can appear.
6. The chart uses `GET /{id}/candles` (spot or VIX, up to 31 days). A null
   `instrument_key` shows "no market preparation"; `incomplete_bars_skipped`
   and `truncated` are shown.
7. Decision titles and what they block come from the catalogue.
8. The expanded contract is pinned separately from the legacy 0.1.3 contract.

## Still open

- Comparison and assessment reports expose only `fixture_only`, not the new
  `provenance` value; the UI maps it (`true` → synthetic).
- There is no seed path for primary/holding sessions (deliberate). Holding,
  settlement and report states are covered by contract-typed fixtures in tests,
  not a running backend.
- `OptionAuditEvent.payload` is event-specific, so the UI shows only event type
  and time.
