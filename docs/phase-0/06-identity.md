# 06 · Identity, permission matrix and Workforce Management Centre

[Review pack](25-review.md) · [Tenant enforcement](05-tenancy.md) · [Emergency access](17-security.md)

## Who signs in

| Realm | Identity and proof | Important separation |
|---|---|---|
| Applicant/member | Independently verified contact and credential; approval creates a membership, not a new global administrator. One workforce identity may have many memberships. | Account security ≠ employment ≠ tenant access. Roles live on one membership. |
| Customer | Independently enrolled credential bound to firm and customer account; prove record link, then authorise individual records. | Same email as a worker is never an identity join, automatic conversion or delegation. |
| ADMIN | Dedicated privileged staff provisioning, issuer, credentials and session store. Require approved assignment, phishing-resistant MFA and time-bound elevation for sensitive duties. | Not a directory of tenant users. Normal recovery cannot restore an interdicted operator. |
| SYSTEM | Named independent guardians, distinct authentication infrastructure and recovery material, strong MFA with hardware security keys where supported, trusted endpoint and restricted network. | No password reset through ADMIN, member email or the application database. No permanent shared master credential. |
| Integration, job, device, AI | Separate service principals with named purpose, approved tools and audience, key rotation, expiry and revocation. On-behalf-of work intersects current end-user authority. | No interactive user sessions, owner roles, self-approvals or implicit lateral access. |

### Authentication and session design

- Register with minimised identity and terms. Rate-limit attempts and resend per account hint, network and device. Return generic acknowledgements. Store only hashes of unpredictable, expiring, audience- and purpose-bound, single-use verification/invite/reset tokens; consume atomically. Opening a link alone does not change state. Bind invite to verified recipient and issuer, tenant, proposed role cap and expiry. Never send passwords.
- Passwords: long passphrases, password managers/paste, common/compromised-password screening via a local list, no truncation or arbitrary composition cycles. Proposed minimum 15 characters for password sign-ins; accept at least 64. Store individually salted Argon2id hashes, benchmark memory/time parameters on deployment hardware, version and upgrade on login. Optional pepper held outside DB. Backoff, layered throttles and alerting rather than permanent lockout by strangers.
- MFA enrolment requires recent proof and verified challenge. Prefer WebAuthn/passkeys with correct relying party/origin, challenge, user verification and replay checks. Offer TOTP for non-privileged users with encrypted secrets, replay prevention and hashed one-use recovery codes. Require MFA for privileged identities, firm owners and high-impact actions. Reconfirm the exact target and effect during step-up, not just the presence of an old login. Never let an invitation, SMS or weak recovery remove a stronger requirement. Unavailable privileged factors mean a controlled in-person/independent recovery process, not a weaker silent fallback.
- Recovery: uniform response, throttled, short-lived purpose token plus required additional proof; notify old channels and revoke affected sessions, tokens and trusted devices on success. Lost factors/contact changes require separate review, cooling period and independent notifications. Maintain a safe, accessible alternative proof process subject to fraud review. [SYSTEM follows a different ceremony](18-recovery.md).
- Sessions: random opaque high-entropy identifier, hashed store, host-only `Secure`, `HttpOnly`, `SameSite` cookie (`__Host-` in HTTPS deployments), origin and CSRF verification on unsafe methods, no mutation via GET. Rotate after auth, step-up, scope switch or privilege change; invalidate old IDs. Enforce idle and absolute expiry server-side. Proposed member/customer 30 min idle / 12 h absolute, ADMIN 15 min / 8 h, SYSTEM 5 min / 30 min with ≤15 min action grants. Confirm with shift, accessibility and incident needs. Logout revokes session and clears browser context; support all-session revocation, session inventory and anomaly alerts.
- Store identity and membership security epochs separately. Check current epochs and active binding for each protected request, job, download and streaming refresh. On revocation increment in the decision transaction, invalidate affected bindings and grants, close streams, purge caches, re-evaluate outstanding work and log effectiveness. Credentials for other organisations survive a single membership action. Account compromise can justify separate global identity revocation with evidence.

