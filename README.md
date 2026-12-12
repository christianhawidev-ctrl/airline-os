# Aviation OS

Aviation OS is being implemented from the complete Phase 0 specification in `docs/phase-0/`. That specification remains the scope baseline; its designs are not evidence that product capabilities work.

## Current state

- The active phase/evidence tracker is [`docs/engineering/implementation-tracker.md`](docs/engineering/implementation-tracker.md); row-level current status is [`docs/engineering/requirements-status.csv`](docs/engineering/requirements-status.csv). The original Phase 0 register remains unchanged.
- Current phase: P03 identity and authentication, **in development**. P01/Q01 and P02/Q02 have passing gates recorded in the tracker. P03 is not passed. No production readiness or operational aviation capability is claimed.
- The Phase 0 baseline comprises 924 requirements, 28 module contracts and the original 27-phase roadmap. Do not overwrite its requirements CSV or design records; add implementation evidence to the engineering tracker and preserve requirement IDs.
- Safety boundary: this platform coordinates information and evidence. It does not control aircraft, issue ATC instructions, approve airworthiness, or replace approved operational systems and human authority.

## Local development

Requires Node.js `>=22.18.0 <25`, npm and (for database checks) a local PostgreSQL 17+ service. Follow [`docs/guides/local-development.md`](docs/guides/local-development.md). No production credentials or real aviation/customer data should be used locally.

```sh
npm ci
npm run setup:check
npm run config:check
npm run dev
```

The current public landing screen identifies its local, non-operational status. Health endpoints are `/api/v1/health/live` and `/api/v1/health/ready`. The readiness endpoint checks PostgreSQL only when `DATABASE_REQUIRED=true`.

## Phase 0 source of truth

Start with the [Phase 0 review pack](docs/phase-0/25-review.md), [product requirements](docs/phase-0/01-product.md), [28 module contracts](docs/phase-0/09-modules.md), [requirements register](docs/phase-0/requirements.csv), [roadmap](docs/phase-0/20-roadmap.md), [quality gates](docs/phase-0/21-validation.md), and [dependencies and risks](docs/phase-0/23-dependencies.md) / [`24-risks.md`](docs/phase-0/24-risks.md). Phase 0 files are preserved and are not implementation status.
