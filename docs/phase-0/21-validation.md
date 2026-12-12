# 21 · Testing, quality gates and acceptance criteria

[Review pack](25-review.md) · [Phase plan](20-roadmap.md) · [Requirement IDs](02-traceability.md)

**All product tests below are planned, not run.** Q00 checks documents only. The register's individual acceptance checks, phase suites Q00–Q26 and domain scenarios T01–T28 are cumulative. Meeting a single example is not sufficient to close a requirement.

## Gate procedure

1. Freeze requirement revision, expected outcome, phase scope and assumptions. Choose normal, denied, empty, malformed, expired, repeated, concurrent, partial failure, recovery and accessibility cases as applicable. Establish test fixtures, authorised environment and safe teardown. No production data or live operational commands in test.
2. Start with pure domain/transition and property tests (Vitest); add API/adapter contract and integration tests on **real PostgreSQL** with migrations, real runtime grants, object boundaries and worker delivery. Use Playwright for complete user journeys, direct-route denial and keyboard flows. Do not substitute an in-memory database for RLS. Measure performance separately from functional checks.
3. Execute tests and review evidence against exact acceptance text. Every applicable mandatory check must pass, with zero open critical or high severity security, privacy, data integrity, safety or release-blocking defects. Any safety boundary violation, unauthorised result, credential exposure, duplicate financial effect or inaccessible critical path blocks progression. Triage, fix, add a regression, rerun dependent gates. Never waive by changing the expected result after a failure.
4. Record requirement/test IDs, build and migration digest, data/environment label, adapter mode, expected vs observed results, run time, trace references, redacted logs, owner, defects and rerun link. Store protected artefacts separately. Independent reviewer records role, scope, evidence location, date, decision and residual risks. Only then use **Verified**. Production activation requires the matching real service and jurisdiction evidence; a simulator pass is not promotion.

### Minimum shared fixtures

Two unrelated tenants A and B in one cell plus a second-cell test, similar human-readable IDs, an authorised A↔B share with expiry, one person employed by both, a suspended worker, last owner, maker/checker, restricted investigator, expired grant, separate customers (including matching worker email), supplier delegate, two ADMIN roles, two SYSTEM guardians, unauthorised service, device and AI principals. Deterministic UTC and local clocks including day boundaries, daylight-saving overlap/gap, multi-currency minor units, Unicode/RTL, duplicate/delayed/corrected sources, unavailable adapters, failed scanner and isolated recovery target. All synthetic and labelled. Run after fresh install and compatible upgrade, including revocation while work is queued.

### Mandatory isolation matrix

For each sensitive operation use valid same-tenant subject, same-tenant wrong role, another tenant, no tenant, wrong realm, revoked membership, expired delegation and permitted/expired explicit share. Cover list, count, search, detail, mutation, review, files, exports, analytics, AI retrieval, devices, jobs, notifications, events, caches, customer links, privileged grants and deep links. Expected: only explicitly authorised fields, **zero** unauthorised rows, effects or existence disclosures, denial evidence and no other-tenant notification. At DB level use non-owning runtime roles for select/insert/update/delete, composite FK, policy on both old/new row, malformed or absent context, pool reuse after commit/rollback/cancellation, views and new partitions. Independently test the service and the DB: one passing layer cannot excuse the other.

## Phase suites

