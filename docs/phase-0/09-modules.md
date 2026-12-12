# 09 · Module contracts and dependency map

[Review pack](25-review.md) · [Atomic requirements](requirements.csv) · [Model](07-model.md) · [Tests T01–T28](21-validation.md)

Each module owns writes to its domain. Other modules reference its IDs, call a versioned application interface or subscribe to facts. No cross-module repository imports. **Required** = prerequisite for the named effect, not a requirement to buy that module. **Later links** exchange purpose-limited projections only when enabled; a missing dependency never produces a fictional success. All modules depend on identity, policy, tenant binding, validation, transactions, audit and an outbox. These foundations are introduced before operational effects, not sold separately. Numbers in the table are module IDs, not phases.

## Implementation direction

```mermaid
flowchart TD
  core[Identity, policy, evidence and tenant boundary] --> org[M01 organisation]
  org --> work[M06 workforce core]
  work --> common[M20 and M21 collaboration, tasks and records]
  common --> assets[M03 and M04 airports and aircraft]
  assets --> ops[M02, M05, M06 planning and eligibility]
  ops --> service[M09 to M12 operational coordination]
  service --> customer[M07, M08 and M25 commercial journeys]
  common --> business[M15 and M22 counterparties and contracts]
  business --> books[M14 procurement and M13 books]
  books --> settlement[Customer and cargo settlement links]
  customer --> settlement
  common --> assurance[M16, M17, M18 and M23 assurance]
  assurance --> training[M24 training and qualification authority links]
  service --> reporting[M26 reporting projections]
  settlement --> reporting
  training --> reporting
  reporting --> ai[M27 scoped assistants]
  common --> ports[Versioned provider ports and simulators]
  ports --> network[M19 and M28 authorised integration network]
  ai --> studio[Studio and exports]
  network --> studio
```

The graph shows build dependencies, not that every deployment requires every upstream product. The table identifies more precise runtime relationships and logical ownership. External ports are contracts from P01; adapter activation is a separate release decision.

| ID · accountable domain | Main phase | Required context or interface | Publishes → examples of later links |
|---|---|---|---|
| M01 Organisation Management | P04 | Verified application, owner and jurisdiction | `organisation.activated` → all tenant modules |
| M02 Flight Operations Management | P08 | 01, 03 locations, 04 assignment, 06 eligibility when staffed | `flight.schedule-revised` → 08, 09, 11, 12, 20 |
| M03 Airport Management | P07 | 01, 06, 21 | `facility.availability-changed` → 02, 12, 25 |
| M04 Aircraft Management | P07 | 01, 21; authorised registry evidence | `aircraft.assignment-changed` → 02, 05, 13 |
| M05 Maintenance and Airworthiness Management | P08 | 04, 06, 21, approved technical source | `maintenance.defect-recorded` → 02, 14, 16, 24 |
| M06 Crew and Workforce Management | P05 / P08 | 01, worker proof; approved qualifications for duty | `membership.restricted`, `roster.revised` → assignments, 02, 12, 24 |
| M07 Passenger and Customer Management | P09 | 01, customer identity, 20, 21 | `customer.case-opened` → 08, 10, 25 |
| M08 Reservations and Ticketing | P09 | 02, 07, inventory/offer and issue ports; payment port for sale | `booking.confirmed` → 09, 10, 13, 20 |
| M09 Departure Control | P08 | 02, verified passenger/booking references, authorised DCS port | `departure.observation-recorded` → 10, 12, 26 |
| M10 Baggage Management | P08 | 02, authorised traveller/journey reference, tracking port | `baggage.case-updated` → 07, 20, 26 |
| M11 Cargo Management | P08 | 01, 02 when flight-linked, 06, 21 | `shipment.delivered` → 07, 13, 20 |
| M12 Ground Operations Management | P08 | 02, 03, 06, equipment | `turnaround.exception-raised` → 02, 16, 20 |
| M13 Finance and Accounting | P10 | 01, 06, 21, approved books and periods | `ledger.entry-posted` → 08, 11, 14, 26 |
| M14 Procurement and Supply Chain | P10 | 13 budget, 15 vendor, receipt and inventory permissions | `purchase.received` → 05, 13, 15 |
| M15 Supplier Management | P10 | 01, verified counterparty and 21 | `supplier.status-changed` → 14, 22 |
| M16 Safety Management | P11 | 06, restricted 20 and 21 | `safety.action-assigned` → 05, 18, 23 |
| M17 Security Management | P11 | 06, security evidence, 21 | `security.incident-classified` → 18, 23, device response |
| M18 Regulatory and Compliance Management | P11 | 01 jurisdiction, 06, 21, reviewed rules | `obligation.due` → 16, 17, 20, 24 |
| M19 Airspace and Navigation Integration | P16 | 28 transport, approved source, version and licence | `aerodata.snapshot-validated` → 02, 03, 18 |
| M20 Communication and Collaboration | P06 | 01, 06, recipient policy | `notification.delivery-recorded` → task and case owners |
| M21 Document and Records Management | P06 | 01, 06, upload gateway, retention controls | `document.version-released` → authorised domain owners |
| M22 Contracts Management | P10 | 01, party registry, 21 | `contract.milestone-due` → 04, 13, 15, 18 |
| M23 Emergency and Incident Coordination | P11 | 06, 20, 21, approved independent response plan | `incident.escalated` → 16, 17, 18 |
| M24 Training and Qualification Management | P12 | 06, 18, 21, authorised assessor | `qualification.expiry-changed` → 02, 05, 06, 12 |
| M25 Customer Relationship Management | P09 | 07, consent, 20 | `crm.followup-due` → 20, 26 |
| M26 Analytics and Reporting | P13 | Scoped source projections, freshness and policy | `report.run-completed` → 20, 21, 27 |
| M27 Aviation Intelligence and AI | P14 | Named read ports, caller scope, budgets, 21 where relevant | `agent.proposal-created` → review queues including Studio |
| M28 Global Aviation Integration Network | P16 | 01 mandate, named credentials and versioned provider ports | `connection.health-changed` → 19, affected domains, support |

