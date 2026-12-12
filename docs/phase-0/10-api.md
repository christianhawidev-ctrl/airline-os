# 10 · API and event architecture

[Review pack](25-review.md) · [Modules](09-modules.md) · [Providers](11-integrations.md) · [Threats](17-security.md)

**Proposed contracts, not callable endpoints.** The API is the stable boundary for portals, exports, approved partners and gradual migrations. Start with REST and JSON over HTTPS for clarity, HTTP status semantics and straightforward generated clients. Use signed events for delayed work; do not disguise multi-system effects as one synchronous transaction.

## Conventions

- Host selects a fixed audience and router. Base `/api/v1`; separate public, application, customer, platform and recovery OpenAPI descriptions. Breaking changes get a new major path and event type/version, migration examples, negotiated deprecation and measured removal. Additive fields require consumers tolerant on read but strict allowlists on write. Record schema digest and consumer compatibility tests.
- Browser uses same-origin server sessions and CSRF protection. Partner services use narrow short-lived audience-bound OAuth client credentials or equivalent signed workload identity, plus mTLS where justified. External interactive clients use authorisation code plus PKCE on pre-registered redirects. No long-lived keys embedded in generated frontends. Each client installation has a distinct principal, tenant binding, scopes, rate and rotation. Human approval cannot be delegated via an unscoped key.
- Resolve tenant, subject and effective authority as in [tenancy](05-tenancy.md). Authorise action **and** target on every route, subresource, search, download, retry, export and event subscription. Reject unrecognised fields, duplicate parameters, invalid encodings, wrong content types, ambiguous units/time zones, unexpected totals/ownership/roles/decision fields and over-limit bodies before business work. Only explicit review commands may request a decision; server derives state.
- Opaque IDs; timestamps in RFC 3339 UTC plus operational IANA zone where relevant. Money as currency and exact decimal string or documented minor-unit integer; quantities with controlled units. No float totals. Standard response `data`, `meta` (request ID, revision, source, as-of, environment and next cursor as applicable). Private results `no-store`. Downloads go through the storage broker. Use allowlisted filters/sorts, stable composite cursor tied to scope, query, snapshot and expiry. Proposed pages default 25, max 100. Aggregate counts require authorisation too.
- Server validates `If-Match` for edits using opaque entity revision, returns ETag. `428` when required and missing, `412` on stale revision, return safe refetch instructions. Use `Idempotency-Key` for creating resources, transitions and all consequential effects. No side effects in `GET`. For long jobs return `202` plus scoped status location, progress, failures and cancellation policy. `201` means the named local object exists, not external confirmation.
- Rate and cost budgets by audience, tenant, client, action, identity and source network. Separate low limits for auth, proof, webhooks, reports, AI and builds. Bound batch size, nesting, compressed/decompressed input, execution time and concurrent jobs. Use `429` with `Retry-After`, controlled backpressure and tenant fairness. Measure accepted/rejected counts, latency, delivery errors, cost basis and plan, not private payloads.

## Resource and scope map

Paths relative to the relevant audience's `/api/v1`. Braces denote validated identifiers, never trusted claims. `read`, `propose`, `submit`, `review`, `publish`, `post`, `share`, `export`, `revoke` and `administer` are **different** capabilities by resource. Use commands for transitions, not arbitrary status patches.

| Boundary | Resource families | Example command / authority |
|---|---|---|
| Public and applicant | `/solutions`, `/catalogue`, `/enquiries`, `/applications`, `/identity` | `POST /applications/{id}/submit` · proved applicant, own draft |
| Authentication and workforce | `/sessions`, `/factors`, `/memberships`, `/invitations`, `/roles`, `/access-reviews` | `POST /memberships/{id}/suspensions` · `workforce.membership.suspend` |
| M01, M06 | `/organisation`, `/branches`, `/departments`, `/workers`, `/rosters`, `/leave` | `POST /rosters/{id}/submit` · `crew.roster.submit` |
| M02–05 | `/flights`, `/airports`, `/allocations`, `/aircraft`, `/components`, `/work-orders` | `POST /flights/{id}/revisions` · `flight.schedule.propose` |
| M07–10 | `/customers`, `/passengers`, `/bookings`, `/tickets`, `/departures`, `/bags` | `POST /bookings/{id}/refund-requests` · own link or authorised service case |
| M11–12 | `/shipments`, `/custody-events`, `/turnarounds`, `/ground-tasks` | `POST /shipments/{id}/milestones` · assigned handling grant |
| M13–15, M22 | `/books`, `/entries`, `/business-invoices`, `/purchase-orders`, `/suppliers`, `/contracts` | `POST /entries/{id}/post` · `ledger.entry.post` plus independent approval |
| M16–18, M23–24 | `/hazards`, `/security-cases`, `/obligations`, `/incidents`, `/courses`, `/qualifications` | `POST /incidents/{id}/reviews` · case-scoped independent reviewer |
| M19, M28 | `/data-products`, `/connections`, `/subscriptions/events`, `/deliveries`, `/marketplace` | `POST /connections/{id}/test` · scoped integrator, safe test environment |
| M20–21 and shared | `/messages`, `/tasks`, `/approvals`, `/uploads`, `/documents`, `/search`, `/audit` | `POST /approvals/{id}/decisions` · eligible reviewer and bound revision |
| M25–27 | `/leads`, `/opportunities`, `/reports`, `/agents`, `/proposals`, `/usage` | `POST /reports/{id}/runs` · approved dimensions, current scope |
| Trust and Studio | `/devices`, `/assessments`, `/sites`, `/versions`, `/deployments`, `/exports` | `POST /sites/{id}/publish-requests` · reviewed digest and publisher |
| Customer | `/me`, `/services`, `/my-bookings`, `/my-shipments`, `/my-cases`, `/checkout` | `GET /my-shipments/{id}` · current service relationship, minimised projection |
| Subscription | `/subscription`, `/platform-invoices`, `/settlement`, `/entitlements` | `POST /subscription/change-requests` · firm billing manager; price derived by platform |
| ADMIN only | `/reviews`, `/staff`, `/support`, `/plans`, `/revenue`, `/operations` | `POST /reviews/{id}/decisions` · independent assigned verifier |
| SYSTEM only | `/emergencies`, `/privileged-grants`, `/containments`, `/recoveries`, `/witnesses` | `POST /containments/{id}/execute` · guarded scope, action grant, required quorum |

