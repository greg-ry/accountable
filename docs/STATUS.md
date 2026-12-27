Added the project-scoped brand skill at .claude/skills/brand/SKILL.md, copied from docs/BRAND.md.

Added `npm run check`, `npm run check:quick` and `npm run format`, with a minimal skeleton to run them on: a React page in `frontend/`, a FastAPI `/api/health` in `backend/`, unit tests in `frontend/src` and `tests/backend`, and an end-to-end test in `e2e/`. `gitleaks` must be installed (`brew install gitleaks`).

Added hooks: lefthook pre-commit (installed by `npm install`, through the `prepare` script), and Claude Code hooks in `.claude/settings.json` that run `npm run check:quick` when a turn ends and block edits to `.env` files.

Pushed to the fork at `greg-ry/accountable`; `origin` is the fork and `upstream` is `ed-donner/accountable`.

Added `.github/workflows/ci.yml`: one job, `check`, on every push. It runs gitleaks first, then `npm run check` with the runner's Google Chrome, then `npm run test:postgres`, and uploads the Playwright report if it fails. It uses no secrets.

Added `docs/IMPROVE.md`, the harness improvement step that AGENTS.md says to follow at Deploy, after the review fixes and before the merge.

Started dark mode (`docs/changes/dark-mode/`): `frontend/src/theme/` has `tokens.css` (the light and dark colors) and `theme.ts` (saves the choice in localStorage). The choice is made in the user menu. An inline script in `frontend/index.html` sets dark before first paint. Tests: unit tests in `frontend/src/theme/` (storage, following the device, WCAG AA contrast, no color outside `tokens.css`) and `e2e/dark-mode.spec.ts` (default light, chosen in the menu, remembered after reload, set before the body is drawn). Still to do, once the sections exist: use the tokens in every section, dark chart and stage colors, and the e2e tests for every page, dialogs, charts and console errors.

Added two subagents in `.claude/agents/`: `reviewer` (read-only review with `docs/REVIEW.md` and ponytail-review; `.claude/hooks/reviewer-bash.mjs` limits its shell to commands that read) and `ui-check` (checks the running app in the browser). The ponytail-review skill is copied into `.claude/skills/` (MIT), and the project settings turn on the Playwright plugin. `ui-check` also uses `ui-design-kit`, a personal skill that is not in the repo.

Added the Instrument Sans font, bundled through `@fontsource-variable/instrument-sans` so it works offline, and a favicon in `frontend/public/`. `e2e/brand.spec.ts` checks both.

Added sign-in and the user menu (`docs/changes/multi-user/`). The Organizations table shows who added each one. The search box in the top bar and the other sections are still to come.

- **Backend:** `backend/auth.py` checks the Supabase token on every `/api` route, including `/api/health`. New routes go on the `api` router in `backend/main.py`, which refuses anyone signed out. `backend/migrations/` holds the Alembic migrations, which run when the app starts. The tables are in `backend/tables.py`, and `npm run test:postgres` runs the backend tests on a throwaway Postgres (needs Docker). `uv run alembic revision -m "describe the change"` makes the next migration.
- **Frontend:** `frontend/src/auth/` has the sign-in screen, the session, `apiFetch` (which sends the token) and `signOut`. `frontend/src/sections.ts` lists the sections in the top bar, and the pages are routes in `App.tsx`. `frontend/src/api/` has `api` (use it for every API call), the queries (`useRecord` to load, `useChange` to change something and reload what is on screen) and the types. `frontend/src/organizations/` has the Organizations table and its dialog. `frontend/src/ui/` has the table, dialogs, and date and money formats that every section uses. `frontend/src/menu/` has the user menu, with the light, dark and system themes.
- **Tests:** the end-to-end tests run the built app against a fake Supabase, `e2e/fake-supabase.ts`. Import `test` from `e2e/sign-in.ts`: it fails a test whose page reaches any other host or logs an error. A test that causes an error on purpose lists it in `expectedErrors`.

Added the sample data (`backend/sample_data.py`), which a new database gets once, when the app first starts on it, and the commands that put it back (`backend/seed.py`).

Added the CRM foundation and its first section, Organizations (slice 1 of `docs/changes/mvp/plan.md`): the tables, the API with who added and changed each record and its history, the table with add, edit and delete, and a page for each organization with its details and history. There is no Home page any more: `/` goes to Organizations. The organization's page doesn't list contacts or deals yet.

Added the Contacts pages: the table with a status filter, add, edit and delete, and a page for each contact with its details and history. A contact's page doesn't list deals or a timeline yet. Deals has its API but no pages.

- **A section's pages** are built on `TablePage`, `RecordPage` and `DeleteRecord` in `frontend/src/ui/`; `frontend/src/contacts/` is the one to copy for deals. `frontend/src/ui/` also has `History`, `AddedBy`, `useDelete` (which leaves a record's page before reloading) and `inputProps.ts` (the longest text for inputs, and a required name). `frontend/src/api/labels.ts` has the words for stages, statuses and activity types.

## Running the app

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
3. Turn off the Data API. The app doesn't use it, and it lets anyone with the publishable key reach tables that have no row-level security, including Alembic's `alembic_version`.
4. Add people in Authentication, Users. A person shows by `display_name` in their user metadata, or by their email.

## Deploying to Render

Create a Blueprint from `render.yaml` and enter the three settings when Render asks. Check that `region` is the one nearest your Supabase project first, as it can't be changed later. The two `SUPABASE_` values are built into the frontend, so changing them needs a new deploy. Not deployed yet.
