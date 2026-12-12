# 19 · Proposed development folder structure

[Review pack](25-review.md) · [Architecture](03-system.md) · [What exists and how to start](22-local.md)

**Blueprint, not a list of files already installed.** P00 adds only documentation. Introduce each directory with its owning capability, working tests and documentation, not empty scaffolding or a standalone service per module. Paths below are relative to the repository root. A workspace is a folder managed together by one package manager, not a customer tenant.

## Repository plan

```text
airline-os/
├── README.md                         beginner entry and current progress
├── docs/
│   ├── phase-0/                     review baseline, register and data dictionary
│   ├── decisions/                   dated decisions, alternatives and consequences
│   ├── product/                     evolving module, portal, workflow and UX contracts
│   ├── engineering/                 developer, schema, migration and local setup guides
│   ├── contracts/                   generated API, event and adapter references
│   ├── governance/                  AI, hardware, upload, security and commercial policies
│   ├── guides/                      applicant, firm, worker, customer, ADMIN and SYSTEM
│   ├── runbooks/                    deployment, backup, restoration and incident procedures
│   └── releases/                    changes, limitations, test and acceptance references
├── package.json                     pinned workspaces and reproducible commands
├── package-lock.json                dependency lock for npm ci
├── tsconfig.base.json               strict TypeScript across applications and packages
├── eslint.config.mjs                import, quality and policy boundaries
├── .env.example                     variable names and harmless defaults only
├── .gitignore                       local state, secrets, build output, data and test artefacts
├── apps/
│   ├── web/src/app/                 Next.js application entry, thin server routes
│   │   ├── (public)/                home, about, solutions, modules, pricing and forms
│   │   ├── (applicant)/             application, registration and member sign-in
│   │   ├── firm/                    verified workspace layout and permitted modules
│   │   ├── worker/                  selected membership and personal work
│   │   ├── customer/                host-bound separate customer session and services
│   │   └── api/v1/                  public, member and customer route adapters
│   ├── control/src/app/             ADMIN origin, /admin and operator-only API
│   ├── recovery/src/app/            separate SYSTEM origin, /system and broker client
│   ├── worker/src/                  job runner, delivery, schedules and reconciliation
│   ├── content-runner/src/          isolated scanners, conversion and safe previews
│   └── build-runner/src/            isolated Studio builds, exports and signing requests
├── packages/
│   ├── config/                      typed server/private vs permitted public config
│   ├── design-system/               tokens, environments, components, forms, chart tables
│   ├── localisation/               messages, formats, units and time-zone handling
│   ├── contracts/                   Zod boundaries, OpenAPI, event schemas and errors
│   ├── kernel/                      IDs, clocks, exact money, units, result types
│   ├── identity/                    realm-specific authentication, sessions and challenges
│   ├── authorisation/               context, capabilities, grants and decisions
│   ├── tenancy/                     directory routing, cell binding, consent and exchange
│   ├── workflow/                    versioned tasks, approvals and timers
│   ├── evidence/                    audit appender, checkpoint and witness ports
│   ├── storage/                     object broker and local/approved backends
│   ├── uploads/                     intake, quota, quarantine and release policy
│   ├── events/                      outbox, inbox, delivery, leases and idempotency
│   ├── persistence/                 typed DB setup and scoped transaction helpers
│   ├── observability/               logging, probes, metrics, redaction and alerts
│   ├── modules/                     28 owners listed below
│   ├── providers/                   contracts, authorised adapters and labelled simulators
│   ├── device-trust/                installation identity and observation gateways
│   ├── studio/                      tree schema, renderer, editing, review and deployment
│   ├── export/                      connected, independent and native generators
│   ├── platform-commerce/           plans, entitlements, rating, billing and settlement
│   ├── platform-control/            onboarding reviews, staff, support and operations
│   ├── emergency-control/           minimal guardian logic and signed commands
│   └── test-support/                synthetic factories, fake clocks, fixtures and fault ports
├── database/
│   ├── identity/                    realm-specific auth migrations and grants
│   ├── control/                     control directory, ADMIN and billing
│   ├── cell/                        scoped tenant tables, policies and indexes
│   ├── recovery/                    independent guardian and recovery state
│   ├── witness/                     independent retention and verification metadata
│   └── fixtures/                    explicitly synthetic, never live seeds
├── tests/
│   ├── integration/                 real PostgreSQL, API, storage and workers
│   ├── contracts/                   adapters, schema compatibility and simulations
│   ├── boundaries/                  tenant, permissions, imports, secrets and safety
│   ├── e2e/                         Playwright portal and multi-module journeys
│   ├── accessibility/               keyboard, assistive and automated checks
│   ├── resilience/                  migration, replay, offline, failure and restore drills
│   └── performance/                 profiles, load, query plans and reports
├── infrastructure/
│   ├── local/                       optional Compose, local routing and service profiles
│   ├── environments/                reviewed staging, regional, private and hybrid templates
│   ├── monitoring/                  dashboards, alert rules and service ownership
│   └── recovery/                    backup policies, restore automation and drills
├── scripts/                         validation, launch, migration and evidence utilities
├── .github/workflows/               least-privilege CI, security and gated delivery
└── START_*.bat                       seven Windows entry points, only when routes exist
```

