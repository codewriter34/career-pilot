# CareerPilot plan

Living plan for the personal job-search application. Update this file as each step lands. Do not treat a later phase as started until its exit condition is met.

## Decisions

- **Frontend:** Next.js (App Router), React, TypeScript, Tailwind CSS, shadcn/ui. Lives in `apps/web`.
- **API:** Separate NestJS service. Lives in `apps/api` when that work starts. The browser talks to Nest over HTTP. Next.js route handlers are not the long-term business API.
- **Data:** PostgreSQL and Prisma, owned by the Nest API.
- **Background work:** A worker process in the API app, using Redis and BullMQ. Not part of the frontend.
- **AI:** One hosted provider behind an interface in the API. The model may rephrase verified profile facts. It must not invent experience, skills, dates, or qualifications.
- **Applications:** Approval is required before any submission. Attempted and confirmed submission stay separate states.
- **Product scope:** Software engineering roles first. One person uses it now. Records are still keyed to a user so a second account does not force a rewrite.
- **Delivery:** Frontend design first, with sample data. Persistence, discovery, matching, and applications come after the screens are in place.

## Current step

**Approval and tracking are in place.** A draft can be approved, rejected, or saved. The user records a handoff. A failed attempt never becomes submitted. Confirming a submission requires evidence and adds a follow-up. The CV download is a SEEK-style PDF built from the saved profile and named with the person's name: a blue name bar, key skills and education on the left, and summary and career history on the right. Nothing is sent automatically.

Matching scores each saved role from skills (0.35), experience (0.25), location (0.20), role (0.10), and preferences (0.10). Eligibility stays separate: eligible, ineligible, or uncertain.

Job discovery stores real roles from public boards: Jobicy, Remote OK, Remote First Jobs, Startup Jobs, Remotive, Working Nomads, Himalayas, We Work Remotely, and company career boards through public Greenhouse, Lever, and Ashby APIs. Each enabled search profile runs with its own titles and places. A place of Remote keeps roles you can do from anywhere and leaves out country-limited remote roles. Only roles posted in the last 14 days are kept or shown. A role is kept once when two sources share it. Google, Indeed, LinkedIn, and unofficial scrapers are not used. New accounts answer target roles, skills, location, workplace, and work authorization before the first search.

Uploading a CV reads the text in the file and shows those fields so they can be edited. The profile page stays on the upload until a CV is read. Work authorization is never guessed from a CV.

Redis is running in Docker. The scheduled worker is still `npm.cmd run worker` in `apps/api`. It polls on the settings schedule. BullMQ is not connected to Redis yet.

PostgreSQL and Redis run in Docker. The app still uses port 5433.

## How to run

From the repository root:

```powershell
docker compose up -d
```

From `apps/api`:

```powershell
npm.cmd run start:dev
```

From `apps/web`:

```powershell
npm.cmd run dev
```

Open `http://localhost:3009` and sign in with the account in `apps/api/.env`.

Optional third window, from `apps/api`, for the scheduled search:

```powershell
npm.cmd run worker
```

## Target repository shape

```text
PLAN.md
apps/web/          Next.js interface
apps/api/          NestJS API. Worker comes with discovery.
```

Inside the API, later modules keep their own responsibilities:

- Auth
- Candidate profile
- CV documents
- Search profiles
- Job sources and discovery
- Matching
- AI provider
- Applications
- Follow-ups
- Notifications
- Activity and audit

The web app keeps presentation and view state. Matching weights, eligibility, approval checks, and source adapters live in the API.

## Screen map

| Route | Screen |
| --- | --- |
| `/` | Dashboard |
| `/profile` | Candidate profile |
| `/discover` | Job list |
| `/discover/[id]` | Job detail |
| `/search-profiles` | Search profiles |
| `/cvs` | CV library |
| `/applications` | Application pipeline |
| `/applications/[id]` | Review package |
| `/follow-ups` | Follow-ups |
| `/activity` | Agent activity |
| `/settings` | Automation settings |

## Later steps

Work in this order after the design preview is accepted.

### 1. API foundation and profile

NestJS app, Docker Compose for PostgreSQL, Prisma, authentication, candidate profile, search profiles, and master CV upload.

Exit: the signed-in user can create, edit, and reload a profile, search profiles, and an original CV. The original file stays unchanged.

### 2. Job discovery

Source adapter interface, at least two sources, Redis, BullMQ, a separate worker, scheduled discovery, normalisation, and deduplication. The Discover screen reads from the API.

Exit: jobs from two sources show up once each.

### 3. Matching

Provider interface, requirement extraction, the weighted score (`0.35` skills, `0.25` experience, `0.20` location, `0.10` role, `0.10` preferences), and a separate eligibility result: eligible, ineligible, or uncertain.

Exit: each evaluated job explains the match and does not hide an eligibility problem behind the score.

### 4. Application preparation

Tailored CV, cover letter, and draft answers from verified profile facts. Review screen edits real generated text.

Exit: a complete package can be prepared and inspected.

### 5. Approval and tracking

Explicit approve and reject, manual handoff, submission attempts, confirmed submissions with evidence, history, audit log, and follow-up reminders.

Exit: the workflow runs with no autonomous submission.

### 6. Supported automation

Only after the earlier steps are reliable. Out of the first MVP. No CAPTCHA, MFA, or access-control bypass.

## Status log

| Date | Step | State |
| --- | --- | --- |
| 2026-11-16 | Frontend design preview | Built in `apps/web`. Jobs and applications still use sample data. |
| 2026-11-17 | API foundation | Profile, search profiles, and CV files persist for the signed-in user. |
| 2026-11-17 | Job discovery | Sample listings removed. Search now stores remote backend roles from Jobicy, Remote OK, Remote First Jobs, and Startup Jobs, once each. |
| 2026-11-17 | Matching | Saved roles are scored from the profile and the posting. Eligibility is separate from the score. |
| 2026-11-17 | Application preparation | A role can produce an editable CV, cover letter, and answers from saved profile facts. Nothing is submitted. |
| 2026-11-17 | Approval and tracking | Approve, reject, a manual handoff, and a separate confirmed submission are recorded. A follow-up is added only after confirmation. |
