# Data dictionary · Organisation, workforce and records

[Conventions](../07-model.md) · [ER diagrams](../08-relationships.md) · [Workforce rules](../06-identity.md)

## T · M01 organisation and authorised exchange

| Entity | Specific attributes and references | Integrity rule |
|---|---|---|
| `tenant` | `x_directory, cell_epoch, state, verified_until, activated_at?` | Cell root; U(x_directory). ID immutable. |
| `legal_revision` | `official_name, registered_name, authority, registry_number, country, revision, x_verification, @workflow_run?, from, until?` | U(revision); one effective verified identity. First activation from verified proof. |
| `organisation_type` | `code, from, until?` | Multiple types allowed, not permissions. |
| `party` | `kind, name, encrypted_contact?, registry_ref?, country?, state` | Local person/company/counterparty, no automatic user grant. |
| `ownership` | `@legal_revision, @party, kind, share?, @workflow_run?, evidence@subject, from, until?` | Valid ownership fractions and total per legal class, verified continuity. |
| `branch` | `parent@branch?, code, name, address, zone, country, from, until?` | U(code); no cycle. |
| `department` | `parent@department?, @branch?, code, name, from, until?` | U(code); explicit hierarchy, no implicit grants. |
| `organisation_setting` | `name, @policy_revision, value, effective_at` | U(name,policy_revision); validated typed setting. |
| `brand_version` | `@legal_revision, revision, logo@file_release?, tokens, typography, templates, channels, @workflow_run, state` | U(revision); approved asset digest and identifiable operator. |
| `brand_release` | `@brand_version, channel, from, until?, receipt_digest` | Non-overlapping active channel releases. |
| `preference` | `@actor, key, value, policy_version` | U(actor,key); allowed display environments only. |
| `lifecycle_event` | `@actor, previous, next, cause, effective_at, @workflow_run?, receipt` | Append-only; distinguish legal, commercial and security causes. |
| `share_agreement` | `x_partner, revision, purpose, legal_basis, fields, actions, @workflow_run, x_consent_receipt, expires, revoked_at?` | Both parties approve revision and jurisdiction. |
| `exchange_item` | `@share_agreement, @subject, direction, revision, digest, x_message, sent_at?, confirmed_at?, state` | U(share_agreement,x_message); authorised projection, no cross-tenant FK. |
| `import_batch` | `source, mapping_version, @upload?, @provenance, approved_by@actor?, state, expected_count, received_count` | Freeze mapping and totals at reviewed cutover. |
| `import_row` | `@import_batch, source_key, @subject?, digest, outcome, reason?` | U(import_batch,source_key); trace compensating change. |

## T · M06 workforce, duties and permissions

| Entity | Specific attributes and references | Integrity rule |
|---|---|---|
| `membership` | `@actor, x_workforce_identity, state, security_epoch, joined_at?, ended_at?, last_access_at?` | U(actor); at most one active membership per identity in tenant. Rejoining creates a new binding with history. |
| `invitation` | `issued_by@membership, recipient_digest, @worker?, grant_ceiling, token_digest, expires, accepted_at?, state` | U(token_digest); single use, proof and role cap. |
| `worker` | `number, @membership?, name, verified_contact_ref?, @party?, registered_at, employment_status` | U(number); unique current membership when present. Prior bindings retained in workforce history. |
| `job_title` | `code, label, responsibilities, from, until?` | U(code); no implied permissions. |
| `employment` | `@worker, category, contract_ref?, from, until?, state, @workflow_run?` | Distinct engagements; valid effective dates. |
| `assignment` | `@employment, @department, @branch, @job_title, manager@worker?, responsibilities, from, until?` | Within engagement; prohibit manager cycles. |
| `crew_profile` | `@worker, base@airport?, duty_group, licence_ref?, roster_zone, state` | U(worker); no self-attested qualification. |
| `role` | `name, revision, @policy_revision, state, @workflow_run?` | U(name,revision); reserved roles excluded. |
| `permission` | `module_code, resource_kind, action, delegable, conditions_schema` | U(module_code,resource_kind,action); controlled catalogue. |
| `role_permission` | `@role, @permission, effect, field_mask, conditions` | U(role,permission); validate conditions, deny wins. |
| `role_assignment` | `@membership, @role, @branch?, @department?, @subject?, from, until?, @workflow_run?, revoked_at?` | Scope intersection; recheck after role revision. |
| `module_access` | `@membership, module_code, effect, from, until?, @policy_revision` | Restriction independent of entitlement. |
| `resource_grant` | `@actor, @subject, @permission, @workflow_run, from, until, revoked_at?` | Exact object and action; no greater role scope. |
| `delegation` | `source@role_assignment, delegate@membership, @permission, @subject?, @workflow_run, from, until, revoked_at?` | Narrower, non-transitive, parent still active. |
| `access_request` | `@membership, @permission, @subject?, reason, requested_until, @workflow_run, state` | Request ≠ grant. |
| `access_review` | `@membership, reviewer@membership, snapshot_digest, due, outcome?, decided_at?, follow_up?` | Independent periodic and event-triggered review. |
| `workforce_action` | `@worker, @membership?, @employment?, kind, authorised_by@actor, reason, effective_at, @workflow_run?, before_digest, after_digest` | Immutable approval, deactivation, termination, expiry, retirement, transfer, suspension, reinstatement or revocation. |
| `suspension` | `@workforce_action, @membership, from, review_due, ended_at?` | U(workforce_action); revokes binding without terminating engagement. |
| `revocation` | `@workforce_action, @membership, effective_at, epoch` | U(membership); final for that membership. |
| `reinstatement` | `@workforce_action, @suspension, @access_review, effective_at` | U(suspension); new epoch, no automatic grants. |
| `transfer` | `@workforce_action, prior@assignment, successor@assignment, effective_at` | Same worker, end prior grants at cutover. |
| `correction_request` | `@worker, @subject, reason, proposed_digest, @workflow_run, resolution?` | Append correction and disposition with evidence. |
| `roster` | `@department, start_date, end_date, zone, revision, @workflow_run, state` | U(department,start_date,revision); effective released version. |
| `shift` | `@roster, @assignment, @flight_leg?, duty, from, until, state` | Approved exclusivity, full duty eligibility and leave check. |
| `attendance` | `@worker, @shift?, source@provenance, kind, observed_at, @device?` | Unique source observation, reviewed corrections. |
| `leave_request` | `@employment, category, from, until, @workflow_run, state` | Approved leave revalidates impacted shifts. |

