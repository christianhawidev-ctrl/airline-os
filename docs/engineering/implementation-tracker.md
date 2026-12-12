# Aviation OS implementation tracker

Updated: 2026-12-12 (UTC). Branch: `arena/cd3b304e-airline-os`.

## Scope and source baseline

The Phase 0 source of truth is preserved under `docs/phase-0/` and has not been rewritten. Repository check: 924 requirement rows (925 CSV lines including header), 28 module specifications and 376 logical entity definitions. The independent requirement mirror checker `python3 scripts/check-requirements.py` is now part of CI. [`requirements-status.csv`](requirements-status.csv) is the separate execution register: it preserves all Phase 0 fields and adds an execution status, evidence pointer and notes for every stable requirement ID. Its current controlled statuses are Planned, Designed, Implemented, Tested, Verified and Blocked. Broad/partial capabilities are not marked tested; no row is marked `Verified` without independent evidence/review. Designs are not implementation evidence. No production readiness, aviation operational authority, certification, or live external-provider acceptance is claimed.

## Phase progression

| Phase | Status | Evidence / remaining gate |
|---|---|---|
| P00 | Design baseline; owner execution directive received | Q00 structural checks recorded in Phase 0 handoff. |
| P01 | Q01 passed | GitHub Actions run `48976158462` at commit `41befa71e99b35cb204c97790a52b4076a5d8c3d` passed clean install, invalid-config checks, typecheck/lint/unit, PostgreSQL 17 migration up/idempotence/down/reapply, DB integration including checksum drift, build and E2E using required database readiness. Local PG binary remains incompatible with sandbox; CI provided real disposable PostgreSQL. |
| P02 | Q02 passed | Eight Playwright checks passed locally and in CI run [48976895204](https://github.com/christianhawidev-ctrl/airline-os/actions/runs/48976895204) at `d997dd9`: public foundation, no axe WCAG 2.2 A/AA findings for landing/404, keyboard/skip link, high contrast/reduced motion, 200%-equivalent viewport, responsive widths, five presentation themes with identical denial, forged identity/tenant claims rejected on protected paths/POST. No empty business-data state is applicable yet because no data listing is implemented; verify when first data page is added. |
| P03 | In development | Identity migration defines isolated realms, credentials, encrypted contact fields/key versions, challenge digests, audience-bound sessions, factors, recovery codes, identity events and a persisted rate-limit counter. `packages/identity` has Argon2id/password/contact primitives and a first public registration/contact-verification service with per-realm/address advisory locking, a bounded hourly attempt counter, generic responses, and transactionally consumed audience/purpose/expiry-bound challenge tokens. CI run [48980954901](https://github.com/christianhawidev-ctrl/airline-os/actions/runs/48980954901) at `ab6ffe3` passed clean install, configuration, typecheck/lint, unit tests, migration up/idempotence/down/reapply, six PostgreSQL integration tests including pending-contact login denial, verification, successful rate-limited login, session persistence/revocation and replay denial, build and E2E tests. The registration integration test exposed and verified correction of an attempt-count result alias bug. Locally, DB suite remains skipped because no runnable PostgreSQL is available. A persisted encrypted delivery outbox and explicitly labelled, in-memory local delivery simulator exist. Fail-closed, opt-in development registration and contact-verification API routes validate strict input and use the local simulator only; they are not available in production. A local inbox CLI reads/decrypts the encrypted outbox for developer testing. Registration/verification APIs, inbox CLI and initial boundaries passed CI run [48980643219](https://github.com/christianhawidev-ctrl/airline-os/actions/runs/48980643219) at `65fea96`. Latest local includes login/logout routes: 21 unit and 9 E2E passed; the new session-cookie/logout-CSRF endpoints are pending CI validation. Password authentication, session creation and server-side revocation exist as services with PostgreSQL tests; login/logout HTTP endpoints now issue audience-specific HttpOnly session and CSRF cookies and require same-origin double-submit proof for logout. The latest routes passed CI run [48981316909](https://github.com/christianhawidev-ctrl/airline-os/actions/runs/48981316909) at `9e92866`. Session-validation middleware is not wired, protected routes still deny all, and cookies/routes are disabled in production. No dispatcher/retry worker, live delivery adapter, IP-level abuse control or user-facing signup/verification UI exists. MFA, recovery and full security matrix remain; Q03 is unpassed. |
| P04–P26 | Planned | Follow `docs/phase-0/20-roadmap.md` dependency order; each gate remains mandatory. |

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
| Latest P02 Playwright | Passed 8/8 locally: skip-link keyboard, reduced-motion/high-contrast preferences, equivalent 200% zoom viewport, automated axe WCAG 2.2 A/AA checks on landing and 404, liveness/readiness, denial on all five protected audience paths including forged claims/nested paths/POST actions, keyboard theme changes and no horizontal overflow at 320/768/1440 across all five display environments. CI run [48976895204](https://github.com/christianhawidev-ctrl/airline-os/actions/runs/48976895204) at commit `d997dd9` passed 8 E2E scenarios and the full P01 suite. |
| Latest P03 checks | Local: 21 unit tests, typecheck, lint, build and 9 E2E pass; six DB integration cases skip locally (no runnable PostgreSQL). CI run [48981316909](https://github.com/christianhawidev-ctrl/airline-os/actions/runs/48981316909) at `9e92866` passed all quality steps including 21 unit tests, six PostgreSQL tests and nine E2E checks. Coverage includes login/logout disabled-by-default behavior, route boundary validation, service-level password authentication and session persistence/revocation. No end-to-end identity browser journey exists. |
| Latest integration tests | No local DB; tests skipped locally. New checksum drift case requires CI result. |
| Browser E2E | Passed locally with scratch Chromium 133 (`/tmp/chromium`, `/tmp/aos-review/lib`). CI installed its Playwright Chromium and passed on prior commit. |
| `git diff --cached --check` | Passed before prior commit; rerun after new changes. |

P01's Q01 baseline is passed by the recorded CI run. Follow-up regression work is not a claim that those new tests have passed until its CI run completes. Requirement-level statuses remain governed by evidence and the Phase 0 traceability rules.

## P02 evidence and scope boundary

Q02 passed for the implemented P02 surface. The root public foundation has no business data views, so a business “empty result” state is not applicable until domain read screens exist. Authenticated protected route success and login are not P02 capabilities; P03 must provide them before route guards change from deny-all. Keep this distinction explicit in every demo.

## Current P03 work and exact remaining tasks

1. Review the actual PostgreSQL `0002_identity` schema against Phase 0 A-auth definitions; schema now enforces composite principal/realm bindings so the same email can have separate worker/customer credentials without identity linking. Integration test covers same lookup digest across those realms and rejects cross-realm contact binding. Workflow reverses latest migration `0002_identity`. CI run `48977622153` initially failed at `npm ci` because `@aviation/identity` had been added without regenerating the lock. The lockfile was regenerated; corrected CI run [48977751635](https://github.com/christianhawidev-ctrl/airline-os/actions/runs/48977751635) passed clean install, both migrations, rollback/reapply, four real PostgreSQL integration cases (including realm separation and cross-realm rejection), build and eight E2E cases.
2. First service slice is implemented/tested in `packages/identity/src/service.ts`: public realms exclude admin/system, contact is realm-separated and encrypted, persistent hourly rate-limit and generic response apply, challenge tokens bind purpose/audience/expiry and consume transactionally once. The encrypted transactional outbox and explicitly labelled development-only local simulator are implemented; the opt-in API has strict request-schema tests and remains unavailable in production. Still required: dispatcher/retry worker, failure/poison-message handling and audit coverage, trusted IP-level abuse throttling, production-approved delivery adapter, end-to-end signup/verification UI, and browser journey; do not claim user-visible signup yet.
3. Unit coverage for Argon2id, normalized contact HMAC/AES-GCM, tamper rejection, challenge handling, local delivery and strict login/logout route boundaries is in place; CI covers password login and server-side session revocation. The new opt-in local login/logout routes issue opaque audience-specific HttpOnly cookies and require same-origin double-submit CSRF on logout; they remain disabled in production and not wired to portal authorization. Still implement server-side session validation/epoch checks, rotation/idle refresh, MFA (WebAuthn preferred; TOTP only with encrypted seed/replay controls), one-use recovery codes, and their security/regression tests.
4. Continue PostgreSQL integration/security cases for expired challenges, rate-limit exhaustion/reset, concurrent session revocation, cookie/session epoch invalidation and cross-audience session rejection; add browser signup/login/recovery journeys only after contracts and server authorization pass.
5. Keep every protected portal denying access until the verified identity/session service is wired server-side. Then complete Q03 realm/replay/expiry/recovery/session matrix before P04.
6. Do not claim P02/03 as fully verified by schema build or screens; retain live auth and separate ADMIN/SYSTEM identity as independent subsequent work.

## Known limitations / blockers

- No authentication, actual portals, tenant data, domain modules, user workflows, or live integrations have been built. Protected entrypoints return generic 401 until a server-verified identity/session service exists.
- Current audit table is not independent witness/immutable security boundary, and no production role or RLS has been installed.
- Embedded PostgreSQL cannot run in sandbox due missing native shared libraries; CI uses disposable PostgreSQL 17. Developers need supported local PostgreSQL until a compatible embedded runtime is verified.
- Npm peer workaround remains in `.npmrc`; investigate and remove when package peer graph is normalized.
- Production environment, legal/regulatory validation, paid services, providers and credentials are not activated.

## Resume

From repository root on the current branch, run `npm ci` then `npm run check`. For this sandbox's browser: `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/tmp/chromium LD_LIBRARY_PATH=/tmp/aos-review/lib npm run test:e2e`. P03 remains active: finish durable delivery/outbox and transport simulator, then HTTP routes, login/session security, MFA/recovery, and the entire Q03 integration/security matrix before P04. Keep protected routes deny-all until the complete server-side session boundary exists. Do not run Phase 0 generators or replace its requirements CSV.
