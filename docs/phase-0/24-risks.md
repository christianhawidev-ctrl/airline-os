# 24 · Risk register, scope conflicts and owner decisions

[Review pack](25-review.md) · [Threat controls](17-security.md) · [Dependencies](23-dependencies.md)

Initial qualitative assessment, **not accepted residual risk**. Likelihood and impact: L low, M medium, H high, C critical. Priority 1 = gate blocker until mitigated for affected operation; 2 = active risk requiring evidence and owner review; 3 = monitor. Roles below are responsibilities to assign, not staff already employed. Review at every gate and on material incident, architecture, provider, data or jurisdiction change. Record dated residual rating, decision, evidence and next review before releasing. No blanket risk waiver for safety or authorisation failures.

| ID · likelihood/impact · priority | Risk and early indicator | Mitigation, recovery or stop condition | Owner · checkpoint |
|---|---|---|---|
| R01 M/C · 1 | Operational support mistaken for certified authority; users treating stale observations as clearance | No command path or automatic release; explicit source, time, human review and independent fallback. Disable ambiguous workflow. | Aviation lead · P08/P26 |
| R02 M/C · 1 | Tenant leakage through queries, joins, caches, jobs or exports; unexpected ID/count in denial tests | Composite FKs, forced RLS, scoped app and negative matrices; isolate affected cell and investigate immediately. | Security/data · P04 onward |
| R03 M/C · 1 | Insider, compromised ADMIN or recovery lockout; unaccounted privilege change | Independent SYSTEM identity, interlock, dual control, external receipts, lost-key drills; freeze elevation if custody is uncertain. | Guardians · P03/P21 |
| R04 M/C · 1 | Fraudulent firm, owner or employee; duplicate registry or role self-benefit | Independent source checks, change notifications, last-owner transaction, re-verification and appeal; freeze disputed change. | Verification · P04/P05 |
| R05 H/H · 1 | Unknown national obligations, excessive retention or cross-border processing | Country packs and counsel, data map and minimisation, explicit residence and holds. No real intake until approved. | Privacy · P04/P26 |
| R06 H/H · 1 | Unscanned or malicious asset released; growing quarantine backlog | One gateway, immutable release digest, sandbox, scanner health, recall. Disable release, never bypass. | Records · P06 |
| R07 M/C · 1 | Duplicate payments, revenue conflation, incorrect tax/FX; statement differences | Two ledgers, immutable balancing, separate merchants, idempotent effects and independent reconciliation; hold disputes. | Finance · P10/P19 |
| R08 H/H · 2 | Aviation standards or providers inaccessible, version drift; conformance failures | Versioned adapter, licence review, synthetic contracts, staged activation. Stop affected link; reconcile via authorised provider. | Integrations · P08/P16 |
| R09 H/H · 2 | Delayed or duplicated events, data conflicts or offline splits; missing sequence or aged outbox | Authoritative owner per field, expiry, replay receipt, version compare, human conflict queue. Freeze ambiguous effects. | Platform engineering · P06/P24 |
| R10 M/C · 1 | Misleading AI or unauthorised retrieval; citation, permission or cost discrepancies | Per-agent scope, output checks, no execution, hard reservation limits and reviewer. Disable agent, investigate and reconcile charges. | AI steward · P14 |
| R11 M/C · 1 | Untrusted hardware or invasive monitoring; unknown identity, expired assessment | Segmented adapter, minimal operation grants, consent/legal review, suspension and retained evidence. No control pathway. | Device lead · P15 |
| R12 M/C · 1 | Studio/extension compromise, domain takeover or secret export; site digest or DNS mismatch | Isolated builds and origins, immutable releases, domain recheck, scanning and signed manifests. Revoke target and recover reviewed release. | Release/security · P17/P18 |
| R13 H/H · 2 | Migration loss or legacy mismatch; missing IDs, totals or undocumented authority | Mapping dry run, rejection report, source ledger, parallel comparison, cutover fence and tested compensation. Abort on unresolved differences. | Migration owner · P07/P16/P25 |
| R14 M/C · 1 | Unrecoverable backups, lost keys or audit rollback; failed restore/verification | Separate encrypted copies, witness, split custody, measured restores and independent escalation. No release on failed drill. | Reliability · P21/P24 |
| R15 M/H · 2 | Performance or noisy neighbour; p95, lock waits and queue age rising | Bound work and reserve critical capacity, query plans, cell split and failover load tests. Shed optional work first. | Reliability · P24 |
| R16 H/H · 2 | Zero initial budget conflicts with global production, staffing and external fees | Local-first work with cost inventory, explicit external gates and capacity quotes. Never imply free production. | Product owner · all phases |
| R17 H/H · 2 | Programme size causes disconnected CRUD or regressions; missing trace IDs or delayed dependencies | Incremental contracts and integrated journeys, register reviews, gated regression and no shortcut via UI. Reopen failed requirements. | Engineering/QA · all phases |
| R18 M/H · 2 | Sole operator cannot enforce independent approvals; approvals waiting or shared logins | Identify authorised alternative reviewer/mandate; prohibit self-approval and leave high-risk actions blocked until staffed. | Product/governance · P05/P21 |
| R19 M/H · 2 | Localisation, accessibility or time ambiguity; translated clipping and missed local deadlines | Zone-aware timestamps and test clocks, international input, manual assistive testing, fallback contact and localisation review. | UX · P02/P23 |
| R20 H/H · 2 | Native or hosting export overpromises portability; unavailable runtime, unlicensed component or store rejection | Support matrix, clean builds without platform calls for independent mode, firm-held signing and remediation. Reject incomplete export. | Studio owner · P18 |
| R21 M/H · 2 | Software supply chain compromise; unexpected package, unsigned artefact or migration drift | Locked dependencies, minimal CI privileges, review, provenance, secret checks and isolated deployment. Rebuild from approved source. | Release engineering · P01/P25 |
| R22 M/H · 2 | Misleading analytics or snooping; stale projections or tiny cohorts | Source watermark, authorised dimensions, de-identification, suppression and tie-out. Withdraw/rebuild flawed reports. | Data owner · P13 |

