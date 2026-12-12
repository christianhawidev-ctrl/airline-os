# 01 · Product requirements specification

[Review pack](25-review.md) · [Individual requirements](requirements.csv) · [How to read the register](02-traceability.md)

**Baseline 0.1 · 12 December 2026 · proposed for owner review.** This specification says what the future product must do, not what this repository runs. “Must” is binding scope; numerical targets and policy defaults marked *proposed* need validation. P00–P26 identify phases, M01–M28 identify business modules. The [module contracts](09-modules.md), [portal contracts](04-portals.md), register and [acceptance plan](21-validation.md) are normative parts of this specification. No item is optional because it is scheduled late.

## Product contract

Aviation OS connects the people, records, assets, decisions, external systems and commercial relationships of independent aviation organisations. A **tenant** is one verified organisation's isolated workspace. A person may have multiple memberships; a group of companies is not one implicit trust zone. An **operator** below means a business, never permission to operate an aircraft. A **provider** is a separately authorised system or supplier. A **software release** in this plan is delivery of a build, never a maintenance release.

Success means a user can complete a permitted multi-module process, see its origin, status and next responsible person, and recover it after a failure **without** being given the rest of an organisation's data. An organisation can start with selected modules, import legacy references in stages, reconcile before cutover, export its records, and leave without losing statutory history. Commercial viability, legal readiness and operations support are separate from local technical success.

### Non-negotiable boundary

- Enterprise coordination and evidence only. Never issue ATC instructions, steer aircraft, simulate certified flight instruments as operational tools, command safety-critical equipment, grant airworthiness, replace maintenance release, change certified systems without authority or overrule flight crew. A recorded decision is not a certified decision.
- Certified records, authorised operators, approved operational procedures and human signatories remain authoritative. External facts carry source, version, time, validity and trust. A discrepancy is visible and assigned, not silently resolved. No agent, offline client, device, portal administrator or payment can bypass this.
- On outage, ambiguity or stale data: mark last observation and time, stop dependent writes, show the organisation's approved **independent** fallback contact/procedure reference. Retain evidence and reconcile with an authorised operator later. Do not design an operational process whose only usable fallback is this product.
- No deceptive branding, implied endorsement, invented tariffs or claims of regulatory approval. All examples and simulations must be clearly identified. No real personal, aviation or payment data is needed for development.

## Reading the engineering plan

You can review the business rules without learning the tools first. These terms recur in the other documents:

| Term | In plain language |
|---|---|
| Module / domain | A business area with one owner of its rules and records. Finance owns a posting even when a booking started it. |
| Portal / audience | The entrance and identity type for a particular user. Knowing an address is not permission to enter. |
| Actor / principal / grant | Who or what is acting, the authenticated identity behind it, and the specific right being exercised. |
| Tenant / cell | One organisation's boundary, and the regional group of systems that serves it. A cell can host several isolated tenants. |
| Authentication / authorisation / MFA | Prove who you are, then check what you may do. Multi-factor authentication requires independent kinds of proof. |
| API / adapter / simulator | A documented way to request work, a translator to a particular provider, and a local test substitute. A simulator does not contact the real service. |
| Command / event / webhook | A request for a change, a record of what happened, and an authenticated notification sent to another service. Receiving a notification is not automatically proof of its contents. |
| Transaction / idempotency | Related database changes all succeed or all fail. Retrying one logical operation must not cause a second payment or reservation. |
| Source of truth / provenance | The authorised owner of a fact, and the record of where, when and how that fact was obtained. |
| ER diagram / RLS | An entity relationship diagram shows how records connect. Row level security is a database rule limiting which rows a session can read or change. |
| Ledger / reconciliation | The financial record and the process of matching it to independent evidence such as a settlement statement. |
| Entitlement / permission | What a firm has subscribed to and what a particular person may do. Paying for a module does not make every worker its administrator. |
| ATC / MRO / DCS | Air traffic control, maintenance/repair/overhaul, and departure control system. Interaction depends on the operator's authority, not this platform's ambitions. |
| RTO / RPO | How soon service must be safely restored and how recent the recovered data must be. These are proposed targets until measured. |
| Quality gate | A decision to proceed only after agreed checks pass and evidence is reviewed. A good-looking screen is not a passing test. |

