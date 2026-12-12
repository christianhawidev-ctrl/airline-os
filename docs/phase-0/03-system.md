# 03 · System architecture and decisions

[Review pack](25-review.md) · [Requirements](01-product.md) · [Proposed repository](19-layout.md)

**Design only.** Think of a modular monolith as one product with locked rooms. A module owns its records and rules. Other modules use its documented service, not its tables. A separate security boundary needs more than a new menu or a different colour.

## Context and trust boundaries

```mermaid
flowchart TB
  visitor[Visitor] --> edge[Trusted host and route mapping, TLS, limits]
  member[Applicant, worker or customer] --> edge
  edge --> public[Public site and approved site releases]
  edge --> portals[Firm, worker and customer experiences]
  public --> api[Versioned API and server application services]
  portals --> api
  partners[Approved partners or device gateway] --> ingress[Signed, scoped ingress]
  ingress --> api
  api --> policy[Authenticate, bind context, authorise, validate]
  policy --> modules[Domain commands and scoped queries]
  modules --> pg[(Regional PostgreSQL: data, audit, outbox)]
  modules --> files[Quarantine and approved storage broker]
  pg --> jobs[Same-release workers, inbox and reconciliation]
  jobs --> adapters[Outbound allowlisted adapters]
  adapters --> providers[Authorised providers and customer infrastructure]
  operators[ADMIN identity and origin] --> control[Control services]
  control --> cp[(Control metadata and billing)]
  control --> broker[Restricted, authenticated command and receipt channel]
  broker --> policy
  guardians[SYSTEM separate identity and origin] --> recovery[Independent recovery plane]
  recovery --> vault[(Recovery store and keys)]
  recovery --> broker
  recovery --> controls[Independent ADMIN access interlock]
  control --> controls
  pg --> evidence[Independent audit witnesses and encrypted backups]
  cp --> evidence
  vault --> evidence
```

Production boundaries are trust domains, not a count of servers. The edge cannot mint business permissions. The recovery plane also controls the interlock through a separate authenticated path when the application is down. The diagram shows intended interactions, not direct database connectivity between planes.

## Deployment units and dependencies

| Unit | Responsibility and constraint | Why |
|---|---|---|
| Web entry points | Strict TypeScript, React and Next.js App Router. Server-render public content; protected layouts resolve sessions on the server. Client components handle interaction, not authority. Use accessible shared tokens. | SEO and responsive pages without shipping database or secrets to the browser. Layout checks improve UX; route handlers also check. |
| Application and API | Versioned HTTP handlers and server-rendering loaders call the same application services with a typed actor. Zod validates untrusted inputs; typed domain rules validate state. No loopback HTTP required inside one process. | One authorisation path eliminates UI-only checks and drift. |
| Domain packages | Commands, queries, policies, state transitions, repository and provider interfaces. Domain layer does not import React, framework handlers, SQL clients or vendor SDKs. | Independently testable and extractable later, not premature microservices. |
| Data infrastructure | PostgreSQL with reviewed SQL migrations and a typed Drizzle layer. Use explicit SQL for RLS, indexes, exclusions and grants. Transaction-scoped connections. Distinct migrator and runtime roles. | Strong transactions and relational constraints for linked records. Typed queries alone cannot express or enforce the full guardrails. |
| Jobs | Separate worker entry point from the **same codebase and release**. Transactional outbox, inbox, scheduling, bounded retry, projections and reconciliation in PostgreSQL initially. | Survive requests ending and provider outages without assuming a paid broker. Retain event contracts if scale later requires a queue. |
| Storage and processing | Private storage ports, local directories outside the public tree in development, separate quarantine/release stores. Isolated low-privilege scanners, document and build workers with no application credentials. | File parsers and builds process untrusted input and must not run in the web trust context. |
| ADMIN | Separate identity audience, origin and control-plane deployment profile. Owns applications, approvals, catalogues, plan contracts, service health, support cases and aggregate usage. No operational database role. | Compromise of customer operations staff must not expose tenant data or SYSTEM. |
| SYSTEM | Minimal independent executable, identity, network entrance, administrators, signing keys, recovery database and command verifier. No normal user or ADMIN dependency. | A compromised/unavailable application cannot be the only way to contain or recover itself. Justified separation from day one of privileged design. |
| Tenant experiences | Approved immutable site versions rendered on untrusted-site origins; constrained customer APIs, isolated preview/build sandboxes. | Tenant content must not run as the platform, even if generated by an agent. |
| Infrastructure | Region-local secrets, encrypted data and logs, outbound gateway, independent audit witness, alerting and restore environment. | Separation of duties, residency and survivability. Local emulation does not prove independence. |