| Suite | Measurable check and required artefact |
|---|---|
| Q00 | Verify existing repository baseline, 25 indexed deliverables, 28 module contracts and T suites, six access surfaces, seven customer services, 15 agent contracts, all P/Q pairs, unique register IDs/status/links, FK references, diagrams and live blockers. Separate owner approval from structural checks. |
| Q01 | From clean checkout install locked dependencies; typecheck/lint/build, run passing unit and API smoke tests. Migrate empty PostgreSQL, reverse safe changes and reapply; schema mismatch or disconnected DB fails readiness but exposes no details. Missing/unsafe config fails startup. Check logs contain correlation, not secrets. |
| Q02 | Six valid routes; anonymous direct calls cannot retrieve protected HTML, data or actions. Exercise five environments with unchanged access results; keyboard-only, 320/768/1440px layout, zoom, contrast, motion and loading/empty/error/denied/success states. No dead controls. |
| Q03 | Registration, contact proof, MFA enrolment, verified login, rotation, idle/absolute expiry, logout and controlled recovery. Replayed/expired token, wrong audience, reused factor and revoked session all fail. No ADMIN session works at SYSTEM. Test Windows launch order when routes exist. |
| Q04 | Concurrent application approval retries create one verified workspace, not two. Isolate applicant evidence. Run full isolation matrix at API and PostgreSQL. Reject self-asserted tenant, invalid legal changes and unsigned shares. Validate controlled exchange expiry and ownership continuity. |
| Q05 | Invite reused once at most. One worker with A/B membership loses A immediately on suspension while B still works; historical records unchanged. Test termination, contract expiry, revocation, transfer and independent reinstatement, temporary grant expiry, role-edit self-benefit and two concurrent last-owner actions. |
| Q06 | Busy quota: accepted bytes never exceed reservation. Spoofed, over-limit, uninspectable, unsafe SVG, unavailable scanner, failed CDR, digest change and revoked release never served. Successful tested scan plus required review releases exact bytes. Check task dependencies, approval changes on edit, retention hold and search/file/share denial. |
| Q07 | Concurrent demands for last stand or exclusive asset allow one winner only. Verify closures, capacity, time zones, asset lease, component and utilisation histories, correction provenance and retirement. |
| Q08 | One schedule revision drives affected tasks, exceptions and authorised notices exactly once. Membership, training or qualification expiry blocks assignment. Disconnected feeds remain unconfirmed and dated. Verify no certified approval, navigation or control effect and exercise independent fallback with authorised operators. |
| Q09 | Run all seven customer journeys, both own link and unrelated account, using firm branding. Matching email never grants worker access. Test seat contention, payment-without-ticket, provider changes, refund request, private notes and failed service. Record P10/P12/P16 dependencies explicitly. |
| Q10 | For every journal credits equal debits; reject closed period and unbalanced entry. Independently approve and match supplier, order, partial receipt and invoice. Concurrent refunds cannot exceed available amount. Reconcile provider totals, out-of-order events, currency and amount mismatch. No cross-book write. |
| Q11 | Safety report with restricted identity, hazard, risk, corrective action and independent closure; security evidence preservation; country-pack conflict; submission vs regulator acceptance; escalation timer, recovery and post-incident review. No unqualified acceptance. |
| Q12 | Course enrolment, fees, evidence, independent assessment, expiry and revocation. Attendance alone cannot qualify. Re-evaluate every affected pending duty and work order. Verify external eligibility evidence. |
| Q13 | Tie operational, finance, workforce, utilisation, airport, customer, cargo and safety totals to controlled fixtures. Reject disallowed columns/joins, suppress restricted cohorts, display staleness and recheck revoked recipient before scheduled export. |
| Q14 | For each of 15 manifests test permitted, wrong actor, wrong tenant, revoked document, untrusted prompt, unavailable provider, invented citation, invalid schema, denied tool, missing approval, simultaneous cap and uncertain usage. No unauthorised side effects, no unbounded cost, all attempts traced. |
| Q15 | All eight trust states; revoked identity, expired proof, unsupported action, duplicate observation, different tenant and replay after reconnection denied. Verify alerts, protected history, remediation and independent reassessment. No employee authority. |
| Q16 | Each adapter passes versioned contract, bad schema, replay, timeout after effect, credential rotation, revoke, stale data, outage and reconciliation cases. Validate signed webhook and independent lookup. Restricted egress blocked. Prove marketplace review and uninstall. Production conformance separate. |
| Q17 | Author and restore multi-page branded site, AI edits only draft, keyboard reorder, previews at three sizes, each of 14 functional bindings with success and denied path. Unapproved change cannot publish. Failed deployment leaves last approved release available. |
| Q18 | Build both export models on clean machines, scan archive/history for secrets, verify manifest, schema/migrations and scoped auth. Connected mode cannot exceed grants; independent mode runs without platform endpoints. Verify rollback, native sources, builds, device tests, signing and submission receipts separately. |
| Q19 | Rate synthetic facts under two price revisions and currencies. No duplicate/unverified payment, usage or credit posting. Test grace, restriction, essential controls, settlement/export and no deletion. Reconcile platform ledgers independently and require approval for discount/refund. |
| Q20 | Exercise each ADMIN queue with correct and incorrect role. Verify staff suspension, platform analytics redaction and investigation purpose/field/expiry restrictions. Cannot mutate SYSTEM or erase evidence. |
| Q21 | Simulate unavailable primary auth, compromised ADMIN, guardian loss, tampered or missing checkpoint and outage during an action. Verify independent factors, containment, time-limited purpose, alerts, destructive quorum, safe denial, restoration and no tenant impersonation. |
| Q22 | Crawl all public routes including each module and business family. Verify names, translations, metadata, keyboard, index exclusions, accurate availability/pricing, form receipt and duplicate/abuse handling. Complete verified applicant path with no public private data. |
| Q23 | Rerun all applicable T and Q suites plus unit, API, DB isolation, end-to-end, regression, manual accessibility, security and restore checks. Target WCAG 2.2 AA, no critical/serious automated findings, manual screen-reader, 200% zoom and 320px reflow review. Resolve critical defects before moving on. |
| Q24 | Run measured representative mixed load, constrained dependency, fairness, offline sync, failover, independent backup and scoped restore tests. Compare observed results to agreed service classes and capacity assumptions. Investigate loss, duplicates and tail latency. |
| Q25 | Verify environment isolation, secrets, TLS, certificates, DNS, network policies, signed build, migration rehearsal, storage protection, alert routing, restore and rollback from clean staging. Production configuration rejects simulation and exposed secrets. |
| Q26 | Obtain signed security, privacy, legal, aviation, UAT, provider, recovery, support and release decisions. Review exact build/region, measured objectives, documentation, residual risks, on-call and fallback. No approval from test harness alone. |

