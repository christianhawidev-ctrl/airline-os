# 22 · Zero-budget local development plan and Windows startup

[Review pack](25-review.md) · [Future folders](19-layout.md) · [Dependencies and costs](23-dependencies.md)

## What you can do now

**Nothing needs installing or paying for to review P00. There is no application to start.** This document explains the next phase; do not run project installation, database or server commands yet. The repository root is the folder containing `README.md` and `docs`. In this workspace it is `/home/user/airline-os`. On your computer it is wherever you saved `airline-os`. No passwords, tokens, card details or provider accounts are needed. Do not send credentials in chat.

To review on Windows, open the `airline-os` folder in File Explorer, click the address bar, type `powershell` and press Enter. This opens PowerShell **in the correct folder**. To read the main summary and count requirements by status, use:

```powershell
Get-Content .\README.md -Encoding UTF8
Get-Content .\docs\phase-0\25-review.md -Encoding UTF8
Import-Csv .\docs\phase-0\requirements.csv | Group-Object Status | Select-Object Name,Count
```

In this Arena workspace's Bash shell, equivalent read-only checks are:

```bash
cd /home/user/airline-os
pwd
git status --short --branch
cat docs/phase-0/25-review.md
python3 -c 'import csv,collections; print(collections.Counter(r["Status"] for r in csv.DictReader(open("docs/phase-0/requirements.csv",encoding="utf-8"))))'
```

Or just open the review in the repository viewer. View the CSV with a spreadsheet's **UTF-8, comma-delimited, text** import to keep identifiers intact. Use a Mermaid-capable Markdown viewer for diagrams; each relationship is also readable as text. The source documents are sufficient; no account or extension is required for plain text.

### Optional inventory only

If you want to report which tools are already installed, in the same Windows PowerShell window run:

```powershell
Get-Command git,node,npm,psql,docker -ErrorAction SilentlyContinue | Select-Object Name,Source
```

In Bash from the root:

```bash
for tool in git node npm psql docker; do command -v "$tool" || printf '%s not found on PATH\n' "$tool"; done
```

Missing tools at P00 are **not errors**. A missing command means the tool may not be installed or visible on your command search path. Do not change system settings for this review.

## P01 design (only after explicit approval)

| Need | Free local choice | Purpose and constraint |
|---|---|---|
| Source and editor | Existing Git repository; any plain-text editor | Preserve changes and decisions. Never commit actual `.env` values, private data, database files or generated reports. |
| Runtime | Supported Node.js LTS and bundled npm, strict TypeScript, React and Next.js | Pin compatible supported versions and lockfile at setup. One package manager for beginners; do not assume globally installed CLI tools. |
| Database | Native PostgreSQL with CLI, or optional containerised PostgreSQL via a free compatible engine | Same SQL, grants and RLS as integration tests. Native installation avoids assuming Docker Desktop licensing, WSL or virtualisation. No SQLite/in-memory substitute for isolation. |
| Data access | Drizzle plus reviewed SQL, Zod schemas | Typed queries with explicit grants and constraints. Separate development/test databases and restricted runtime/migrator roles. |
| Tests | Vitest, Playwright, local Chromium, accessibility and DB integration checks | Separate test config and deterministic clock; confirm browser binaries and system requirements before execution. |
| Files | Local directories outside the repository/public web root with private OS permissions | Separate temporary, quarantine, released and test folders. A maintained free scanner if available, otherwise restrict. No user file receives trust from a simulator. |
| Async jobs | PostgreSQL-backed outbox/queue and same-release worker | No subscription to queue/cache services. Test retries and restart recovery locally. |
| External services | Local mailbox and SMS sink, payment/AI/aviation/hosting/device fixtures | No internet delivery or money movement. Use synthetic data with permanent test labels; each scenario includes explicit failure cases. |
| Operations | Local structured logs, health/readiness, PostgreSQL backup/restore to disposable DB | Test recovery before reliance on state. A copy on the same laptop is not independent disaster protection. |

1. Confirm operating system, native PostgreSQL vs container preference, available disk/memory and whether the machine is shared. Verify supported runtime/database versions, install the free missing prerequisites using platform-specific instructions, then pin them in the repository. Choose local-only networking unless a protected preview requires a separate ingress. Use synthetic data only.
2. Add project files in [P01 scope](20-roadmap.md), secret exclusions **before** local configuration, and reproducible lockfile. Define migration, type, test, start and health commands, safe errors, logging and non-production guardrails. Use a fresh database and unique locally generated secrets via private files or OS stores. No production accounts or reused secrets.
3. Create separate local dev and disposable test DB roles, check grants, apply reviewed migrations and run rollback probes. Verify startup, failure on missing config, safe DB error, healthy and degraded responses, real PostgreSQL tests and clean restart. Shut down cleanly. Record **the commands actually tested** in README and developer guide. Do not imply missing scripts already exist.
4. At P02 add routes and working states. At P03 test independent realms and Windows launchers. Later phases add isolated worker, scanner and build profiles. Simulations never constitute live or regulatory verification.

### Proposed P01 command contract — **not available today**

These names are the target for the future developer guide, not instructions to run now. From the repository root, after P01 creates the manifest, lockfile, example environment and documented local databases, the intended sequence is:

```text
npm ci
npm run config:check
npm run db:migrate
npm run typecheck
npm run lint
npm run test:unit
npm run test:integration
npm run build
npm run dev
```

