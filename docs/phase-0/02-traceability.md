# 02 · Requirements traceability and change control

[Review pack](25-review.md) · **[Open the complete filterable register](requirements.csv)** · [Plan and progress](20-roadmap.md) · [Test catalogue](21-validation.md)

The CSV is the authoritative row-level register. The linked specifications define the behaviour and its boundaries. This page is its index, not a second status tracker. All files use UTF-8. Open the CSV as a comma-delimited spreadsheet, keep IDs as text, freeze the first row and filter by Area, Phase, Tests, External or Status. No account or paid service is needed. Do not sort only one column.

## What the baseline counts mean

| Scope | Rows | Baseline disposition |
|---|---:|---|
| DES · requested Phase 0 outputs | 25 | Designed, awaiting owner decision |
| M01–M28 · individual module requirements | 266 | Designed, not implemented |
| Product, programme, portals and shared capability obligations | 603 | Designed, not evidence of working features |
| LIVE · independently gated real-world activation and acceptance | 30 | Blocked by an external dependency |
| **Total** | **924** | **894 Designed, 30 Blocked by an external dependency. Zero Implemented, Tested or Verified.** |

These counts are not percentages of product completion. Requirements overlap by design: e.g. M08 owns a booking, PAX describes who can see it, WCO describes the embeddable component and PAY controls money. Do not infer effort or make an overall progress percentage from row count. P01–P26 have **not started**. The initial design and the current phase's implementation are different things.

### Row contract

- `ID` is stable and never recycled. `Source` identifies section(s) of the master specification, for example `§4.M05`. `Area` is the owning capability, not the user's role. `Requirement` plus `Acceptance check` form a mandatory, observable obligation. Negative safety and trust requirements apply even where a row does not repeat them.
- `Phase` is the primary planned delivery/review phase. It is **not** a completion date or a licence to defer a required safeguard. `Design` is a file in this directory; a module's prefix is also the heading in [module specifications](09-modules.md). The [dependency map](09-modules.md) and [roadmap](20-roadmap.md) identify prerequisites, accountable reviewer roles and later integration points.
- `Tests` is a space-separated set of required [scenario families](21-validation.md). Each row has a Q gate corresponding to its primary phase. M rows also carry the matching T journey. Additional Q entries mark cross-checks, sometimes earlier prerequisites or later integrations. **Each row's acceptance check is also a test obligation**. At implementation derive stable cases such as `M05-10/allow`, `M05-10/deny`, `M05-10/expiry` and attach them to evidence. Neither a Q pass nor a screen alone verifies a whole module.
- `External` gives relevant [X identifiers](23-dependencies.md) for the row, separated by spaces. Empty means no additional direct dependency named here; the platform's global infrastructure, review and release obligations still apply. Multiple alternatives (e.g. payment rails) are verified per selected deployment. Do not conflate an in-house adapter with its live activation. `LIVE-nn` records the real provider, permission, infrastructure or independent acceptance still needed; link to `Xnn` for reason, owner, configuration, timing and activation evidence. P26 is the final recheck, not the first time to seek approval.
- `Status` is exactly one of the seven states below. `Evidence` stays empty at this baseline: design documents are references, not execution or acceptance receipts. Future values are protected evidence indexes, not credentials, raw test data or vague “passed” text. A single index can point to multiple versioned runs, reviewers, providers and environments.

### Allowed statuses

| Status | Entry condition | What still does **not** follow |
|---|---|---|
| Not started | Requirement recorded but no design yet | No design, build or test evidence |
| Designed | Intended behaviour, boundary, phase and acceptance criteria recorded | Not approved for implementation merely by being designed |
| In development | Authorised work in progress and change record opened | No completion claim |
| Implemented | Working code path including relevant UI, service, persistence, controls and failure states exists | Not yet proven by applicable tests |
| Tested | Applicable checks executed successfully for declared scope, defects resolved and evidence recorded | Not yet independently accepted or automatically live |
| Verified | Named reviewer accepted implementation, tests, docs, limitations and exact environment/evidence | Not blanket certification, authority or global launch approval |
| Blocked by an external dependency | Particular result cannot be obtained without a provider, authority, independent service or evidence | Does not block unrelated local work; record X reference, remaining action and resumption point |

**Example:** filter `M05-10` for qualification checks. Read the M05 contract, data relationships and T05; exercise Q08 with scoped evidence, then Q12 on the linked training owner. Filter `M05-12` and `LIVE-13` for the separate authorised maintenance connection. A local simulated receipt cannot close `LIVE-13` or constitute an airworthiness decision. For suspension, follow `WFM-17`, `M06-12`, Q05, T06 and the membership data diagram; test both tenants and retained attribution.

**Maintenance rule:** the product owner reviews scope; the domain owner records design, implementation, test IDs and evidence; an independent reviewer records acceptance. If an obligation is too broad, add narrower child IDs and preserve the parent gate. Split local versus live results and deployment-specific variants when needed. Preserve prior evidence and rationale on rollback or supersession. Reopen affected rows after failed tests, changed policy, source drift or material redesign. A failed internal test is *not* an external blocker. Update this index, the [progress register](20-roadmap.md), risks, known limitations and the relevant guides in the same change. Do not mark a row verified until every applicable cross-check has passed.

