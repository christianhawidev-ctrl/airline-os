# Data dictionary · Foundations

[Notation, keys and types](../07-model.md) · [ER diagrams](../08-relationships.md)

## A · authentication template in I, P, R and T

| Entity | Specific attributes and references | Integrity rule |
|---|---|---|
| `principal` | `state, assurance, security_epoch, registered_at, last_access_at?` | Separate issuer-local human identity; never reuse across realms. |
| `contact` | `@principal, kind, encrypted_value, lookup_digest, verified_at?, state` | Unique verified login handle in realm scope. Change requires new verification. |
| `credential` | `@principal, kind, password_hash?, public_key?, external_handle?, parameters, activated_at, revoked_at?` | One active password per principal; unique external key per issuer. No raw secrets. |
| `factor` | `@principal, @credential?, type, encrypted_seed?, verified_at?, counter, revoked_at?` | Enrolled proof required. Recovery codes hashed separately. |
| `challenge` | `@principal?, @contact?, kind, purpose, token_digest, audience, expires, used_at?, attempts` | U(token_digest); one-use within audience and proof context. |
| `recovery_code` | `@principal, digest, used_at?, expires?` | Unique hash, consume once, invalidate on rotation. |
| `session` | `@principal, token_digest, audience, epoch, assurance, proved_at, idle_until, expires, revoked_at?` | U(token_digest); server-side absolute and idle checks. |
| `session_binding` | `@session, x_context, context_epoch, purpose, expires, revoked_at?` | One selected context at a time; verify at owner before use. |
| `identity_event` | `@principal?, @session?, action, result, occurred_at, risk_class` | Append-only, no proof or password values. |
| `federation` | `issuer, audience, metadata_digest, key_set_ref, state, owner_ref` | U(issuer,audience); explicit approval; never secondary SYSTEM login. |

## K · common primitives installed separately where used in I, P, R, T

| Entity | Specific attributes and references | Integrity rule |
|---|---|---|
| `actor` | `realm, kind, x_identity, epoch, state` | U(realm,kind,x_identity); local accountable reference, not itself a grant. |
| `subject` | `kind, object_id, classification, state` | U(kind,object_id); typed target verification, tombstone on retirement. |
| `policy_revision` | `family, number, digest, effective_from, until?, approved_by@actor?` | U(family,number); immutable approved revision. |
| `decision_log` | `@actor, @subject?, @policy_revision, action, scope_digest, outcome, reason_code, request_id, expires?` | Append; allow/deny/step-up decisions, no secret payload. |
| `audit_event` | `@actor, @subject?, @decision_log?, stream, sequence, action, purpose, result, evidence_digest, previous_digest, digest, occurred_at, correlation` | U(stream,sequence); locked head and independent checkpoints. |
| `outbox` | `@subject?, event_id, event_type, schema_version, aggregate_version, envelope, digest, occurred_at` | U(event_id); same transaction as effect; immutable event. |
| `dispatch` | `@outbox, destination, state, lease_until?, fence, next_at, attempts, receipt?` | U(outbox,destination); ordered, fenced retry. |
| `inbox` | `consumer, source, event_id, digest, received_at, state, effect_ref?` | U(consumer,source,event_id); digest mismatch incident. |
| `job` | `@actor, @subject?, kind, purpose, authority_epoch, operation_key, run_at, lease_until?, fence, state` | U(kind,operation_key); no stale execution. |
| `idempotency` | `@actor, operation, key_digest, request_digest, result_ref?, expires, state` | U(actor,operation,key_digest); reauthorise results. |
| `workflow_definition` | `domain, name, version_no, graph, @policy_revision, state` | U(domain,name,version_no); validate graph then pin. |
| `workflow_run` | `@workflow_definition, @subject, subject_version, digest, requester@actor, state, due?` | One current run per purpose/revision. |
| `workflow_step` | `@workflow_run, node, ordinal, required_scope, quorum, due, state` | U(workflow_run,node,ordinal); quorum positive. |
| `approval` | `@workflow_step, reviewer@actor, outcome, reason, evidence_digest, decided_at, expires?` | U(workflow_step,reviewer); independence and revision binding. |
| `transition` | `@workflow_run, @actor, from_state, to_state, reason, sequence` | U(workflow_run,sequence); history cannot be edited. |
| `retention_rule` | `class, jurisdiction, @policy_revision, trigger_kind, duration, disposition` | No unapproved live retention policy. |
| `legal_hold` | `@subject, @retention_rule, authority, basis, from, until?, lifted_by@actor?` | Holds block disposal, not rights checks. |
| `disposition` | `@subject, @retention_rule, @actor, due, result, receipt_digest?, backup_expiry?` | Verify no active hold at execution. |
| `provenance` | `source, x_record, revision, mapping_version, source_at, received_at, digest, licence?, validation` | U(source,x_record,revision); retain conflicts separately. |
| `secret_binding` | `purpose, owner@subject, provider, environment, x_vault_handle, key_version, scope, expires?, revoked_at?` | Immutable version reference; values never present. |
| `investigation_grant` | `x_case, investigator@actor, @workflow_run, scope_digest, purpose, authority, from, until, revoked_at?` | Bound to exact approved resources and action, read-only by default. |
| `investigation_item` | `@investigation_grant, @subject, fields, action` | U(investigation_grant,subject,action); no unrestricted tenant wildcard. |

