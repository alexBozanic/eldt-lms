# Database Schema (MVP)

This document specifies the physical database design for the ELDT theory-training LMS. It
implements the conceptual model in `/docs/data-models/core-entities.md`. The schema is deliberately
**simple and MVP-optimized**: relational, normalized enough to be correct, denormalized in a few
places (cached rollups) for read performance, and partitioned for multi-tenancy from day one.

Engine-neutral; the build may target PostgreSQL (recommended for `uuid`/`jsonb` support) or any
comparable relational store. Column types use generic names — map as noted.

## Type mapping

| Generic | PostgreSQL | Notes |
|---------|-----------|-------|
| uuid | uuid | Primary/foreign keys. |
| string | varchar(255) | Short text. |
| text | text | Long text. |
| int | integer | |
| decimal | numeric(5,2) | Scores/percentages 0–100. |
| bool | boolean | |
| timestamp | timestamptz | UTC. |
| date | date | |
| json | jsonb | Opaque/flexible payloads. |
| enum | varchar + CHECK or native enum | Use CHECK constraints for MVP portability. |

## Conventions

- Every table has `id uuid PRIMARY KEY` (default `gen_random_uuid()`).
- Every tenant-scoped table has `tenant_id uuid NOT NULL` with an index, and is filtered by
  tenant on every query (see Multi-tenant architecture below).
- Every table has `created_at timestamp NOT NULL DEFAULT now()` and `updated_at timestamp NOT NULL
  DEFAULT now()`.
- Foreign keys use `ON DELETE` rules noted per table; default is `RESTRICT` to prevent orphaning,
  except child-of-aggregate rows (Progress, QuizAttempt) which `CASCADE` from their enrollment.
- Enum values are enforced via `CHECK` constraints for portability.

---

## Entity Relationship Diagram (description)

The schema is a strict tenant-rooted hierarchy with one polymorphic edge (Quiz) and one
association table (Enrollment) that fans out to tracking tables.

**Top of tree — isolation:**
- `tenants` is the root. `schools` reference `tenants` (one tenant → many schools; default one).
- `users` reference `tenants` and optionally `schools`; they carry a role.

**Content hierarchy (authoring side):**
- `schools` → `courses` (one school → many courses).
- `courses` → `modules` (one course → many ordered modules).
- `modules` → `lessons` (one module → many ordered lessons).
- `quizzes` attach polymorphically to either a `lesson` or a `module` via
  (`owner_type`, `owner_id`).

**Enrollment hierarchy (learner side):**
- `students` reference `schools` and a `users` row.
- `enrollments` join `students` to `courses` (one active enrollment per student+course).
- `progress` rows hang off `enrollments`, one per `lesson` reached (unique
  enrollment+lesson).
- `quiz_attempts` hang off `enrollments`, referencing the `quizzes` and `students` involved.
- `certificates` hang off `enrollments`, at most one per enrollment, issued by a `school`.

**Cardinality at a glance:**
- tenant 1—* school 1—* course 1—* module 1—* lesson
- lesson 1—?1 quiz; module 1—?1 quiz (polymorphic, optional)
- student 1—* enrollment *—1 course
- enrollment 1—* progress *—1 lesson
- enrollment 1—* quiz_attempt *—1 quiz
- enrollment 1—?1 certificate

---

## Tables

### tenants
| Column | Type | Constraints |
|--------|------|-------------|
| id | uuid | PK |
| name | string | NOT NULL |
| slug | string | NOT NULL, UNIQUE |
| status | enum(active,suspended,trial) | NOT NULL, DEFAULT 'trial' |
| plan | string | NULL |
| settings | json | NOT NULL, DEFAULT '{}' |
| created_at / updated_at | timestamp | NOT NULL |

### schools
| Column | Type | Constraints |
|--------|------|-------------|
| id | uuid | PK |
| tenant_id | uuid | FK → tenants(id) ON DELETE RESTRICT, NOT NULL, INDEX |
| name | string | NOT NULL |
| brand_logo_url | string | NULL |
| brand_primary_color | string | NULL |
| contact_email | string | NULL |
| address | json | NULL |
| settings | json | NOT NULL, DEFAULT '{}' |
| created_at / updated_at | timestamp | NOT NULL |

