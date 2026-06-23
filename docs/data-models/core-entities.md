# LMS Core Entities

This document defines the core domain entities for the white-label, multi-tenant ELDT
**theory-training** LMS. It is the conceptual data model that the database schema
(`/docs/database/database-schema.md`) physically implements. Entities here are described in
implementation-neutral terms (purpose, fields, types, relationships) so the Cursor build can map
them onto any relational store.

## Scope and conventions

- **Theory-only.** Entities model theory delivery, assessment, progress, and internal
  certificates. Behind-the-Wheel (BTW) range/road delivery is out of scope (see README); no
  entity attempts to capture BTW clock hours or instructor sign-off for range/road.
- **Multi-tenant by design.** Every tenant-owned row carries a `tenant_id`. `Tenant` and `School`
  are the isolation backbone. The default model is **one School per Tenant** (a school is the
  branded customer), with the schema left open to multiple schools under one tenant if a customer
  operates several branded campuses.
- **Type notation** is generic: `uuid`, `string`, `text`, `int`, `decimal`, `bool`, `timestamp`,
  `date`, `enum(...)`, `json`. Map to concrete column types per the database engine chosen in the
  build.
- **Auditing.** Unless stated otherwise, every entity carries `created_at` and `updated_at`
  (`timestamp`) and, where tenant-scoped, `tenant_id` (`uuid`). These are omitted from the field
  tables below to reduce noise except where they participate in a key relationship.
- **Soft references** to federal units (e.g., `A1.5.3`) are carried as catalog metadata on
  `Module`/`Lesson`, not as separate tables, to keep the MVP lean. The authoritative mapping lives
  in `/docs/learning-objectives/objective-matrix.md`.

## Entity overview

| Entity | One-line purpose |
|--------|------------------|
| Tenant | Top-level isolation boundary for a white-label customer. |
| School | The branded CDL school that owns courses, students, and certificates. |
| User | An authenticated person (student, instructor, or school admin). |
| Student | A learner profile enrolled in one or more courses. |
| Course | A credential-aligned program (e.g., Class A) composed of modules. |
| Module | A federal-topic-aligned unit of a course, composed of lessons. |
| Lesson | The smallest deliverable learning unit; the thing a student completes. |
| Quiz | An assessment attached to a lesson or module. |
| QuizAttempt | A single student attempt at a quiz, with score. |
| Enrollment | The link binding a student to a course, with status and progress rollup. |
| Progress | Per-lesson (and per-module) completion/state tracking for an enrollment. |
| Certificate | Internal completion certificate issued when a course is finished. |

> **Quiz content boundary.** `Quiz` models the *container and rules* (pass threshold, attempt
> limits, association). It does **not** define question banks or scenario content — those are
> explicitly out of scope. A `questions` payload field is reserved as opaque `json` so the build
> can attach content later without a schema change.

---

## Tenant

**Purpose.** The outermost isolation boundary. Represents one white-label customer account. All
business data is partitioned by tenant so that one customer can never see another's data.

| Field | Type | Notes |
|-------|------|-------|
| id | uuid | Primary key. |
| name | string | Internal/account name of the tenant. |
| slug | string | URL-safe unique identifier for routing/subdomain. |
| status | enum(active, suspended, trial) | Account lifecycle state. |
| plan | string | Subscription/plan label (free-form for MVP). |
| settings | json | Tenant-wide configuration (feature flags, defaults). |
| created_at | timestamp | |
| updated_at | timestamp | |

**Relationships.**
- One Tenant has many Schools (default: exactly one).
- One Tenant has many Users.
- Tenant is the ultimate parent of all tenant-scoped rows via `tenant_id`.

---

## School

**Purpose.** The branded CDL school presented to students. Holds branding and is the owning entity
for courses, students, and issued certificates. In the default single-school model this is
effectively the tenant's public identity.

| Field | Type | Notes |
|-------|------|-------|
| id | uuid | Primary key. |
| tenant_id | uuid | FK → Tenant. |
| name | string | Public school name (appears on certificates). |
| brand_logo_url | string | Logo for white-label theming. |
| brand_primary_color | string | Hex color for theming. |
| contact_email | string | Public/support contact. |
| address | json | Optional postal address block. |
| settings | json | School-level overrides (certificate text, pass rules display). |

**Relationships.**
- One School belongs to one Tenant.
- One School has many Courses.
- One School has many Students.
- One School issues many Certificates.

---

## User

**Purpose.** An authenticated identity. A single login that carries a role. Separating `User` from
`Student` keeps authentication concerns apart from the learner domain profile and allows
instructors/admins who are not learners.

| Field | Type | Notes |
|-------|------|-------|
| id | uuid | Primary key. |
| tenant_id | uuid | FK → Tenant. |
| school_id | uuid | FK → School (nullable for tenant-level admins). |
| email | string | Unique within tenant; login identifier. |
| password_hash | string | Credential (or external-auth reference). |
| full_name | string | Display name. |
| role | enum(student, instructor, school_admin, tenant_admin) | Authorization role. |
| status | enum(active, invited, disabled) | Account state. |
| last_login_at | timestamp | Nullable. |

