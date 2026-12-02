# CareerPilot

A personal job-search workspace for software engineers.

CareerPilot finds roles from public boards and company career pages, scores them against your saved profile, drafts a CV and cover letter from facts you already verified, and tracks applications you submit yourself. Nothing is emailed or posted to a recruiter for you.

---

## What it does

| Area | Behavior |
| --- | --- |
| **Discover** | Search now pulls recent roles from Jobicy, Remote OK, Arbeitnow, Remote First Jobs, Startup Jobs, Remotive, Working Nomads, Himalayas, We Work Remotely, and company career boards (Greenhouse, Lever, Ashby). |
| **Match** | Scores skills, experience, location, role title, and preferences. Eligibility stays separate so a high score never hides a work-authorization problem. |
| **Apply** | You approve a draft, download the SEEK-style CV PDF, apply on the company site with your own email, then record the handoff. |
| **Track** | Submission attempts, confirmed submissions, interviews, and follow-up reminders stay in your pipeline. |

Roles older than **14 days** are not shown. A place of **Remote** keeps work-from-anywhere roles and leaves out country-limited remote postings. Google, Indeed, LinkedIn, and unofficial scrapers are not used.

---

## Stack

- **Web:** Next.js (App Router), React, Tailwind CSS, shadcn/ui — `apps/web`
- **API:** NestJS, Prisma, PostgreSQL — `apps/api`
- **Infra:** Docker Compose for Postgres (port `5433`) and Redis

---

## Quick start

### 1. Start the database

From the repository root:

```powershell
docker compose up -d
```

### 2. Configure the API

```powershell
cd apps\api
copy .env.example .env
```

Edit `apps/api/.env` if you need different secrets. Defaults work for local use:

| Variable | Default |
| --- | --- |
| `DATABASE_URL` | `postgresql://careerpilot:careerpilot@localhost:5433/careerpilot` |
| `JWT_SECRET` | change before sharing |
| `SEED_EMAIL` | `owner@careerpilot.local` |
| `SEED_PASSWORD` | `careerpilot-dev` |
| `WEB_ORIGIN` | `http://localhost:3009` |
| `PORT` | `3010` |

Install and migrate:

```powershell
npm.cmd install
npx.cmd prisma migrate deploy
npx.cmd prisma generate
```

### 3. Run the API

```powershell
npm.cmd run start:dev
```

API: [http://localhost:3010](http://localhost:3010)

Optional scheduled discovery worker:

```powershell
npm.cmd run worker
```

### 4. Run the web app

```powershell
cd ..\web
npm.cmd install
npm.cmd run dev
```

Web: [http://localhost:3009](http://localhost:3009)

Sign in with the seed account from `.env`, or create an account and answer the signup questions (roles, skills, where you can work).

---

## Product rules worth knowing

- **No autonomous submission.** CareerPilot prepares materials. You apply on the company site.
- **CV facts stay honest.** Drafts and PDFs use your saved profile only. They do not invent experience, skills, dates, or qualifications.
- **Work authorization is for filtering.** It is asked at signup and used for matching. It is not printed on the CV.
- **Attempted ≠ submitted.** A failed handoff never becomes a confirmed submission. Confirmation needs your own evidence after you apply yourself.

---

## Project layout

```
CareerPilot/
├── apps/
│   ├── api/          NestJS API, Prisma, discovery, matching, applications
│   └── web/          Next.js UI
├── docker-compose.yml
├── PLAN.md           Living implementation plan
└── README.md
```

---

## Scripts

| Where | Command | Purpose |
| --- | --- | --- |
| root | `docker compose up -d` | Postgres + Redis |
| `apps/api` | `npm.cmd run start:dev` | API watch mode |
| `apps/api` | `npm.cmd run worker` | Discovery schedule poller |
| `apps/api` | `npx.cmd prisma migrate deploy` | Apply migrations |
| `apps/web` | `npm.cmd run dev` | Web on port 3009 |

---

## License

Private / unlicensed for now. Keep secrets in `.env` and out of git.
