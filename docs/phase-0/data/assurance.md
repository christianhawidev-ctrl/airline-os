# Data dictionary · Assurance, learning, reports and devices

[Conventions](../07-model.md) · [ER diagrams](../08-relationships.md) · [Privacy and safety](../17-security.md)

## T · M16 safety, M17 security, M18 compliance and M23 emergency coordination

| Entity | Specific attributes and references | Integrity rule |
|---|---|---|
| `safety_report` | `category, occurred_at, received_at, encrypted_narrative, confidentiality, state` | Reporter identity separately restricted. |
| `reporter_link` | `@safety_report, encrypted_ref, access_basis, expires?` | Optional, separately protected; do not expose via analytics. |
| `hazard` | `@safety_report?, owner@worker, category, description_ref, state` | Independent records and evidence history. |
| `risk_assessment` | `@hazard, @policy_revision, likelihood, severity, residual, assessed_by@worker, @workflow_run, reviewed_at` | Effective risk matrix and qualified reviewer. |
| `corrective_action` | `@subject, kind, @task, responsible@worker, due, evidence@document_version?, effectiveness?, @workflow_run` | Corrective and preventive actions; independent closure. |
| `security_policy` | `@policy_revision, @document_version, @workflow_run, effective_at, expires?` | Reviewed release version. |
| `personnel_authorisation` | `@worker, @security_policy, scope, @workflow_run, from, until, revoked_at?` | Time and scope bounded. |
| `access_event` | `@actor, @facility?, @device?, @security_policy, result, observed_at, @provenance` | Observed access record, not permission. |
| `security_case` | `classification, opened_at, @access_event?, @device?, lead@worker, state, @workflow_run` | Compartmented, independent response review. |
| `investigation` | `target@subject, lead@worker, mandate, from, until?, findings_ref?, @workflow_run, state` | Purpose- and case-bound evidence. |
| `evidence_item` | `@investigation, @document_version?, @provenance, digest, acquired_at, custodian@actor` | Immutable chain of custody. |
| `custody_transfer` | `@evidence_item, sender@actor, recipient@actor, occurred_at, receipt_digest` | Audited acceptance, no reassignment by overwrite. |
| `country_pack` | `jurisdiction, operations_scope, revision, source@provenance, from, until?, @workflow_run, state` | U(jurisdiction,operations_scope,revision); no silent conflict resolution. |
| `regulatory_requirement` | `@country_pack, authority, citation, revision, applicability, from, until?` | Distinguish source from firm interpretation. |
| `obligation` | `@regulatory_requirement, @department, owner@worker, due, recurrence?, state` | Recurrence generates reviewed next period. |
| `compliance_evidence` | `@obligation, @document_version, reviewed_by@worker, outcome, expires?` | Validity and evidence type check. |
| `compliance_audit` | `@country_pack, scope, auditor@worker, from, until, state` | Independent inspection or audit. |
| `audit_finding` | `@compliance_audit, @obligation, finding_ref, severity, @corrective_action?, state` | Preserve evidence and resolution. |
| `submission` | `@obligation, @workflow_run, package_digest, sent_at?, receipt@provenance?, outcome` | Sent, received and accepted are different. |
| `response_plan` | `@document_version, revision, independent_fallback_ref, @workflow_run, effective_at` | Approved external continuity procedure reference. |
| `incident` | `@response_plan, kind, classification, opened_by@actor, commander@worker, declared_at, state` | Tenant response, not a platform recovery incident. |
| `incident_role` | `@incident, @worker, responsibility, from, until?, acknowledged_at?` | Named responsibility and current assignment. |
| `incident_event` | `@incident, sequence, kind, @actor, @thread?, evidence@subject?, occurred_at` | U(incident,sequence); communications, escalation, recovery and evidence. |
| `incident_review` | `@incident, @document_version, @workflow_run, recovered_at, findings, review_due, state` | Post-incident review required for closure. |

## T · M19 authorised information products

| Entity | Specific attributes and references | Integrity rule |
|---|---|---|
| `data_product` | `@connection, standard, profile, publisher, licence_scope, expires, freshness_limit` | Named read-only aviation data product. |
| `aerodata_revision` | `@data_product, revision, @provenance, from, until, original_ref, mapping_version, validation, digest` | U(data_product,revision); no supersession without validity checks. |
| `information_feature` | `@aerodata_revision, x_feature, type, slice, unit?, structured_value, state` | U(aerodata_revision,x_feature,slice); schema-validated read projection. |
| `data_discrepancy` | `@data_product, @aerodata_revision?, kind, detected_at, assigned@worker, resolution?, state` | Invalid/stale data never silently accepted. |