### Request to result

1. Accept a known host/path/method at a trusted ingress. Remove forwarded identity fields. Determine audience, enforce TLS, request size/rate, origin and correlation. Public means a small allowlist of public operations, not unauthenticated access to internal APIs.
2. Resolve an opaque session or tightly scoped machine credential. Bind authenticated identity to an active, verified membership/customer/authorised grant and a trusted tenant directory entry. The request may *select* a workspace but cannot assert it. Check current actor, action, resource, plan and environmental constraints. See [tenancy](05-tenancy.md) and [identity](06-identity.md).
3. Validate shape, canonical identifiers, effective dates and command preconditions. The service derives totals, status, fields and next steps. In a tenant-bound transaction recheck mutable authority, expected version and uniqueness; write business state, change history, audit, idempotency result and event outbox together. No network calls while holding row locks.
4. Project only authorised response fields. A committed intent with outstanding external work returns a pending reference, never a fabricated provider confirmation. Reload sensitive resources under fresh policy even on idempotent replay.
5. Worker leases an outbox item; revalidates tenant, purpose, authority and limits, delivers to an idempotent consumer or adapter. Persist receipt/inbox identity, effect and projection watermark. Deduplicate by logical effect as well as delivery. Surface failures for review. [Contract details](10-api.md).

### Shared workflow and evidence kernel

- **Versioned definitions:** tenant, module, jurisdiction, type, ordered states, allowed transitions, guards, reviewer scopes/quorum, amount bands, timeouts, redirects and notification channels. Compile a bounded declarative schema, **not executable tenant code**. Validate reachability, termination, eligible roles, no self-review, fallback routing and mandatory platform controls on publication. Preview with synthetic cases. Pin instances to a version; migrate open cases only by reviewed mapping and recorded consent.
- **Execution:** subject owner submits a snapshot and hash, workflow assigns a task by required capability, reviewers sign decisions bound to version and digest. Recheck current authority, qualifications, conflict, limits and safety at decision **and** execution. Changed facts invalidate affected approvals. A timeout escalates to a human queue, never grants approval. Domain owner alone commits the effect after valid quorum. External approvals remain external.
- **Communication:** discussion, announcement and notification are distinct. Derive recipients from current access; store references, not sensitive message bodies in transports. Recheck on send and on open. De-duplicate reminders, record delivery/bounce, preferences and mandatory security exceptions. Search indexes, analytics and exports are derived, revocable projections, not new sources of permission.
- **Trace example:** M02 accepts a schedule revision → M12 reconciles turnaround tasks, M06 identifies roster conflicts, M08 lists affected bookings → M20 dispatches authorised notices → M26 updates a dated projection. One partner failure holds only dependent confirmations. Source revision, causation ID, per-consumer receipt, human resolutions and delivery status form the support trail. No automatic rebooking, crew clearance or flight authorisation.

## Decisions and trade-offs