### Example: request, not approval

Illustrative **synthetic contract**, not a working call. An authenticated firm administrator submits `POST /api/v1/memberships/{id}/suspensions` with CSRF proof, `Idempotency-Key` and `If-Match` for the current membership. Body contains only the reason and case reference:

```json
{"reasonCode":"access_review","caseRef":"synthetic-case-17"}
```

On an authorised immediate suspension, return `201` with a suspension reference, effective time, new membership version and receipt ID. Commit the changed membership, epoch increment, revoked bindings, audit and `membership.restricted` atomically. No employment change. A duplicate with the same fingerprint returns the original reference only if still authorised. A stale version on a new command yields `412`; a changed request using the same key yields `409`. For an unauthorised cross-tenant ID use the same neutral not-found response as an absent record.

**Errors:** use `application/problem+json` with stable type, status, safe title, error code, correlation reference, safe field issues and retry guidance. `400` malformed, `401` missing/expired proof, `403` denied known operation, `404` hidden/absent resource, `409` business conflict, `413/415` size/type, `422` invalid data, `429` throttled, `503` unavailable. No secrets, raw upstream errors, SQL, stacks, cross-tenant labels or differences in hidden-resource detail. Log redacted diagnostic class and request ID.

## Consistency and event contract

1. Authorise, canonicalise and hash body, method, route, target revision and actor binding. Reserve unique `(scope, principal, operation, key)` and compare fingerprint **before** treating a retry as a fresh state change. Concurrent duplicates wait or get a pending reference. Persist result reference atomically with the local mutation. Retention exceeds documented retry windows; durable provider/business references outlive key expiry.
2. Insert outbox record with `id`, `type`, `schemaVersion`, `environment`, tenant envelope, source, aggregate type/ID/version, UTC occurrence and recording times, correlation, causation, data classification, minimal payload/reference and integrity digest. Include authenticated actor reference, never bearer credentials. Payload schemas are producer-owned. A public webhook receives only the authorised projection, not the internal envelope.
3. Commit once. Short leases with fencing tokens and per-aggregate ordering enable safe parallel delivery. Consumer transaction reserves unique `(tenant, consumer, event ID)` in inbox, checks source/version, applies local effect and advances watermark together. Ignore identical duplicate, investigate digest mismatch, buffer gaps with bounded expiry and request authoritative replay. Histories may include corrections, not last-arrival-wins.
4. For external effects store stable business reference and intent **before** calling provider. Use its idempotency facility when available. Uncertain response → query status or reconcile manually before resending. With no safe status facility, do not retry a consequential call automatically. Compensate by a new approved effect, never undo history.
5. Retry transient read/delivery failures with jittered exponential delay, maximum attempts/time and circuit breaker; honour rate advice. Quarantine permanent schema, signature and policy failures; alert owners on queue age. Dead-letter stores redacted reason and protected reference. Revalidate authorisation, expiry and current state on reviewed replay. Record receipt and resolution. Scheduled reconciler compares source totals/revisions and recipient acknowledgements, creates discrepancy cases and tracks ageing.

**Developer package at implementation:** versioned OpenAPI plus JSON schemas, event and webhook catalogue, scope/field dictionary, redacted examples, sandbox guide, simulator fault controls, quotas, change calendar, tests for compatibility, deduplication and forbidden fields. Docs published per audience; no public exposure of privileged API discovery or credentials.
