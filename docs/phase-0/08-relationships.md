# 08 · Entity relationship diagrams

[Review pack](25-review.md) · [Logical model and all foreign keys](07-model.md) · [Event dependencies](09-modules.md)

**How to read:** in the Mermaid diagrams `||` = exactly one, `o|` (or `|o` on the left) = zero or one, `o{` = zero or many. The left entity is the parent. Example: `membership ||--o{ role_assignment` means every assignment has exactly one membership, which can have any number of assignments. These are focused projections of the relational dictionary, not every column or edge. The dictionary supplies omitted tenant, actor, policy, proof and version relationships. All T edges include tenant ID. A drawing of a template applies **inside one store at a time**. In a plain text viewer read each line as parent, cardinality, child and relationship.

## 1 · Human identity within one issuer

```mermaid
erDiagram
  principal ||--o{ contact : verifies
  principal ||--o{ credential : authenticates
  principal ||--o{ factor : enrols
  principal ||--o{ recovery_code : protects
  principal ||--o{ session : starts
  session ||--o{ session_binding : selects
  principal |o--o{ identity_event : records
  session |o--o{ identity_event : attributes
  contact |o--o{ challenge : addresses
```

A workforce selector points to an opaque cell membership by signed handle, not a cross-store FK. A T principal is a customer, not a workforce member.

## 2 · Applications and platform control (P)

```mermaid
erDiagram
  application ||--o{ application_evidence : submits
  upload ||--o{ application_evidence : supplies
  application ||--o{ verification : undergoes
  principal ||--o{ verification : reviews
  application ||--o| directory_entry : reserves
  directory_entry ||--o{ provision_receipt : tracks
  verification ||--o{ provision_receipt : authorises
  directory_entry |o--o{ support_case : concerns
  directory_entry ||--o{ domain_claim : controls
```

## 3 · Recovery (R) and the independent witness

```mermaid
erDiagram
  principal ||--o| guardian : enrols
  guardian ||--o{ emergency : leads
  emergency ||--o{ privileged_grant : justifies
  guardian ||--o{ privileged_grant : holds
  privileged_grant ||--o{ emergency_command : scopes
  emergency_command ||--o{ emergency_receipt : produces
  emergency |o--o{ security_alert : triggers
  emergency |o--o{ restore_run : directs
  backup_manifest ||--o{ restore_run : identifies
  restore_run ||--o{ recovery_check : requires
```

A receipt identifies a W witness record by signed reference. R and P do not own W retention, and no diagram implies a route to edit it.

## 4 · Organisation structure, employment and permissions (T)

```mermaid
erDiagram
  legal_revision ||--o{ ownership : documents
  party ||--o{ ownership : holds
  legal_revision ||--o{ brand_version : identifies
  brand_version ||--o{ brand_release : publishes
  branch |o--o{ department : hosts
  department ||--o{ assignment : organises
  job_title ||--o{ assignment : describes
  employment ||--o{ assignment : schedules
  worker ||--o{ employment : engages
  membership |o--o| worker : links
```

```mermaid
erDiagram
  membership ||--o{ role_assignment : receives
  role ||--o{ role_assignment : limits
  role ||--o{ role_permission : contains
  permission ||--o{ role_permission : defines
  permission ||--o{ resource_grant : restricts
  subject ||--o{ resource_grant : protects
  role_assignment ||--o{ delegation : bounds
  membership ||--o{ access_review : undergoes
  membership ||--o{ suspension : incurs
  suspension ||--o| reinstatement : resolves
  membership ||--o| revocation : ends
  worker ||--o{ workforce_action : retains
  workforce_action ||--o{ transfer : documents
```

## 5 · Workflow, collaboration and durable delivery

```mermaid
erDiagram
  workflow_definition ||--o{ workflow_run : pins
  subject ||--o{ workflow_run : concerns
  workflow_run ||--o{ workflow_step : executes
  workflow_step ||--o{ approval : requires
  workflow_run ||--o{ transition : preserves
  workflow_step |o--o{ task : assigns
  subject |o--o{ thread : contextualises
  thread ||--o{ message : contains
  thread ||--o{ participant : admits
  subject ||--o{ notification : describes
  notification ||--o{ delivery_attempt : records
```

