# ELDT LMS — Knowledge Repository & Architecture

This repository is the authoritative knowledge base and architecture documentation for a
**white-label Entry-Level Driver Training (ELDT) Learning Management System (LMS)** that CDL
schools deploy under their own brand. It is the source of truth that the application build
(in Cursor) should be derived from.

## What this platform is

A multi-tenant **theory-training LMS** that delivers the classroom/theory portion of FMCSA
ELDT, tracks student progress, manages courses and lessons, administers quizzes, and issues
internal completion certificates for each participating CDL school.

## What this platform is NOT (scope boundary)

- It does **not** submit records to the FMCSA Training Provider Registry (TPR).
- It does **not** perform government reporting or self-certification to FMCSA.
- It does **not** act as the official registered training provider.
- It does **not** deliver or evaluate **Behind-the-Wheel (BTW)** range or public-road training.
  Under 49 CFR § 380.605, BTW range and public-road training cannot be conducted or proven by
  a simulation device, so BTW is out of scope for an online LMS. BTW requirements are
  documented here for completeness only, so schools understand the full ELDT picture and the
  precise edge of this platform's responsibility.

> **Compliance note for implementers:** A real ELDT theory provider must still be listed on the
> TPR and must self-report theory completion. This LMS produces the *educational content,
> delivery, assessment, and recordkeeping* substrate that a TPR-listed school relies on. The
> reporting bridge to the TPR is intentionally a later, separate concern.

## Regulatory foundation

All curriculum content derives from **49 CFR Part 380** and its training-curriculum appendices
(A–E). Compliance with the modern ELDT requirements is mandatory **on and after February 7, 2022**
(49 CFR Part 380, Subparts F and G). The substantive curriculum requirements live in the
appendices; the program/registry requirements live in the subparts.

## Repository layout

```
/docs
├── README.md                         # This file — overview, scope, source register
├── federal/                          # Authoritative federal requirement references
│   ├── ELDT_Class_A.md               # Appendix A — Class A CDL
│   ├── ELDT_Class_B.md               # Appendix B — Class B CDL
│   ├── ELDT_Passenger.md             # Appendix C — Passenger (P) endorsement
│   ├── ELDT_School_Bus.md            # Appendix D — School Bus (S) endorsement
│   └── ELDT_HazMat.md                # Appendix E — Hazardous Materials (H) endorsement
├── curriculum/                       # Module + lesson blueprints (structure only)
│   ├── module_01_basic_operation.md
│   ├── module_02_safe_operating_procedures.md
│   ├── module_03_advanced_operating_practices.md
│   ├── module_04_vehicle_systems.md
│   ├── module_05_non_driving_activities.md
│   ├── module_06_cargo.md
│   ├── module_07_hours_of_service.md
│   ├── module_08_inspection_and_maintenance.md
│   ├── module_09_hazmat.md
│   ├── module_10_passenger_transport.md
│   └── module_11_school_bus_operations.md
├── learning-objectives/
│   └── objective-matrix.md           # FMCSA requirement → module → lesson traceability
├── data-models/
│   └── core-entities.md              # Logical entity definitions
└── database/
    └── database-schema.md            # Physical schema + multi-tenant approach (MVP)
```

## How the curriculum maps to CDL credentials

The LMS composes a **Course** out of **Modules**. A school assigns a learner a course matching
the credential they are pursuing:

| Credential pursued                         | Theory modules delivered                |
|--------------------------------------------|-----------------------------------------|
| Class A CDL (initial)                       | Modules 01–08 (full base theory, incl. coupling) |
| Class B CDL (initial)                       | Modules 01–08 (coupling lesson omitted)         |
| Class A upgrade (holds Class B CDL)         | Modules 01–08, **upgrade subset** (see Class A doc) |
| Passenger (P) endorsement                   | Module 10                               |
| School Bus (S) endorsement                  | Module 11 (S applicants must also hold/obtain P) |
| Hazardous Materials (H) endorsement         | Module 09                               |

Endorsement modules (09, 10, 11) are standalone and can be combined with a base course or taken
on their own by a learner who already holds the underlying CDL.

## Module → federal-section crosswalk (summary)

| Module | Source curriculum sections |
|--------|----------------------------|
| 01 Basic Operation | A1.1 / B1.1 (orientation, controls, basic control, shifting, backing, coupling) |
| 02 Safe Operating Procedures | A1.2 / B1.2 |
| 03 Advanced Operating Practices | A1.3 / B1.3 |
| 04 Vehicle Systems & Reporting Malfunctions | A1.4.1–.2 / B1.4.1–.2 |
| 05 Non-Driving Activities | A1.5 / B1.5 (environmental, fatigue/wellness, post-crash, external comms, whistleblower/coercion, trip planning, drugs/alcohol, medical) |
| 06 Cargo | A1.5.1 / B1.5.1 |
| 07 Hours of Service | A1.5.3 / B1.5.3 (+ C1.11) |
| 08 Inspection & Maintenance | A1.1.3 / B1.1.3 (inspection) + A1.4.3 / B1.4.3 (maintenance) |
| 09 HazMat | Appendix E (E1.1–E1.13) |
| 10 Passenger Transport | Appendix C theory (C1.1–C1.18) |
| 11 School Bus Operations | Appendix D theory (D1.1–D1.11) |

Full requirement → module → lesson traceability is in
[`learning-objectives/objective-matrix.md`](learning-objectives/objective-matrix.md).

---

## Source register

Every primary source consulted for this repository, with the metadata required for audit and
re-verification. The **eCFR** is the continuously updated, authoritative electronic edition of
the regulations.

