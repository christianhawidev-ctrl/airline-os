# Local development (P01–P03 foundations)

Status: P01/Q01 and P02/Q02 are passed; P03 identity implementation is in progress. This guide is not a production deployment guide. Do not use real tenant, passenger, payment, aviation or production credentials in local development.

## Prerequisites

- Node.js 22 LTS, supported range `>=22.18.0 <25`.
- npm 10 or later.
- PostgreSQL 17+ for database migration/integration work. A compatible local installation or verified local runtime is still required; the optional embedded PostgreSQL package currently fails to load in the development sandbox because required shared libraries are missing.
- Git and a terminal. Windows users: PowerShell or Windows Terminal; commands below work from the repository root.

## Install and run the current shell

```powershell
npm ci
Copy-Item .env.example .env.local
npm run setup:check
npm run config:check
npm run dev
```

The repository `.npmrc` enables npm's legacy peer resolution to work around an npm 10.9.8 peer-set resolver failure; `npm ci` is reproducible with the committed lockfile and repo config. Revisit this compatibility setting when dependency peer constraints are normalized. The app binds to `0.0.0.0` on port 3000 by default. Open `http://localhost:3000`. This is a development shell, not a finished portal; it prominently identifies itself as local/non-operational.

## PostgreSQL and migrations

Install PostgreSQL 17+ locally using the official PostgreSQL installer for Windows or a trusted OS package manager. Keep the server bound to loopback for local development. Create a local database and a dedicated migration owner, then set `DATABASE_URL` in `.env.local` (never check that file into Git). Example format only:

```text
postgresql://aviation_migrator:LOCAL_ONLY_PASSWORD@127.0.0.1:5432/aviation_os
```

Set `DATABASE_REQUIRED=true`, `DATABASE_SCHEMA_VERSION=0002_identity`, and a valid local `DATABASE_URL`, then run:

```powershell
npm run db:migrate
npm run health:check
```

Migration execution is checksum guarded and transactional. Do not edit an applied migration; add a new version. The intentionally destructive local-only reversal is opt-in, only accepts loopback DB URLs, and only reverses the latest migration:

```powershell
$env:ALLOW_MIGRATION_ROLLBACK = 'true'
npm run db:rollback:local -- 0002_identity
Remove-Item Env:ALLOW_MIGRATION_ROLLBACK
npm run db:migrate
```

Never run rollback against shared or production data. CI tests up/idempotence/down/reapply against an ephemeral PostgreSQL service; the database role/grant model and full tenant schema remain outstanding. Do not use this foundation migration as evidence that tenant RLS or the final domain model exists.

## P03 identity development keys

The P03 identity primitives require two independent 32-byte local keys for encrypted contacts and keyed lookup digests. Generate them separately in PowerShell; keep their values only in ignored `.env.local` and never reuse a production key:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
```

Set the first output as `CONTACT_ENCRYPTION_KEY` and generate a second value for `CONTACT_LOOKUP_KEY`. Loss or rotation requires a planned re-encryption/lookup migration; do not rotate casually.

### Optional local registration simulation

Registration/contact-verification and password login/logout APIs remain disabled unless explicitly configured. For an isolated local database, set `IDENTITY_PUBLIC_REGISTRATION_ENABLED=true` and/or `IDENTITY_AUTH_ENABLED=true` alongside `DATABASE_REQUIRED=true`, `DATABASE_URL`, and both keys, then apply the migration. Only applicant and customer registration/verification are accepted. Both endpoints validate strict JSON shapes and use generic responses. The registration endpoint does not send email or SMS; delivery is explicitly simulated. Use the token from the local inbox with `POST /api/v1/identity/verify-contact` to exercise contact proof; never expose the inbox via the web app.

Run `npm run identity:inbox` to inspect/decrypt the last ten simulated challenge messages from the local encrypted database outbox. This is a sensitive developer-only CLI, disabled in production; never expose it through a web route or use real customer data. The local login/logout endpoints exercise opaque audience-specific host-only cookies and CSRF-protected logout; protected pages still ignore these cookies and deny access until session-validation middleware passes its own tests. There is no live delivery adapter, MFA/recovery, or complete signup UI. Production registration/authentication remain unavailable pending the remaining components and independent security gates.

## Quality checks

```powershell
npm run config:check
npm run typecheck
npm run lint
npm run test:unit
npm run build
```

The migration and e2e suites depend on a verified local database and Playwright browser setup; they are not represented as passing by the commands above. P01/Q01 evidence is recorded in `docs/engineering/implementation-tracker.md`; P03 is still incomplete.

## Troubleshooting

- `Invalid configuration`: inspect `.env.local`; `DATABASE_REQUIRED=true` requires a syntactically valid `DATABASE_URL`.
- Port in use: set `PORT=3001` in the local environment.
- Readiness is 503 with database required: check local PostgreSQL service state, database name and local login; response intentionally avoids exposing connection details.
- Native embedded PostgreSQL fails to load a shared library: use a separately installed supported local PostgreSQL for now. Do not copy production credentials into local config.
- npm peer resolution: repo `.npmrc` enables legacy peer resolution; `npm ci` works with the checked-in lockfile. The compatibility flag remains under review.

Separate `.bat` portal launchers remain deferred until P03 provides working authentication and portal flows; launchers must not suggest a protected portal is usable before then.