## Family index

The ranges below identify the exact rows to filter. A link opens the design section's file. Per-row `Design` and `Tests` take precedence over this summary.

### Review deliverables

| ID range | Area / first design reference | Rows | Primary phases |
|---|---|---:|---|
| `DES-01`–`DES-25` | [Phase 0 deliverables](25-review.md) | 25 | P00 |

### Module obligations

| ID range | Area / first design reference | Rows | Primary phases |
|---|---|---:|---|
| `M01-01`–`M01-12` | [Organisation Management](09-modules.md) | 12 | P04, P05, P06 |
| `M02-01`–`M02-09` | [Flight Operations Management](09-modules.md) | 9 | P08 |
| `M03-01`–`M03-10` | [Airport Management](09-modules.md) | 10 | P07 |
| `M04-01`–`M04-10` | [Aircraft Management](09-modules.md) | 10 | P07 |
| `M05-01`–`M05-12` | [Maintenance and Airworthiness Management](09-modules.md) | 12 | P08 |
| `M06-01`–`M06-12` | [Crew and Workforce Management](09-modules.md) | 12 | P05, P08, P12 |
| `M07-01`–`M07-09` | [Passenger and Customer Management](09-modules.md) | 9 | P09 |
| `M08-01`–`M08-10` | [Reservations and Ticketing](09-modules.md) | 10 | P09 |
| `M09-01`–`M09-06` | [Departure Control](09-modules.md) | 6 | P08 |
| `M10-01`–`M10-07` | [Baggage Management](09-modules.md) | 7 | P08 |
| `M11-01`–`M11-09` | [Cargo Management](09-modules.md) | 9 | P08, P09, P10 |
| `M12-01`–`M12-07` | [Ground Operations Management](09-modules.md) | 7 | P08 |
| `M13-01`–`M13-12` | [Finance and Accounting](09-modules.md) | 12 | P10 |
| `M14-01`–`M14-08` | [Procurement and Supply Chain](09-modules.md) | 8 | P10 |
| `M15-01`–`M15-09` | [Supplier Management](09-modules.md) | 9 | P10 |
| `M16-01`–`M16-09` | [Safety Management](09-modules.md) | 9 | P11 |
| `M17-01`–`M17-08` | [Security Management](09-modules.md) | 8 | P11 |
| `M18-01`–`M18-08` | [Regulatory and Compliance Management](09-modules.md) | 8 | P11 |
| `M19-01`–`M19-07` | [Airspace and Navigation Integration](09-modules.md) | 7 | P16 |
| `M20-01`–`M20-09` | [Communication and Collaboration](09-modules.md) | 9 | P06 |
| `M21-01`–`M21-10` | [Document and Records Management](09-modules.md) | 10 | P06 |
| `M22-01`–`M22-08` | [Contracts Management](09-modules.md) | 8 | P10 |
| `M23-01`–`M23-10` | [Emergency and Incident Coordination](09-modules.md) | 10 | P11 |
| `M24-01`–`M24-09` | [Training and Qualification Management](09-modules.md) | 9 | P12 |
| `M25-01`–`M25-08` | [Customer Relationship Management](09-modules.md) | 8 | P09 |
| `M26-01`–`M26-11` | [Analytics and Reporting](09-modules.md) | 11 | P13 |
| `M27-01`–`M27-15` | [Aviation Intelligence and AI](12-ai.md) | 15 | P14 |
| `M28-01`–`M28-12` | [Global Aviation Integration Network](11-integrations.md) | 12 | P16 |

### Scope, programme and isolation

| ID range | Area / first design reference | Rows | Primary phases |
|---|---|---:|---|
| `PRG-01`–`PRG-09` | [Programme control](20-roadmap.md) | 9 | P00 |
| `SCP-01`–`SCP-11` | [Global product scope](01-product.md) | 11 | P04, P16 |
| `ARC-01`–`ARC-10` | [Platform architecture](03-system.md) | 10 | P01, P04, P06, P11, P13, P21, P24, P25 |
| `SAFE-01`–`SAFE-07` | [Aviation safety boundary](01-product.md) | 7 | P08 |
| `ISO-01`–`ISO-12` | [Organisation isolation](05-tenancy.md) | 12 | P04 |

### Entry portals and workforce

| ID range | Area / first design reference | Rows | Primary phases |
|---|---|---:|---|
| `WEB-01`–`WEB-17` | [Public website](04-portals.md) | 17 | P22 |
| `ADM-01`–`ADM-17` | [ADMIN portal](04-portals.md) | 17 | P20 |
| `SYS-01`–`SYS-21` | [SYSTEM emergency control](17-security.md) | 21 | P21 |
| `FIRM-01`–`FIRM-17` | [Verified firm workspace](04-portals.md) | 17 | P04, P05, P06, P08, P09, P10, P13, P15, P16, P17, P19 |
| `IAM-01`–`IAM-12` | [Identity services](06-identity.md) | 12 | P03, P16 |
| `WFM-01`–`WFM-28` | [Workforce Management Centre](06-identity.md) | 28 | P05 |
| `WORK-01`–`WORK-11` | [Individual worker portal](04-portals.md) | 11 | P05, P06, P08, P12 |

