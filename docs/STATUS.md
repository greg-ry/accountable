Added the project-scoped brand skill at .claude/skills/brand/SKILL.md, copied from docs/BRAND.md.

Added `npm run check`, `npm run check:quick` and `npm run format`, with a minimal skeleton to run them on: a React page in `frontend/`, a FastAPI `/api/health` in `backend/`, unit tests in `frontend/src` and `tests/backend`, and an end-to-end test in `e2e/`. `gitleaks` must be installed (`brew install gitleaks`).

Added hooks: lefthook pre-commit (installed by `npm install`, through the `prepare` script), and Claude Code hooks in `.claude/settings.json` that run `npm run check:quick` when a turn ends and block edits to `.env` files.

Pushed to the fork at `greg-ry/accountable`; `origin` is the fork and `upstream` is `ed-donner/accountable`.

Added `.github/workflows/ci.yml`: one job, `check`, on every push. It runs gitleaks first, then `npm run check` with the runner's Google Chrome, then `npm run test:postgres`, and uploads the Playwright report if it fails. It uses no secrets.

Added `docs/IMPROVE.md`, the harness improvement step that AGENTS.md says to follow at the end of every stage and slice, after the review fixes and before the merge.

Added dark mode (`docs/changes/dark-mode/`): `frontend/src/theme/` has `tokens.css` (the light and dark colors) and `theme.ts` (saves the choice in localStorage). The choice is made in the user menu. An inline script in `frontend/index.html` sets dark before first paint. Tests: unit tests in `frontend/src/theme/` (storage, following the device, WCAG AA contrast, no color outside `tokens.css`) and `e2e/dark-mode.spec.ts` (default light, chosen in the menu, remembered after reload, set before the body is drawn). `e2e/every-page.spec.ts` checks the pages and dialogs in both modes. Not covered: the edit dialogs, the dialog to delete an activity, "Page not found" and error messages.

Added two subagents in `.claude/agents/`: `reviewer` (read-only review with `docs/REVIEW.md` and ponytail-review; `.claude/hooks/reviewer-bash.mjs` limits its shell to commands that read) and `ui-check` (checks the running app in the browser). The ponytail-review skill is copied into `.claude/skills/` (MIT), and the project settings turn on the Playwright plugin. `ui-check` also uses `ui-design-kit`, a personal skill that is not in the repo.

Added the Instrument Sans font, bundled through `@fontsource-variable/instrument-sans` so it works offline, and a favicon in `frontend/public/`. `e2e/brand.spec.ts` checks both.

Added sign-in and the user menu (`docs/changes/multi-user/`). The tables show who added each record.

- **Backend:** `backend/auth.py` checks the Supabase token on every `/api` route, including `/api/health`. New routes go on the `api` router in `backend/main.py`, which refuses anyone signed out. `backend/migrations/` holds the Alembic migrations, which run when the app starts. The tables are in `backend/tables.py`, and `npm run test:postgres` runs the backend tests on a throwaway Postgres (needs Docker). `uv run alembic revision -m "describe the change"` makes the next migration. A migration that adds a table also turns on row-level security for it on Postgres, as `0003_row_level_security.py` does; `tests/backend/test_row_level_security.py` fails without it.
- **Frontend:** `frontend/src/auth/` has the sign-in screen, the session, `apiFetch` (which sends the token) and `signOut`. `frontend/src/sections.ts` lists the sections in the top bar, and the pages are routes in `App.tsx`. `frontend/src/api/` has `api` (use it for every API call), the queries (`useRecord` to load, `useChange` to change something and reload what is on screen) and the types. What is on screen also reloads when the person comes back to the window (`newQueryClient`). Put a form that edits a record inside `AfterReload` from `frontend/src/ui/`, so that it never starts from a list that is about to change. `frontend/src/organizations/`, `contacts/` and `deals/` have the pages and dialogs of each section. `frontend/src/ui/` has the table, dialogs, and date and money formats that every section uses. `frontend/src/menu/` has the user menu, with the light, dark and system themes.
- **Tests:** the end-to-end tests run the built app against a fake Supabase, `e2e/fake-supabase.ts`. Import `test` from `e2e/sign-in.ts`: it fails a test whose page reaches any other host or logs an error. A test that causes an error on purpose lists it in `expectedErrors`.