In a second terminal at the root the planned script `npm run health:check` should detect the server and dependency status; `npm run test:e2e` should use the isolated test profile. Migration commands must guard against live connection strings. P01 must publish full verified OS-specific bootstrap commands, account creation and troubleshooting **before** requesting anyone to run them. There is no placeholder database or script in this phase.

### Environment variable contract (names only, not a file)

| Proposed server-side variables | Requirement |
|---|---|
| `APP_ENV`, `APP_ORIGIN`, `PORT`, `ALLOWED_HOSTS`, `LOG_LEVEL` | Explicit dev/test/staging/production, trusted host mapping, no secrets in client-visible settings. Use relative browser API paths. In managed preview bind the application ingress to `0.0.0.0`, permit only the assigned preview host and proxy internal services server-side. Do not expose DB/worker/privileged real systems to public preview. |
| `DATABASE_URL`, `MIGRATION_DATABASE_URL`, `TEST_DATABASE_URL` | Distinct restricted application, migration-only and disposable test access. DB not served to browsers. Never run tests against production or dev records. Later split identity/control/cell/recovery/witness settings by deployment. |
| `SESSION_KEY_REF`, `SECRETS_BACKEND`, `EVIDENCE_KEY_REF` | Server-held references only, realm-specific strong secrets generated locally. Never prefixed for public exposure. Future real keys live in separate custody. |
| `STORAGE_ROOT`, `SCANNER_MODE`, `QUARANTINE_LIMIT_BYTES` | Private path, explicit restricted/unavailable mode and safe maximums; fail closed. |
| `PAYMENT_MODE`, `EMAIL_MODE`, `SMS_MODE`, `AI_MODE`, `AVIATION_MODE`, `DEVICE_MODE`, `HOSTING_MODE` | Simulator only in local/test until authorised activation. Production rejects development credentials, fixtures and simulation; unconfigured optional adapters remain disabled. |

## Windows launchers — required future behaviour

All files below belong at repository root **later**. No launcher can ship before its route works. One server launcher starts the real local stack and remains open; the other six check bounded readiness before opening the configured corresponding origin and route. Use the launcher directory as working directory even when the path includes spaces. Never embed credentials or bypass sign-in.

| Order / exact filename | Intended result |
|---|---|
| 1 · `START_AVIATION_OS_SERVER.bat` | Check prerequisites and safe config, start actual dev server(s), display log and readiness; no duplicate server if already running. |
| 2 · `START_PUBLIC_WEBSITE.bat` | Open `/` on public development origin. |
| 2 · `START_ADMIN.bat` | Open `/admin` on ADMIN development origin. |
| 2 · `START_SYSTEM.bat` | Open `/system` on separate restricted development origin with test authentication, not a backdoor. |
| 2 · `START_FIRM_PORTAL.bat` | Open `/firm` on member origin. |
| 2 · `START_WORKER_PORTAL.bat` | Open `/worker` on member origin. |
| 2 · `START_CUSTOMER_PORTAL.bat` | Open `/customer` on a configured test customer origin. |

After implementation: start PostgreSQL and the server first, wait for readiness, then choose **one** portal. Stop with Ctrl+C in the server terminal using documented shutdown. If startup fails, read the first safe error: missing manifest or batch file means wrong folder or phase; unavailable DB means check service/profile/permissions before migrations; port conflict means identify the existing process or choose the documented alternate and update origin configuration; host rejection means check allowed host, not disable checks; timeout means inspect readiness rather than opening dead routes; denial means verify role and identity, never remove protection. Share only redacted messages. Windows behaviour requires a real Windows test; no launcher exists or was tested in P00.

## Optional document check for maintainers

This is a read-only **Phase 0** check, not project installation or an application test. In the Arena Bash shell with Python 3, paste the complete block below. It reads only the current documentation. It should report `924 IDs, 28 modules, 27 phases, 30 external checks`. If an assertion fails, inspect the identified row or reference before changing the expected baseline. The owner can skip this and use the report instead.

```bash
cd /home/user/airline-os
python3 - <<'PY'
from pathlib import Path
import csv, re
root = Path('docs/phase-0')
with (root / 'requirements.csv').open(encoding='utf-8', newline='') as source:
    rows = list(csv.DictReader(source, strict=True))
ids = {row['ID'] for row in rows}
assert len(ids) == len(rows), 'Duplicate ID'
modules = {f'M{i:02}' for i in range(1, 29)}
phases = {f'P{i:02}' for i in range(27)}
assert {row['Phase'] for row in rows} == phases, 'Phase coverage'
assert {key[:3] for key in ids if re.fullmatch(r'M\d\d-\d\d', key)} == modules, 'Module coverage'
tests = (root / '21-validation.md').read_text(encoding='utf-8')
deps = (root / '23-dependencies.md').read_text(encoding='utf-8')
for row in rows:
    key = row['ID']
    assert (root / row['Design']).is_file() and row['Acceptance check'], key
    assert 'Q' + row['Phase'][1:] in row['Tests'].split(), key
    for code in row['Tests'].split():
        assert f'| {code} |' in tests, (key, code)
    for code in row['External'].split():
        assert f'| {code} ' in deps and 'LIVE-' + code[1:] in ids, (key, code)
live = sum(key.startswith('LIVE-') for key in ids)
print(f'{len(ids)} IDs, {len(modules)} modules, {len(phases)} phases, {live} external checks')
PY
```