**Relationships.**
- One User belongs to one Tenant (and optionally one School).
- One User may have one Student profile (when `role = student`).

---

## Student

**Purpose.** The learner domain profile. Holds learner-specific attributes and is the subject of
enrollments, progress, quiz attempts, and certificates.

| Field | Type | Notes |
|-------|------|-------|
| id | uuid | Primary key. |
| tenant_id | uuid | FK → Tenant. |
| school_id | uuid | FK → School. |
| user_id | uuid | FK → User (the auth identity). |
| first_name | string | |
| last_name | string | |
| email | string | Contact (may mirror User.email). |
| phone | string | Optional. |
| date_of_birth | date | Optional; useful for records. |
| external_ref | string | Optional school-side student ID. |
| status | enum(active, inactive) | |

**Relationships.**
- One Student belongs to one School (and Tenant).
- One Student has many Enrollments.
- One Student has many QuizAttempts.
- One Student has many Certificates.

---

## Course

**Purpose.** A credential-aligned program a student enrolls in. A Course is an ordered composition
of Modules. Course templates correspond to ELDT credentials (Class A, Class B, Class A Upgrade,
Passenger, School Bus, HazMat) per the README crosswalk.

| Field | Type | Notes |
|-------|------|-------|
| id | uuid | Primary key. |
| tenant_id | uuid | FK → Tenant. |
| school_id | uuid | FK → School. |
| title | string | Display title (e.g., "Class A CDL — Theory"). |
| credential_type | enum(class_a, class_b, class_a_upgrade, passenger, school_bus, hazmat) | The ELDT credential this course serves. |
| description | text | Overview shown to students. |
| pass_threshold | decimal | Overall theory pass minimum; defaults to **80.0** per 49 CFR Part 380. |
| status | enum(draft, published, archived) | Publication state. |
| version | int | Curriculum version for change tracking. |

**Relationships.**
- One Course belongs to one School (and Tenant).
- One Course has many Modules (ordered).
- One Course has many Enrollments.

> The 80% overall theory minimum is a federal requirement and is stored on the course as a
> first-class rule rather than hard-coded, so schools can display it but not weaken it below the
> federal floor in normal operation.

---

## Module

**Purpose.** A federal-topic-aligned section of a course (the 11 modules defined in
`/docs/curriculum`). Groups lessons and carries the mapping back to federal curriculum units.

| Field | Type | Notes |
|-------|------|-------|
| id | uuid | Primary key. |
| tenant_id | uuid | FK → Tenant. |
| course_id | uuid | FK → Course. |
| code | string | Stable module code (e.g., "M05"). |
| title | string | e.g., "Non-Driving Activities". |
| description | text | Module purpose/summary. |
| sequence | int | Order within the course. |
| federal_units | json | List of mapped unit IDs (e.g., ["A1.5.2","A1.5.4"]) for traceability. |

**Relationships.**
- One Module belongs to one Course.
- One Module has many Lessons (ordered).
- One Module may have one Module-level Quiz (optional).

---

## Lesson

**Purpose.** The smallest deliverable learning unit and the atomic thing a student completes.
Progress is tracked at lesson granularity. Lessons carry blueprint metadata (objectives, key
concepts) and a content payload reference.

| Field | Type | Notes |
|-------|------|-------|
| id | uuid | Primary key. |
| tenant_id | uuid | FK → Tenant. |
| module_id | uuid | FK → Module. |
| code | string | Stable lesson code (e.g., "5.3"). |
| title | string | Lesson title. |
| description | text | Short description. |
| objectives | json | List of learning-objective strings. |
| key_concepts | json | List of key-concept strings. |
| estimated_minutes | int | Estimated completion time. |
| content_ref | string | Pointer to content asset (authored later; opaque for MVP). |
| sequence | int | Order within the module. |
| federal_units | json | Mapped unit IDs for this lesson. |

**Relationships.**
- One Lesson belongs to one Module.
- One Lesson may have one Lesson-level Quiz (optional).
- One Lesson has many Progress rows (one per enrollment that reaches it).

---

## Quiz

**Purpose.** The assessment container and its rules. Attaches to either a Lesson or a Module.
Defines pass threshold and attempt policy. Holds an opaque question payload reserved for
later-authored content (no question banks defined here).

| Field | Type | Notes |
|-------|------|-------|
| id | uuid | Primary key. |
| tenant_id | uuid | FK → Tenant. |
| course_id | uuid | FK → Course (denormalized for scoping/reporting). |
| owner_type | enum(lesson, module) | What the quiz is attached to. |
| owner_id | uuid | FK → Lesson.id or Module.id depending on owner_type. |
| title | string | |
| pass_threshold | decimal | Per-quiz pass minimum; rolls up toward the course 80% rule. |
| max_attempts | int | 0 or null = unlimited. |
| questions | json | Opaque content payload (reserved; out-of-scope to author here). |

