# Job Hunter

A personal job-hunting dashboard. Each morning it searches several free job APIs for the roles you care about. It scores every listing against your criteria and groups them by role, so you can triage them from the keyboard.

Built with **Vue 3 + TypeScript + Tailwind CSS v4** on the front end and **Fastify + SQLite (Drizzle ORM)** on the back end, in an npm-workspaces monorepo.

## Features

- **Roles as saved searches.** Each role has keywords, bonus skills, exclude words, locations, a minimum salary and a remote preference (*remote only*, *remote preferred* or *any*). Every role gets its own page in the side nav.
- **Many sources, one list.** Listings from UK job boards, remote-job feeds and companies' own careers pages are combined. The same job posted on several boards is shown once.
- **Relevance score (0–100).** Title match, bonus skills, work mode, salary and freshness each add points. The terms that matched are shown on each job, so you can see why it scored as it did.
- **UK-aware filtering.** Remote jobs restricted to other countries (e.g. "US only") are filtered out. Remote, hybrid and on-site are detected from the listing.
- **Triage.** Save, mark applied or dismiss jobs, with undo and per-job notes. Saved and Applied are also collected on their own pipeline pages.
- **Keyboard first.** `j`/`k` move, `s` save, `a` applied, `d` dismiss, `o` open, `u` undo, and **⌘K** opens a command palette.
- **Overview.** Stat tiles, a 14-day sparkline per role, top matches to review and the health of each source.
- **Watched companies.** Paste a Greenhouse, Lever or Ashby careers link, and that company's open roles are checked on every fetch.
- Light and dark themes, with a manual toggle and system default.

## Getting started

Requires **Node.js 22+**.

```bash
npm install
cp .env.example .env    # optional: add Reed / Adzuna keys (see below)
npm run dev             # API on :3001, app on http://localhost:5173
```

The SQLite database is created automatically under `apps/server/data/` (git-ignored) on first run.

Then **add a role** from the side nav and press **Fetch now**.

### API keys (both free, both optional)

| Variable | Where to get it |
|---|---|
| `REED_API_KEY` | https://www.reed.co.uk/developers/jobseeker |
| `ADZUNA_APP_ID`, `ADZUNA_APP_KEY` | https://developer.adzuna.com/signup |

Without keys, those two sources are skipped and everything else still works. `ADZUNA_DAILY_LIMIT` (default 200) caps Adzuna calls per day.

## Job sources

| Source | Key | Coverage |
|---|---|---|
| [Reed](https://www.reed.co.uk/developers/jobseeker) | Free key | UK job board, keyword + location search |
| [Adzuna](https://developer.adzuna.com/) | Free key | UK aggregator. Requests are spaced out and capped per day to stay within free-tier limits |
| [Arbeitnow](https://www.arbeitnow.com/blog/job-board-api) | None | UK jobs straight from employers' hiring systems |
| [Himalayas](https://himalayas.app/jobs/api) | None | Remote jobs, searched for roles open to UK applicants |
| [Jobicy](https://jobi.cy/apidocs) | None | Remote jobs open to UK applicants |
| [RemoteOK](https://remoteok.com/api) | None | Latest remote jobs, filtered for UK eligibility |
| Company boards | None | [Greenhouse](https://developers.greenhouse.io/job-board.html), Lever and Ashby public job boards for companies you watch |

Several of these APIs ask that listings **credit the source and link back to the original posting**. The app does this: every job names its source and links to the original listing. Feeds are cached for a few hours to keep request volumes low.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Run API and web app with reload |
| `npm test` | Unit tests (Vitest): source parsing, filtering, scoring |
| `npm run typecheck` | Type-check all workspaces |
| `npm run build` | Production build of the web app |
| `npm run db:generate` | Generate a migration after changing `apps/server/src/db/schema.ts` |

## Project layout

```
apps/
  server/            Fastify API, SQLite (Drizzle) and the fetch pipeline
    src/sources/     one adapter per job source
    src/pipeline/    filter, score, work-mode detection and the fetch run
    drizzle/         database migrations (applied on startup)
  web/               Vue 3 single-page app
    src/views/       Overview, Role, Pipeline, Settings, role editor
    src/components/  job list/detail, command palette, charts…
packages/
  shared/            types and helpers shared by server and web
```

## Notes

This is a personal project. Job listings belong to their respective sources. The only job data in this repository is a handful of trimmed sample API responses used as test fixtures (`apps/server/test/fixtures/`).
