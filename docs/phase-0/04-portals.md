# 04 · Portal architecture and design system

[Review pack](25-review.md) · [Identity and permissions](06-identity.md) · [Studio](16-studio.md)

The four primary entries are Public, ADMIN, SYSTEM and Firm. Worker and Customer are **separate protected experiences**, not role switches inside an administrator screen. These paths are contracts for future work, not existing URLs.

## Entry and routing contract

| Entry / local path | Trust boundary | Navigation and tasks | Never return |
|---|---|---|---|
| Public `/` | Public site; narrow applicant session for `/application` | Learn, compare solutions, request demo/support, apply, track application, route to appropriate sign-in | Private firm data, application directory, privileged sign-in links that reveal private endpoints |
| ADMIN `/admin` | Dedicated operator origin, workforce-independent issuer and session | Application review, verification, plan catalogue, Revenue Centre, module availability, staff, support, announcements, platform settings, integrations, incidents, health, usage and aggregate analytics | Tenant operational contents by default, SYSTEM keys, recovery authority |
| SYSTEM `/system` | Restricted recovery origin/network, independent executable and identity store | Strong re-authentication, purpose and evidence, time window, security alerts, health, ADMIN containment/recovery, emergency configuration, guardians, drills and immutable audit receipts | Firm identity editing, tenant impersonation, blank-cheque access, history rewriting |
| Firm `/firm` | Member application; selected verified membership plus capabilities | Workspace selection, profile/identity, branding, organisation tree, workforce, module work queues, finance, cases, records, tasks, approvals, collaboration, Studio, customers, suppliers, devices, integrations, subscription, security, audit and reporting | Another firm's records, hidden fields outside scope or platform privileges |
| Worker `/worker` | Workforce issuer; individual experience bound to **one** selected membership | My organisations, duties, permissions, roster, tasks, submissions, training, access requests, notifications, corrections, account/session activity | Aggregate access from other memberships, self-grant or another employee's records |
| Customer `/customer` | Tenant-bound **customer** issuer and session on verified brand/service origin | Account and service picker, own records, support, notifications, documents, hosted payment return | Employee session reuse, other customer records, arbitrary tenant selector, administrative queues |

**Why origins as well as paths:** routes are discoverable and not a security control. In production use separate trusted hosts for public, member application, each customer realm, ADMIN and restricted SYSTEM. Firm/worker may share the member issuer, not an authorisation decision. Tenant-authored sites and previews must be on separate registrable domains from platform secrets. Pin an allowed host/audience/path map at ingress, validate custom-domain ownership and certificate before serving, reject unknown or reassigned hosts, distrust forwarded host headers, no wildcard cookies, credentials or redirects. SYSTEM is not reachable from a public menu. A local development façade may map paths to isolated handlers for synthetic tests only; independent origins and issuers must be tested before using credentials or calling the boundary secure. No browser-to-localhost backend assumptions.

Authenticated layouts validate audience, session, tenant, status and route capability server-side before fetching navigation or data. Route/API checks repeat on direct access, forms, downloads, streams, notifications and background work. On workspace change revoke the old context, cancel requests, close subscriptions, clear user-scoped caches and warn about drafts. Preserve per-tenant history. Reject deep links outside scope with a neutral response. Do not cache private server components globally or prefetch sensitive data across a switch.

## Public site information architecture

| Routes | Required content and interaction |
|---|---|
| `/`, `/about`, `/solutions`, `/solutions/{business-type}` | Distinct international Aviation OS brand, the safety boundary, audience-specific workflows for every [business family](01-product.md), honest availability and links to relevant modules. No imitation of carriers or invented testimonials. |
| `/modules`, `/modules/{slug}`, `/ai`, `/security`, `/integrations`, `/pricing` | Index and individual descriptions of all 28 modules, dependencies, human controls, provider and certification status. Show approved effective tariffs only; otherwise explain pricing components and invitation to request a quote. |
| `/demo`, `/contact`, `/support` | Accessible, minimised forms; validation, consent, abuse controls, case receipt and routed follow-up. No disclosure of ticket history without authentication. Demo uses synthetic data only. |
| `/register`, `/application`, `/sign-in` | Register verified contact, submit legal evidence through quarantine, view only own status or correction request. Sign-in chooses a known audience and validates return destination; no email-based organisation enumeration. |

Server-render indexable approved copy with semantic headings, meaningful alternatives, translated metadata, canonical links, locale alternates, sitemap and crawl exclusions. No private, preview or tracking URL in search. `noindex` is **not** access control. Separate optional analytics consent from mandatory security logging. Broken forms keep safe fields, explain retries and never show an acceptance before a persisted receipt.

## Privileged and working experiences