```mermaid
erDiagram
  actor ||--o{ decision_log : requests
  decision_log |o--o{ audit_event : explains
  actor ||--o{ audit_event : performs
  subject |o--o{ audit_event : identifies
  actor ||--o{ idempotency : scopes
  actor ||--o{ job : requests
  subject |o--o{ outbox : originates
  outbox ||--o{ dispatch : schedules
  inbox |o--o{ delivery_receipt : records
  dispatch |o--o{ delivery_receipt : confirms
```

A remote consumer has its own inbox. Do not FK a producer to a remote database or confuse an HTTP receipt with a business effect.

## 6 · Quarantine and business records

```mermaid
erDiagram
  file_vault ||--o{ upload : limits
  upload ||--o{ file_transition : records
  upload ||--o{ quarantine_object : seals
  quarantine_object ||--o{ file_check : validates
  quarantine_object ||--o{ scan_result : scans
  quarantine_object ||--o{ file_review : inspects
  scan_result ||--o{ file_release : supports
  file_review |o--o{ file_release : reviews
  file_release ||--o{ document_version : supplies
  document ||--o{ document_version : versions
  document_version ||--o{ document_link : references
  document ||--o{ document_access : controls
```

## 7 · Airports, aircraft, schedules and ground services

```mermaid
erDiagram
  airport ||--o{ terminal : has
  airport ||--o{ facility : locates
  terminal |o--o{ facility : contains
  facility ||--o{ facility_window : offers
  facility ||--o{ facility_allocation : reserves
  service_request |o--o{ facility_allocation : needs
  flight_leg |o--o{ facility_allocation : uses
  airport ||--o{ airport_provider : contracts
  airport_provider ||--o{ airport_service : provides
  airport_service ||--o{ service_request : fulfils
```

```mermaid
erDiagram
  flight ||--o{ flight_leg : comprises
  airport ||--o{ flight_leg : originates
  airport ||--o{ flight_leg : receives
  flight_leg ||--o{ schedule_revision : revises
  flight_leg ||--o{ flight_observation : follows
  flight_leg ||--o{ disruption : impacts
  flight_leg ||--o{ aircraft_assignment : assigns
  aircraft ||--o{ aircraft_assignment : serves
  aircraft ||--o{ aircraft_interest : controls
  aircraft ||--o{ utilisation : accumulates
  flight_leg ||--o{ turnaround : coordinates
  turnaround ||--o{ ground_service : orders
  ground_service ||--o{ equipment_use : requires
  equipment ||--o{ equipment_use : supplies
```

## 8 · Maintenance, workforce eligibility and training

```mermaid
erDiagram
  aircraft ||--o{ installation : hosts
  component ||--o{ installation : fits
  aircraft ||--o{ maintenance_plan : covers
  maintenance_plan ||--o{ maintenance_due : schedules
  aircraft ||--o{ defect : concerns
  defect |o--o{ work_order : prompts
  maintenance_due |o--o{ work_order : generates
  work_order ||--o{ work_item : includes
  work_item ||--o{ inspection : checks
  work_item ||--o{ authorisation_check : requires
  qualification |o--o{ authorisation_check : informs
  work_order ||--o{ external_release_record : references
```

```mermaid
erDiagram
  programme ||--o{ course : defines
  course ||--o{ course_run : offers
  course_run ||--o{ enrolment : seats
  student ||--o{ enrolment : enters
  enrolment ||--o{ assessment : attempts
  competency ||--o{ assessment : evaluates
  assessment |o--o{ qualification : supports
  worker |o--o{ qualification : holds
  qualification ||--o{ qualification_event : tracks
  roster ||--o{ shift : schedules
  assignment ||--o{ shift : fulfils
  shift |o--o{ attendance : records
  worker ||--o{ attendance : reports
```