## Conflicts resolved by design

| Apparent conflict | Resolution and reason |
|---|---|
| “Finish all phases” vs “Phase 0 only” | P00 preserves total scope, delivers documents and stops. Explicit owner approval is the entry condition to P01. |
| Unified product vs independent workspaces | One modular release, one trusted tenant at a time, explicit bilateral exchange. Convenience cannot grant implied data access. |
| Modular monolith vs independent SYSTEM | Keep business domains in-process. Isolate recovery identity, control channel, executable and evidence because the primary application may itself be compromised. |
| ADMIN verifies firms vs firm controls identity | ADMIN reviews an applicant's evidence; firm officers originate changes. SYSTEM can contain access, not rewrite the legal record. |
| Immediate suspension vs due process | Stop one access binding now; record a separate reasoned employment process, audit, review and reinstatement rights. |
| P04 verification before P06 uploads, P08 references before P09/P12 owners | Bring complete minimum controls forward or refuse the operation. Define provider ports and labelled local contracts, then re-test joined workflows. Never confirm from a missing dependency. |
| Zero budget vs non-negotiable live checks | Local tests and designs proceed independently. Production provisioning, certification, security and service approval remain distinct external gates. |
| Paid features vs essential protection | Entitlements restrict new paid effects, not safeguards, retention, approved exit/export and independent fallback. No automatic data deletion for nonpayment. |
| AI, integration and automation vs accountability | Deny autonomous consequential effects. Recheck reviewed facts and conduct the real operation through separately authorised services. |
| Offline and global reach vs revocation/residency | Only small low-risk expiring drafts offline, never offline approval. Region-local write authority, authorised replication and revalidation on sync. |
| Immutable audit vs correction and privacy | Keep minimised integrity facts and separate encrypted identity references. Append corrections, apply approved retention/holds and lawful minimisation. Resolve conflicts with counsel before processing. |
| Theme freedom vs safety | Presentation only, no certified instrument imitation, role change or hidden mandatory warnings. |
| Independent exports vs platform dependency | No hidden API reliance. Package full selected dependencies or refuse that export configuration and identify the missing licence or runtime. |

## Unresolved questions and decision deadlines

These are proposed defaults, not decisions attributed to the owner. Safety, legal, payment, personnel or commercial answers must not be inferred from location or project name.

| ID · before | Decision required and responsible reviewer | Safe interim position |
|---|---|---|
| D01 · P01 | Owner: approve P00 and the modular monolith, trust boundaries and local-first approach? | Stay in documentation; no implementation without explicit approval. |
| D02 · P01 bootstrap | Owner: Windows version/other OS, RAM/disk, installation restrictions, native PostgreSQL or optional containers? | Recommend native PostgreSQL for a beginner if supported; verify prerequisites and free licensing first. No purchase. |
| D03 · P02/P04 | Product owner: first **synthetic** operator type, workflows, languages, locale, currencies and time zones for examples? | Use unrelated fictitious organisations and international test cases, no inferred official market or branding. |
| D04 · P03/P21 | Security owner: who may be independent guardians and witnesses, where will keys be held and how will sole-owner recovery be authorised? | Local tests with distinct actors only; no real privilege without custody, quorum and loss drills. |
| D05 · P04 | Legal/aviation owner: first jurisdictions, registration authorities, legal entity rules, residency, retention, consent, minors, biometrics and notification obligations? | No live data or real verification until qualified review and authoritative rules. |
| D06 · P05/P08 | Operator: departmental structure, duty rules, qualifications, required approvers, incident and external fallback procedures? | Synthetic policies and deny uncertain regulated duties. |
| D07 · P08/P16 | Integration owner: authoritative systems, protocols, licensed profiles, scope per field, test access and service levels? | Simulated contracts and external references only. Never claim live interoperability. |
| D08 · P09/P19 | Finance/legal: contracting entity, merchant-of-record per channel, countries, M-Pesa product, other rails, fiscal rules, tariffs, usage units, tax and grace terms? | Separate synthetic books, no final prices, real charges or automated tax assumptions. |
| D09 · P14/P15 | Data and security owners: approved model terms, hosting, budgets, retention, hardware classes, biometric basis and evidence standards? | In-process synthetic responses and devices only. Sensitive egress disabled. |
| D10 · P17/P18 | Firm owner: hosting choices, data portability, source licensing, custom domains, developer account and native signing responsibilities? | Design both export models, local build targets only, no provider bill or store promise. |
| D11 · P23–26 | Operations: pilot volume, peak profile, supported regions, availability and restore objectives, backup custody, support hours, escalation and budget? | Treat targets as engineering hypotheses. No SLA or production launch. |
| D12 · P26 | Owner and qualified reviewers: who signs off safety, law, security, user acceptance, release and incident command for each deployment? | Remain non-production until named approvals are on record. |

Record answers as dated decisions with rationale, alternatives, scope, impact, affected requirement IDs, migration/test implications and owner. Keep the earlier decision when superseded. Never ask for credentials as answers.
