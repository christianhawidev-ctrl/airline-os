# 14 · Central upload security gateway

[Review pack](25-review.md) · [Threats](17-security.md) · [Storage and recovery](18-recovery.md)

**One intake policy for every byte source.** Logos, images, PDFs, office documents, spreadsheets, audio, video, archives, customer/supplier/applicant files, imported evidence, message attachments, generated assets, site media and derivatives. Programmatic producers require an authenticated scoped service and named initiating purpose. No direct public bucket, permanent object links, browser MIME trust or privileged bypass. Prefer restricted intake to a single unsafe release.

## Mandatory pipeline

| Step | Server responsibility | Failure / evidence |
|---|---|---|
| 1 Authenticate | Confirm correct audience, active identity, recent proof as required and request integrity. | Deny before allocating storage; record bounded security signal. |
| 2 Authorise | Check action, record, classification and allowed file family with current policy. | No generic upload grants; recheck at finalisation. |
| 3 Bind owner | Derive tenant and parent from trusted context, validate ownership or explicit mandate. Pre-tenant legal proof belongs to one application vault. | Reject mismatched parents. Provisioning requires an audited, revalidated transfer, never relabel an object in place. |
| 4 Reserve quota | Atomically reserve tenant/actor bytes, count, request rate and concurrency, with expiry. Bound streaming and decompressed size, not just claimed length. | Stop overrun, abort partials, reconcile reservation and record outcome. |
| 5 Identify | Inspect bounded header/signatures, parse real format in isolation, reconcile extension and permitted type; validate full structure after sealed intake. | Reject mismatch, unknown, malformed, ambiguous/polyglot or encrypted uninspectable content. Do not assume a matching magic prefix proves safety. |
| 6 Name | Generate unpredictable object ID and safe storage key, sanitise display name only. Compute strong content digest and byte count while streaming. | No user path components, directory traversal, public names or cross-tenant dedupe oracle. |
| 7 Quarantine | Stream to write-only restricted temporary scope, then seal immutable quarantine revision. Bind digest, uploader, time, ownership and policy version. | Deny user read/list/execute and index or preview. Expire incomplete sessions. |
| 8 Scan | Isolated least-privilege scanner reads exact revision with fresh recognised engine and signatures. Time, resource and network limits. | Unavailable, stale, unsupported, timeout or crash → quarantined/restricted and retry queue. Suspected malware → isolate and alert. **No bypass.** |
| 9 Sanitise | Re-encode supported raster/media, remove unsafe metadata, active features, external references and embedded objects according to policy. | Unsupported active formats rejected/restricted; never render raw active SVG. |
| 10 Reconstruct | Apply content disarm and reconstruction (CDR) where appropriate; create new derivative ID and digest, revalidate and scan output. | No silent modification of evidential originals; if required reconstruction cannot be completed, restrict. |
| 11 Inspect metadata | Assess privacy, origin, rights, hidden content and necessary evidence fields. Keep original evidence in restricted storage if lawful. | Strip unnecessary location/identity data from derivatives; flag for review. |
| 12 Apply media limits | Enforce configured image dimensions, total decoded pixels/frames, duration, channels, page counts, archive expansion, recursion, member count and parser cost. | Stop work before exceeding budgets. Reject risky archives unless every member is permitted and scanned. |
| 13 Review | Independent trained reviewer evaluates flagged, public branding, sensitive or regulated content using approved safe renderings/metadata only. | No self-review or unsafe original preview. Human approval cannot substitute for a successful required scan. |
| 14 Release | Re-evaluate authority, policy, scan freshness, review and exact digest. Copy only approved immutable revision into a separate non-executable store, verify destination digest and atomically activate manifest. | Failed copy remains inaccessible; clean orphan securely. Do not promote the quarantine namespace. |
| 15 Record | Append actor, policy/engine versions, checks, digests, decision, reviewer, reason, time, expiry, destination and notification outcome. | Record **every** transition, including denials. If evidence commit fails, no release. |

Use a no-read streaming buffer from the first byte. Identification is incremental; full parse, expansion checks and sanitisation occur only in a restricted sandbox on the quarantined version. Never load the unbounded input into the web process. A presigned upload, if used, must be short-lived, single purpose and write-only for a server-selected temporary key with enforced size and final verification. Browser upload completion is not approval.

## Status and policy

- `Pending` → `Quarantined` → `Scanning` → `Approved` only when all automated requirements and any applicable review pass. `Manual review` is a distinct intervening state when required. The scan can run multiple times per original and derivative.
- `Validation failed` (noncompliant), `Malware suspected` (isolate and notify), `Rejected` (terminal decision), `Restricted` (no access, investigation or unavailable safety control). A re-evaluation starts in quarantine under a new assessment. A rejection cannot be flipped by editing a flag. Record transient scanner failures, bounded retries and operator alerts.
- `Approved` → `Restricted` on new risk, policy change or recall; revoke links, derivatives, search chunks, AI retrieval, cached logos and future publications. `Expired` disables access pending retention decision. `Deleted under retention policy` only after verifying holds, destroying permitted copies and recording tombstone and backup expiry. Holds never make bytes readable.

| Family | Default design and rationale |
|---|---|
| Logos, images, SVG | Allow only reviewed raster formats and validated re-encoded output. Default reject SVG; if needed convert in isolated renderer to newly scanned raster. Never serve active source. Check rights and brand approval separately. |
| PDF, office, spreadsheets | Detect active content, embedded files and external links. Restrict originals, require sanitised viewing version where supported. Verify signed originals separately without altering them. Prevent spreadsheet formula execution in exports. |
| Audio and video | Validate codec/container, size, duration, tracks, captions and metadata; bounded transcode to approved derivative. Apply consent and evidence policy. |
| Archives, structured imports and generated assets | Default deny unknown/encrypted archives. No symlinks, executable members, path escape or unbounded extraction. Validate nested files and schema. No AI or Studio exemption. |

Per-family allowlist, numerical maxima, CDR and human review thresholds are versioned configuration. Missing mandatory policy means **deny**. Example local test boundary: a configured limit of N bytes should accept N for scanning, reject N+1 and never exceed quota under concurrent requests. Production limits require capacity and threat review.

**Delivery:** recheck identity, tenant, purpose, object and record ACL, digest, active status and retention at every read. Private content via an authenticated broker on isolated origin with safe content disposition, `nosniff`, restrictive CSP, no shared cache and bounded download. Public logo/site copies require a specific publication approval, versioned URL and revocation invalidation. A clean file does not itself grant document or website publication. Monitor scanner health, quarantine age, backlog, detections, false positives and deletion receipts. Local free engine if maintained; otherwise retain quarantine. Stub scan results exercise state tests with synthetic fixtures only, never confer trust on user files.
