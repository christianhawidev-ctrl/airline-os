# 15 · Finance, subscriptions and revenue architecture

[Review pack](25-review.md) · [Payment transport](11-integrations.md) · [Financial entities](data/commerce.md)

## Two owners of money

| Plane | Merchant, parties and source | Who may operate it |
|---|---|---|
| M13 **firm business** | Firm's own business and approved merchant arrangements: tickets, cargo, parking, fees, charter, supplies, expenses and customer payments | Scoped firm finance staff; customers see their authorised receipts only. No ADMIN book access. |
| **Aviation OS commerce** | Platform's plans, add-ons, contracts, usage, marketplace, invoices, refunds and amounts due from firms | ADMIN Revenue Centre under separation of duties; firm Subscription and Billing Centre sees only its contract, entitlements and bills. |

Use distinct databases/owners, ledgers, merchant references, secret namespaces, callback verifiers, idempotency domains, invoice sequences, reconciliations and roles. Reuse audited money calculation **code**, not records. A signed usage projection with a stable service reference may cross the boundary, not a passenger itinerary or firm ledger. Firm accounting for the platform invoice is an explicit authorised import, not double writing. Do not assume Aviation OS can hold or split funds, act as a travel agent or be merchant of record for firms. Require legal and provider approval before enabling each model.

## Configurable commercial catalogue

No final price, currency, entitlement quantity, tax or discount is assumed. Version a product, plan, feature, metric, rate schedule, region, currency, validity, tax category, approval and commercial terms. Publish immutable revisions only after independent review. Never silently change historical invoices. Missing applicable price prevents automated charging and offers a reviewed quotation.

| Offer | Configurable units and rules |
|---|---|
| Base subscription | Workspace, identity, basic workforce, core security, basic records, communication, reports and core functions. Essential security and safety controls are mandatory in every tier including restrictions. |
| Modules and packages | Per-module or bundle entitlements for flight, airport, aircraft, maintenance, reservations/ticketing, departure, baggage, cargo, ground, procurement, contracts, training, advanced CRM/analytics, network and configurable others. Validate prerequisites and incompatible jurisdictions before quoting. |
| AI | Included metered allowance, overage, prepaid credits, per-operation or document processing, advanced agents and BYO key platform charges. Track provider cost separately; no unlimited unbounded runs or duplicate charge for overlapping units. |
| Integrations | Setup line, recurring connection, API volume, advanced package and marketplace commission. Differentiate failed retries, included events and billable logical calls by contract. |
| Studio | Subscription, premium templates, generation credits, portal packages, booking components, analytics, team seats, domain/deployment controls. **Hosting billed directly by firm's provider.** |
| Exports and applications | Allowance by release/artifact, paid packages, custom generation, migration, maintenance, updates and technical support. A retry of the same paid export is not a new unit. |
| Support | Standard, priority, business and enterprise contracts, named account management, covered hours, response targets and escalation paths. Acknowledgement is not guaranteed resolution of an aviation emergency. |
| Enterprise | Contract-specific implementation, migration, custom integrations, private/hybrid deployments, advanced identity, workflows, reporting, training and negotiated agreements. |
| Marketplace | Approved integrations, extensions, workflow/site templates, reports, AI tools and developer applications. Versioned agreement, commission basis, delivery evidence, refunds, disputes and publisher statements. No unauthorised payouts. |

### Subscription lifecycle and measurement

1. Billing manager selects an approved offer. Resolve contracting entity, region, plan revision, module prerequisites, payment terms and effective dates on server. Show renewal, proration, cost assumptions, grace terms and actual quote expiry. Capture acceptance and approvals. Contract override must identify the exact catalogue terms it replaces. Conflicts route to review.
2. States `proposed → pending activation → active → change scheduled / past due → grace → restricted → settled/reactivated or closing → archived`. Record every change with effective boundaries and notification receipts. Cancellation at term and suspension for security are distinct causes. Effective-dated entitlements are signed projections into the tenant cell; check current policy and epoch before use. Never turn entitlements into user grants.
3. Meter **one** immutable usage fact per logical `(issuer, operation, metric, period basis)` with occurred/received time, exact quantity/unit, tenant contract reference, environment, source version and correction reference. Enforce non-negative normal usage and explicit reversing events. Resolve period boundaries in contract zone; handle late events with adjustment lines, not editing closed bills. Exclude simulations, duplicate webhooks and non-billable retries. Reserve hard caps before expensive work.
4. Rate against pinned contract and price version. For a metered item: eligible units = confirmed units minus reversals; billable units = max(0, eligible minus applicable included units); apply tiers to incremental units only. Apply approved credit, discount, proration and tax sequence **as defined by jurisdiction and contract**; prevent negative quantities and double consumption. Document rounding level, minor-unit exponent, FX rate source/time and tax basis. Snapshot all inputs, breakdown and totals. Refuse ambiguous rules.
5. Generate draft → validate → authorised issue with immutable invoice lines, currency, numbering, due date and evidence. Post balanced platform entries. Apply payments/credits by allocation, distinguish accrued/recognised revenue, receivables, cash and deferred balances. Period close requires balanced books, reviewed exceptions and signed reconciliation. Corrections use credit/debit notes and reversing entries. Reconcile provider cost separately from revenue.
6. Give prior notice and a **fair, configurable, reviewed non-zero grace period** after missed settlement, with retry/appeal and contact path. Do not automatically suspend because a callback is missing. After confirmed expiry restrict new premium commitments, not essential safeguards, staff security, review, authorised read/export, lawful retention, continuity procedures or settlement. Never delete customer data just for non-payment. Honour outstanding bookings, obligations and agreed transition duties via authorised channels. Confirm funds and permissions before reactivation; invalidate stale entitlement caches.