## 9 · Customer, commercial, departure and baggage links

```mermaid
erDiagram
  principal ||--o| customer_account : owns
  customer_portal ||--o{ customer_account : registers
  customer_account ||--o{ portal_membership : requests
  customer_portal ||--o{ portal_membership : scopes
  customer_account ||--o{ customer_link : proves
  customer_account |o--o{ service_case : raises
  service_case ||--o{ case_event : logs
  passenger |o--o{ service_case : concerns
  passenger ||--o{ assistance : requests
  customer_account |o--o{ lead : relates
  lead ||--o{ opportunity : converts
  opportunity |o--o{ charter_request : informs
  customer_account ||--o{ maintenance_request : submits
  customer_account ||--o{ service_quote : receives
```

```mermaid
erDiagram
  customer_account ||--o{ booking : places
  offer |o--o{ booking : prices
  booking ||--o{ booking_traveller : names
  passenger ||--o{ booking_traveller : travels
  booking_traveller ||--o{ booking_segment : includes
  flight_leg ||--o{ booking_segment : carries
  booking_segment ||--o{ seat_allocation : requests
  booking_traveller ||--o{ ticket : obtains
  ticket ||--o{ ticket_coupon : includes
  booking_segment |o--o{ departure_record : verifies
  departure_record ||--o{ departure_event : observes
  departure_record ||--o{ bag : registers
  bag ||--o{ bag_observation : tracks
  bag ||--o{ bag_case : opens
```

## 10 · Cargo and custody

```mermaid
erDiagram
  customer_account |o--o{ cargo_booking : requests
  flight_leg |o--o{ cargo_booking : plans
  cargo_booking ||--o{ shipment : carries
  shipment ||--o{ cargo_piece : comprises
  cargo_piece ||--o{ custody_event : tracks
  shipment ||--o{ warehouse_task : coordinates
  facility ||--o{ warehouse_task : locates
  shipment ||--o{ delivery : delivers
  document_version ||--o{ delivery : evidences
```

## 11 · Procurement, suppliers and contracts

```mermaid
erDiagram
  supplier ||--o{ supplier_review : undergoes
  supplier ||--o{ catalogue_item : offers
  supplier ||--o{ supplier_quote : quotes
  purchase_request ||--o{ supplier_quote : solicits
  supplier_quote ||--o{ purchase_order : awards
  purchase_order ||--o{ order_line : contains
  purchase_order ||--o{ goods_receipt : receives
  goods_receipt ||--o{ receipt_line : includes
  receipt_line |o--o{ inventory_movement : moves
  order_line ||--o{ invoice_match : orders
  receipt_line ||--o{ invoice_match : accepts
  invoice_line ||--o{ invoice_match : bills
  contract |o--o{ purchase_order : governs
  contract ||--o{ contract_version : revises
  contract_version ||--o{ contract_party : binds
  contract_version ||--o{ contract_obligation : creates
```

## 12 · Independent books and settlement (F)

```mermaid
erDiagram
  book ||--o{ account : defines
  book ||--o{ period : closes
  period ||--o{ journal : contains
  journal ||--o{ journal_line : balances
  account ||--o{ journal_line : classifies
  book ||--o{ invoice : issues
  invoice ||--o{ invoice_line : itemises
  invoice ||--o{ allocation : settles
  payment ||--o{ allocation : applies
  merchant ||--o{ payment_intent : receives
  payment_intent ||--o{ payment : confirms
  payment ||--o{ refund : returns
  payment |o--o{ reconciliation : matches
  statement_line ||--o{ reconciliation : verifies
```

## 13 · Platform-only subscriptions, metering and marketplace

```mermaid
erDiagram
  directory_entry ||--o{ subscription : contracts
  plan ||--o{ subscription : selects
  plan ||--o{ plan_product : bundles
  product ||--o{ plan_product : contains
  product ||--o{ price_revision : rates
  subscription ||--o{ subscription_line : includes
  subscription_line ||--o{ entitlement : enables
  subscription_line ||--o{ usage_rating : prices
  usage_fact ||--o{ usage_rating : measures
  invoice_line |o--o{ usage_rating : bills
  publisher ||--o{ listing : offers
  product ||--o{ listing : markets
  listing ||--o{ package_release : versions
  package_release ||--o{ installation_receipt : licenses
```