### users
| Column | Type | Constraints |
|--------|------|-------------|
| id | uuid | PK |
| tenant_id | uuid | FK → tenants(id), NOT NULL, INDEX |
| school_id | uuid | FK → schools(id) ON DELETE SET NULL, NULL |
| email | string | NOT NULL; UNIQUE (tenant_id, email) |
| password_hash | string | NOT NULL |
| full_name | string | NOT NULL |
| role | enum(student,instructor,school_admin,tenant_admin) | NOT NULL |
| status | enum(active,invited,disabled) | NOT NULL, DEFAULT 'invited' |
| last_login_at | timestamp | NULL |
| created_at / updated_at | timestamp | NOT NULL |

### students
| Column | Type | Constraints |
|--------|------|-------------|
| id | uuid | PK |
| tenant_id | uuid | FK → tenants(id), NOT NULL, INDEX |
| school_id | uuid | FK → schools(id) ON DELETE RESTRICT, NOT NULL, INDEX |
| user_id | uuid | FK → users(id) ON DELETE RESTRICT, NOT NULL, UNIQUE |
| first_name | string | NOT NULL |
| last_name | string | NOT NULL |
| email | string | NULL |
| phone | string | NULL |
| date_of_birth | date | NULL |
| external_ref | string | NULL |
| status | enum(active,inactive) | NOT NULL, DEFAULT 'active' |
| created_at / updated_at | timestamp | NOT NULL |

### courses
| Column | Type | Constraints |
|--------|------|-------------|
| id | uuid | PK |
| tenant_id | uuid | FK → tenants(id), NOT NULL, INDEX |
| school_id | uuid | FK → schools(id) ON DELETE RESTRICT, NOT NULL, INDEX |
| title | string | NOT NULL |
| credential_type | enum(class_a,class_b,class_a_upgrade,passenger,school_bus,hazmat) | NOT NULL |
| description | text | NULL |
| pass_threshold | decimal | NOT NULL, DEFAULT 80.00 |
| status | enum(draft,published,archived) | NOT NULL, DEFAULT 'draft' |
| version | int | NOT NULL, DEFAULT 1 |
| created_at / updated_at | timestamp | NOT NULL |

### modules
| Column | Type | Constraints |
|--------|------|-------------|
| id | uuid | PK |
| tenant_id | uuid | FK → tenants(id), NOT NULL, INDEX |
| course_id | uuid | FK → courses(id) ON DELETE CASCADE, NOT NULL, INDEX |
| code | string | NOT NULL |
| title | string | NOT NULL |
| description | text | NULL |
| sequence | int | NOT NULL |
| federal_units | json | NOT NULL, DEFAULT '[]' |
| created_at / updated_at | timestamp | NOT NULL |

Unique: (course_id, code); ordering by (course_id, sequence).

### lessons
| Column | Type | Constraints |
|--------|------|-------------|
| id | uuid | PK |
| tenant_id | uuid | FK → tenants(id), NOT NULL, INDEX |
| module_id | uuid | FK → modules(id) ON DELETE CASCADE, NOT NULL, INDEX |
| code | string | NOT NULL |
| title | string | NOT NULL |
| description | text | NULL |
| objectives | json | NOT NULL, DEFAULT '[]' |
| key_concepts | json | NOT NULL, DEFAULT '[]' |
| estimated_minutes | int | NULL |
| content_ref | string | NULL |
| sequence | int | NOT NULL |
| federal_units | json | NOT NULL, DEFAULT '[]' |
| created_at / updated_at | timestamp | NOT NULL |

Unique: (module_id, code); ordering by (module_id, sequence).