## Behaviour, boundaries and exceptions

The register gives individual acceptance checks. These contracts describe how they work together. **Records described as confirmed by an external source are read-only observations of that source**, not independent authorisations.

### M01 · Organisation Management
Applicant submits → reviewer verifies → workspace activates after owner acceptance. Manage effective legal profile, ownership, departments, sites, branches, organisational relationships, operating model, workflows, permissions and settings with versioned change review. Resolve disputed identity through re-verification, never a support edit. [Full lifecycle](05-tenancy.md).

### M02 · Flight Operations Management
An operations coordinator plans dated legs using airport codes plus stable IDs, UTC instants and local schedule zones. Validate leg order, overlapping allocations and approved reference versions. Publish a schedule revision, record authorised status observations, notices and a disruption case with assigned response tasks. Keep plan, actual and source times separate in the activity log and reports. Conflicting or stale input is flagged and reconciled; this module does not dispatch, clear or control aircraft.

### M03 · Airport Management
Airport managers maintain profile → terminals/areas → facilities, gates/stands and resources, providers, service windows and maintenance closures. Coordinate a service request, allocate capacity in a transaction, update completion and report utilisation. Prevent overlapping exclusive bookings and consumption beyond shared capacity; closures flag impacted assignments for human reassignment. Parking and customer services expose only published availability, not unrestricted access to facilities.

### M04 · Aircraft Management
Registry staff record a stable airframe, dated registration, owner/operator/lease periods, documents, component installation/removal, history, utilisation readings with units and assignment intervals. Check serial uniqueness and conflicts; abnormal counter corrections require a superseding reading and evidence. Distinguish business availability from authorised technical status. Retirement retains history. Maintenance evidence and lease terms link without changing ownership implicitly.

### M05 · Maintenance and Airworthiness Management
A planner derives due work from approved inputs and usage, records a defect, plans work orders, allocates eligible personnel and traceable components, records inspection evidence and routes controlled internal review. Check document revision, authorisation basis, valid qualifications and reviewer independence. An external release reference must be verified with source and signer; missing/expired evidence keeps status awaiting authority. Never calculate or issue an independent release. Preserve technical history and discrepancies.

### M06 · Crew and Workforce Management
HR registers → invites → verifies → assigns a scoped employee. Teams roster responsibilities, record attendance, leave requests and decisions, review training and qualification evidence and re-evaluate assignments when availability changes. Check overlapping shifts, approved duty-rule packs and qualifications for the full interval. Unknown duty legality blocks confirmation pending authorised review. [Membership transitions](06-identity.md) do not erase employment history.

### M07 · Passenger and Customer Management
A person travelling is not necessarily the booking customer. Maintain proven account/passenger links, contact preferences, scoped consent, service history, communications, complaints, special assistance and cases with owners, escalation and outcomes. Separate sensitive details from routing summaries. Do not merge profiles from name/email similarity. Respect privacy holds and withdrawals independently of essential service notices.

