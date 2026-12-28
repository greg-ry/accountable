This project will use the following high level technical stack:

1. Node.js 26, the current LTS (24 or later works) / TypeScript for the frontend, using React and Vite, in `frontend/`
2. Python 3.12 for the backend using uv, with FastAPI, in `backend/`, with `pyproject.toml` and `uv.lock` at the repo root

The frontend gets its data from the backend's JSON API. The backend keeps the data in Postgres on Supabase, using SQLAlchemy Core with no raw SQL, and fills the database with the sample data when it is new. The one statement written out as SQL is `ALTER TABLE … ENABLE ROW LEVEL SECURITY` in a migration, as neither SQLAlchemy nor Alembic has a function for it.

Prefer popular, well-supported libraries to custom code, such as for the data tables, the charts and the drag-and-drop pipeline. Don't hand-roll what a mature library does well.

Supabase Auth provides sign-in with an email and password. The browser holds only the publishable key. The backend checks the token on every request and takes the user from it. There is no sign-up page: people are added in Supabase's dashboard.

The settings live in `.env` as `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. Git ignores `.env`, and only the user edits it.

The app deploys to Render's free plan as one web service: FastAPI serves the built frontend and the API, and migrations run when it starts. `render.yaml` describes the service, and the Supabase settings are entered in Render, not written in the file. The app also runs locally, and needs an internet connection for Supabase.

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` starts the backend and the frontend together
- `npm test` runs all the tests and fails if any test fails
- `npm run seed` resets the database to the sample data

`docs/STATUS.md` says how to run the app. `README.md` is the course's own guide, so leave it as it is.

Testing will cover:

1. Unit tests for the frontend, using Vitest
2. Unit tests for the backend, using pytest
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome. They start the app themselves, so `npm test` needs nothing else running.

The tests use their own SQLite databases and never touch Supabase, so they never change your data, need no internet connection and need no secrets in CI. The backend tests can also run on a throwaway local Postgres in Docker, with `npm run test:postgres`, and CI does so. The end-to-end tests sign in without anyone's real password.

Every unit test runs in under a second on the developer's computer, because CI runs on a much slower machine.