### quizzes
| Column | Type | Constraints |
|--------|------|-------------|
| id | uuid | PK |
| tenant_id | uuid | FK → tenants(id), NOT NULL, INDEX |
| course_id | uuid | FK → courses(id) ON DELETE CASCADE, NOT NULL, INDEX |
| owner_type | enum(lesson,module) | NOT NULL |
| owner_id | uuid | NOT NULL, INDEX (refers to lessons.id or modules.id) |
| title | string | NOT NULL |
| pass_threshold | decimal | NOT NULL, DEFAULT 80.00 |
| max_attempts | int | NULL (NULL/0 = unlimited) |
| questions | json | NOT NULL, DEFAULT '[]' (opaque; authored later) |
| created_at / updated_at | timestamp | NOT NULL |

Polymorphic owner enforced in application logic; `(owner_type, owner_id)` indexed. Optional partial
unique index on (owner_type, owner_id) if at most one quiz per owner is desired.

### enrollments
| Column | Type | Constraints |
|--------|------|-------------|
| id | uuid | PK |
| tenant_id | uuid | FK → tenants(id), NOT NULL, INDEX |
| school_id | uuid | FK → schools(id) ON DELETE RESTRICT, NOT NULL, INDEX |
| course_id | uuid | FK → courses(id) ON DELETE RESTRICT, NOT NULL, INDEX |
| student_id | uuid | FK → students(id) ON DELETE CASCADE, NOT NULL, INDEX |
| status | enum(active,completed,withdrawn,expired) | NOT NULL, DEFAULT 'active' |
| progress_percent | decimal | NOT NULL, DEFAULT 0.00 |
| overall_score | decimal | NULL |
| enrolled_at | timestamp | NOT NULL, DEFAULT now() |
| completed_at | timestamp | NULL |
| created_at / updated_at | timestamp | NOT NULL |

Partial unique: one `status='active'` row per (student_id, course_id).

### progress
| Column | Type | Constraints |
|--------|------|-------------|
| id | uuid | PK |
| tenant_id | uuid | FK → tenants(id), NOT NULL, INDEX |
| enrollment_id | uuid | FK → enrollments(id) ON DELETE CASCADE, NOT NULL, INDEX |
| lesson_id | uuid | FK → lessons(id) ON DELETE CASCADE, NOT NULL, INDEX |
| state | enum(not_started,in_progress,completed) | NOT NULL, DEFAULT 'not_started' |
| time_spent_seconds | int | NOT NULL, DEFAULT 0 |
| completed_at | timestamp | NULL |
| last_viewed_at | timestamp | NULL |
| created_at / updated_at | timestamp | NOT NULL |

Unique: (enrollment_id, lesson_id).

### quiz_attempts
| Column | Type | Constraints |
|--------|------|-------------|
| id | uuid | PK |
| tenant_id | uuid | FK → tenants(id), NOT NULL, INDEX |
| quiz_id | uuid | FK → quizzes(id) ON DELETE CASCADE, NOT NULL, INDEX |
| student_id | uuid | FK → students(id) ON DELETE CASCADE, NOT NULL, INDEX |
| enrollment_id | uuid | FK → enrollments(id) ON DELETE CASCADE, NOT NULL, INDEX |
| attempt_number | int | NOT NULL |
| score | decimal | NOT NULL |
| passed | bool | NOT NULL |
| started_at | timestamp | NOT NULL, DEFAULT now() |
| submitted_at | timestamp | NULL |
| answers | json | NOT NULL, DEFAULT '{}' |
| created_at / updated_at | timestamp | NOT NULL |

Unique: (quiz_id, student_id, attempt_number).

### certificates
| Column | Type | Constraints |
|--------|------|-------------|
| id | uuid | PK |
| tenant_id | uuid | FK → tenants(id), NOT NULL, INDEX |
| school_id | uuid | FK → schools(id) ON DELETE RESTRICT, NOT NULL, INDEX |
| student_id | uuid | FK → students(id) ON DELETE RESTRICT, NOT NULL, INDEX |
| enrollment_id | uuid | FK → enrollments(id) ON DELETE RESTRICT, NOT NULL, UNIQUE |
| course_id | uuid | FK → courses(id) ON DELETE RESTRICT, NOT NULL, INDEX |
| certificate_number | string | NOT NULL, UNIQUE |
| credential_type | enum(class_a,class_b,class_a_upgrade,passenger,school_bus,hazmat) | NOT NULL |
| final_score | decimal | NOT NULL |
| issued_at | timestamp | NOT NULL, DEFAULT now() |
| pdf_ref | string | NULL |
| status | enum(issued,revoked) | NOT NULL, DEFAULT 'issued' |
| created_at / updated_at | timestamp | NOT NULL |