Added the sample data (`backend/sample_data.py`), which a new database gets once, when the app first starts on it, and the commands that put it back (`backend/seed.py`).

Added the CRM foundation and its first section, Organizations (slice 1 of `docs/changes/mvp/plan.md`): the tables, the API with who added and changed each record and its history, the table with add, edit and delete, and a page for each organization with its details and history.

Added Contacts and Deals (slice 2 of `docs/changes/mvp/plan.md`): each has its API, its table with add, edit and delete, and a page for each record with its details and history. An organization's page lists its contacts and deals, and a contact's page lists their deals, each with a button to add one.

- **A section's pages** are built on `TablePage`, `RecordPage` and `DeleteRecord` in `frontend/src/ui/`; `frontend/src/contacts/` is the one to copy. `frontend/src/ui/` also has `LinkField` (chooses an organization or contact in a form, and never changes or empties the choice by itself: not when its list can't be loaded, and not when the choice was deleted), `LinkedList` (records linked to the one on the page), `RecordLink` (a linked record's name, leading to its page), `Address` (an email or web address that wraps between its parts), `History`, `AddedBy`, `PageTitle` (the name in the browser's tab), `useInAddress` (keeps a table's search, filter or sort in the address), `useDelete` (which leaves a record's page before reloading), `LongText` (cuts a long text, with "Show more") and `inputProps.ts` (the longest text and the range of dates for inputs, and a required name or description). `frontend/src/api/labels.ts` has the words for stages, statuses and activity types. `frontend/src/deals/` has `stages.ts` (open, late, expected revenue), `StageName` (a stage's name beside its color), `numbers.ts` (reads a typed value or chance, and refuses what it isn't sure of) and `closeDate`, and the stage colors are in `tokens.css`.

Added activities, timelines and follow-ups (slice 3 of `docs/changes/mvp/plan.md`): a contact's or deal's page has a timeline, where an activity can be logged, edited, deleted and its follow-up marked done.

