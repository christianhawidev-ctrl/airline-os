# Data dictionary · Firm commerce and platform revenue

[Conventions](../07-model.md) · [ER diagrams](../08-relationships.md) · [Financial rules](../15-billing.md)

## F · financial kernel installed separately in T for M13 and P for platform commerce

The T financial party links a T `party`; a P financial party links a P `directory_entry` or contracted counterparty through the **local** subject. No cross-ledger references or balance aggregation. Include `book_id` in child references for account, period, settlement and journal consistency. All monies require denomination and the original pricing policy.

| Entity | Specific attributes and references | Integrity rule |
|---|---|---|
| `book` | `entity@subject, code, functional_currency, fiscal_calendar, reporting_zone, state` | U(entity,code); no posting to another entity's book. |
| `financial_party` | `@book, counterparty@subject, kind, terms_version, state` | U(book,counterparty,kind); verified recipient of funds. |
| `account` | `@book, parent@account?, code, type, currency?, state` | U(book,code); no cycles, permitted posting accounts only. |
| `period` | `@book, from, until, state, closed_by@actor?` | Non-overlapping fiscal intervals; controlled reopening. |
| `cost_centre` | `@book, code, owner@actor, state` | U(book,code). |
| `budget` | `@period, @account, @cost_centre, revision, limit_amount, currency, @workflow_run` | U(period,account,cost_centre,revision); approved effective revision. |
| `commitment` | `@budget, @subject, amount, state, expires?` | U(budget,subject); reserve/release atomically. |
| `fx_rate` | `base, quote, as_of, rate, @provenance` | Positive, pinned source and time. |
| `tax_rule` | `jurisdiction, code, @policy_revision, from, until?, basis, rate, rounding` | Approved effective rule; no assumed global rate. |
| `journal` | `@book, @period, source@subject, effect, reference, @workflow_run?, reversal@journal?, posted_at?, state` | U(book,source,effect); immutable once posted; no double reversal. |
| `journal_line` | `@journal, ordinal, @account, @cost_centre?, debit, credit, currency, amount, @fx_rate?` | U(journal,ordinal); one positive side; sum debit = credit at commit. |
| `invoice` | `@book, @financial_party, direction, type, number, currency, issued_at?, due, source@subject, total, state` | U(book,direction,number); AP/AR and credit notes; locked on issue. |
| `invoice_line` | `@invoice, ordinal, source@subject, quantity, unit, unit_price, @tax_rule?, discount, net, tax, gross` | U(invoice,ordinal); server arithmetic checked to total. |
| `invoice_adjustment` | `@invoice, note@invoice, kind, reason, @workflow_run, amount` | Distinct authorised note in same currency. |
| `merchant` | `@book, provider, environment, x_account, @secret_binding, state` | U(provider,environment,x_account); bound callback and owner. |
| `payment_intent` | `@merchant, @financial_party, source@subject, reference, operation_key, currency, amount, state, expires?` | U(merchant,reference), U(merchant,operation_key); funds derived from source. |
| `payment_event` | `@merchant, @payment_intent?, @inbox, x_event, digest, verification, status, received_at` | U(merchant,x_event); unverified cannot settle. |
| `payment` | `@payment_intent, @merchant, x_transaction, @provenance, currency, amount, confirmed_at, state` | U(merchant,x_transaction); authenticated provider evidence, no PAN or PIN. |
| `allocation` | `@payment, @invoice, amount, applied_at, @journal` | Same currency/party, lock remaining balances, no over-allocation. |
| `refund` | `@payment, @workflow_run, reference, amount, currency, reason, x_refund?, state` | U(payment,reference); reserve remaining refundable amount under lock. |
| `dispute` | `@payment, provider_case, amount, opened_at, evidence@subject, resolution?, state` | Unique provider case, freeze disputed funds. |
| `statement` | `@merchant, x_statement, @provenance, from, until, digest, state` | U(merchant,x_statement). |
| `statement_line` | `@statement, x_line, currency, gross, fee, net, value_at` | U(statement,x_line); validate provider-specific totals. |
| `reconciliation` | `@statement_line, @payment?, @refund?, @journal?, amount, reviewer@actor?, difference, reason?, state` | Competing matches cannot exceed a line. Preserve unresolved amounts. |

## T · M14 procurement, M15 suppliers, M22 contracts and M25 CRM

