# ELDT Theory LMS

Multi-tenant ELDT (CDL theory training) LMS for CDL schools. Embeds in GoHighLevel via iframe, tracks student progress through module-based curriculum, and issues completion certificates.

## Quick Start

```bash
cd C:\Users\alexb\Projects\cdl-training-tracker
npm install
cp .env.example .env
docker compose up -d
npx prisma db push
npm run db:seed
npm run dev
```

Open **http://localhost:3000**

## How students are tied to a school

Each CDL school gets a **unique signup code** when it registers (shown on the instructor dashboard). Students enter that code at `/signup` to create their account. The student record is created with that school’s `schoolId`, so instructors only see and track their own students.

## Who uses which page?

| I am… | Start here |
|-------|------------|
| **Student** | Enter signup code at `/signup` (code from your CDL school) |
| **Student (returning)** | `/login` → `/learn` |
| **CDL school owner** | `/signup/school` → `/dashboard` (get your signup code) |
| **Instructor** | `/login` → `/dashboard` |
| **Platform admin** | `/login` → `/admin` |

### Student registration

Instructors share their **school signup code** from the dashboard (e.g. `DEMO-SCHL`). Students enter it at `/signup` or open `/join/{code}` directly.

Demo school code: **`DEMO-SCHL`** → http://localhost:3000/signup

| Role | Email | Password |
|------|-------|----------|
| Platform Admin | admin@eldt.local | admin123456 |
| Instructor | instructor@demo.cdlschool.com | password123 |
| Student | student@demo.cdlschool.com | password123 |

## Routes

| Path | Purpose |
|------|---------|
| `/` | Home — student vs school entry points |
| `/signup` | Students: enter school signup code |
| `/signup/school` | Register a new CDL school (owners only) |
| `/join/{code}` | Student self-registration + course selection |
| `/login` | Sign in (students and staff) |
| `/learn` | Student training |
| `/dashboard` | Instructor dashboard — signup code + student progress |
| `/admin` | Platform admin |

## Environment

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | JWT signing secret (use a long random string in production) |
| `PLATFORM_ADMIN_EMAIL` | Seeded platform admin email |
| `PLATFORM_ADMIN_PASSWORD` | Seeded platform admin password |
| `ALLOWED_FRAME_ANCESTORS` | CSP `frame-ancestors` for iframe embedding (e.g. `https://*.gohighlevel.com`) |

See [EMBEDDING.md](./EMBEDDING.md) for GoHighLevel iframe setup.

## Deploy to production (Vercel)

1. Create a hosted PostgreSQL database (Neon, Supabase, etc.) and set `DATABASE_URL` in Vercel.
2. Set `JWT_SECRET` and `ALLOWED_FRAME_ANCESTORS` in Vercel environment variables.
3. Deploy — the build runs `prisma db push` to apply the schema.
4. **Once after first deploy**, seed curriculum and demo data from your machine (with production `DATABASE_URL`):

   ```bash
   npm run db:seed
   ```

5. Each school’s signup code appears on the instructor dashboard — share that with students.

## Curriculum source

Lesson content lives in this repo under `/docs`. The canonical curriculum authoring repo is [onlineELDT](https://github.com/alexBozanic/onlineELDT) (docs only). To update LMS content, sync changes from `onlineELDT` into `/docs` here, then run `npm run db:seed`.