## T · M20 collaboration, tasks and delivery

| Entity | Specific attributes and references | Integrity rule |
|---|---|---|
| `task` | `@subject, @workflow_step?, assigned@actor?, @department?, due?, priority, state, escalation_at?` | Current assignment and parent scope required. |
| `task_dependency` | `child@task, prerequisite@task` | U(child,prerequisite); acyclic dependencies. |
| `thread` | `kind, @subject?, @department?, @share_agreement?, classification, state` | External discussion requires authorised exchange or customer case. |
| `participant` | `@thread, @actor, from, until?` | Current membership and source access checked at read. |
| `message` | `@thread, author@actor, parent@message?, sequence, encrypted_body, sent_at` | U(thread,sequence); replies in same thread. |
| `announcement` | `@message, audience, @workflow_run, publish_at, expires?` | Fixed approved scope. |
| `meeting` | `@thread, from, until, minutes@document?, chair@actor` | Minutes retain access classification. |
| `notification` | `recipient@actor, @subject, category, operation_key, template_version, due, state` | U(recipient,operation_key); no sensitive subject in transport. |
| `delivery_attempt` | `@notification, channel, attempt, x_receipt?, result, sent_at?, acknowledged_at?` | U(notification,channel,attempt); acknowledgement separate. |

## U · gateway template in T and P

In P a vault is bound to the exact application or another approved control purpose. In T it is additionally protected by tenant FKs. Enforce vault identity on every child and child-parent key; no implicit adoption after provisioning.

| Entity | Specific attributes and references | Integrity rule |
|---|---|---|
| `file_vault` | `owner@subject, purpose, quota_bytes, reserved_bytes, used_bytes, region` | Non-negative, reserved + used within quota. |
| `upload` | `@file_vault, @actor, parent@subject, display_name, reservation_bytes, expires, state, @policy_revision` | Bind before bytes; enforce [status model](../14-uploads.md). |
| `quarantine_object` | `@upload, revision, x_private_key, bytes, digest, detected_type, sealed_at` | U(upload,revision); immutable, no end-user access. |
| `file_check` | `@quarantine_object, kind, policy_version, engine_version, at, result, evidence_digest` | Structural, metadata, CDR, media and other checks by revision. |
| `scan_result` | `@quarantine_object, scanner, engine, signatures_version, scanned_at, outcome, valid_until` | Only complete recognised passes qualify. |
| `file_review` | `@quarantine_object, reviewer@actor, reason, decision, decided_at` | No self-review or scan override. |
| `file_release` | `@upload, @quarantine_object, @scan_result, @file_review?, x_isolated_key, digest, released_at, revoked_at?` | Same bytes and reviewed policy, no quarantine key reuse. |
| `file_transition` | `@upload, @actor, sequence, previous, next, reason, occurred_at` | U(upload,sequence); append-only decisions. |

## T · M21 business documents

| Entity | Specific attributes and references | Integrity rule |
|---|---|---|
| `document` | `title, classification, owner@actor, @retention_rule, state` | Classification governs search and access. |
| `document_version` | `@document, revision, @file_release, @workflow_run, expires?, state, digest` | U(document,revision); immutable content. |
| `document_link` | `@document_version, target@subject, purpose` | U(document_version,target,purpose); recheck target and document. |
| `document_access` | `@document, @resource_grant, @share_agreement?, action, expires` | No expansion beyond original grant. |
| `search_projection` | `@subject, revision, visibility_digest, language, watermark, terms_ref` | Rebuildable; filter by current policy, revoke on withdrawal. |
| `offline_draft` | `@actor, @device, @subject?, source_revision?, local_key, expires, sync_result?` | Server-side sync receipt only; U(actor,device,local_key). |
