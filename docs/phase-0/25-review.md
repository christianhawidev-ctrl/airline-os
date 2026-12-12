# Aviation OS · Phase 0 completion report

**12 December 2026 · Design baseline 0.1 · Owner review pending**

[Repository guide](../../README.md) · [Filterable register](requirements.csv) · [Open decisions](24-risks.md)

**The 25 design deliverables are ready for review. No software has been built.** This handoff defines what to build, who has authority, which data belongs together and what will count as evidence. It does not pass the owner's approval gate or authorise Phase 1.

## What you are being asked to approve

1. **One product with boundaries.** Start with one modular TypeScript application, not 28 separate services. Each module owns its rules and writes. The others request actions or subscribe to recorded changes. This keeps local development affordable without merging everyone's permissions.
2. **Private workspaces, not a shared data pool.** Each verified firm is an isolated tenant. A worker chooses one membership at a time. A customer's login, records and service links are separate. Both the application and PostgreSQL must reject unauthorised access. Sharing requires a recorded agreement and expiry.
3. **Restricted platform powers.** ADMIN runs applications, operations, subscriptions and support. SYSTEM uses independent identity, emergency controls and externally retained evidence. Neither can impersonate a firm, rewrite its legal identity or browse tenant records by default.
4. **Authority remains human and external where required.** A schedule, report, device reading, AI draft, payment or internal review cannot grant operational clearance or airworthiness. Use authoritative providers and qualified professionals. If a service is uncertain, show that and use the operator's independent fallback.
5. **Build locally, prove live services separately.** Start with free local tools, real PostgreSQL and labelled simulators. Keep the firm's business books separate from Aviation OS revenue. Firms control their own hosting and export choices. No invented pricing, guaranteed uptime or claim of free production.

**Example for review — hypothetical, not live:** a schedule changes. Flight Operations records a new revision. Ground teams see the changed turnaround tasks; a roster conflict goes to a qualified human. A passenger only sees permitted updates about their own booking. If the ticket provider is unavailable, staff see a pending case, not a false confirmation or a second charge. Every handoff carries a source, scope and receipt. This is the kind of connected behaviour the later tests must prove.

## The 25 deliverables

The numbers match your execution instruction and the `DES-01` to `DES-25` rows. Start with **01**, **04**, **09**, **20** and **24** for a non-technical review; the other files are the engineering references.

| # | Open the document | What to review |
|---:|---|---|
| 01 | [Product requirements specification](01-product.md) | Operators served, journeys, constraints, safety boundary and success criteria |
| 02 | [Traceability guide](02-traceability.md) · [Requirements CSV](requirements.csv) | Each obligation, source, acceptance check, phase, tests, dependency, status and evidence slot |
| 03 | [System architecture](03-system.md) | Components, reasons, trade-offs, job processing, deployment boundaries and migration |
| 04 | [Portal architecture](04-portals.md) | Four main entries, worker and customer surfaces, seven customer services, five environments and accessibility |
| 05 | [Organisation and tenant isolation](05-tenancy.md) | Verification, ownership, provisioning, branding, data separation, collaboration and access to investigations |
| 06 | [Identity and workforce permission model](06-identity.md) | Realms, sessions, MFA, permission matrix, reviews, suspension and reinstatement |
| 07 | [Logical database model](07-model.md) | Keys, constraints, ownership, indexing, migration and six detailed dictionaries linked below |
| 08 | [Entity relationship diagrams](08-relationships.md) | Cardinality and related records by domain, with cross-store boundaries |
| 09 | [Module specifications and dependency map](09-modules.md) | All 28 module owners, required inputs, published facts, outcomes and failure cases |
| 10 | [API architecture](10-api.md) | Versioning, contracts, safe errors, duplicate prevention and event delivery |
| 11 | [Integration architecture](11-integrations.md) | Provider configuration, standards evaluation, simulators, marketplace and verification |
| 12 | [AI architecture and governance](12-ai.md) | Fifteen named agents, approved sources, tools, usage, cost and human review |
| 13 | [Hardware trust](13-hardware.md) | Device permissions, eight trust states, assessment, revocation and recovery |
| 14 | [Upload security](14-uploads.md) | Mandatory 15-step gateway, quarantine, controlled release, recall and deletion |
| 15 | [Finance, billing and revenue](15-billing.md) | Two financial owners, configurable terms, payment rails, reconciliation and grace |
| 16 | [Experience Studio](16-studio.md) | Editable sites, roles, functional bindings, hosting, source exports and native workflows |
| 17 | [Security architecture and threat model](17-security.md) | Trust crossings, privacy, threat controls, custodians and audit evidence |
| 18 | [Backup and disaster recovery](18-recovery.md) | Proposed time/loss objectives, independent copies, offline limits, restoration and emergency guide |
| 19 | [Development folder structure](19-layout.md) | Future repository layout and dependency rules, not an installed scaffold |
| 20 | [Phase-by-phase plan and progress register](20-roadmap.md) | P00–P26 inputs, work sequence, exit gates, owners and deferred integration checks |
| 21 | [Testing and acceptance plan](21-validation.md) | Phase gates, module scenarios, negative cases, performance targets and evidence protocol |
| 22 | [Zero-budget local plan](22-local.md) | What can be opened now, future free setup, configuration, seven planned Windows launchers and troubleshooting |
| 23 | [External dependency register](23-dependencies.md) | Purpose, affected features, alternatives, timing, configuration, activation and cost drivers |
| 24 | [Risks, conflicts and questions](24-risks.md) | Technical risks, mitigations, design resolutions and decisions with deadlines |
| 25 | **This completion report** | Scope delivered, checks performed, known limits and approval boundary |