| Decision | Choice and rationale | Trade-off / reconsider when |
|---|---|---|
| A01 · shape | Single repository, shared release and domain ports rather than per-module services: low-budget development, one transactional core and clear ownership. | Enforce import boundaries in CI. Extract only after measured independent scaling, regulatory or fault-containment need; preserve versioned contracts. |
| A02 · isolation | Shared regional tenant schemas with composite keys, app policy and forced RLS; offer dedicated databases for stricter contracts. Separate control and recovery stores, no cross-database FKs. | More explicit scoping and reconciled projections; route a tenant to a dedicated cell when isolation, load or residency requires it. |
| A03 · consistency | ACID within one consistency boundary; events/receipts and explicit compensation across boundaries. At-least-once, never claim global exactly-once. | UI needs pending/failed states and reconciliation. Use synchronous owner checks where stale decisions would be unsafe. |
| A04 · authentication | Host-only server sessions for people; explicit short-lived scopes for service actors. No reusable browser bearer tokens in local storage. Distinct privileged issuers. | Session store needed; easier revocation and defence against audience confusion. |
| A05 · policy | Deny by default, narrowest of entitlement, identity grant, resource policy and current conditions. Mandatory security and authorised record export do not depend on paid modules. | More cases to test, but avoids confusing a subscription with authorisation. |
| A06 · records | Normalised current state plus immutable transitions, proofs and outbox, not event sourcing everything. | Requires atomic history writes and versioned schemas; simplifies reporting, corrections and legal data minimisation. |
| A07 · migration | Adapter-first coexistence and opt-in module cutover, never undefined dual masters. | Extra mapping work; avoids a forced big-bang replacement of legacy or certified systems. |
| A08 · hosting | Connected and independent exports with firm-owned hosting, not universal platform hosting. | Version compatibility, maintenance, credential and cost responsibilities must be contractual. |
| A09 · development | Free local components and deterministic adapters behind the same ports; reject simulation credentials/evidence in production. | Simulator passes prove only the local contract. Separate live certification and budget gates remain. |
| A10 · availability | Read-only dated projections or drafts only where safe; deny ambiguous, financial, privileged or certified-dependent effects. | Some journeys stop during outages. Independent procedures matter more than apparent availability. |
| A11 · stack | One strict TypeScript contract language across UI, API and jobs, with server validation and real PostgreSQL tests rather than relying on static types alone. | Easier local learning and consistent contracts. Runtime validation, generated definitions and database constraints still need independent checks. |
| A12 · untrusted inputs | Central quarantine and separately identified hardware/AI installations rather than privileged shortcuts for brand assets, generated content or corporate equipment. | More review latency. Keep processing restricted until assurance is sufficient; a recognised file extension, model or serial is not evidence. |
| A13 · money | Separate ledger instances, verified provider effects and exact decimal types rather than one pool of payments or client-calculated totals. | Additional billing reconciliation is required to avoid accidental transfers, duplicate charges or leakage between businesses. |
| A14 · Studio | Typed site schema and immutable releases rather than arbitrary hosted scripts. A single reviewable tree supports manual, AI, portable and native outputs. | Deliberately reject incompatible or unlicensed components until safe export and review are possible. |
| A15 · emergency evidence | Independently retained checkpoints and recovery receipts, not solely an application log visible to the privileged operator. | Additional custody cost and stricter availability requirements. Necessary to detect rollback and preserve accountability when the primary issuer fails. |

## Multi-region, hybrid and private operation

A **cell** is a regional copy of application, workers, data, objects, keys and backups. A minimal directory resolves an opaque workspace to its home cell and routing epoch; never use a public tenant parameter to choose a connection string. Start with one write authority per tenant. Reject stale routing epochs; do not silently fail over across borders. Keep row content, logs and recovery copies within approved locations. Only approved minimised aggregate/control records cross cells. Scale app replicas horizontally, shard queues by cell/tenant, cap tenant concurrency, partition high-volume audit/events by time. Read replicas only for labelled, lag-bounded non-authoritative reads. See [recovery](18-recovery.md).

A private deployment uses the same versioned modules, policy tests, backup obligations and signed update manifests on customer-controlled infrastructure. Hybrid bridges initiate mutually authenticated outbound connections for named data products with signed acknowledgements; no inbound administrative tunnel. Agree key custody, on-call, update, egress, evidence and restore ownership contractually. Region change needs approval, export manifest, encrypted transfer, restored counts/hashes, fenced cutover, policy and residency tests, rollback window and documented destruction of old replicas. No assumption of global synchronous data.

**Legacy onboarding:** inventory lawful sources and owners → map canonical identifiers/units/time zones and authority by entity and field → import into isolated staging through the upload/adapter controls → validate schema, signatures, referential order and duplicates → dry-run diff with rejected rows and totals → authorised batch commit with original references → compare in parallel without duplicate writes → freeze, reconcile and sign off cutover per module. Undo unreferenced staging safely; reverse posted effects by compensating records. Keep the old path available until the operator accepts reconciliation. [Decision log and blockers](24-risks.md).