## Constituencies and configuration

Support the following operating models, also in combination. The examples select useful modules, **not** fixed bundles or privileges. Verify each legal entity independently; a supplier may be a customer of another tenant and still have its own workspace.

| Organisations served | Example configuration and outcome |
|---|---|
| International, domestic, regional, low-cost, passenger and cargo airlines | Route/station hierarchy, own service classes, jurisdictions and approvals; connect flight, crew, passenger, departure, cargo, customer care and accounting records. |
| Airports including private and regional, airstrips, remote landing facilities and heliports | Model only applicable terminals, facilities, stands, service windows and offline intake; coordinate airport services with explicit partner shares. |
| Private aviation and jet operators, charter companies, aircraft owners and lessors | Distinguish owner, lessee and operator by contract and date; support quotes, bookings, asset history and maintenance requests. |
| Ground handlers, maintenance and repair organisations, aircraft and engine manufacturers | Qualify personnel, track assignments, equipment, serialised parts and evidence; reference authorised maintenance outcomes. |
| Parts, aviation fuel, catering and cleaning suppliers, security companies and emergency response providers | Configure service catalogues, delivery records, restrictions, escalations and incident procedures per contract. |
| Logistics and cargo operators, air navigation service providers | Track shipment custody or authorised information feeds, with different scopes; never confer navigation authority. |
| Flight schools and training institutions | Manage admissions, training evidence, qualifications, billing and expiry. |
| Regulators and authorised public authorities | Segregated workspaces; only explicit lawful submissions/shares, never a universal viewer. |
| Travel agencies, distribution partners, aviation insurers, financial institutions and other service providers | Limit access by mandate, transaction, service, purpose and expiry; allow configurable departments and service types rather than new forks. |

Each firm defines branches, reporting lines, departments, titles, calendars, language/time/currency preferences, workflow versions, tasks, approval limits, role templates, customer experiences and applicable country packs. Use composable capabilities; never derive permissions from business type, plan, seniority, theme or logo. Packs have source, jurisdiction, effective dates and approver. Missing/conflicting rules require qualified review before regulated actions, not the most permissive rule.

## Required outcomes and actors

| Journey | Start → outcome | Unhappy path and evidence |
|---|---|---|
| Reach and verify | Visitor explores business solutions, modules and security, submits a demonstration request or legal application. Verified applicant plus independent ADMIN reviewer establish the first owner and workspace. | Duplicate, incomplete or disputed evidence cannot create an active tenant. Applicant can respond/correct; decisions, versions and notifications persist. |
| Join and work | Owner sets departments, branding, workers, roles and approvals. Invited worker verifies, selects membership, receives work, accesses only permitted records, requests corrections or time-limited access. | Expired qualifications stop dependent tasks. Suspension stops that membership immediately, not unrelated employment. Old work retains attribution. |
| Coordinate operations | Firm imports or records airports, schedules and aircraft. Teams assign people and services, reconcile changes and report exceptions across flights, maintenance, departures, baggage and cargo. | Resource conflict or feed failure creates a visible case, not a confirmed external change. Reconciliation captures source and human disposition. |
| Serve a customer | A customer uses the firm's own site or portal, selects a supported service, submits a booking/request, exchanges approved documents, pays via a provider and follows status. | Show differences between requested, pending external confirmation, accepted, cancelled and refund pending. Only that customer sees their records. Route exceptions to service staff. |
| Supply to settlement | Supplier quotes against a request; independent approver commits a purchase; receiving, invoice matching and balanced financial records lead to authorised settlement and reporting. | Duplicates do not change totals. Mismatches, limits or conflicts require review. Platform subscription revenue is never posted to this ledger. |
| Govern and recover | Safety, security, compliance and emergency staff record evidence, assign actions, escalate and independently close findings. Training feeds qualification status. | Restrict reporters' identities and preserve holds. Recovery requires evidence, approved fallback and follow-up, not automatic closure. |
| Extend, publish and learn | Integrator connects approved systems. Analyst reports from entitled data. An agent proposes a change. Studio team compares, approves, publishes or exports the firm's site. | Secrets and private data stay out of exports and prompts. Untrusted assets, denied tools or failed deployments cannot change the public version. |
| Run the service | ADMIN handles plans, revenue, accounts, support, integration health and incidents. Independent SYSTEM guardians contain administrator compromise and oversee recovery. | No default access to tenant content. Restricted investigations expire, are independently logged and cannot impersonate the firm. |