| # | Title | Issuing authority | Publication / amendment date | Source URL | Regulatory relevance |
|---|-------|-------------------|------------------------------|------------|----------------------|
| 1 | 49 CFR Part 380 — Special Training Requirements | FMCSA / DOT (codified in eCFR) | Codified; ELDT additions Dec. 8, 2016 (81 FR 88732) | https://www.ecfr.gov/current/title-49/subtitle-B/chapter-III/subchapter-B/part-380 | Governing part for all ELDT requirements |
| 2 | 49 CFR Part 380, Subpart F — Entry-Level Driver Training Requirements On and After February 7, 2022 | FMCSA / DOT | 81 FR 88790, Dec. 8, 2016; compliance required Feb. 7, 2022 | https://www.ecfr.gov/current/title-49/subtitle-B/chapter-III/subchapter-B/part-380/subpart-F | Program-level training requirements (theory assessment ≥ 80%, BTW proficiency, instructor and facility criteria) |
| 3 | 49 CFR Part 380, Subpart G — Registry of Entry-Level Driver Training Providers | FMCSA / DOT | 81 FR 88791, Dec. 8, 2016 | https://www.ecfr.gov/current/title-49/subtitle-B/chapter-III/subchapter-B/part-380/subpart-G | TPR eligibility, self-certification, and reporting (out of scope for this LMS, documented for boundary clarity) |
| 4 | Appendix A to Part 380 — Class A CDL Training Curriculum | FMCSA / DOT | 81 FR 88794, Dec. 8, 2016; amended 83 FR 22875 (May 17, 2018), 84 FR 8040 (Mar. 6, 2019) | https://www.law.cornell.edu/cfr/text/49/appendix-A_to_part_380 | Class A theory (standard + upgrade) and BTW curriculum |
| 5 | Appendix B to Part 380 — Class B CDL Training Curriculum | FMCSA / DOT | 81 FR 88794, Dec. 8, 2016; amended 83 FR 22875 (May 17, 2018), 86 FR 57069 (Oct. 14, 2021) | https://www.law.cornell.edu/cfr/text/49/appendix-B_to_part_380 | Class B theory and BTW curriculum |
| 6 | Appendix C to Part 380 — Passenger Endorsement Training Curriculum | FMCSA / DOT | 81 FR 88794, Dec. 8, 2016 | https://www.law.cornell.edu/cfr/text/49/appendix-C_to_part_380 | Passenger (P) endorsement theory and BTW curriculum |
| 7 | Appendix D to Part 380 — School Bus Endorsement Training Curriculum | FMCSA / DOT | 81 FR 88794, Dec. 8, 2016 | https://www.law.cornell.edu/cfr/text/49/appendix-D_to_part_380 | School Bus (S) endorsement theory and BTW curriculum |
| 8 | Appendix E to Part 380 — Hazardous Materials Endorsement Training Curriculum | FMCSA / DOT | 81 FR 88794, Dec. 8, 2016 | https://www.law.cornell.edu/cfr/text/49/appendix-E_to_part_380 | HazMat (H) endorsement theory-only curriculum |
| 9 | Minimum Training Requirements for Entry-Level Commercial Motor Vehicle Operators; Correction | FMCSA / DOT (Federal Register) | Mar. 18, 2022 (87 FR) | https://www.federalregister.gov/documents/2022/03/18/2022-05709/minimum-training-requirements-for-entry-level-commercial-motor-vehicle-operators-correction | Removed/reserved obsolete Subpart E; confirms the modern ELDT framework |
| 10 | 49 CFR Part 380, Subpart E — CDL Entry-Level Driver Training (ELDTAC reference page) | FMCSA / DOT | Reserved (legacy) | https://www.fmcsa.dot.gov/advisory-committees/eldtac/49-cfr-part-380-subpart-e-cdl-entry-level-driver-training | Historical context only; superseded by Subparts F/G |

### Cross-referenced regulations (cited within the curriculum)

These parts are referenced by the appendices and inform lesson content. They are not the
primary curriculum source but must be accurate where mentioned.

| Citation | Subject | Relevance |
|----------|---------|-----------|
| 49 CFR Part 383 | CDL standards, vehicle groups, endorsements, skills tests | Defines Group A/B vehicles (§ 383.91), school bus (§ 383.5), endorsements (§ 383.93), skills covered by BTW (§§ 383.111, 383.113) |
| 49 CFR Part 382 | Controlled substances and alcohol testing | Drugs/alcohol units |
| 49 CFR Part 391 | Driver qualifications, medical certification (Subparts B, E) | Medical Requirements unit |
| 49 CFR Part 392 | Driving of CMVs (§ 392.7 inspection, § 392.16 seat belts, §§ 392.80/.82 distracted driving) | Inspection, safety-belt, distracted-driving units |
| 49 CFR Part 396 | Inspection, repair, and maintenance (§ 396.11 driver inspection report) | Inspection/maintenance units |
| 49 CFR Part 390 | General FMCSR (§ 390.5 out-of-service definition) | Roadside-inspection units |
| 49 CFR Parts 100–185 (HMR) | Hazardous Materials Regulations | HazMat module |
| 49 CFR § 571.111 (FMVSS 111) | Rear visibility / mirror standard | School bus danger-zone unit |
| 29 CFR Part 1978 | STAA whistleblower protection | Whistleblower/Coercion unit |

> **Verification guidance:** Treat the eCFR (ecfr.gov) entries as canonical and re-verify before
> any production release. The Cornell LII mirror is convenient and faithful but is a secondary
> presentation of the same federal text.
