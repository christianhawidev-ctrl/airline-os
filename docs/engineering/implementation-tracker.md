# Aviation OS implementation tracker

Updated: 2026-12-12 (UTC). Branch: `arena/cd3b304e-airline-os`.

## Scope and source baseline

Phase 0 remains the untouched source of truth in `docs/phase-0/`. A repository check confirmed `requirements.csv` has 925 lines including its header (924 obligations); all 28 module sections and the logical dictionaries exist. Phase 0 designs are not implementation evidence. No requirement is yet marked verified. Baseline status values in the CSV are historical; implementation evidence is tracked here and must later be reconciled row by row without overwriting or deleting the Phase 0 baseline.

## Phase progression

| Phase | Status | Evidence / remaining gate |
|---|---|---|
| P00 | Design baseline present; owner go-ahead recorded in session directive | Q00 structural checks were reported previously; no implementation approval evidence artifact yet. |
| P01 | In development | Scaffold, local web shell, config, live/ready health, migration runner, initial SQL and unit tests exist. Q01 is **not passed**: clean install has not been validated with regular `npm ci`; PostgreSQL native binary is present but cannot execute in this sandbox due missing ICU/libpq shared libraries; actual migrate/rollback/reapply and database negative readiness test remain. CI and Playwright smoke also remain. |
| P02–P26 | Planned | Preserve dependency ordering in `docs/phase-0/20-roadmap.md`. Continue after P01 gate. |

## Current P01 implementation inventory

- Workspace: strict root TypeScript settings, npm workspaces and exact-lockfile install generated; Node engine constraint and local environment template.
- Web: Next.js application with a public informational landing page explicitly labelled local/non-operational, `/api/v1/health/live`, and `/api/v1/health/ready` (the latter tests PostgreSQL only when `DATABASE_REQUIRED=true` and redacts connection errors).
- Platform foundations: Zod configuration validation; JSON structured logger with recursive credential-like field redaction; pg connection-pool helper; transactional, checksum-guarded SQL migration runner; initial `aos_meta` migration ledger and append-only audit-event table.
- Tests: six unit assertions across configuration and logger. No integration/e2e cases yet.

## Actual test record

| Run | Result |
|---|---|
| `npm run setup:check` | Passed |
| `npm run config:check` | Passed with safe local defaults |
| `npm run typecheck` | Passed after fixes |
| `npm run test:unit` | Passed: 2 files, 6 assertions |
| `npm run lint` | Passed |
| `npm run build` | Passed: public page + two health endpoints |
| `npm run health:check` with local dev server | Passed: live 200 and ready 200 in default local mode |
| `npm run test:integration` without `DATABASE_URL` | Harness passed with 1 database case explicitly skipped; no real DB verification claimed. |
| `npm run test:e2e` | One browserless liveness test passed; landing-page browser test failed because Playwright Chromium is not installed in this environment. Browser install/download is not available from the permitted network hosts. |
| HTTP smoke (`curl /`, live and ready) | Passed: public HTML and expected health JSON; readiness says database is not required in local mode. Database-required failure case remains untested. |
| `npm install --no-progress` | Failed twice in npm Arborist peer-set resolution (`edgesOut` null); no lock created on those attempts. |
| `npm install --ignore-scripts --no-progress --legacy-peer-deps` | Completed; lock created, but using legacy peer resolution is a known install caveat. |
| Embedded PostgreSQL binary smoke | Blocked in this host: dynamic loader missing `libicui18n.so.60` and `libpq.so.5`; no DB server was started. Not evidence of a PostgreSQL schema failure. |
| `npm run db:migrate`, database integration, `npm run test:e2e` | Not run / not yet implemented or available. |

No feature or requirement is marked `Tested`/`Verified` from these results except the precise local config/logger test behaviors. External activation and production readiness remain blocked/not assessed.

## Risks and blockers

1. Resolve reproducible clean npm installation without relying on `--legacy-peer-deps`, or document and validate a pinned supported install mode. The current lockfile was generated with legacy peer handling; clean `npm ci` is outstanding.
2. Embedded Postgres packages ship native binaries that do not launch on the current Debian image due dynamic-library compatibility. Keep local instructions flexible: support user-installed PostgreSQL 17+ and investigate a compatible bundled runtime; do not claim embedded DB works.
3. Initial database schema is intentionally only a P01 evidence primitive, not the 376-entity model, tenant boundary, identity schema, or finished RLS. Do not expose tenant operations until P03/P04 safeguards exist.
4. Migration rollback mechanism, DB role/grants, RLS policy, DB integration tests, health HTTP tests, Playwright, CI, environment docs and Windows launchers are pending.

## Exact next work

1. Correct P01 npm lock/install strategy and add a supported clean-install CI workflow.
2. Add safe migration down/reapply procedure with checksum/version checks and a real isolated PostgreSQL integration test (use verified local PostgreSQL or find a compatible local binary; never use production credentials).
3. Test readiness under DB reachable/disconnected/misconfigured states and verify no DSN/error details leak.
4. Make Playwright browser installation reproducible from a supported developer setup and run the landing-page smoke; document Windows prerequisites, database setup, commands and troubleshooting.
5. Add and exercise migration down/reapply or establish a safe explicit reversal protocol, then run full Q01 and append command, environment, expected/observed output, date and artifact references here. Only then transition to P02.

## Resume command

From the repository root on the current branch: `npm ci --legacy-peer-deps` (temporary while resolving lock strategy), then `npm run check`. Resume at the first numbered item under **Exact next work**. Do not rerun Phase 0 generators or replace `requirements.csv`.