## Payment flow and reconciliation

```mermaid
sequenceDiagram
  participant U as Authorised payer
  participant B as Owning billing service
  participant P as Approved provider
  participant R as Reconciler
  U->>B: Pay approved invoice or accepted order reference
  B->>B: Check authority, derive amount, persist unique intent
  B->>P: Initiate with stable merchant reference
  P-->>U: Hosted approval or provider instructions
  P-->>B: Provider notification to bound receiver
  B->>B: Verify and persist inbox receipt, deduplicate
  B->>P: Confirm authoritative state when required
  B->>B: Validate merchant, reference, currency, amount and transition
  B->>B: Apply once, balance journal and issue receipt
  R->>P: Retrieve permitted settlement evidence
  R->>B: Match totals or assign discrepancy
```

- **Cards:** use hosted/tokenised provider flow. Never collect/store raw PAN, security code, PIN or payment credentials in forms, logs, exports or support records. Confirm applicable assessment obligations. Browser success redirects do not settle anything.
- **M-Pesa where supported:** contract for the relevant country/product, approved merchant identifier and endpoints, server-held credentials, reference and transaction-status facility. Request provider-mediated customer authorisation, never a PIN. Validate callback using that product's documented verification and independent authenticated lookup when needed. Do not assume universal webhook signatures. Without verifiable evidence, hold pending independent reconciliation; do not auto-credit.
- **Bank transfers:** unique remittance reference and approved bank connector or authenticated statement import through the file gateway. Match account, currency, amount, date and unique line. Unmatched/partial/excess payments go to suspense and independent review. No screenshot as final proof.
- **All rails:** separate `created`, `action required`, `pending/unknown`, `authorised`, `captured/confirmed`, `settled`, `failed`, `cancelled`, `disputed`, `partially refunded` and `refunded` where supported. Evidence and allowable transitions depend on the rail. Do not regress on delayed messages. Use [verified callbacks](11-integrations.md), unique provider and business references and an atomic posting guard. Query rather than repeat uncertain financial requests. Reconcile daily and at close with statements, fees, settlement batches and residual exceptions. Timers alert on unresolved intents. No automatic write-off.
- **Refunds:** distinct request, reason, policy, approval by another eligible actor, step-up, original payment and currency. Lock available settled/captured balance net of pending and completed refunds, reversals and disputes. Reference the original rail unless reviewed exception. Exact-once accounting per accepted provider effect; link credit note and receipt. Reconcile partial, duplicate and failed refunds. AI cannot sign.

## M13 accounting and surrounding controls

Company books define fiscal calendars, chart, reporting currency, cost centres, tax rules, budgets and effective FX policies. Record receivables, payables, accruals, credits, cash movements and allocations by party and business source. Use exact numeric values, never binary floats. Balance debits and credits in functional currency per journal; validate transaction currency groups and record explicit FX/rounding postings. Lock open period, numbering and source references; enforce aggregate invariants via transaction and deferred database checks. Posted entries are immutable. Corrections reverse and replace with evidence. Reconcile trial balance, ageing, income/expenditure, budget variance, cash, supplier and customer statements to underlying source totals. Require review of currency conversions and closed-period adjustments.

M14 reserves budget, routes quote/PO approval and matches order, receipt and invoice by item, price, unit, tax and allowed variance. M15 controls supplier changes with independent bank-detail verification. M22 supplies obligation dates and terms. Maintain separate buyer, receiver, poster, signatory and reconciler privileges. A quote or internal approval alone does not move money. Local synthetic events test both ledgers independently. Final accounting, tax, pricing, consumer and payment obligations require specialist review (X09–11, X19, X28).

**Centres:** ADMIN manages effective plan revisions, subscriptions, modules, AI/API/integration/Studio usage, exports, support and enterprise contracts, discounts, invoices, credits, payments, refunds, reconciliation exceptions and revenue analysis by period/currency. Firm managers inspect one contract, included and consumed units, caps, renewal, bills, receipts, disputes, settlement and approved changes. Both show pending vs confirmed effects, audit links and safe exports. Never sum different currencies without a disclosed conversion policy.
