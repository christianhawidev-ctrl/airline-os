# 13 · Hardware trust and device security

[Review pack](25-review.md) · [Identity](06-identity.md) · [Assurance tests](21-validation.md)

A device is an untrusted source or destination with an **installation identity**, never a membership. Separate device registry, trust evidence, narrow grants, channel sessions, observations and assigned workers. An employee operating a scanner needs their own session; a device certificate cannot authenticate that employee. Connectivity or an approved model alone is not proof of trust.

## Onboarding and state machine

1. An authorised registrar records tenant, immutable device ID, category, manufacturer, model, serial, firmware, software version, owning department, location, responsible worker, registration time, expected connectivity, maintenance requirements and purpose. Resolve duplicate serials and ownership before issuing credentials. No secrets printed in device lists.
2. Classify capability and data risk. Verify ownership, enrolment proof and supported identity (per-device certificates or hardware-backed keys, challenge/attestation and signed firmware evidence where supported). Isolate enrolment from observation channels. Legacy equipment may use an approved managed gateway with separate per-device lineage, reduced capabilities and human review. If assurance is insufficient for the action, do not connect.
3. Independent assessor records evidence version, firmware/software baseline, patch and vulnerability status, health tests, identity binding, network segment, proposed actions, expiry and review date. Approval binds a policy version and minimum assurance. Store connection, security, maintenance, vulnerability and credential histories independently, not only a mutable status label.

| State | Permitted operations | Transition and evidence |
|---|---|---|
| Unregistered | No business connection | Authorised inventory application → pending verification |
| Pending verification | Isolated enrolment proof only | Verified ownership/identity → under assessment; otherwise deny or revoke |
| Under assessment | Isolated tests with synthetic data | Independent assessment and scoped grant → approved or restricted; fail → suspended/revoked |
| Approved | Only current, explicitly allowed narrow actions | Missing heartbeat, posture change, expiry, relocation or alert → restricted, suspended or revoked |
| Restricted | Allowlisted diagnostics or reduced non-sensitive observations only, no old broad grants | Remediation → reassessment; escalation → suspension or revocation |
| Suspended | No business traffic, isolated recovery review | Preserve evidence, withdraw credentials; reverify with new proof and independent approval or revoke |
| Revoked | No use of old identity, grants or keys | Permanent denial for this enrolment. If legally allowed, new enrolment with linked history; or retire |
| Retired | No connectivity | Record decommissioning, data disposition and retained audit. New owner is a new installation, not a tenant edit. |

## Permitted adapter families

| Device family | Maximum example permission | Guardrail |
|---|---|---|
| Barcode, QR and RFID readers | Submit a tag observation for an assigned station/task | Parse as inert data, validate schema, sequence and linkage; never follow a scanned URL automatically |
| Printers and airport displays | Receive a specific approved job or sanitised public feed | Minimal payload, expiry, output confirmation, clear spool; no directory queries or administrative access |
| Attendance systems and biometric devices | Submit a bounded attendance assertion | Prefer non-biometric alternatives. No raw biometric storage by default; require jurisdiction, consent/alternative, impact and retention review before enabling |
| Access-control, CCTV and monitoring | Authorised incident reference or limited status feed | No unrestricted live viewing or remote control. Evidence intake via approved purpose, minimisation, retention and gateway |
| Ground-handling equipment and cargo trackers | Report assigned equipment state or shipment observation | Validate units, time and custody link; no physical control or authority to confirm delivery by itself |
| Maintenance inspection devices | Submit an evidence reference or recorded observation | Bind operator, task, calibration and timestamp. Evidence does not approve work or release |
| Approved IoT sensors and other hardware | Specific bounded telemetry schema | Mandated threat/privacy assessment and explicit adapter before use; unknown types deny |

### Trust enforcement and incident response

Use a segregated ingress/gateway, mutually authenticated channel where supported, server-resolved installation, short-lived capability, signed messages where available, sequence/nonce deduplication, clock uncertainty, rate/size and schema bounds. Verify current state, credential, purpose, site, tenant, device posture and individual operation at each interaction. Persist source, observed/received times, health, quality and handler receipt. Offline samples are historical untrusted input until validated. A replay or time gap creates a reviewable discrepancy, not an undisclosed overwrite.

Keep certified operational technology and navigation, flight, ATC and regulated release systems segregated. **Even approved devices get no control of them.** Only authorised information interfaces may supply records. Trust expiry or inability to verify never increases access.

On suspected compromise: restrict or suspend immediately under documented responder authority → invalidate broker grants, credentials and streams → alert accountable humans independently → preserve immutable evidence and affected scope → review observations and mark questionable downstream facts → remediate and issue new credentials only after verification and independent reinstatement approval. Notify dependent owners of corrections; never delete the original incident. Revocation checks include queued messages. Record time-to-block and evidence of rejection at each ingress.

**Local assurance:** labelled synthetic device identities, observations and health fixtures; include wrong tenant, duplicate sequence, revoked cert, missing assurance, unsupported capability, compromised gateway and expired calibration. Actual firmware, vendor attestation, hardware keys and isolation need authorised equipment and specialist review (X20/X24). No hardware commands are required for development.
