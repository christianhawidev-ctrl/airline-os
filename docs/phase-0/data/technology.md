# Data dictionary · Providers, AI, network and Studio

[Conventions](../07-model.md) · [ER diagrams](../08-relationships.md) · [Integration rules](../11-integrations.md)

## T · M28 connections and service identities

| Entity | Specific attributes and references | Integrity rule |
|---|---|---|
| `service_principal` | `@actor, kind, audience, purpose, owner@membership, epoch, expires, state` | No interactive user grant. |
| `api_credential` | `@service_principal, key_id, public_digest, @secret_binding?, from, until, revoked_at?` | U(key_id); no plaintext client secrets. |
| `service_scope` | `@service_principal, @permission, @subject?, audience, conditions, until` | Purpose, action and resource bounded. |
| `connection` | `x_provider, @service_principal, adapter_version, environment, direction, settings, @workflow_run, state` | Approved installation and endpoints; no secrets in settings. |
| `connection_credential` | `@connection, @api_credential, purpose, from, until?` | Only matching principal, scope and environment. |
| `mapping_revision` | `@connection, schema_name, profile, revision, transformations, digest, effective_at` | U(connection,schema_name,revision); reviewed and reproducible. |
| `external_link` | `@connection, namespace, x_record, @subject, @mapping_revision, authority, from, until?` | Unique active source map; field authority declared. |
| `webhook_endpoint` | `@connection, direction, verified_origin, endpoint_ref, verification_profile, key_version, state` | Verified allowlisted destination and replay policy. |
| `event_subscription` | `@webhook_endpoint, event_type, schema_version, field_mask, expires, state` | U(webhook_endpoint,event_type,schema_version); explicit scope. |
| `delivery_receipt` | `@connection, @dispatch?, @inbox?, x_delivery, digest, attempt, verification, result, at` | U(connection,x_delivery,attempt); inbox deduplicates effect. |
| `exchange_reconciliation` | `@connection, window_start, window_end, expected, observed, discrepancy, resolution?, state` | Reviewed discrepancy and replay lineage. |
| `connection_health` | `@connection, observed_at, last_success_at?, latency, error_class?, backlog, state` | No payload or secrets. |
| `api_usage` | `@service_principal, @connection?, route_class, operation, units, result, occurred_at, @usage_export?` | Measure attempts separately from billable logical calls. |
| `installation_grant` | `x_release, @service_principal, @workflow_run, consent_digest, scopes, expires, state` | Pin marketplace release and renewed approval for expansion. |

## P · M28 marketplace governance

| Entity | Specific attributes and references | Integrity rule |
|---|---|---|
| `publisher` | `@directory_entry, @commercial_agreement, verified_at, state` | Verified seller, agreement and payout authority. |
| `listing` | `@publisher, @product, category, name, visibility, state` | Only supported extension families. |
| `package_release` | `@listing, version_no, manifest_digest, requested_scopes, signature, @workflow_run, state` | U(listing,version_no); immutable approved artefact. |
| `package_review` | `@package_release, reviewer@principal, kind, evidence_digest, outcome, reviewed_at` | Independent licence, security and publishing checks. |
| `installation_receipt` | `@package_release, @directory_entry, x_installation, consent_digest, effective_at, state` | U(directory_entry,x_installation); grants live in T. |

## T · M27 governed intelligence

| Entity | Specific attributes and references | Integrity rule |
|---|---|---|
| `ai_provider` | `@connection, region, retention_terms, credential_mode, @secret_binding?, state` | Approved server-only credential binding; BYO distinguished. |
| `ai_model` | `@ai_provider, x_model, version_no, capabilities, pricing_ref?, context_limit, state` | U(ai_provider,x_model,version_no); permitted models only. |
| `agent` | `slug, purpose, owner@membership, @service_principal, state` | U(slug); no generic unlimited tool scope. |
| `prompt_revision` | `@agent, number, protected_text, digest, @workflow_run, state` | U(agent,number); immutable once reviewed. |
| `agent_revision` | `@agent, revision, @ai_model, @prompt_revision, @policy_revision, limits, schema_digest, @workflow_run` | U(agent,revision); complete mandatory manifest. |
| `agent_tool` | `@agent_revision, name, @permission, inputs, fields, effect` | U(agent_revision,name); read or typed proposal only. |
| `knowledge_source` | `@agent_revision, @subject, revision, classification, acl_epoch, expires?, state` | Reviewed approved source only. |
| `knowledge_chunk` | `@knowledge_source, ordinal, digest, x_embedding_ref?, indexed_at, deleted_at?` | U(knowledge_source,ordinal); revoke derivatives. |
| `ai_budget` | `@agent, @actor?, currency, from, until, token_cap, cost_cap, concurrency, rate_limit, alert_at` | Hard bounded limits with atomic reservations. |
| `agent_run` | `@actor, @agent_revision, @ai_budget, purpose, operation_key, reserved_cost, started_at, state, error_class?` | U(actor,operation_key); reserve before egress. |
| `retrieval_receipt` | `@agent_run, @knowledge_source, @knowledge_chunk?, @decision_log, citation_digest` | Caller and manifest intersection. |
| `tool_call` | `@agent_run, @agent_tool, ordinal, input_digest, @decision_log, result, occurred_at` | U(agent_run,ordinal); record denials too. |
| `ai_usage` | `@agent_run, x_request, input_tokens, output_tokens, tool_units, currency, amount, pricing_revision, certainty, @usage_export?` | U(agent_run,x_request); actual, estimated and disputed distinct. |
| `agent_proposal` | `@agent_run, target@subject, target_revision, content_ref, digest, @workflow_run, expires, state` | No direct effect; recheck after human approval. |

