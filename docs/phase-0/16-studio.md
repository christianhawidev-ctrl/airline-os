# 16 · Aviation Experience Studio and application delivery

[Review pack](25-review.md) · [Customer services](04-portals.md) · [AI](12-ai.md) · [External hosting](23-dependencies.md)

**Product:** a verified firm's authorised team builds an editable website and customer application, not an image of one. A structured, versioned page tree allows deterministic editing, safe generation, accessible rendering, migration, export and reproduction without executing untrusted tenant code.

## Authoring model

- Site → channel and locale → route tree, navigation, header, footer, page → ordered typed sections → component instances. Each node has a permanent ID, schema version, layout constraints, tokens, approved asset references, localised copy, accessibility metadata and optional named service binding. Bindings contain logical service, action and safe presentation options; never arbitrary URLs, SQL, credentials, roles or prices.
- Visual canvas supports drag/drop, keyboard alternatives and undo/redo. Edit route hierarchy, headers, footers, responsive layout, brand tokens, media library, titles, canonical/SEO metadata, public discovery and indexing. Pages can be added, rewritten, reordered, removed or restored. Validate duplicate paths, broken links, navigation cycles, alt text, contrast, responsive overflow, mandatory legal notices and unpublished references.
- Server saves immutable revisions plus a mutable head pointer under optimistic concurrency. On conflict show a node-level diff and explicit merge; no silent overwrite. Track author, parent, schema, content digest, dependencies, discussions and review. Compare any versions, restore as a **new draft** and migrate old schemas with a reversible, tested transformation. Never overwrite the published version in place.
- Desktop, tablet and mobile preview renders exactly the compiled revision in an isolated sandbox on an untrusted-site origin, labelled preview and excluded from indexing. Use scoped synthetic service fixtures; prevent real payments, notifications, account creation or deployment from preview. No access to authenticated platform cookies. CSP and sanitisation restrict markup; reviewed templates and components only.
- **AI workflow:** describe goals → authorised Website Builder agent reads approved brand and allowed component schema → generates a typed editable tree or bounded patch (pages, sections, rewrite, layout, addition/removal) → schema, rights, safety and accessibility checks → show diff and citations → accept selected edits into a draft. Manual editing and ordinary publication review always remain required. Reject unsupported components, invented availability/prices or embedded executable content. No AI auto-publish.

### Who can change what

| Role template | Allowed when assigned | Limitation |
|---|---|---|
| Owner | Approve business terms, hosting mandate and role changes | Not automatic technical or publication reviewer |
| Administrator | Site settings, team scopes, domain connection proposals | Cannot grant self new privileges or bypass review |
| Designer | Layout, tokens, component arrangement and preview | No service scopes, pricing or credentials |
| Editor | Approved content, pages and media references | No publication or arbitrary code |
| Marketing manager | Campaigns, SEO, permitted analytics and navigation drafts | Cannot weaken consent or collect extra fields |
| Reviewer | Compare fixed version, accessibility, service and legal checks; approve/reject | Not own substantive change; approval invalidated by changed digest |
| Publisher | Request release of approved exact manifest and rollback | Cannot change the reviewed draft or access provider secrets |

Assignments are tenant/site-scoped, possibly temporary. Require maker/checker separation and explicit domain/hosting mandate. Use collaboration comments with current access and revocation checks. A small team still needs independent approval for impactful changes.

## Real component contracts

Only enable a component with a validated binding, current entitlement, authorised data source and end-to-end tests. Public data must be intentionally published. The server derives tenant from the verified deployment and customer from a separate session. Never let a page choose a tenant, merchant or API audience. No placeholder success.

| Component | Domain command / read | Required outcome or fallback |
|---|---|---|
| Flight search | M08 authorised offer search with M02 context | Dated provider offers with expiry; no invented fares |
| Booking | M08 hold, seat and order request | Idempotent request/receipt and state; no promise from stale inventory |
| Ticketing | M08 approved issue/status | Display only returned, authorised ticket or pending state |
| Customer registration | Customer identity and M07 | Verified tenant-specific account, separate from employees |
| Airport services | M03 capacity and service request | Confirm allocated service or explain unavailability |
| Parking | M03 time-window reservation, M13 payment | Atomic slot, expiry and payment reconciliation |
| Cargo tracking | M11 filtered milestones | Linked shipment only; no tracking by a guessed number |
| Charter quotation | M25 enquiry to reviewed M08/02 request | Own case and quote expiry, operator review |
| Maintenance request | M05 scoped service intake | Work-order reference and visible status only |
| Flight school application | M24 application and authorised documents | Submission and reviewed status, not admission by default |
| Supplier catalogue | M15 permitted products and M14 quotation | Versioned offers and request receipt, not automatic purchase |
| Payments | M13 hosted checkout for server-derived order | Verified receipt or pending reconciliation; no raw card details |
| Customer support | M07/M25 case and M20 thread | Assigned private case and safe status |
| Contact form | Consent-scoped M25 intake | Validated, rate-limited persisted receipt and follow-up |