### Domain scenario catalogue

These journeys complement each row's acceptance check; the number after T matches M. Include actor, initial data, commands and durable effects in the eventual test case. Test direct APIs as well as visible screens.

| Test | Given → when → required result |
|---|---|
| T01 | Verified owner → restructure branch and propose legal change → no cycles, effective-dated diff and separate review, old identity retained. |
| T02 | Dated leg → revise after disruption → affected roster, handling and communication exceptions trace to one source revision. |
| T03 | Last service space → two simultaneous reservations → one allocation; closure prevents new reservations and flags current demand. |
| T04 | Component on one aircraft → assign to another before removal → reject; approved later movement keeps both histories. |
| T05 | Defect and task → missing qualification or external release → hold with reason, no internal airworthiness decision. |
| T06 | Worker and approved roster → leave, transfer or revoke → invalidate conflicting assignments and sessions, preserve approvals. |
| T07 | Customer with restricted assistance → unrelated support agent reads case → only allowed routing information, no protected fields. |
| T08 | Held offer → charge confirmed but issue times out → pending ticket and reconciliation, no duplicate charge or invented ticket. |
| T09 | Valid booking → delayed departure-control receipt → no boarding confirmation until authorised response; store observed time. |
| T10 | One tag → duplicate scan then delayed/lost/damaged case → deduplicated history, scoped enquiry, reviewed resolution. |
| T11 | Two-piece shipment → one missing custody record → hold full delivery and billing pending reconciliation. |
| T12 | Revised arrival → equipment unavailable → dependent task remains unresolved and assigned, no false completion. |
| T13 | Posted invoice → attempted edit then approved correction → reject mutation, preserve balanced reversal and original. |
| T14 | Partially received order → invoice exceeds tolerance → hold unmatched portion and maintain inventory truth. |
| T15 | Unverified supplier → attempt award → deny until independently verified; portal cannot self-verify or view rival quote. |
| T16 | Protected report → trend calculation and closure → no reporter leak; independent effectiveness review required. |
| T17 | Device alert → investigation → only mandated officers see evidence, custody trail and approved outcome retained. |
| T18 | Changed country pack → obligation reevaluated → preserve old evidence and assign due work, no automatic compliance claim. |
| T19 | Out-of-order licensed revision → consume snapshot → correct active dated revision, conflicting data restricted, no command path. |
| T20 | Discussion participant removed → late delivery job → no payload disclosed, safe failure/receipt logged. |
| T21 | Approved version shared then recalled under hold → deny retrieval and index while preserving required evidence. |
| T22 | Renewal due → reminder and revised terms → no extension until approved, prior obligations still traceable. |
| T23 | Unacknowledged role during incident → timer fires → one escalation and recorded recovery plus post-review. |
| T24 | Trainee fails then passes → issuer confirms qualification → expiry later prevents assignment, both attempts retained. |
| T25 | Lead withdraws consent → scheduled marketing suppressed, lawful service case still handled. |
| T26 | User saved report before role loss → next run or download → deny and log; no stale attachment. |
| T27 | Agent receives misleading evidence → tries unauthorised tool → reject, account for usage and require review of permitted draft. |
| T28 | Callback repeated after response loss → one business effect, verified receipt and reconciliation; revoked installation denied. |

### Reliability test envelope and acceptance evidence

Proposed **engineering benchmark, not a sales promise**: document hardware, region, database size, realistic synthetic data distribution and provider latency. Start with ten isolated tenants and 100 concurrent synthetic users for 30 minutes after warm-up, 80% scoped reads, 15% writes and 5% report/job submissions. Separately test one noisy tenant, hot reservations and burst, soak and dependency loss. Initial target p95 server response below 500 ms for routine internal reads and 1 s for local writes, under 1% unexpected server errors, zero lost or duplicate committed effects. Record p50/p95/p99, queue age, resource use, lock waits, rejection fairness and catch-up. Measure external end-to-end separately. Revise based on agreed pilot workload **before** the gate. Validate all [RTO/RPO classes](18-recovery.md) by timed restore, not paper estimates.

P01 onward use fast tests per change, integrated API/DB/security checks per merge, scheduled broader end-to-end and recovery drills, and full suite on release candidates. Each feature includes working UI states if applicable, accessible feedback, server validation, permission and isolation tests, audit, operational recovery, docs, known limits and named review. Record `requirement → test case → result → evidence → reviewer/date → environment`; include test failures, not just successes. A module has no separate “done” shortcut.