## T · Experience Studio, portals, export and deployment

| Entity | Specific attributes and references | Integrity rule |
|---|---|---|
| `customer_portal` | `kind, name, @brand_version, service_scope, state` | Restricted service and customer identity realm. |
| `site` | `slug, name, @customer_portal?, default_locale, @brand_version, state` | U(slug); verified tenant and capability. |
| `site_assignment` | `@site, @role_assignment, duty, from, until?` | Scoped designer, editor, review or release duty. |
| `site_revision` | `@site, number, parent@site_revision?, author@actor, @brand_version, @agent_proposal?, schema_version, digest, state` | U(site,number); same-site immutable ancestry. |
| `page` | `@site, stable_key, kind` | U(site,stable_key). |
| `page_revision` | `@site_revision, @page, locale, path, title, seo, state` | U(site_revision,locale,path); no reserved routes. |
| `page_node` | `@page_revision, parent@page_node?, stable_key, ordinal, kind, layout, properties, schema_version` | No cycles; ordered children in same page. |
| `navigation_item` | `@site_revision, parent@navigation_item?, @page_revision?, label, position, ordinal, safe_target?` | Header/footer/nav, valid destination and order. |
| `site_asset` | `@site, @file_release, licence, alternative_text, expires?, state` | Only approved active derivatives. |
| `node_asset` | `@page_node, @site_asset, purpose` | U(page_node,site_asset,purpose); same site. |
| `component_binding` | `@page_node, service, operation, @permission, configuration, schema_version` | No raw credentials, arbitrary endpoints or financial totals. |
| `site_review` | `@site_revision, @workflow_run, manifest_digest, accessibility_result, approved_at?, expires?` | Exact version, independent reviewer. |
| `site_domain` | `@site, canonical_host, x_claim, proof_digest, verified_at?, certificate_expiry?, state` | Unique platform claim required before activation. |
| `hosting_target` | `@site, @connection, provider_project, environment, capability_set, revoked_at?` | Firm-owned and explicitly authorised. |
| `environment_binding` | `@hosting_target, name, kind, @secret_binding?, public_value?` | U(hosting_target,name); secret references or allowlisted public value only. |
| `build` | `@site_revision, target, template_version, @job, artifact_digest?, sbom_ref?, log_ref, scan_result, state` | Isolated, reproducible, redacted logs. |
| `deployment` | `@build, @site_review, @hosting_target, prior@deployment?, x_release?, released_at?, health, state` | Approved manifest and compatible rollback. |
| `deployment_event` | `@deployment, sequence, @actor, result, receipt_digest, occurred_at` | U(deployment,sequence); include failure and revoke. |
| `publication` | `@site_domain, @deployment, from, until?, status` | One healthy approved active assignment per domain. |
| `application_export` | `@site_revision, @build, @workflow_run, mode, manifest_digest, @usage_export?, expires, state` | Connected or independent, complete secret-free manifest. |
| `export_receipt` | `@application_export, @actor, package_digest, proof, delivered_at` | Authorised recipient and version recorded. |
| `native_release` | `@build, platform, app_identifier, version_no, x_signing_receipt?, test_evidence?, state` | Android/iOS build and firm-held signing, no signing key. |
| `store_submission` | `@native_release, @workflow_run, x_submission, submitted_at, outcome, remediation?` | Store decision external, never assumed. |

## P · verified domain directory

| Entity | Specific attributes and references | Integrity rule |
|---|---|---|
| `domain_claim` | `@directory_entry, canonical_host, x_site, ownership_digest, verified_at, expires, state` | Globally unique active verified host; no unverified binding or tenant cookie sharing. |