| Entity | Specific attributes and references | Integrity rule |
|---|---|---|
| `supplier` | `@party, number, risk_category, state, reviewed_at?` | U(number); no self-approval. |
| `supplier_review` | `@supplier, @workflow_run, proof@document_version, outcome, expires?` | Keep failed and superseded reviews. |
| `supplier_delegate` | `@supplier, @customer_account, @customer_link, scope, from, until?` | Explicit representative relationship, no implicit firm role. |
| `catalogue_item` | `@supplier, sku, revision, description, unit, currency?, unit_price?, state` | U(supplier,sku,revision); authorised publication only. |
| `supplier_measure` | `@supplier, metric, from, until, value, basis, @provenance` | Versioned performance measures. |
| `purchase_request` | `requested_by@worker, @budget, number, @workflow_run, due, state` | U(number); authorisation and availability before commitment. |
| `request_line` | `@purchase_request, ordinal, specification_ref, quantity, unit` | U(purchase_request,ordinal); positive quantity. |
| `supplier_quote` | `@purchase_request, @supplier, revision, currency, offered_at, expires, evidence@document_version?, state` | U(purchase_request,supplier,revision); valid at award. |
| `quote_line` | `@supplier_quote, @request_line, @catalogue_item?, quantity, price, unit, terms` | Same request and supplier. |
| `purchase_order` | `@supplier, @supplier_quote, @contract?, @workflow_run, @commitment, number, revision, state` | U(number,revision); immutable approved terms. |
| `order_line` | `@purchase_order, @quote_line, quantity, unit, price` | Aggregate within reviewed award. |
| `goods_receipt` | `@purchase_order, received_by@worker, received_at, delivery_reference, state` | U(purchase_order,delivery_reference); separate receiver. |
| `receipt_line` | `@goods_receipt, @order_line, accepted, rejected, lot?, inspection_ref?` | Same order; prevent excess accepted quantities. |
| `inventory_item` | `code, unit, traceability, description` | U(code); serial or lot policy. |
| `inventory_movement` | `@inventory_item, @facility, @receipt_line?, quantity, lot?, effect_key, occurred_at, reversal@inventory_movement?` | U(effect_key); signed movement and protected balance. |
| `invoice_match` | `@invoice_line, @order_line, @receipt_line, quantity, variance, outcome, @workflow_run?` | Three-way match and independent exception. |
| `contract` | `number, kind, owner@actor, state` | U(number); business agreements separate from platform subscriptions. |
| `contract_version` | `@contract, revision, @document_version, @workflow_run, from, until?, notice_at?, signed_proof?` | U(contract,revision); controlled effectiveness. |
| `contract_party` | `@contract_version, @party, role, authority_ref` | U(contract_version,party,role). |
| `contract_obligation` | `@contract_version, @contract_party, kind, due, renewal_at?, @task?, state` | Milestones, performance and renewal evidence. |
| `lead` | `@party, @customer_account?, source, @consent?, owner@worker, state` | Purpose-limited enquiries and conversion. |
| `opportunity` | `@lead, stage, expected_amount?, currency?, assigned@worker, state` | One active stage, separate from booked revenue. |
| `pipeline_event` | `@opportunity, prior_stage, next_stage, @actor, occurred_at, reason` | Immutable conversion history. |
| `follow_up` | `@lead, @opportunity?, @task, @thread?, due, state` | Check permitted channel before contact. |

## P · platform subscriptions, contracts and revenue

| Entity | Specific attributes and references | Integrity rule |
|---|---|---|
| `product` | `code, family, module_code?, essential, unit, state` | U(code); cannot disable essential protection. |
| `plan` | `code, revision, label, from, until?, @workflow_run, state` | U(code,revision); effective reviewed versions. |
| `plan_product` | `@plan, @product, included_units, limit?, cadence, mode` | U(plan,product); included, optional and premium. |
| `price_revision` | `@product, market, currency, revision, pricing_basis, from, until?, @workflow_run` | Non-overlapping applicable revisions; no invented price. |
| `price_band` | `@price_revision, lower_bound, upper_bound?, unit_price, fixed_fee?` | Non-overlapping explicit tier boundaries. |
| `commercial_agreement` | `@directory_entry, kind, @workflow_run, terms_digest, from, until?, service_level?, state` | Enterprise, export, support, deployment and marketplace mandates. |
| `subscription` | `@directory_entry, @plan, @commercial_agreement?, from, renewal_at?, billing_zone, grace_until?, state` | One effective base contract per defined scope. |
| `subscription_line` | `@subscription, @product, @price_revision?, units, from, until?, @commercial_agreement?` | Effective contracted rates, limits and add-ons. |
| `subscription_change` | `@subscription, @actor, kind, effective_at, accepted_quote_digest, @workflow_run?, result` | Append-only; no retrospective silent repricing. |
| `entitlement` | `@subscription_line, capability, from, until?, limit?, epoch, signature, state` | U(subscription_line,capability,epoch); no identity grant. |
| `usage_fact` | `@directory_entry, @product, issuer, operation, metric, quantity, occurred_at, received_at, environment, reversal@usage_fact?` | U(issuer,operation,metric,directory_entry); dedupe and exclude simulations. |
| `usage_rating` | `@usage_fact, @subscription_line, @price_revision, included, billed, amount, currency, @invoice_line?` | Unique rated effect and adjustment path. |
| `discount_rule` | `code, @workflow_run, basis, cap, from, until, eligibility` | U(code,from); approved stacking and rounding rules. |
| `discount_application` | `@discount_rule, @invoice_line, amount, basis_digest` | U(discount_rule,invoice_line). |
| `credit_event` | `@subscription, @product, kind, units, expires?, @usage_fact?, @journal?, operation_key` | U(subscription,operation_key); lock available credit. |
| `commission` | `@commercial_agreement, @invoice_line, basis, rate, amount, currency, @journal?, state` | One agreed effect per item; reverse explicitly. |

## T · signed platform entitlement projection

| Entity | Specific attributes and references | Integrity rule |
|---|---|---|
| `entitlement_snapshot` | `x_subscription, capability, limits, epoch, issued_at, expires, signature, state` | U(capability,epoch); verified origin and freshness; no billing writes. |
| `usage_export` | `@subject, metric, quantity, logical_effect, environment, @outbox, acknowledged_at?` | U(logical_effect,metric); minimal platform data. |