### M08 · Reservations and Ticketing
Search authorised inventory → price/availability with expiry → temporary hold → seats and passenger details → hosted payment intent → provider order and issuance confirmation → notifications. Track segment, ticket/coupon and settlement states separately. Amend, cancel and request refund against versioned provider rules and quotes. On expired offer, duplicate seat, uncertain provider outcome or charged-but-unissued sale, reconcile first; never blindly resell or charge twice. Approval precedes consequential refunds.

### M09 · Departure Control
Verify booking and journey entitlement with authorised sources. Record check-in request and provider receipt, processing events, boarding status and departure activity separately from reservations. Store provenance and time per observation; issue or display boarding documents only through supported, authorised sources. Conflict, unavailable DCS or stale reference leads to pending/manual referral, not an inferred boarding decision.

### M10 · Baggage Management
Link journey, tag issuer, tag and travel date → accept authorised tracking scans → order observations by source sequence/time and preserve corrections. Open enquiry, lost, delayed or damaged case, collect approved evidence, assign service task, update customer and record reviewed resolution. Duplicate or impossible observations prompt investigation rather than overwriting history. Limit portal disclosure to proven links.

### M11 · Cargo Management
Customer requests space → confirm booking → create shipment, pieces and documentation → plan handling/warehouse tasks → record custody and tracking transitions → verify delivery evidence → emit billable facts. Validate units, custody continuity and required documents. Exceptions such as missing pieces or unapproved regulated handling stay on hold for qualified personnel. Customer tracking and invoice links are filtered projections.

### M12 · Ground Operations Management
Coordinator opens a turnaround for a leg, accepts service requests, reserves equipment, assigns responsible staff and sequences tasks and dependencies. Record completion evidence and delays, escalate conflicts or unavailability, notify operations and report turnaround performance. An internal checklist is not clearance for departure. Do not send control commands to equipment.

### M13 · Finance and Accounting
Firm finance configures chart, dimensions, cost centres, periods and budgets. Derive receivables/payables from accepted sources, invoice, collect or pay after approval, allocate, reconcile statements and report income, expenditure, balances and exceptions. Post balanced immutable entries, reverse rather than edit, reject closed-period writes and enforce independent approvals. [Separate from platform revenue](15-billing.md).

### M14 · Procurement and Supply Chain
Requester submits need and budget → solicit comparable quotes → record selection and independent approval → issue versioned purchase order → record partial receipts, inspection and inventory movement → match against invoice. Approval limits, supplier status, units, variance tolerances and segregation are checked at commitment and payment. Hold unmatched or excess quantities. Returns create reversing movements. Report spend and open commitments.

### M15 · Supplier Management
Register counterparty and representatives, verify evidence independently, approve capability categories, publish catalogue, link contracts, quotes, deliveries and invoices, exchange approved documents/messages and calculate dated performance metrics. Expired documents, payment detail changes or disputes trigger review before new commitments. The supplier portal does not confer internal purchase approval.

### M16 · Safety Management
Receive protected report → classify hazard → assess likelihood, impact and residual risk with versioned matrix → assign corrective/preventive actions → investigate → independent effectiveness check → close or reopen. Track evidence, responsible humans and trend dashboards with confidentiality thresholds. High-risk unresolved reports escalate through approved procedures; AI and aggregate scores cannot decide closure.

### M17 · Security Management
Record access events, policy versions, personnel authorisations and device risk signals. Classify incident, assign restricted investigation, preserve evidence, seek approval for response, record follow-up and report to authorised roles. Expiring or withdrawn personnel authorisation constrains dependent duties. Platform identity defence exists from P01; this module is a firm's case management, not the SYSTEM console.

### M18 · Regulatory and Compliance Management
Qualified compliance staff map authoritative country/operation requirements and effective dates to obligations, owners, inspections, audits, findings and retained evidence. Submit approved packages through permitted channels and record receipts, due dates and reports. A sent packet is not regulator acceptance. Unknown applicability or a conflicting policy version is an open issue, not compliance.

### M19 · Airspace and Navigation Integration
Register permitted data product → validate licence, source, signature where available, schema/profile, revision and validity window → retain immutable original and normalised snapshot → expose dated read-only information to authorised consumers. Monitor availability, conflicting versions, stale intervals and corrections. No instructions to aircraft, navigation infrastructure or ATC. [Standards assessment](11-integrations.md).

