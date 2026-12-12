# Aviation OS implementation tracker

Updated: 2026-12-12 (UTC). Branch: `arena/cd3b304e-airline-os`.

## Scope and source baseline

The Phase 0 source of truth is preserved under `docs/phase-0/`; it has not been rewritten. Repository checks confirmed 924 requirement rows (925 CSV lines including header), 28 module specifications and 376 logical entity definitions. Phase 0 designs are not evidence of implementation. Keep original requirement IDs and record evidence in this implementation register; no requirement is declared `Verified` without reviewable tests/evidence. No production readiness, aviation operational authority, certification, or live external-provider acceptance is claimed.

## Phase progression

| Phase | Status | Evidence / remaining gate |
|---|---|---|
| P00 | Design baseline and owner execution directive recorded | Q00 design checks were reported in the Phase 0 handoff; the current directive authorises implementation. |
| P01 | In development | Workspace, application shell, config, logger, health, migration framework, initial SQL, tests and CI workflow exist. Local checks pass, but Q01 still requires an actual PostgreSQL run of migration/up/idempotence/down/reapply, database integration, and CI completion. |
| P02–P26 | Planned | Preserve dependency ordering and gates in `docs/phase-0/20-roadmap.md`; do not claim completion ahead of evidence. |

## Current P01 implementation inventory

- npm workspaces with checked-in lockfile; `.npmrc` sets `legacy-peer-deps=true` because npm 10.9.8's ordinary peer-set resolver crashed while generating the original lock. A fresh `npm ci --ignore-scripts` succeeded with this repo config. It is a dependency-resolution compatibility setting, not a production runtime requirement.
- Strict TypeScript, Next.js app, public page marked local/non-operational, live and DB-aware readiness routes.
- Zod environment validation, structured JSON logger with recursive secret-field redaction, PostgreSQL pool utility.
- Transactional checksum-guarded migrations, opt-in local-only rollback limited to the latest applied migration, initial evidence table. This is not the final 376-entity schema, tenant/RLS model, or independent evidence service.
- Unit tests for config, redaction and readiness reachable/unavailable responses; DB integration tests for version/migration artifacts; Playwright page and liveness smoke tests.
- GitHub Actions quality workflow with PostgreSQL service, install, static checks, migration idempotence/down/reapply, integration tests, production build and Chromium E2E.
- Beginner Windows/local guide: `docs/guides/local-development.md`.

## Test record for this execution

| Command / check | Result |
|---|---|
| `npm ci --ignore-scripts --no-progress` | Passed after setting `legacy-peer-deps=true` in `.npmrc`; 241 packages installed from lock. |
| `npm run typecheck` | Passed. |
| `npm run lint` | Passed. |
| `npm run test:unit` | Passed: 3 files, 8 assertions, including readiness DB success/error redaction. |
| `npm run build` | Passed in the latest full `npm run check`. |
| `npm run test:integration` (no DATABASE_URL) | Harness passes but both DB tests are skipped. No database verification inferred. |
| `npm run test:e2e` | Passed 2/2 using local `/tmp` Chromium 133 and its runtime libraries. The normal Playwright browser download was unavailable in the prior sandbox; CI installs its pinned Chromium. |
| `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/tmp/chromium LD_LIBRARY_PATH=/tmp/aos-review/lib npm run check` | Full local check command passed: config, typecheck, lint, 8 unit assertions, build and 2 browser E2E tests. Integration suite executed with 2 database cases skipped because no local DB is available. |
| `npm run setup:check`, `npm run config:check` | Passed in prior session. |
| Local health HTTP smoke | Passed earlier: live/ready 200 in local mode. |
| PostgreSQL migration up/idempotence/down/reapply | Implemented in scripts/CI workflow but **not yet locally executed** because bundled Postgres cannot load required ICU/libpq shared libraries and no system DB exists. Wait for CI evidence. |
| `git diff --check` | Passed previously; rerun before commit. |

A CI workflow existing in source is not a passing CI result. Capture the real PR check state and fix failures before claiming Q01 completion.

## Known risks / blockers

1. The current sandbox has no runnable PostgreSQL 17+ installation; included embedded native binary depends on absent libraries. GitHub Actions provides a disposable Postgres 17 service for repeatable CI. Developer docs retain a separate locally installed PostgreSQL path.
2. `.npmrc` enables legacy peer resolution to avoid a reproducible npm arborist failure. The lock is deterministic and clean `npm ci` succeeded using repo config, but review/remove this compatibility flag if dependency peer constraints are normalized.
3. A local rollback is intentionally denied unless explicitly opted in and loopback-hosted, and only the latest migration is reversible. Never run it against shared or production data.
4. The initial audit-event table is not yet backed by an independent witness, immutable privileged database role, tenant isolation, or RLS. No protected tenant operations are implemented.
5. CI outcome is pending; no P01 exit/Q01 pass yet.

## Exact next tasks

1. Rerun `npm run build`, setup/config checks, unit tests, E2E with the local Chromium path, and `git diff --check` after the migration/CI changes.
2. Commit the previously untracked Phase 0 baseline documents without modifying their contents; they are now staged alongside the implementation.
3. Push this update to the current branch and wait for the Actions/PR check. Correct any workflow or migration defects.
4. If CI passes migration up/idempotence/down/reapply and all Q01 checks, record its run URL, commit, environment and results here, then transition to P02. If CI cannot run, keep P01 in progress and resume the external/local DB blocker.
5. Continue through later phases in roadmap order only after each gate; carry forward evidence and update this tracker each session.

## Resume

On the current branch from repository root: `npm ci`, then `npm run check`. For the current environment's Chromium only: `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/tmp/chromium LD_LIBRARY_PATH=/tmp/aos-review/lib npm run test:e2e`. Start with task 1 above. Do not run Phase 0 generators or rewrite `docs/phase-0/requirements.csv`.