## Publication and firm-owned infrastructure

1. **Connect** an approved provider installation to one tenant/site/project/environment using limited, revocable workload credentials or a server-side vault reference. Verify firm authority and domain control by expiring challenge. Verify DNS, TLS, apex/subdomain routing and existing bindings; revalidate ownership periodically and on changes, remove dangling records and stop serving on failed renewal. Platform never assumes hosting liability.
2. **Build** exact revision in an ephemeral isolated runner. Lock dependency versions and template provenance, bound compute and egress, scan dependencies, licences, secrets and output, test accessibility and service contracts. Store immutable artefact digest, software bill of materials, redacted build logs, configuration names, environment references and actor. No untrusted install script gets tenant secrets.
3. **Approve** fixed manifest (content, brand, asset digests, bindings, public fields, code, domain, environment and migrations). Recheck grants, asset status, approval, version and domain at execution. Reject missing dependencies or changed artefacts. If a release would broaden customer permissions, stop for separate consent/security review.
4. **Deploy** using an adapter. Track queued, building, awaiting approval, deploying, healthy, failed, superseded and rolled-back states. Verify provider receipt, DNS and public/customer health before switching the active pointer. Keep the previous healthy release on failure. Roll back only to a currently permitted compatible artefact; use forward-fix or approved restore for incompatible data. Log everything including denied operations.
5. **Disconnect:** stop jobs, revoke token at broker and provider, invalidate pending callbacks, unbind DNS safely, retain required history, document residual live artefacts under the firm's control. Failure to revoke remotely creates an incident.

| Target | Proposed adapter and prerequisite | Status / rollback contract |
|---|---|---|
| Cloudflare | Approved account/project for compatible static or worker target; domain and build permissions limited separately | Deployment ID, probe, previous release or redeploy approved digest |
| Vercel | Scoped team/project integration with suitable framework runtime | Build/status receipt, reviewed promotion or redeploy |
| Netlify | Authorised site integration matching runtime/features | Deploy receipt and verified previous release where supported |
| GitHub-based | Firm-owned repository installation scoped to target branch/workflow under firm review | Commit, run and artefact digest; approved revert or prior signed artefact |
| Customer VPS/cloud | Pull signed image/archive via restricted deployment agent or documented manual process | Customer health receipt and version switch; no arbitrary shell channel |
| Other approved provider | Reviewed manifest, runtime matrix, domain/security/health and revocation proof | Advertise only tested capabilities; manual rollback plan when unsupported |

## Exports and responsibility

| Model | Firm receives | Ongoing responsibility |
|---|---|---|
| Connected | Generated frontend source, minimal authorised backend-for-frontend, typed API client/specs, auth setup/redirect instructions, deployment and test package. Only needed local schema/jobs. | Firm operates and pays hosting, domain, app security and updates. Aviation OS operates contracted APIs. Requires active authorised installation, token rotation, outage and exit plan. No embedded master credential. |
| Independent | Buildable frontend and scoped backend source for selected functions, owned schema and migrations, local auth configuration, jobs, storage, provider interfaces, setup, tests and operations manual. No platform internals, other tenants or hidden runtime dependency. | Firm provisions database, storage, identity, keys, email, payments, authorised aviation providers, monitoring, backups, compliance, patches, support and incident response. Must obtain licences independently. Unsupported or non-transferable functions block that export configuration, not silently become connected. |

The export manifest enumerates source paths, versions, licences, hashes, API definitions, authentication and authorisation policy, database schema/migrations where applicable, storage policies, payment configuration including verified callbacks, background jobs, **empty** environment template, setup/deployment/rollback, testing instructions, documentation and support boundaries. Include synthetic fixtures only. Deployment-specific secrets, keys, private logs, credentials, `.env`, signing material and user records are excluded. A separate approved data portability process handles authorised tenant records. Re-scan archive and history, rebuild on a clean machine with generated local test secrets, verify migrations and isolation, deny exterior platform egress for the independent test and exercise simulated adapters. Sign manifest, deliver via scoped expiring retrieval, audit and record allowance/charge exactly once.

**Native roadmap (P18, not automatic approval):** define transferable component/runtime matrix; generate Android and iOS source with platform navigation, accessible controls, secure platform key storage, deep-link validation, permitted notifications and limited offline drafts. Build on supported toolchains (including required Apple infrastructure), run emulators, real devices, privacy, permission, session and API compatibility tests. Firm controls developer enrolment and signing; use isolated signing jobs, separate test/production keys, revocation and renewal. Prepare store metadata, declarations, accessibility and support evidence, require human release and staged submission. Track rejection/remediation, withdrawal and update strategy. Store review, fees, hardware and approvals remain external (X23). A web shortcut is not a native build.