### M20 · Communication and Collaboration
Publish to approved internal, department, assignment or external recipients; support threaded task discussions, announcements, meeting records, operational and approval notifications and approved file references. Enforce audience when reading and delivering. Record attempted, delivered, acknowledged and failed separately. External channels require an authorised contact and purpose. Delivery never equals approval. Escalate missed critical notifications over established independent procedures.

### M21 · Document and Records Management
After quarantine approval, classify record and owner, stage immutable versions, review, release, grant scoped sharing, index permitted text, track expiry and supersession, enforce retention and holds and record view/download history. A safe file is not an approved business document. Revocation removes future retrieval and invalidates derivatives. Legal holds override deletion schedules but not access restrictions.

### M22 · Contracts Management
Register parties and roles, store reviewed agreement versions and signature evidence, assign obligations, milestones, renewal and notice deadlines, route approvals and monitor reports. Distinguish signed, effective, disputed, expired, renewed and terminated. Verify external signer authority. Renewal notifications never silently extend a contract. Keep prior terms for affected obligations.

### M23 · Emergency and Incident Coordination
Human responder registers incident and classification, activates approved coordination plan, assigns roles, communicates, acknowledges or escalates, preserves evidence and records recovery decisions and reports. Require independent post-incident review and tracked corrective actions. Operates beside external emergency response, not in place of it. Tenant incidents, platform outages and SYSTEM recovery have distinct permissions.

### M24 · Training and Qualification Management
Approve programme and course version, accept application and enrolment, maintain student profile, attendance, fee links and authorised documents. Record assessment and competencies; an authorised assessor reviews evidence. Confirm qualification only with valid authority, scope and expiry. Notify, expire and re-evaluate affected assignments. Attendance alone cannot confer competency. Preserve revoked evidence with reason.

### M25 · Customer Relationship Management
Convert consented enquiry to lead, account and versioned opportunity stage, assign follow-ups, link quotes and permitted service history and communications. Report conversion and response with defined denominators and dates. Respect consent and opt-out independently of operational contacts. Private charter uses an approved quote and booking request, not automatic flight approval.

### M26 · Analytics and Reporting
Build versioned metric definitions and authorised dimensions for operational, finance, workforce, aircraft utilisation, airport performance, customer, cargo and safety reports. Allowlisted query builder, schedules, bounded exports and accessible charts/tables must honour row/field scope at definition, execution **and delivery**. Label source, latency, exclusions, currency, time basis and incomplete coverage. Suppress small sensitive cohorts and restrict joins. No raw SQL or invisible cross-tenant benchmarking.

### M27 · Aviation Intelligence and AI
Select a versioned agent and approved provider, reserve budget, retrieve only current permitted evidence, validate output and stage a cited proposal for a qualified human. Record tool decisions, costs, failures and review. Missing authority, context or budget stops the run. [Fifteen agent contracts](12-ai.md) are mandatory; a general chatbot is not a substitute.

### M28 · Global Aviation Integration Network
Approve provider and credentials → configure scope and schema → test → enable named direction → monitor usage, retries and reconciliation → revoke or rotate. Govern external APIs, legacy import/export, partners, webhooks, event messaging and vetted marketplace packages through one control contract. Preserve raw source references and replay-safe receipts. No implicit data sharing or certification.

## Resolving dependency cycles without false completion

- **Before P06:** minimal immutable audit, config, signed proof references and required identity/verification quarantine slice must precede uploads and approvals at P03–05. If no gateway exists, accept no uploads. Expand into the complete records/workflow service at P06, do not bypass it.
- **P07–09:** seed authorised synthetic reference contracts for journeys, bookings and qualifications; P08 can test DCS and baggage against those contracts. Link real M07/M08 records in P09 and re-run P08 journeys. Offer no ticket or regulated readiness claim from a contract test.
- **P08–12:** consume named, reviewed external qualification/approval evidence until M24 supplies its projection. Unknown validity fails closed. Service fees and quotes can produce pending billing facts; only M13 can post the firm's books. Confirm cross-links after P10/P12.
- **P14–19:** meter usage and enforce conservative local limits before paid entitlements. Provide provider ports early; P16 centralises transport governance. The Website Builder agent outputs a typed draft against the schema before the P17 editor exists. Test round-trip again at P17. Do not call paid connections live before external verification.
- **P20–22:** minimal applicant, ADMIN reviewer and independent privileged controls precede real onboarding; these phases complete the respective surfaces. Deferred end-to-end checks have later named gates; a failed in-phase check stops progression.