### Customer experiences

| ID range | Area / first design reference | Rows | Primary phases |
|---|---|---:|---|
| `CUS-01`–`CUS-05` | [Customer identity and access](04-portals.md) | 5 | P09 |
| `PAX-01`–`PAX-14` | [Passenger portal](04-portals.md) | 14 | P09 |
| `APC-01`–`APC-06` | [Airport customer portal](04-portals.md) | 6 | P09 |
| `CGC-01`–`CGC-06` | [Cargo customer portal](04-portals.md) | 6 | P09, P10 |
| `PVT-01`–`PVT-05` | [Private aviation portal](04-portals.md) | 5 | P09, P10 |
| `MRC-01`–`MRC-05` | [Maintenance customer portal](04-portals.md) | 5 | P09 |
| `FSC-01`–`FSC-06` | [Flight school portal](04-portals.md) | 6 | P12 |
| `SPC-01`–`SPC-07` | [Supplier portal](04-portals.md) | 7 | P10 |

### Experience Studio and export

| ID range | Area / first design reference | Rows | Primary phases |
|---|---|---:|---|
| `STD-01`–`STD-17` | [Studio visual editor](16-studio.md) | 17 | P17 |
| `WAI-01`–`WAI-10` | [AI website builder](16-studio.md) | 10 | P17 |
| `WCO-01`–`WCO-14` | [Functional Studio components](16-studio.md) | 14 | P17 |
| `TEAM-01`–`TEAM-05` | [Studio collaboration](16-studio.md) | 5 | P17 |
| `HOST-01`–`HOST-15` | [Hosting and deployment](16-studio.md) | 15 | P17 |
| `EXP-01`–`EXP-17` | [Full application export](16-studio.md) | 17 | P18 |
| `NAT-01`–`NAT-06` | [Native application delivery](16-studio.md) | 6 | P18 |

### Device, file, branding and AI controls

| ID range | Area / first design reference | Rows | Primary phases |
|---|---|---:|---|
| `DEV-01`–`DEV-23` | [Hardware Trust](13-hardware.md) | 23 | P15 |
| `UPL-01`–`UPL-20` | [Central upload gateway](14-uploads.md) | 20 | P06 |
| `BRD-01`–`BRD-09` | [Brand and official identity](05-tenancy.md) | 9 | P06 |
| `AIG-01`–`AIG-20` | [AI provider governance](12-ai.md) | 20 | P14 |

### Revenue and payments

| ID range | Area / first design reference | Rows | Primary phases |
|---|---|---:|---|
| `BIL-01`–`BIL-35` | [Commercial model](15-billing.md) | 35 | P16, P19 |
| `PAY-01`–`PAY-09` | [Payment rails and controls](15-billing.md) | 9 | P10 |

### Technical and UX controls

| ID range | Area / first design reference | Rows | Primary phases |
|---|---|---:|---|
| `SEC-01`–`SEC-25` | [Security architecture](17-security.md) | 25 | P23 |
| `DB-01`–`DB-19` | [Data architecture](07-model.md) | 19 | P01, P04, P05, P06, P08, P09, P10, P12, P15, P16, P18, P19, P21, P24 |
| `TECH-01`–`TECH-15` | [Technical foundation](19-layout.md) | 15 | P01, P06 |
| `UX-01`–`UX-15` | [Design system and environments](04-portals.md) | 15 | P02 |
| `API-01`–`API-18` | [API platform](10-api.md) | 18 | P16 |
| `STDNET-01`–`STDNET-08` | [Aviation interfaces](11-integrations.md) | 8 | P16 |
| `REL-01`–`REL-18` | [Resilience and continuity](18-recovery.md) | 18 | P24 |

### Local operation, guides and gates

| ID range | Area / first design reference | Rows | Primary phases |
|---|---|---:|---|
| `LOCAL-01`–`LOCAL-12` | [Zero-budget local environment](22-local.md) | 12 | P01, P03, P06, P08, P10, P14 |
| `WIN-01`–`WIN-08` | [Windows development launchers](22-local.md) | 8 | P03 |
| `DOC-01`–`DOC-24` | [Living documentation](19-layout.md) | 24 | P00, P01, P02, P03, P05, P06, P14, P15, P16, P19, P20, P21, P22, P24, P25 |
| `QA-01`–`QA-15` | [Quality and delivery](21-validation.md) | 15 | P23, P24, P25, P26 |

### External release obligations

| ID range | Area / first design reference | Rows | Primary phases |
|---|---|---:|---|
| `LIVE-01`–`LIVE-30` | [External activation and acceptance](23-dependencies.md) | 30 | P26 |