## T · M24 training and qualifications

| Entity | Specific attributes and references | Integrity rule |
|---|---|---|
| `programme` | `code, title, institution@party, revision, @workflow_run, state` | U(code,revision); published curriculum approval. |
| `course` | `@programme, code, version_no, objectives, duration, controlled_doc@document_version?` | U(programme,code,version_no). |
| `course_run` | `@course, trainer@worker, from, until, capacity, state` | Eligible trainer and bounded enrolment. |
| `student` | `@party, @worker?, @customer_account?, student_number, state` | U(student_number); prove each identity link independently. |
| `school_application` | `@customer_account, @programme, @workflow_run, submitted_at, @student?, state` | Acceptance separate from account creation. |
| `enrolment` | `@student, @course_run, enrolled_at, attendance, progress, @invoice?, state` | U(student,course_run); fee link does not grant pass. |
| `competency` | `code, revision, evidence_rules, @policy_revision` | U(code,revision); scope-specific. |
| `assessment` | `@enrolment, @competency, attempt, assessor@worker, result, evidenced_at, @document_version, @workflow_run` | U(enrolment,competency,attempt); no self-award. |
| `qualification` | `@worker?, @student?, @competency, @assessment?, authority, @provenance, scope, from, until, state` | Proven subject and authorised source, expiry and revocation checked dynamically. |
| `qualification_event` | `@qualification, kind, @actor, occurred_at, reason, @workflow_run?` | Renewal, expiry, reminder, suspension or withdrawal history. |

## T · M26 analytics and reporting

| Entity | Specific attributes and references | Integrity rule |
|---|---|---|
| `metric` | `domain, code, revision, definition, dimensions, required_scope, classification, unit, freshness` | U(domain,code,revision); allowlisted expressions only. |
| `projection_cursor` | `@metric, source, watermark, observed_at, coverage, status` | U(metric,source); label staleness. |
| `report` | `owner@actor, revision, name, filters, layout, visibility, state` | Validated parameters; no raw SQL. |
| `report_metric` | `@report, @metric, ordinal, dimensions` | U(report,ordinal); reviewed join set. |
| `report_schedule` | `@report, requested_by@actor, recipients_ref, recurrence, zone, next_at, state` | Re-authorise execution and each recipient. |
| `report_run` | `@report, @report_schedule?, @job, snapshot, coverage, output@file_release?, expires, state` | Export includes exact policy, metrics and as-of basis. |

## T · Hardware Trust

| Entity | Specific attributes and references | Integrity rule |
|---|---|---|
| `device` | `code, manufacturer, model, serial, category, firmware, software_version, @department, location, responsible@worker, registered_at, verification, security_state` | U(code), U(manufacturer,serial); no worker privileges. |
| `device_registration` | `@device, @actor, identity_digest, gateway_ref?, enrolled_at, state` | New enrolment after revocation; never reuse old identity. |
| `device_assignment` | `@device, @worker, site@branch, from, until?` | Current authorised assignment, no implicit access. |
| `device_identity` | `@device_registration, certificate_digest, key_version, assurance, expires, revoked_at?` | Unique current certificate; no device private key stored. |
| `trust_assessment` | `@device_registration, assessor@actor, @policy_revision, evidence_digest, firmware, outcome, assessed_at, expires` | Named independent decision. |
| `device_permission` | `@trust_assessment, operation, @subject?, site@branch, conditions, until` | Closed list of device-only operations. |
| `device_connection` | `@device_identity, channel, opened_at, last_seen_at, closed_at?, outcome` | Revocation and posture checked per operation. |
| `device_event` | `@device_connection, sequence, kind, observed_at, received_at, digest, result, @provenance?` | U(device_connection,sequence); replay guard across reconnects by identity/message. |
| `device_finding` | `@device, kind, source, severity, identified_at, remediation_ref?, state` | Vulnerability, assurance or maintenance history. |
| `device_maintenance` | `@device, performed_at, provider@party, work_ref, calibration_until?, @trust_assessment?` | Reassess after material change. |
| `device_action` | `@device_registration, @actor, prior, next, reason, effective_at, @workflow_run?` | Append-only trust transitions; review before reinstatement. |
| `device_revocation` | `@device_action, @device_identity, effective_at, receipt_digest` | U(device_identity); invalidate pending messages. |