The web app initially serves one application runtime. Independent origins/executables for recovery, control, untrusted parsing and build work enforce trust boundaries, not service proliferation. The worker **process** is different from the `/worker` **human portal**. No runtime mounts the repository as public storage.

## Domain ownership under `packages/modules/`

| ID / folder | ID / folder | ID / folder | ID / folder |
|---|---|---|---|
| M01 `organisation` | M08 `reservations` | M15 `suppliers` | M22 `contracts` |
| M02 `flights` | M09 `departures` | M16 `safety` | M23 `incidents` |
| M03 `airports` | M10 `baggage` | M17 `security-cases` | M24 `training` |
| M04 `aircraft` | M11 `cargo` | M18 `compliance` | M25 `crm` |
| M05 `maintenance` | M12 `ground` | M19 `aerodata` | M26 `reporting` |
| M06 `workforce` | M13 `firm-finance` | M20 `communication` | M27 `intelligence` |
| M07 `customers` | M14 `procurement` | M21 `documents` | M28 `integration-network` |

Each module has a documented public `index.ts` surface, `domain/` (entities, value objects and invariants), `application/` (use cases, decision obligations and transaction orchestration), `ports/` (required contracts), `infrastructure/` (scoped repositories and event consumers), `contracts/` (DTOs, events, capabilities), nearby `*.test.ts` and an owner README. Pages and UI components stay with the consuming app. Shared building blocks do not import domain modules. Infrastructure implements ports, the entry point wires dependencies. Cross-module calls use public application interfaces or contracts. No cycles through provider SDKs or convenience re-exports. Recovery deployment imports only explicitly reviewed low-level primitives, never tenant modules or ADMIN sessions.

Each database area owns ordered forward migrations, explicit reversibility/forward-repair notes, policies, grants, rollback probes and test data declarations. Modules own schema changes semantically; one migration order per store avoids conflicting histories. Build artefacts, databases, browser traces, raw evidence, provider SDK caches, credentials and local storage stay outside version control. Store redacted test summaries and immutable evidence references instead.

## Developer and documentation contract

Strict TypeScript without `any` or suppression shortcuts. Narrow unknown input via Zod and discriminated unions. Server-only imports for credentials, DB and policy. Small cohesive files (about 200 lines where practical), explicit dependency direction, reusable accessible components, no raw database calls or pricing/authority logic in UI. Central safe error and correlation handling. Prefer a documented exception over duplication or fake abstraction.

A change links requirement IDs, scope, rationale, approval and test IDs; updates migrations/rollback, public contract, user and operator guides, threat/risk review, dependency register, release notes and known limitations where affected. Prevent schema/API docs drift by generating references from validated contracts and reviewing changes. Preserve historical evidence on supersession. Do not include privileged recovery secrets or sensitive operational details in public documentation. [Local setup and launchers](22-local.md) defines future commands; do not create packages during review.