---

## Key relationships (foreign-key summary)

| Child table | References | On delete |
|-------------|-----------|-----------|
| schools.tenant_id | tenants.id | RESTRICT |
| users.tenant_id | tenants.id | RESTRICT |
| users.school_id | schools.id | SET NULL |
| students.school_id | schools.id | RESTRICT |
| students.user_id | users.id | RESTRICT |
| courses.school_id | schools.id | RESTRICT |
| modules.course_id | courses.id | CASCADE |
| lessons.module_id | modules.id | CASCADE |
| quizzes.course_id | courses.id | CASCADE |
| enrollments.student_id | students.id | CASCADE |
| enrollments.course_id | courses.id | RESTRICT |
| progress.enrollment_id | enrollments.id | CASCADE |
| progress.lesson_id | lessons.id | CASCADE |
| quiz_attempts.enrollment_id | enrollments.id | CASCADE |
| quiz_attempts.quiz_id | quizzes.id | CASCADE |
| certificates.enrollment_id | enrollments.id | RESTRICT |

**Cascade rationale.** Deleting a course removes its modules/lessons/quizzes (authoring tree).
Deleting an enrollment removes its progress/attempts (learner tracking). Certificates use RESTRICT
so issued records are never silently destroyed — revoke instead.

---

## Multi-tenant architecture approach

**Model: single shared database, shared schema, tenant discriminator column.** Every tenant-scoped
table carries `tenant_id`. This is the simplest model to operate for an MVP and scales to a large
number of small tenants (the CDL-school profile) without per-tenant migration overhead.

**Isolation enforcement (defense in depth):**
1. **Application scoping (primary).** Every query is scoped by `tenant_id` from the authenticated
   session/JWT. A shared data-access layer injects `WHERE tenant_id = :current_tenant` so
   individual queries cannot forget it.
2. **Row-Level Security (recommended for PostgreSQL).** Enable RLS on every tenant-scoped table
   with a policy `tenant_id = current_setting('app.current_tenant')::uuid`. The app sets the tenant
   GUC per connection/transaction. This makes isolation enforced by the database even if
   application code has a bug.
3. **Composite indexing.** Lead indexes with `tenant_id` (e.g., `(tenant_id, school_id)`,
   `(tenant_id, course_id)`) so tenant-filtered queries stay fast and the planner prunes early.

**Uniqueness is tenant-relative.** Natural keys are unique within a tenant, not globally — e.g.,
`users.email` is `UNIQUE (tenant_id, email)`, and `certificate_number` is unique per tenant in
practice (globally unique is also acceptable for MVP).

**School vs. tenant.** `tenant_id` is the hard security boundary; `school_id` is an organizational
boundary within a tenant. Default deployments run one school per tenant, but the two-level model
lets a single white-label customer operate multiple branded campuses without schema change.

**Upgrade path (out of scope for MVP, noted for planning).** If a large customer later needs strong
physical isolation, the discriminator model can graduate to schema-per-tenant or
database-per-tenant for that customer. Keeping all access behind the tenant-scoped data layer makes
that migration mechanical rather than invasive.

---

## MVP simplifications (intentional)

- No separate `instructors` table — instructors are `users` with a role; theory delivery does not
  require instructor-of-record records (BTW is out of scope).
- No question-bank / scenario tables — quiz content is an opaque `questions` payload reserved for
  later authoring.
- Cached rollups (`enrollments.progress_percent`, `enrollments.overall_score`) trade a little
  denormalization for cheap dashboard reads; they are recomputed from `progress` and
  `quiz_attempts` on write.
- No soft-delete framework beyond status enums; hard deletes follow the cascade rules above.
- No audit-log table in MVP; `created_at`/`updated_at` plus status fields cover the essentials.
