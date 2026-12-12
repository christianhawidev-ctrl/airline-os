# 20 · Phase plan and progress register

[Review pack](25-review.md) · [Requirements register](02-traceability.md) · [Quality gates](21-validation.md) · [Open decisions](24-risks.md)

**Current position: P00 design submitted for review. P01 is not authorised. No implementation phase has started.** No delivery date, team size or production budget is assumed. Work in dependency order. Every phase below requires its predecessor's passed **local** gate and the named inputs. Each Q number is a concrete suite in the acceptance plan, not a test result. Do not move past a failed gate. Keep evidence, documentation, risks and requirement states current at every handoff.

### How progression works

A phase is a bounded set of work, not a claim that every connected service is already operational. Establish a reviewed contract for any later dependency, exercise it against labelled local fixtures, record the deferred cross-module/live check by ID, and rerun when the real dependency is introduced. A missing mandatory local safeguard is a failure, **not** a reason to defer. External activation is a separately tracked gate: continue unrelated local work only after all applicable local checks pass; never enable a blocked capability or declare its release gate passed. Reopen dependent gates on regression.

## Foundations and trust

| Phase · progress | Required input → implementation and outcome | Exit evidence / accountable review |
|---|---|---|
| P00 Product discovery and complete architecture · **Review pending** | Master scope and repository inspection → deliver 25 design items, traceability, decisions and open risks. No app. | Q00 document checks, owner review and explicit P01 approval. Product owner. |
| P01 Development environment and project foundation · Not started | Approved P00 and local choices → strict TS, Next.js server/client boundary, PostgreSQL, typed migrations/rollback, configuration validation, Vitest/Playwright infrastructure, CI checks, logging and health. | Q01 clean setup, negative configuration, database and failure evidence. Engineering. |
| P02 Design system and portal foundations · Not started | Stable routing and errors → accessible tokens, environments, public foundation and six actual routes with fail-closed audience-specific layouts. | Q02 responsive, keyboard and direct route tests; no private data before auth. Design and security. |
| P03 Authentication and identity · Not started | Audience map and real DB → registration, verification, login/logout, recovery, MFA, sessions, identity records, isolated privileged enrolment and initial evidence. | Q03 realm, replay, expiry, recovery and revocation matrix. Identity/security. |
| P04 Organisation and tenant management · Not started | Verified identities and basic approval/evidence → applicant, independent reviewer, isolated proof intake or fail closed, organisation lifecycle, owner, branches, departments, settings, branding, directory and forced RLS. | Q04 two tenants, provisioning retry, application vault and legal control tests. Data/security. |
| P05 Roles, permissions and workforce · Not started | Active scoped organisations → invitations, workers, role/resource and temporary grants, approvals, transfers, access review, account actions, suspension, reinstatement, revocation and audit. | Q05 multi-membership tests, conflict and preserved-history evidence. Workforce owner. |
| P06 Core enterprise infrastructure · Not started | Policy and workflow primitives → full upload gateway, records, tasks, approvals, audit, search, communication, notifications, authorised exchange and safe offline draft foundations. | Q06 quarantine, recall, workflow, search and collaboration checks; rerun onboarding with gateway. Records/security. |

## Business and operational domains

| Phase · progress | Required input → implementation and outcome | Exit evidence / accountable review |
|---|---|---|
| P07 Aircraft, airport and organisation foundations · Not started | Verified profiles, permitted records → airport/aircraft registries, facilities, providers, equipment, assets, operational history and availability. | Q07 concurrent reservations, provenance and lifecycle tests. Asset owners. |
| P08 Aviation operations · Not started | Registries and workforce; bounded journey, qualification and provider ports → flight, airport, aircraft, maintenance, crew, ground, departure, baggage and cargo coordination. | Q08 integrated disruption, eligibility, custody, outage and safety scenarios. Qualified aviation reviewers. |
| P09 Commercial and customer services · Not started | Operations, customer realm and authorised ports → passenger, booking, ticketing, cases, CRM and all seven customer experiences, local payment and status contracts. | Q09 end-to-end account separation and service journeys. Rerun departure and baggage against M07/M08. Customer owner. |
| P10 Finance and commercial management · Not started | Service facts and independent approvers → business finance, procurement, suppliers, inventory, contracts, invoices, payments and reconciliation. | Q10 balanced books, matching, refunds and exception review; integrate P09 quotes, suppliers and cargo. Finance reviewer. |
| P11 Safety, security and compliance · Not started | Controlled evidence and qualified human decisions → safety, hazards, risk controls, security investigations, obligations, submissions and incident response. | Q11 restricted evidence, escalation and review exercises. Safety/security and compliance owners. |
| P12 Training and qualifications · Not started | Worker, student, evidence, fees and assurance → programmes, assessment, competencies, expiry, school services and eligibility feed. | Q12 expiry and revocation propagate to P08; school and fee journeys retested. Training authority. |
| P13 Analytics and reporting · Not started | Approved projections from P07–12 → dashboards, custom reports, schedules, redacted exports and projection reconciliation. | Q13 report controls, source tie-outs, delayed and revoked-recipient tests. Data owner. |

