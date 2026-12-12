# Local development (P01 foundation)

Status: foundation is in progress; this guide is not a production deployment guide. Do not use real tenant, passenger, payment, aviation or production credentials in local development.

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

Set `DATABASE_REQUIRED=true`, `DATABASE_SCHEMA_VERSION=0001_foundation`, and a valid local `DATABASE_URL`, then run:

```powershell
npm run db:migrate
npm run health:check
```

Migration execution is checksum guarded and transactional. Do not edit an applied migration; add a new version. The intentionally destructive local-only reversal is opt-in, only accepts loopback DB URLs, and only reverses the latest migration:

```powershell
$env:ALLOW_MIGRATION_ROLLBACK = 'true'
npm run db:rollback:local -- 0001_foundation
Remove-Item Env:ALLOW_MIGRATION_ROLLBACK
npm run db:migrate
```

Never run rollback against shared or production data. CI tests up/idempotence/down/reapply against an ephemeral PostgreSQL service; the database role/grant model and full tenant schema remain outstanding. Do not use this foundation migration as evidence that tenant RLS or the final domain model exists.

## Quality checks

```powershell
npm run config:check
npm run typecheck
npm run lint
npm run test:unit
npm run build
```

The migration and e2e suites depend on a verified local database and Playwright browser setup; they are not represented as passing by the commands above. No P01 completion claim until Q01 evidence is recorded in `docs/engineering/implementation-tracker.md`.

## Troubleshooting

- `Invalid configuration`: inspect `.env.local`; `DATABASE_REQUIRED=true` requires a syntactically valid `DATABASE_URL`.
- Port in use: set `PORT=3001` in the local environment.
- Readiness is 503 with database required: check local PostgreSQL service state, database name and local login; response intentionally avoids exposing connection details.
- Native embedded PostgreSQL fails to load a shared library: use a separately installed supported local PostgreSQL for now. Do not copy production credentials into local config.
- npm peer resolution: use the documented temporary `npm ci --legacy-peer-deps`; investigation remains open.

Separate `.bat` portal launchers are intentionally deferred until P02 creates and verifies the audience route contracts; no launcher should open a nonexistent or unprotected route.