- **Backend:** `backend/activities.py` adds, changes and deletes activities and marks follow-ups done, and `backend/timeline.py` puts a contact's or deal's activities and changes of stage together.
- **Frontend:** `frontend/src/activities/` has `Timeline` (the part of a record's page), `TimelineEntry` (one activity or change of stage, which can link to its record), `FollowUp` (the date, how late it is, and the box to mark it done), `ActivityDialog` and `DeleteActivity`. `formatDateTime` in `frontend/src/ui/format.ts` shows "Today, 10:42 AM" and leaves out the current year.
- **Tests:** `e2e/activities.spec.ts` follows a call from logging to deleting it, and checks very long descriptions.

Added the pipeline board and the dashboard, which is the landing page at `/` (slice 4 of `docs/changes/mvp/plan.md`). `POST /api/deals/{id}/move` in `backend/deals.py` moves a card on the board. `save_record` in `backend/records.py` updates a record once only: its comment says why, and a new route should do the same. `GET /api/dashboard?today=` in `backend/dashboard.py` gives all the figures and lists of the dashboard.

- **Frontend:** `frontend/src/pipeline/` has the board. `moveCard` in `board.ts` must give the same result as the move route, so change the two together. `useMoveDeal` shows a move before it is saved, sends moves one after the other, and reloads after the last one. `App.tsx` loads the page with `lazy`, as `@hello-pangea/dnd` is large. `frontend/src/dashboard/` has the dashboard, loaded the same way, as Recharts is large. `ChartFigure` gives a chart its heading, its table for screen readers, its tooltip and its months. The funnel is CSS, not Recharts. `FollowUps` keeps the keyboard's place when a follow-up leaves the list, and shares `useFollowUp` with the timeline.
- **Tests:** `e2e/pipeline.spec.ts` drags cards by mouse and by keyboard, and makes moves fail. `e2e/dashboard.spec.ts` wins a deal and follows its value to the dashboard, and reads the charts by mouse and keyboard.

Added the search box in the top bar (tasks 19 and 20 of `docs/changes/mvp/plan.md`). `GET /api/search?q=` in `backend/search.py` finds organizations, contacts and deals by name.

- **Frontend:** `frontend/src/search/SearchBox.tsx` is in the top bar in `App.tsx`. It keeps no results once its list closes, so they are never out of date. Choosing a result gives focus to `<main>`.
- **Tests:** `SearchBox.test.tsx` checks slow answers, the keys and input methods with a fake clock. `e2e/search.spec.ts` checks real focus, what lies over what, and the top bar at three widths.

Added the whole-app checks (task 21 of `docs/changes/mvp/plan.md`), which are end-to-end tests.

- `e2e/every-page.spec.ts` opens every section, a page of each kind of record, the add, delete and log activity dialogs, the search results and the sign-in screen, each in light and in dark. It checks them with axe (`@axe-core/playwright`, WCAG 2.1 A and AA), for scrolling sideways at 1280 pixels, and for console errors. A new section is included by itself; add a new kind of page or dialog to its list. axe can't judge the text in the charts, whose colors `tokens.test.ts` and `e2e/dashboard.spec.ts` check.
- `e2e/two-people.spec.ts` has Ada and Sam work at the same time, each in a browser context of their own.
- `e2e/sign-in.spec.ts` opens every address signed out, and a link to a record.

Walked through the whole app in a browser and fixed what that found (task 22 of `docs/changes/mvp/plan.md`): how a deal's value is typed, a deleted organization or contact in an open form, the scroll position and tab titles, tables that keep their search and sort in the address, and how long text wraps.

- **Frontend:** `ScrollPlace` in `frontend/src/ui/` opens a page at the top and brings back the scroll position after Back, as React Router's own needs another kind of router.
- **Tests:** `e2e/navigation.spec.ts` checks scrolling and Back, `e2e/table-widths.spec.ts` how tables wrap, and `e2e/scrollbar.spec.ts` the search results with scrollbars shown. `e2e/deals.spec.ts` types values in an American and a Polish browser.

## Running the app

Once, after cloning:

1. Install [Node.js](https://nodejs.org) 24 or later, and [uv](https://docs.astral.sh/uv/), which gets Python 3.12 and the Python packages by itself the first time the app starts.
2. Run `npm install` in the repo's folder.

`npm run dev:fake` then works. Only the checks need more: gitleaks for `npm run check` and for committing, Google Chrome for the end-to-end tests, and Docker for `npm run test:postgres`.

| Command | What it does |
|---|---|
| `npm run dev:fake` | Runs at http://localhost:5173 with a fake Supabase and a local SQLite file. No `.env` or internet connection needed. The made-up sign-ins are in `e2e/people.ts` |
| `npm run dev` | The same, against the real Supabase project in `.env` |
| `npm run seed:fake` | Puts the sample data back in the local file that `npm run dev:fake` uses |
| `npm run seed` | Replaces everything in the database in `.env`, which the whole team may share, with the sample data. Asks first |
| `npm start` | Builds the app and runs it as Render does, at http://localhost:8000, against Supabase |

Starting the backend runs any new migrations on the database it uses, and fills it with the sample data if it never had it. While you write one, use `npm run dev:fake`, as `npm run dev` would change the live database before the branch is merged.

## Setting up Supabase

1. Put `DATABASE_URL` (the Session pooler string, as Render can't reach the direct one), `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in `.env`. `uv run course/check_supabase.py` checks them.
2. In Authentication, turn off "Allow new users to sign up". Otherwise anyone could make an account.
3. Turn off the Data API. The app doesn't use it. It answers anyone with the publishable key, which is in the page every visitor downloads. The migrations turn on row-level security for every table, including Alembic's `alembic_version`, so it would show them nothing, but keep it off: a table made without that would be open.
4. Add people in Authentication, Users. A person shows by `display_name` in their user metadata, or by their email.

## Deploying to Render

Create a Blueprint from `render.yaml` and enter the three settings when Render asks. Check that `region` is the one nearest your Supabase project first, as it can't be changed later. The two `SUPABASE_` values are built into the frontend, so changing them needs a new deploy. Not deployed yet.
