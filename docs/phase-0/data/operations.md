# Data dictionary · Operations and customers

[Conventions](../07-model.md) · [ER diagrams](../08-relationships.md) · [Module contracts](../09-modules.md)

## T · M03 airports, M04 aircraft, M02 flight coordination

| Entity | Specific attributes and references | Integrity rule |
|---|---|---|
| `airport` | `name, kind, country, zone, location, operator@party?, @provenance?, state` | Airports, heliports and remote sites; IDs independent of codes. |
| `airport_code` | `@airport, authority, code, from, until?` | No overlapping code validity within namespace. |
| `terminal` | `@airport, code, name, state` | U(airport,code). |
| `facility` | `@airport, @terminal?, parent@facility?, kind, code, capacity, unit, state` | Airport-consistent tree; gates, stands, parking and resources. |
| `facility_window` | `@facility, from, until, available_units, cause, maintenance_ref?` | Capacity and closures checked at reservation. |
| `facility_work` | `@facility, owner@actor, @facility_window, description_ref, result?, state` | Maintenance history tied to availability. |
| `airport_provider` | `@airport, @party, @contract?, category, from, until?` | Only effective providers for commitments. |
| `airport_service` | `@airport_provider, @facility?, name, unit, rules_version, published_at?` | Public details only by release. |
| `service_request` | `@airport_service, @customer_account?, requester@actor, from, until, units, state` | Confirm only after reservation and required settlement. |
| `facility_allocation` | `@facility, @service_request?, @flight_leg?, from, until, units, expires?, state` | One demand; lock totals or exclude exclusive overlaps. |
| `aircraft` | `manufacturer, model, serial, type_code, lifecycle, business_status, @provenance` | U(manufacturer,serial); never evidence of clearance. |
| `aircraft_registration` | `@aircraft, authority, mark, from, until?, @provenance` | Exclusive registration period per namespace. |
| `aircraft_interest` | `@aircraft, @party, kind, @contract?, from, until?` | Owner/lessee/operator differ; enforce exclusivity when applicable. |
| `aircraft_event` | `@aircraft, kind, @provenance, occurred_at, status, evidence@subject?` | Immutable lifecycle and source history. |
| `utilisation` | `@aircraft, meter, quantity, unit, observed_at, @provenance, corrects@utilisation?` | Monotone by meter unless reviewed correction/reset. |
| `component` | `manufacturer, part_number, serial, condition, @provenance` | U(manufacturer,part_number,serial). |
| `installation` | `@component, @aircraft, position, from, until?, evidence@subject` | No simultaneous installation in different positions. |
| `flight` | `operator@party, designator, service_date, service_type, source_key` | U(operator,source_key,service_date); display number not a primary key. |
| `flight_leg` | `@flight, ordinal, origin@airport, destination@airport, @aircraft?, state` | U(flight,ordinal); distinguish planned asset from allocation history. |
| `flight_plan_record` | `@flight_leg, revision, @provenance, reference@document_version?, state` | Planning reference, never ATC clearance. |
| `schedule_revision` | `@flight_leg, revision, scheduled_out, scheduled_in, local_zone, reason, @provenance, state` | U(flight_leg,revision); ordered instants. |
| `aircraft_assignment` | `@aircraft, @flight_leg, @schedule_revision, from, until, state` | Exclude overlapping confirmed allocations. |
| `flight_observation` | `@flight_leg, @provenance, kind, status, observed_at, valid_until?` | Distinguish planned, estimated and actual. |
| `operational_notice` | `@flight_leg?, @airport?, issuer@actor, effective_at, expires, body_ref` | Explicit audience and expiry. |
| `disruption` | `@flight_leg, @schedule_revision?, opened_by@actor, reason, severity, state, resolved_at?` | Tasks and reviewed disposition; no silent schedule rewrite. |

## T · M05 maintenance and M12 ground services

| Entity | Specific attributes and references | Integrity rule |
|---|---|---|
| `maintenance_plan` | `@aircraft, @component?, approved_source@provenance, revision, state` | Approved source, not generated technical limits. |
| `maintenance_due` | `@maintenance_plan, task_code, due_at?, meter?, due_value?, unit?, state` | At least one authorised due basis. |
| `defect` | `@aircraft, @component?, reported_by@actor, reported_at, description_ref, state` | Investigation history preserved. |
| `work_order` | `@aircraft, @maintenance_due?, @defect?, @maintenance_request?, coordinator@worker, number, state, @workflow_run?` | U(number); compatible aircraft and source. |
| `work_item` | `@work_order, @assignment, reference@document_version, required_scope, from, until, state` | Check qualification and approved revision for full interval. |
| `authorisation_check` | `@work_item, @worker, @qualification?, @provenance, result, checked_at, valid_until?` | Independent applicable authority and expiry. |
| `inspection` | `@work_item, inspector@worker, @authorisation_check, evidence@document_version, finding, inspected_at` | Immutable findings and independence. |
| `part_use` | `@work_item, @component?, @inventory_movement?, quantity, unit, @provenance` | Trace serial/lot and stock movement, no implicit release. |
| `external_release_record` | `@work_order, @provenance, x_authority, x_signer, verification, observed_at` | External evidence only; never generated by platform. |
| `equipment` | `@airport, @department, asset_number, kind, service_state, maintenance_due?` | U(asset_number); service state required for assignment. |
| `turnaround` | `@flight_leg, @airport, @schedule_revision, coordinator@worker, state` | U(flight_leg,airport,schedule_revision). |
| `ground_service` | `@turnaround, @service_request?, kind, @task, responsible@assignment, from, until, state` | Verified workforce and service dependency. |
| `equipment_use` | `@ground_service, @equipment, from, until, state` | Exclude overlapping exclusive allocations. |
| `ground_event` | `@ground_service, @actor, kind, occurred_at, evidence@subject?` | Append reported completion/delay, not clearance. |