**Relationships.**
- One Quiz belongs to one Lesson or one Module (polymorphic via owner_type/owner_id).
- One Quiz has many QuizAttempts.

---

## QuizAttempt

**Purpose.** A single student attempt at a quiz, recording score and outcome. The unit of evidence
behind progress and the overall 80% determination.

| Field | Type | Notes |
|-------|------|-------|
| id | uuid | Primary key. |
| tenant_id | uuid | FK → Tenant. |
| quiz_id | uuid | FK → Quiz. |
| student_id | uuid | FK → Student. |
| enrollment_id | uuid | FK → Enrollment (the attempt's program context). |
| attempt_number | int | 1-based sequence per student per quiz. |
| score | decimal | Percentage score (0–100). |
| passed | bool | Whether `score >= quiz.pass_threshold`. |
| started_at | timestamp | |
| submitted_at | timestamp | Nullable until submitted. |
| answers | json | Opaque submitted-answer payload. |

**Relationships.**
- One QuizAttempt belongs to one Quiz, one Student, and one Enrollment.

---

## Enrollment

**Purpose.** The association binding a Student to a Course. Carries program-level status and a
progress rollup, and is the anchor for that student's progress, attempts, and resulting
certificate.

| Field | Type | Notes |
|-------|------|-------|
| id | uuid | Primary key. |
| tenant_id | uuid | FK → Tenant. |
| school_id | uuid | FK → School. |
| course_id | uuid | FK → Course. |
| student_id | uuid | FK → Student. |
| status | enum(active, completed, withdrawn, expired) | Program lifecycle. |
| progress_percent | decimal | Cached rollup (0–100) across lessons. |
| overall_score | decimal | Cached aggregate assessment score for the 80% rule. |
| enrolled_at | timestamp | |
| completed_at | timestamp | Nullable; set when course finished. |

**Relationships.**
- One Enrollment belongs to one Student and one Course.
- One Enrollment has many Progress rows.
- One Enrollment has many QuizAttempts.
- One Enrollment may produce one Certificate.

> Uniqueness: at most one active Enrollment per (student_id, course_id).

---

## Progress

**Purpose.** Per-lesson completion state for an enrollment — the fine-grained tracking that rolls
up into `Enrollment.progress_percent`. Optionally also stores per-module rollups.

| Field | Type | Notes |
|-------|------|-------|
| id | uuid | Primary key. |
| tenant_id | uuid | FK → Tenant. |
| enrollment_id | uuid | FK → Enrollment. |
| lesson_id | uuid | FK → Lesson. |
| state | enum(not_started, in_progress, completed) | Lesson state. |
| time_spent_seconds | int | Optional engagement metric. |
| completed_at | timestamp | Nullable. |
| last_viewed_at | timestamp | Nullable. |

**Relationships.**
- One Progress row belongs to one Enrollment and one Lesson.
- Uniqueness: one Progress row per (enrollment_id, lesson_id).

---

## Certificate

**Purpose.** The internal completion certificate issued by the school when a student finishes a
course at or above the required threshold. This is a school-branded record of theory completion —
**not** a TPR submission and not an official government record.

| Field | Type | Notes |
|-------|------|-------|
| id | uuid | Primary key. |
| tenant_id | uuid | FK → Tenant. |
| school_id | uuid | FK → School (branding/issuer). |
| student_id | uuid | FK → Student. |
| enrollment_id | uuid | FK → Enrollment. |
| course_id | uuid | FK → Course. |
| certificate_number | string | Unique human-readable identifier. |
| credential_type | enum(class_a, class_b, class_a_upgrade, passenger, school_bus, hazmat) | Mirrors the course. |
| final_score | decimal | Recorded overall score at issuance. |
| issued_at | timestamp | |
| pdf_ref | string | Pointer to rendered certificate asset (generated later). |
| status | enum(issued, revoked) | |

**Relationships.**
- One Certificate belongs to one Enrollment (and thus one Student and Course).
- One School issues many Certificates.

> Issuance precondition: `Enrollment.status = completed` and `overall_score >=
> Course.pass_threshold` (default 80%). This is business logic, surfaced here as the rule the
> entity assumes.

---

## Relationship summary

```
Tenant 1───* School 1───* Course 1───* Module 1───* Lesson
   │            │            │                          │
   │            │            │                          └─* Quiz (owner_type=lesson)
   │            │            └─* Enrollment              
   │            │                  │                Module ─* Quiz (owner_type=module)
   │            *                  │
   │         Student ─────────────┤
   │            │                  ├─* Progress *─── Lesson
   │            │                  ├─* QuizAttempt *─── Quiz
   │            │                  └─?1 Certificate
   *            *
  User (auth identity; role-based)
```

- All entities are partitioned by `tenant_id`.
- `Course → Module → Lesson` is the content hierarchy.
- `Enrollment` is the per-student instance of a `Course`; `Progress`/`QuizAttempt`/`Certificate`
  hang off it.
- `Quiz` is polymorphic over `Lesson` or `Module`; `QuizAttempt` records evidence toward the
  course-level 80% rule.