- **ADMIN:** separate verifier, support, staff-access, configuration, integration-operations, incident and revenue queues. Each case shows assigned operator, scope, purpose, due time, approvals and audit reference. Configuration changes show impact/diff, reviewer, effective date and rollback. No viewing tenant data by clicking a firm name. Request a specific expiring investigation grant instead. Revenue distinguishes contracted, invoiced, received, credited and reconciled values by currency. Suppress identifiable small aggregates.
- **SYSTEM:** sparse, high-contrast independently served emergency console. Start with read-only alerts and external evidence status. Require separate factors, incident, purpose, duration and action scope. Display active restrictions, countdown, second-guardian status and immutable receipt for every step. Drills visibly separated. [Recovery guide](18-recovery.md) is available independently; no dependency on live tenant services for entry.
- **Firm:** persistent active legal entity, role context, location, time zone, source and freshness. Task-first home with exceptions, module directory, search, workflow timelines and evidence drawers, not disconnected totals. Reports drill down only with current row and field access. Settings include departments, branches, jobs, policy, branding, user defaults, country packs, subscription and migration. The Integration Centre controls credentials **by reference**. The Subscription and Billing Centre never resembles the firm's business ledger.
- **Worker:** resolve membership before loading any work, show responsibility and reason for denied actions without leaking resource existence. Support multiple active employers without mixing tasks. Provide personal receipts, sessions, access review and correction status. Requests do not mutate HR facts automatically.

## Customer journeys (separate customer accounts)

Self-registration verifies a contact in **one firm**, collects necessary consent, and creates an unlinked account with no access to a matching name, email, booking reference or worker profile. Link records by proved entitlement and staff-reviewed exceptions. Managed dependants, supplier representatives and delegates need explicit revocable relationships; absent reviewed rules, deny. An account can join more than one service portal of that firm via separate service memberships. Access to a service is not access to every record in it. A tenant's customer service staff act via authorised membership, never by using the customer's session.

| Service path under `/customer` | Journey, source of truth and stop condition |
|---|---|
| `/passenger` | Search provider offers → hold, seat selection and booking → hosted payment → provider ticket receipt → manage/change/cancel, refund request, supported check-in and boarding documents. Show flight notices, baggage enquiries, complaints, special assistance and support. M07–10/M13/M20. No flight eligibility, ticket or boarding claim from payment alone. |
| `/airport` | Browse approved airport and parking services → reserve time/space atomically → pay → confirmation and service notifications or enquiry. M03/M13/M20/M25. Expired availability requires a new quote. |
| `/cargo` | Submit shipment and approved documents, track allowed custody milestones, delivery updates, invoices and support. M11/M13/M21. No other consignment, internal notes or unrestricted warehouse map. |
| `/charter` | Enquire → versioned quote → booking request → exchange required documents → payment workflow. M02/M04/M08/M13/M25. Operator confirmation remains separate. |
| `/maintenance` | Request service, exchange quarantined documents, review quote, communicate and follow customer-visible work-order status. M05/M13/M20/M21. Never a release or engineering sign-off screen. |
| `/school` | Apply, manage own student profile, view courses, authorised training progress, fees and approved documents. M24/M13/M21. No self-awarded qualifications. |
| `/supplier` | Apply and verify counterparty, manage products, quote, view addressed orders, record delivery, submit invoices and communicate. M14–15/M20/M13. Cannot verify self, approve own quote or mark settlement. |

Use the firm's published branding version with accessible fallbacks for each service. Show service operator and, where relevant, payment recipient clearly. Unavailable provider or entitlement means an explained limitation or an actual enquiry workflow, not a dead control. No sample feed presented as live.

## Visual and interaction contract

Use deep navy `#0B1E33`, aviation white `#FFFFFF`, champagne `#D8BD86` as a restrained accent on navy, muted slate `#46596B` and pale neutral surfaces `#F2F5F8` as proposed tokens. Never use light gold for essential text on white. A legible local/system sans serif and tabular figures, approximately 16px base type, scalable headings, 4/8px spacing rhythm, semantic tables, sparse panels and direct action labels support long shifts. Distinguish important states with text and shapes, not colour alone. Provide chart data tables and source times. Distinguish global vs firm identity, unverified applications, test vs live and incident modes at all sizes.

| Selectable environment | Presentation changes only |
|---|---|
| Exterior Aviation | Approved aircraft exterior, airport, runway and hangar media at entry or margins; keep work surfaces quiet. |
| Interior Aviation | Cabin and airport interior imagery, warmer neutral surfaces and calmer spacing. |
| Cockpit | Compact data typography, contrast and trend grids; no certified instrument replicas, flight guidance, artificial horizons or controls. |
| Aviation Control Centre | Coordination timelines, disruption queues and exception emphasis. |
| Executive Aviation | Strategy, financial trends and comparative reporting hierarchy. |

Platform defaults for global surfaces, firm-approved default and allowed personal preferences for branded surfaces; user choice when permitted, then workspace default, then accessible neutral fallback. Accessibility overrides motion/contrast. A theme only changes tokens, layout density and imagery, never policy, fields, query scope or required tasks. A user without finance permissions does not get finance in Executive mode. Privileged warnings and real status remain unchanged.

**Every page state:** name the action and scope; show pending with accessible progress and cancellation where safe; distinguish no records from no matches, denial, offline and stale; provide validation summary plus inline corrections; avoid lost safe input; prevent duplicate submissions; distinguish accepted/pending from completed; show correlation and safe retry on failure. Announce updates without stealing focus. Test keyboard, visible focus, screen readers, reduced motion, contrast, touch targets, zoom, long translations, RTL and responsive layouts at phone/tablet/desktop. Target WCAG 2.2 AA, subject to audit. Hide inapplicable actions; do not ship empty controls. P02 only builds functioning foundations; domain actions appear when their backend and tests exist.