## T · M07 customer, passenger and private service records

| Entity | Specific attributes and references | Integrity rule |
|---|---|---|
| `customer_account` | `@principal, @actor, @party, registered_via@customer_portal, state, verified_at?` | U(principal); separate T customer realm. Registration origin is not a service entitlement. |
| `portal_membership` | `@customer_account, @customer_portal, scope, from, until?, revoked_at?` | One active link per account and service portal; named services require additional record authority. |
| `customer_link` | `@customer_account, @subject, relationship, allowed_actions, proof_digest, @workflow_run?, from, until?, revoked_at?` | Specific, revocable record proof; not matching email. |
| `consent` | `@customer_account, purpose, channel, terms_revision, captured_at, withdrawn_at?` | Separate consent by purpose; append changes. |
| `customer_preference` | `@customer_account, kind, value, @consent?` | U(customer_account,kind); cannot mute mandatory lawful receipts. |
| `passenger` | `@party, encrypted_identity, travel_doc_ref?, birth_date?, retention_basis` | Not necessarily purchaser or account holder. |
| `service_case` | `@customer_account?, @passenger?, @subject?, category, assigned@worker?, opened_at, due, state, outcome?` | Enquiry, complaint, support; partition visibility. |
| `case_event` | `@service_case, @actor, @message?, kind, customer_visible, occurred_at` | Internal notes never in customer projections. |
| `assistance` | `@passenger, @flight_leg?, encrypted_need, lawful_basis, state, expires` | Restricted fields, minimised routing view. |
| `charter_request` | `@customer_account, @opportunity?, origin@airport, destination@airport, departure_window, state` | Quote and operator acceptance distinct. |
| `maintenance_request` | `@customer_account, @aircraft?, customer_reference, description_ref, state` | Scope linking to aircraft requires proof. |
| `service_quote` | `@subject, @customer_account, revision, currency, amount, valid_until, terms_version, state` | U(subject,revision); no acceptance after expiry. |

## T · M08 reservations, M09 departure and M10 baggage

| Entity | Specific attributes and references | Integrity rule |
|---|---|---|
| `offer` | `@provenance, issuer, x_offer, expires, currency, quoted_total, terms_digest` | U(issuer,x_offer,provenance); revalidate before sale. |
| `booking` | `@customer_account, @offer?, @charter_request?, x_order?, reference, state, booked_at?` | U(reference); confirmed only by matching authority. |
| `booking_traveller` | `@booking, @passenger, role` | U(booking,passenger); no automatic contact access. |
| `booking_segment` | `@booking_traveller, @flight_leg, sequence, class, status, x_service?` | U(booking_traveller,sequence). |
| `seat_allocation` | `@booking_segment, @flight_leg, inventory_key, seat, expires?, state, @provenance?` | Same leg; unique active seat per inventory and flight. |
| `booking_action` | `@booking, @actor, kind, revision, terms_digest, @provenance?, state` | U(booking,revision); hold, amendment, cancellation, refund request. |
| `ticket` | `@booking_traveller, @provenance, issuer, number, issued_at, state` | U(issuer,number); provider evidence required. |
| `ticket_coupon` | `@ticket, @booking_segment, ordinal, x_service, status` | U(ticket,ordinal); same traveller. |
| `departure_record` | `@flight_leg, @booking_segment?, @provenance, x_journey, booking_verified_at?, state` | Verified journey even with legacy booking. |
| `departure_event` | `@departure_record, @provenance, kind, status, occurred_at, proof@document_version?` | Distinct check-in, processing, boarding observation and document. |
| `bag` | `@departure_record, issuer, tag, travel_date, piece, state` | U(issuer,tag,travel_date,piece). |
| `bag_observation` | `@bag, @provenance, @airport?, status, observed_at, source_sequence` | U(bag,provenance); retain conflicting events. |
| `bag_case` | `@bag, @service_case?, kind, assigned@worker, @workflow_run, opened_at, state` | Lost, damaged, delayed or enquiry, resolution reviewed. |

## T · M11 cargo

| Entity | Specific attributes and references | Integrity rule |
|---|---|---|
| `cargo_booking` | `shipper@party, @customer_account?, @flight_leg?, reference, requested_capacity, unit, state` | U(reference); no excess confirmed capacity. |
| `shipment` | `@cargo_booking, issuer, waybill, consignee@party, required_docs, handling_class, state` | U(issuer,waybill); restricted classes need external authorisation. |
| `cargo_piece` | `@shipment, code, weight, unit, description_ref` | U(shipment,code); positive measured quantity. |
| `warehouse_task` | `@shipment, @facility, @task, activity, scheduled_at, state` | Facility and staff capability check. |
| `custody_event` | `@cargo_piece, @provenance, sequence, source@party?, destination@party, @facility?, occurred_at, state` | U(cargo_piece,sequence); preserve continuity and disputes. |
| `delivery` | `@shipment, recipient@party, proof@document_version, @provenance, delivered_at, state` | Reviewed evidence and reconciliation before billing event. |