## I · applicant and workforce directory

| Entity | Specific attributes and references | Integrity rule |
|---|---|---|
| `membership_selector` | `@principal, x_tenant, x_membership, cell_hint, epoch, state` | U(principal,x_tenant,x_membership); discovery only, not proof of access. |
| `application_selector` | `@principal, x_application, verified_claim_digest, state` | U(principal,x_application); no disclosure of other applicants. |

## P · control, acquisition and ADMIN

| Entity | Specific attributes and references | Integrity rule |
|---|---|---|
| `public_page` | `slug, locale, revision, published_at?, content_digest, owner@actor` | U(slug,locale,revision); deliberate releases only. |
| `enquiry` | `kind, encrypted_contact, purpose, consent_version, body_ref, state, submitted_at` | Demo/contact/support intake, rate-limited and retained by purpose. |
| `application` | `x_applicant, authority, jurisdiction, registry_digest, legal_name, official_name, type, revision, state` | Duplicate review by verified registry key, not name alone. |
| `application_evidence` | `@application, @upload, @file_release?, kind, mandate_until?, revision` | Same application vault; require exact approved release before review or decision. |
| `verification` | `@application, @workflow_run, reviewer@principal, source, outcome, reason, checked_revision, expires?` | Immutable decision; independent of applicant. |
| `directory_entry` | `@application, x_tenant, registry_key, cell, routing_epoch, state` | U(application), U(x_tenant), unique verified registry identity per approved namespace. |
| `provision_receipt` | `@directory_entry, @verification, operation_key, receipt_digest?, state` | U(operation_key); activation only on matching receipt. |
| `operator_role` | `name, scope, @policy_revision, state` | ADMIN-only capabilities. |
| `operator_assignment` | `@principal, @operator_role, @workflow_run, from, until, revoked_at?` | No self-benefit, never grants SYSTEM. |
| `support_case` | `@directory_entry?, @enquiry?, assigned@principal?, severity, purpose, state, due?` | No default operational data; investigation separately granted. |
| `platform_setting` | `key, @policy_revision, value_schema, value, @workflow_run, effective_at` | U(key,policy_revision); cannot set tenant legal data or recovery authority. |
| `platform_notice` | `audience, locale, body_ref, @workflow_run, publish_at, until?` | Approved release and expiry. |
| `platform_incident` | `service, severity, commander@principal?, opened_at, state, review_due?` | Link to recovery only by receipt, restricted contents. |
| `service_measure` | `service, region, window, metric, value, observed_at` | Aggregate only; minimum disclosure thresholds. |
| `platform_connector` | `provider, kind, adapter_version, permitted_scopes, availability, review@workflow_run` | Platform allowlist; no automatic tenant installation. |
| `interlock_receipt` | `x_command, target, denied_epoch, signature, enforced_at, state` | U(x_command); enforce independently of ordinary ADMIN grants. |

## R · recovery plane

| Entity | Specific attributes and references | Integrity rule |
|---|---|---|
| `guardian` | `@principal, custodian_group, proof_digest, state, review_due` | U(principal); controlled enrolment. |
| `emergency` | `severity, commander@guardian, purpose, evidence_digest, opened_at, state, closed_at?` | Incident purpose mandatory. |
| `privileged_grant` | `@guardian, @emergency, action_scope, proof_at, expires, revoked_at?` | Expiring non-renewable authority; no implicit firm grant. |
| `emergency_command` | `@privileged_grant, @workflow_run, action, x_target, params_digest, fence, state, expires` | Fixed parameters, replay and quorum checks. |
| `emergency_receipt` | `@emergency_command, phase, signature, x_witness, result, recorded_at` | U(emergency_command,phase); independent intent and outcome. |
| `security_alert` | `@emergency?, severity, source, x_signal, recipient_group, sent_at, acknowledged_at?` | Every privileged action produces independent notification. |
| `recovery_ceremony` | `@emergency, @workflow_run, kind, custodians_digest, key_epoch, result` | Independent proof, no key shares stored here. |
| `backup_manifest` | `store, cell, snapshot_at, wal_point?, key_version, digest, x_copy, verified_at?` | Signed independent copy, no payload or decryption keys. |
| `restore_run` | `@emergency?, @backup_manifest, @workflow_run, drill, started_at, resumed_at?, actual_loss?, result` | Validate isolation, RTO/RPO and reconciliation before resume. |
| `recovery_check` | `@restore_run, check_type, reviewer@guardian, evidence_digest, outcome` | Independent closing checks. |

## W · independent evidence service

| Entity | Specific attributes and references | Integrity rule |
|---|---|---|
| `checkpoint` | `issuer, stream, sequence, head_digest, prior_checkpoint, signature, observed_at` | U(issuer,stream,sequence); independent monotonic custody. |
| `witness_receipt` | `issuer, x_action, phase, digest, signature, received_at, retention_until` | U(issuer,x_action,phase); immutable, outside issuer's edit rights. |
