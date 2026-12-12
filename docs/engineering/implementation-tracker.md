# Aviation OS implementation tracker

Updated: 2026-12-12 (UTC). Branch: `arena/cd3b304e-airline-os`.

## Scope and source baseline

The Phase 0 source of truth is preserved under `docs/phase-0/` and has not been rewritten. Repository check: 924 requirement rows (925 CSV lines including header), 28 module specifications and 376 logical entity definitions. Designs are not implementation evidence. Preserve stable IDs and add implementation evidence here; no row is declared `Verified` without relevant reviewed evidence. No production readiness, aviation operational authority, certification, or live external-provider acceptance is claimed.

## Phase progression

| Phase | Status | Evidence / remaining gate |
|---|---|---|
| P00 | Design baseline; owner execution directive received | Q00 structural checks recorded in Phase 0 handoff. |
| P01 | Q01 passed | GitHub Actions run `48976158462` at commit `41befa71e99b35cb204c97790a52b4076a5d8c3d` passed clean install, invalid-config checks, typecheck/lint/unit, PostgreSQL 17 migration up/idempotence/down/reapply, DB integration including checksum drift, build and E2E using required database readiness. Local PG binary remains incompatible with sandbox; CI provided real disposable PostgreSQL. |
| P02 | In development | Public five-theme selector; fail-closed protected route proxy for ADMIN/SYSTEM/Firm/Worker/Customer; security headers; accessible loading, generic error and neutral 404 states. Eight Playwright checks currently pass locally, including axe checks, forged claims, nested paths, POST denial, keyboard, five-theme access invariance, 320/768/1440, and 200%-equivalent zoom. Q02 still needs latest CI and review of empty-state scope; no authenticated success screens exist until P03. |
| P03–P26 | Planned | Follow `docs/phase-0/20-roadmap.md` dependency order; each gate remains mandatory. |

## P01 delivered foundation

- Exact npm lockfile/workspaces; `.npmrc` opts into legacy peer resolution after npm 10.9.8 resolver failure. Plain `npm ci` now succeeds reproducibly from the repo config. Node engine `>=22.18.0 <25`.
- Strict TypeScript / Next.js shell and local/non-operational public page. Health endpoints: liveness and readiness. When DB is required, readiness verifies a configured migration version and fails closed without connection details.
- Zod config validation; `.env.local`/`.env` support for Node CLIs; structured logs with recursive secret-field redaction; pg pool helper.
- Transactional checksum-guarded migration runner, explicit opt-in loopback-only last-migration rollback, initial schema ledger and evidence primitive. Not the final domain schema, RLS, tenant isolation or independent witness.
- Unit tests for config, logger, readiness success/unavailable/schema mismatch; PostgreSQL integration tests cover server version, migration artifacts and checksum drift; Playwright smoke; GitHub Actions with disposable PostgreSQL 17.
- Local/Windows setup guide. No `.bat` launchers yet because authenticated portal entry behavior is pending P02/P03.

## Evidence / test record

| Command / check | Result |
|---|---|
| CI run [48975693412](https://github.com/christianhawidev-ctrl/airline-os/actions/runs/48975693412) | Passed on commit `2ebb6f4`: locked install; setup/config; typecheck/lint/unit; PG17 migrate twice, rollback/reapply, integration; build; Chromium E2E. This is real PostgreSQL evidence for that commit. |
| Local `npm ci --ignore-scripts --no-progress` | Passed; installed 241 locked packages using committed repo npm config. |
| Local `npm run check` | Passed before latest Q01 regression additions: config, typecheck, lint, 8 unit assertions, build, 2 browser E2E. Integration suite was explicitly skipped (no local DB). |
| Latest ready-route unit tests | Passed locally: 3 readiness cases including schema mismatch / connection error redaction; latest CI rerun pending. |
| Latest P02 Playwright | Passed 8/8 locally: skip-link keyboard, reduced-motion/high-contrast preferences, equivalent 200% zoom viewport, automated axe WCAG 2.2 A/AA checks on landing and 404, liveness/readiness, denial on all five protected audience paths including forged claims/nested paths/POST actions, keyboard theme changes and no horizontal overflow at 320/768/1440 across all five display environments. CI run [48976647253](https://github.com/christianhawidev-ctrl/airline-os/actions/runs/48976647253) at commit `b8bffd5` passed 7 E2E scenarios and the full P01 suite. Latest 8-case local suite awaits CI rerun. |
| Latest integration tests | No local DB; tests skipped locally. New checksum drift case requires CI result. |
| Browser E2E | Passed locally with scratch Chromium 133 (`/tmp/chromium`, `/tmp/aos-review/lib`). CI installed its Playwright Chromium and passed on prior commit. |
| `git diff --cached --check` | Passed before prior commit; rerun after new changes. |

P01's Q01 baseline is passed by the recorded CI run. Follow-up regression work is not a claim that those new tests have passed until its CI run completes. Requirement-level statuses remain governed by evidence and the Phase 0 traceability rules.

## Current P02 work and exact remaining tasks

1. Finish the five-theme control with accessible keyboard interaction and persistence, without changing policy or authorization.
2. Ensure all protected routes and arbitrary nested paths deny anonymous and forged client role/tenant claims before exposing any HTML/data; test cache and failure behavior.
3. Run Playwright at 320/768/1440px, theme states and keyboard; assess semantic accessibility and no horizontal overflow. Six environments are public plus five selectable presentations; do not conflate them with production deployment environments.
4. Add preview/test/stage/production environment matrix checks (configuration only); access behavior must remain invariant. No production connections or credentials.
5. Wait for CI with the new P01 checksum/readiness tests, correct failures, and preserve exact evidence. P02 does not implement authentication; auth is P03. No `.bat` launcher should suggest login works before then.
6. Complete P02 Q02 evidence before starting P03.

## Known limitations / blockers

- No authentication, actual portals, tenant data, domain modules, user workflows, or live integrations have been built. Protected entrypoints return generic 401 until a server-verified identity/session service exists.
- Current audit table is not independent witness/immutable security boundary, and no production role or RLS has been installed.
- Embedded PostgreSQL cannot run in sandbox due missing native shared libraries; CI uses disposable PostgreSQL 17. Developers need supported local PostgreSQL until a compatible embedded runtime is verified.
- Npm peer workaround remains in `.npmrc`; investigate and remove when package peer graph is normalized.
- Production environment, legal/regulatory validation, paid services, providers and credentials are not activated.

## Resume

From repository root on the current branch, run `npm ci` then `npm run check`. For this sandbox's browser: `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/tmp/chromium LD_LIBRARY_PATH=/tmp/aos-review/lib npm run test:e2e`. Current work is P02 tasks 1–6 above. Do not run Phase 0 generators or replace its requirements CSV.