## Intelligence, trust and distribution

| Phase · progress | Required input → implementation and outcome | Exit evidence / accountable review |
|---|---|---|
| P14 AI platform · Not started | Source permissions, workflow and usage envelope → provider abstraction, BYO credentials, 15 manifests, retrieval, budgets, metering, approvals, logging and structured proposals. | Q14 per-agent permission, safety, cost and evaluation records. AI and domain owners. |
| P15 Hardware and device trust · Not started | Registry, identity and incident ports → device verification, permissions, assessment, restricted adapters, monitoring and response. | Q15 all eight states, scope, compromised device, revocation and reassessment tests. Hardware/security. |
| P16 Global integration network · Not started | Stable domain ports → central API/developer platform, standards mappings, partner and legacy adapters, marketplace, webhooks, credential controls, monitoring and reconciliation. | Q16 contract fault suite, scoped exchange, API docs, marketplace approval and licence matrix. Integrations lead. |
| P17 Aviation Experience Studio · Not started | Entitled service contracts, media, reviewed AI outputs → visual and AI builder, page and portal editing, templates, teamwork, preview, versions, publication and hosting connection. | Q17 component tests, independent release, AI draft round-trip and rollback. Studio and customer owners. |
| P18 Application export and deployment · Not started | Reproducible approved site → complete connected and independent source/app packages, deployment history, rollback, native Android/iOS generation, build/signing/testing and submission workflows. | Q18 clean-room builds, no secrets, offline-independent contract and native evidence or explicit X23 live blocker. Release engineering. |
| P19 Billing and Revenue Centre · Not started | Metered business effects and separate platform book → plans, subscriptions, module access, AI/API, integrations, Studio, exports, marketplace, support, enterprise terms, payments and revenue analytics. | Q19 compute from evidence, callback integrity, commercial lifecycle, dual-ledger and grace tests. Platform finance. |

## Completion and release

| Phase · progress | Required input → implementation and outcome | Exit evidence / accountable review |
|---|---|---|
| P20 ADMIN completion · Not started | Isolated operator roles, commerce and integration health → full administration queues, staff, support, configuration, analytics, incidents, announcements, usage and revenue. | Q20 purpose-limited investigations and ADMIN separation tests. Platform operations. |
| P21 SYSTEM completion · Not started | Independent interlock, operator realm, backups and evidence → complete emergency, security, monitoring, privileged identity, incident and DR management. | Q21 lost/compromised ADMIN and independent control drills, tamper and quorum evidence. Guardians. |
| P22 Public website and organisation acquisition · Not started | Tested product inventory, published plan policy and verified intake → every public route, SEO, enquiries, support, demonstration, sign-in, registration and verification journeys. | Q22 acquisition to active workspace and privacy checks, public content review. Product/accessibility. |
| P23 Security and quality assurance · Not started | Integrated release candidate → execute full functional, adversarial defensive, accessibility, performance baseline, recovery and regression matrix, resolve defects. | Q23 signed evidence and clean mandatory rerun. Independent QA/security. |
| P24 Performance and reliability · Not started | Stable correctness and agreed workload → optimise queries, scoped caches, queues, monitoring, capacity, mixed load, failover and recovery validation. | Q24 measured latency, throughput, fairness, RTO/RPO and capacity envelope. Reliability owner. |
| P25 Deployment and infrastructure · Not started | Validated topology and ownership → isolated production config, TLS/domains, regional DB and object policies, CI/CD, secrets, monitoring, backups, rollback and deployment rehearsal. | Q25 signed artefact, clean staging deployment and reversal/restore. Release/security. |
| P26 Production readiness and launch · Not started | All prior evidence plus live dependency validation → security, privacy, regulatory, integration and acceptance reviews, runbooks, trained support, drills, release approval and staged launch decision. | Q26 signed go/no-go for exact region, providers, scope and build. Owner, qualified authorities and independent reviewers. No launch with failed or missing mandatory evidence. |

### Sequencing clarifications

- Introduce the smallest **complete security dependency** before its first use: authentication audit before P03, effective interlock before privileged access, proof quarantine before files, approvals before authority, safety controls before operational data, budgets before AI and backup/restore before relying on state. Later phases broaden and retest these controls, not postpone them.
- P09 service journeys whose domain owners arrive later must remain visibly unconfirmed pending owner integration. At P10 join M13–15, at P12 join M24, at P16 retest adapter ports, at P17 all components and at P19 entitlements. Track the underlying row and later cross-check; do not mark the customer journey verified on fixtures.
- P02–03 provide entry routes; add Windows launchers when routes and readiness work, and recheck at P22. Developer, user, administrator and recovery guides evolve with their phase. Include changes, known limitations, risks, acceptance evidence and rollback notes with each release.
- No requirement is dropped due to cost or uncertainty. Use the [external register](23-dependencies.md) and [decision queue](24-risks.md), not an unsupported claim of availability.