### Ownership of scope

| Domain | Required capabilities | Detailed contracts |
|---|---|---|
| Organisation and people | M01, M06; verification, workspaces, branding, workforce lifecycle, approval, personal security | [Tenancy](05-tenancy.md), [identity](06-identity.md) |
| Operating network | M02–M05, M09–M12, M19; assets, schedules, services, movement records and authorised data | [Dependencies](09-modules.md), [integration boundaries](11-integrations.md) |
| Customer lifecycle | M07–M08, M25; separate accounts and seven service experiences, from enquiry to follow-up | [Portals](04-portals.md), [Studio](16-studio.md) |
| Firm business | M13–M15, M22; books, sourcing, counterparties, obligations | [Commercial boundaries](15-billing.md) |
| Assurance | M16–M18, M23–M24; investigations, training, jurisdiction evidence and response | [Security](17-security.md), [recovery](18-recovery.md) |
| Shared services | M20–M21, M26–M28; work, records, analytics, governed AI and network | [API](10-api.md), [AI](12-ai.md), [hardware](13-hardware.md), [files](14-uploads.md) |
| Platform | All six access surfaces, configurable environments, device trust, Studio, hosting, application/native exports, commercial plans, independent recovery, monitoring and support | [System](03-system.md), [delivery](20-roadmap.md) |

## Cross-cutting product constraints

1. **Security and privacy.** Default deny. Enforce at server, data and delivery layers. Record decisions and access to sensitive records with purpose and actor. Collect the minimum; localise retention, lawful basis, consent, rights requests and export/redaction. Do not assume one country's law, one language or one currency. No silent destructive correction of evidence.
2. **Accuracy and inclusivity.** Use stable identifiers, provenance, versioning and confidence in *source*, not apparent UI certainty. Support Unicode, accessible input, international names/phone formats, translated copy/RTL, local date, time zone/UTC and currency display. Distinguish an airport's local day from UTC and an operator's reporting day.
3. **Continuity.** Interactive operations expose pending/retry/stale/denied and correlation references. Limit offline work to explicitly approved low-risk drafts. Retried deliveries are safe, observable and reconcilable. [Service classes](18-recovery.md) bound recovery objectives; certified systems remain independent.
4. **Portability.** Versioned documented APIs and exports, tenant-scoped schema migration, reversible import batches and provider-specific adapters. Support regional shared deployments, isolated private deployments and outbound-only hybrid bridges subject to approval. No automatic transfer between jurisdictions.
5. **Operability.** Local work uses free tools, no compulsory SaaS. Label test data and simulator results on screen, in events and in reports. Production gates require separate infrastructure, cost measurement, support, security, privacy, legal and aviation validation. Do not use simulated performance as a live claim.
6. **Commercial fairness.** Server-derived totals, traceable usage, entitlements and grace. Security, essential safety, historical evidence and authorised settlement/export are not premium switches. Do not promise resolution of every emergency.

## Success criteria and change control

- Mandatory invariants: zero unauthorised reads/writes in the isolation matrix; zero approvals by an unauthorised/self reviewer; zero duplicate financial postings per business effect; zero unscanned files released; every privileged action has independently preserved evidence; no secrets in client artefacts; no operational authority granted. A single counterexample fails its gate.
- Proposed service and usability targets: see [Q02, Q23–26](21-validation.md) and [recovery classes](18-recovery.md). Measure completion/abandonment of onboarding and top service journeys, case age, integration backlog/staleness, reconciliation differences, revocation latency, restore time/loss, unit cost and accessibility findings. Establish pilot baselines before setting adoption or revenue goals. Collect only permitted aggregate metrics.
- A requirement is complete only with design, implemented behaviour, reviewed documentation, positive/negative and failure tests, retained evidence and named acceptance. Live-provider activation and production readiness have distinct gates. Verification in one country or adapter is not global verification.
- Changes require an ID, rationale, impact on tenants, data, safety, costs, interfaces, migration/rollback, tests, guide and register updates, and owner decision. Supersede with links, never silently remove. Open choices are in the [risk and decision register](24-risks.md).