## How a decision is made

1. Authenticate correct audience; determine one tenant and subject or scoped non-human principal. Resolve trusted resource by tenant. Deny missing/stale context, suspended identity, incompatible trust, expired grant or unapproved organisation state.
2. Check hard platform restrictions, jurisdiction, applicable entitlement and module availability. Mandatory security, approved evidence retention and limited settlement/export use their own non-premium policies. Entitlement alone grants nothing.
3. Match an explicit capability such as `maintenance.order.read`, `workforce.membership.suspend` or `ledger.invoice.approve` from an effective role/assignment. A custom role is a reviewed subset of delegable capabilities; prohibit wildcards that include future actions, reserved platform roles or non-delegable rights.
4. Intersect attributes (branch, job, shift, training validity, amount/currency, location, purpose, device assurance, time), relationships (owner, assignee, department, specific resource, customer grant) and any narrower delegations. Explicit denial wins; unknown attributes deny. Filter fields **before** returning, caching or reporting.
5. Enforce separation of duties, approval digest/quorum, current eligibility and recent step-up. Return deny, require approval, require stronger authentication or permit with obligations (redact, watermark, audit, limit, expire). Record outcome and policy version. Recheck inside the committing transaction and before late dispatch.

**Why combine models?** Role-based access control (RBAC) describes duties. Attribute-based access control (ABAC) narrows when and where. Resource relationships answer “which specific record?” A supervisor title, ability to assign a task, subscription or possession of an ID answers none of these alone.

## Permission matrix (proposed starting templates)

These are **maximum examples for assigned scope**, not automatic grants. Blank authority is denied. Firms can subdivide them. No template grants every module. Two different accounts for the same person do not satisfy independent review.

| Principal / template | Read or request | Mutate when explicitly granted | Second party / forbidden |
|---|---|---|---|
| Visitor / applicant | Public content, own application | Submit own proof and corrections | Never verify or provision own organisation |
| Firm owner or legal officer | Own firm identity, settings, ownership history | Propose ownership, assign scoped administrators, initiate exit | Independent approval, external re-verification; no last-owner removal, inherent payroll or SYSTEM access |
| Firm access administrator | In-scope worker directory, review queues | Invite, suspend, propose roles and reinstatement | Cannot approve own grant or change owner by role edit; independent check on elevated access |
| HR / manager | Assigned employment records and duties | Submit changes, transfers, leave/attendance and qualification evidence | Approver independent of subject; employment action not global account deletion |
| Worker | Own memberships and permitted assignments | Submit authorised records, request access, corrections, leave | No self-grant, self-verification or view of peer HR data |
| Operations coordinator | Assigned airport, flight, aircraft, cargo or ground records | Coordinate, report, request changes | Qualified external authorisation remains mandatory |
| Maintenance planner / inspector | Relevant tasks, controlled documents and eligibility | Plan, record inspection, route evidence | No independent airworthiness decision; do not self-approve |
| Customer service | Assigned cases and minimum linked fields | Update case, request booking changes or refund | No automatic refund, sensitive assistance restricted |
| Buyer / receiver / accounts payable | Relevant quotations, orders, receipt, invoices | Separate requesting, receiving, matching and posting duties | No single actor to create vendor, approve, receive and pay; approval bands by currency |
| Finance reviewer / signatory | Scoped ledger, exceptions and proofs | Review balanced entries or authorise permitted payment intents | Maker cannot check; provider reconciliation separate |
| Safety, security or compliance officer | Assigned investigation compartments | Record findings, request holds, submit review packages | Independent closure; reporter identity and submissions specially restricted |
| Training assessor / auditor | Assigned evidence or redacted immutable history | Assessor records assessments; auditor read-only | No self-award; no evidence erasure |
| Integration manager / AI steward | Connection metadata, usage and policy | Request secret rotation, agent scope, budgets or activation | No secret readback; independent approval for expanded egress |
| Studio team | Draft, preview or released versions per role | [Role-specific edit/review/publish](16-studio.md) | Generation or edit never implies approval |
| Firm billing manager | Own platform subscription and invoices | Request changes, view receipts and settlement | No platform pricing or firm ledger privilege |
| Customer / supplier delegate | Only proven own or explicitly delegated service records | Own service requests, allowed catalogue items, quotes and messages | No staff routes, approval or other customers' records |
| ADMIN verifier / support | Case metadata; explicit temporary investigation only | Decide application or manage support within queue | No ownership edit, operator self-elevation, SYSTEM or default tenant reads |
| ADMIN revenue / platform operator | Contract data or system metadata as assigned | Propose price, adjustment, integration or configuration change | Different approver for high-impact changes; no SYSTEM control |
| SYSTEM guardian | Independent alerts and recovery evidence | Incident-scoped containment or recovery request | Quorum for destructive changes; never grant self, erase history or impersonate |
| Service / device / agent | Approved sources only | Narrow command, observation or proposal only | No human privilege, arbitrary queries or consequential approval |