**Database dictionary files:** [Foundations](data/foundation.md) · [Organisation and people](data/people.md) · [Operations and customers](data/operations.md) · [Commerce](data/commerce.md) · [Assurance](data/assurance.md) · [Technology and Studio](data/technology.md).

## Progress and evidence

| Measure | Result for this design baseline |
|---|---|
| Existing work | The starting checkout contained only the `# airline-os` README title. That title is retained. No existing app, migration or user data was changed. |
| Files | Updated root README. Created `docs/phase-0/` with 25 numbered Markdown files and `requirements.csv`, plus six Markdown dictionaries in `docs/phase-0/data/`. No application or tooling files added. |
| Requirements | 924 unique IDs: 25 design outputs, 266 module obligations, 603 cross-cutting obligations and 30 live acceptance requirements. **894 Designed; 30 Blocked by an external dependency.** None marked Implemented, Tested or Verified. |
| Delivery | P00 documentation submitted. Owner approval outstanding. **P01–P26 Not started.** The full target remains in scope. |
| Real services | No accounts provisioned, real credentials used, money moved, integrations activated, organisations verified or operational data imported. The 30 external checks do not prevent independent local design and development after approval. |

### Q00 document checks

These checks address the **shape and internal consistency of the documents**, not software behaviour or domain approval.

- Checked CSV structure, unique IDs, required fields, permitted statuses, first design references, phase/test IDs, live activation links and register index counts. All 28 module prefixes have specifications, obligations and matching T scenarios. Each P00–P26 entry has a corresponding Q suite.
- Checked the six dictionaries: **376 logical entity/template definitions** and **835 explicit local reference annotations**. Named targets resolve within the applicable store scopes. Checked 277 depicted relationship lines, including required/optional parent consistency, against the model. These are logical definitions, not installed tables or proven constraints.
- Rendered **26 Mermaid diagrams** in an isolated documentation check: 23 entity relationship diagrams, the system context, module dependencies and the payment sequence. Checked relative links and Markdown table structure. No project dependencies were installed in the repository.
- Reviewed the scope against the requested portals, module list, 15 agent contracts, seven customer experiences, five visual environments, device states, upload pipeline, commercial separation, two export models, Windows filenames and phased handoffs. The [register guide](02-traceability.md) explains how to inspect individual requirements.

**Not tested:** no application, SQL migration, permissions, user interface, integration, payment, recovery drill, performance, security, accessibility or Windows execution tests exist yet. No country-specific legal, aviation, privacy or compliance determination has been made. The structural checks above cannot substitute for professional review or future Q01–Q26 tests.

## Questions and stop point

- **D01 — your decision now:** approve this Phase 0 direction for Phase 1, or identify what should change first. Approval is not a launch or spending authorisation.
- **D02 — before local setup:** what operating system will you use? If Windows, which version, and can you install PostgreSQL? The proposed beginner path is a native installation if supported; containers are optional. No passwords or account keys are needed for this decision.
- **Later choices:** first synthetic operating model and languages, legal jurisdictions, human custodians, aviation data authority, payment arrangements, hosting, provider access, recovery objectives and staffing remain open. See [D03–D12](24-risks.md). No assumption of approval from the owner's location.

**Phase 1, only after approval,** will establish the development environment, strict TypeScript and application boundaries, real local PostgreSQL, migrations, configuration, safe errors/logging, health checks and testing tools. It must pass Q01 before moving on. Until then, read the files directly; there is no server to run and nothing to buy.