## 14 · Assurance, device security and response

```mermaid
erDiagram
  safety_report |o--o{ hazard : identifies
  hazard ||--o{ risk_assessment : evaluates
  country_pack ||--o{ regulatory_requirement : specifies
  regulatory_requirement ||--o{ obligation : applies
  obligation ||--o{ compliance_evidence : supports
  obligation ||--o{ submission : reports
  obligation ||--o{ audit_finding : assesses
  corrective_action |o--o{ audit_finding : addresses
  response_plan ||--o{ incident : guides
  incident ||--o{ incident_event : records
  incident ||--o{ incident_review : reviews
  investigation ||--o{ evidence_item : preserves
  evidence_item ||--o{ custody_transfer : transfers
```

```mermaid
erDiagram
  worker ||--o{ device : manages
  device ||--o{ device_registration : enrols
  device_registration ||--o{ device_identity : proves
  device_registration ||--o{ trust_assessment : evaluates
  trust_assessment ||--o{ device_permission : confines
  device_identity ||--o{ device_connection : opens
  device_connection ||--o{ device_event : records
  device_identity ||--o| device_revocation : invalidates
  device |o--o{ access_event : reports
  access_event |o--o{ security_case : triggers
```

## 15 · Network, authorised data and reporting

```mermaid
erDiagram
  service_principal ||--o{ api_credential : authenticates
  service_principal ||--o{ connection : permits
  connection ||--o{ mapping_revision : maps
  connection ||--o{ webhook_endpoint : verifies
  webhook_endpoint ||--o{ event_subscription : limits
  connection ||--o{ connection_health : observes
  connection ||--o{ data_product : supplies
  data_product ||--o{ aerodata_revision : versions
  aerodata_revision ||--o{ information_feature : contains
  report ||--o{ report_metric : selects
  metric ||--o{ report_metric : defines
  report ||--o{ report_schedule : schedules
  report ||--o{ report_run : generates
```

## 16 · AI, Studio and delivery

```mermaid
erDiagram
  ai_provider ||--o{ ai_model : offers
  ai_model ||--o{ agent_revision : selects
  agent ||--o{ agent_revision : versions
  agent_revision ||--o{ agent_tool : permits
  agent_revision ||--o{ knowledge_source : limits
  agent_revision ||--o{ agent_run : governs
  ai_budget ||--o{ agent_run : reserves
  agent_run ||--o{ tool_call : attempts
  agent_run ||--o{ retrieval_receipt : cites
  agent_run ||--o{ ai_usage : meters
  agent_run ||--o{ agent_proposal : drafts
  agent_proposal |o--o{ site_revision : proposes
```

```mermaid
erDiagram
  site ||--o{ site_revision : versions
  site ||--o{ page : owns
  site_revision ||--o{ page_revision : groups
  page ||--o{ page_revision : revises
  page_revision ||--o{ page_node : structures
  page_node ||--o{ component_binding : binds
  site_revision ||--o{ site_review : requires
  site_revision ||--o{ build : compiles
  build ||--o{ application_export : packages
  build ||--o{ native_release : prepares
  native_release ||--o{ store_submission : submits
  build ||--o{ deployment : deploys
  hosting_target ||--o{ deployment : receives
  deployment ||--o{ publication : publishes
  site_domain ||--o{ publication : routes
```

**Cross-store facts are not foreign keys:** P directory ↔ T workspace, I person ↔ T membership, P subscription ↔ T entitlement, R command ↔ P denial receipt, T release ↔ P domain claim, and T share ↔ a partner T inbox use scoped, authenticated messages and reconciliation. This permits independent backups, revocation and deployment boundaries without cross-tenant SQL.