## Workforce lifecycle

Record stable worker ID, name, verified contact refs, organisation, branch/department, job title, employment category, manager, responsibilities, effective dates, roles, module/resource scope, account and employment statuses, qualifications/training, devices, registration, last access and reviews. Keep restricted HR data separate from operational directory views. Never expose a worker's other employers to a firm.

| Transition | Preconditions and effect | History and follow-up |
|---|---|---|
| Register / invite / join | HR records proposed engagement. Approved inviter issues a limited one-use invite. Identity verifies contact, accepts and matches; authorised reviewer confirms job and scoped roles before activation. | Duplicate acceptance yields same membership; unverified/pending has no data access. |
| Grant / delegate | Request exact action, resource, reason and end date. Separate eligible approver, no self-benefit. Delegation must be narrower and shorter than an active delegable parent; no transitive delegation by default. | Record source and reviewer, notify, review on change, cascade expiry/revocation and periodically recertify. |
| Emergency suspension | Authorised responder records reason, immediately freezes one membership and connected delegated actions. | Notify, schedule independent review; no employment change or deletion. |
| Account deactivation | Independently authorised identity action (voluntary closure or compromise) disables that identity's sessions across the realm. | Do not implement as a firm-level switch. A firm can only disable its own binding. |
| Membership revocation | Authorised separation ends firm access and device/role assignments. | Preserve names/attribution as permitted, approvals, messages, invoices and evidence. Rejoin by fresh proof and review. |
| Termination / contract expiry / retirement | Distinct HR transitions with authority, effective date and reason. Enforce expiry by time check even if timer fails. End associated grants; check any independent valid engagement. | Reassign open tasks, revoke unnecessary access, keep report/transaction history and lawful retention. |
| Transfer | Authorised from/to units, date, conflict and qualifications check. End old assignments before activating new scoped rights. | No hidden privilege carryover. Cross-firm transfer is a new invite and separately controlled departure, never a tenant-ID update. |
| Review / correction / reinstatement | Request correction or appeal, independent reviewer records findings. Resolve cause, review all current roles, new expiry, fresh authentication and proof before reinstating a suspended or deactivated binding. | Append correction; never resurrect expired grants, old sessions or a revoked membership silently. |

Require reason, authoriser, timestamps, effective period, before/after and case reference for each change. Proposed reviews at hire, transfer, expiry, role/policy change, incident and at least quarterly for privileged access. Escalate missing review and suspend expired privileged rights. Validate last-owner and self-benefit checks under concurrent edits, including group role edits, delegated roles and approval chains. A sole proprietor cannot supply a second person: require a separately approved reviewer/mandate or leave that high-risk action unavailable.
