# Plan: sign-in, search and a user menu

For [intent.md](intent.md). Spec: [sign-in.md](../../specs/sign-in.md), [look-and-feel.md](../../specs/look-and-feel.md).

Search has a phase of its own below, but builds nothing: the intent holds it until organizations, contacts and deals exist.

## Files that change

Each file has one owner. A part never edits another part's files; if it needs a change there, it asks the lead.

### Lead (the main session): shared setup, before any subagent starts

| File | Change |
|---|---|
| `pyproject.toml`, `uv.lock` | Add `sqlalchemy`, `psycopg[binary]`, `alembic`, `pyjwt[crypto]` |
| `frontend/package.json`, `package-lock.json` | Add `@supabase/supabase-js` |
| `package.json` | Scripts `dev`, `dev:fake`, `build`, `start` |
| `frontend/vite.config.ts` | Define `__SUPABASE_URL__` and `__SUPABASE_PUBLISHABLE_KEY__` from the root `.env` or the environment. In test mode they are fixed fake values |
| `render.yaml` (new) | One free Python web service. Build: `npm ci && npm run build && uv sync --frozen --no-dev`. Start: `uv run --no-dev uvicorn backend.main:app --host 0.0.0.0 --port $PORT`. The three settings are `sync: false` |
| `docs/STATUS.md`, `docs/specs/*`, `docs/spec.md` | How to run, set up Supabase and deploy; match what was built |

`start` is `npm run build && uv run --env-file .env uvicorn backend.main:app`. `dev` and `dev:fake` run `e2e/dev.ts`.

New dependencies, and why:

- `sqlalchemy` and `psycopg`: required by the intent, and the Postgres driver for it.
- `alembic`: the intent says migrations run at start. It records which have run; writing that ourselves would be worse.
- `pyjwt[crypto]`: checking token signatures is not something to hand-write.
- `@supabase/supabase-js`: keeps and refreshes the session in the browser.

### Part A, backend subagent: `backend/`, `tests/backend/`

| File | Change |
|---|---|
| `backend/settings.py` (new) | Reads the three settings from the environment; a missing one is an error that names it. Turns `postgresql://` into `postgresql+psycopg://` |
| `backend/database.py` (new) | `upgrade_database(url: str) -> None`, running Alembic |
| `backend/migrations/` (new) | `env.py`, `script.py.mako`, `versions/0001_baseline.py`. The baseline is empty, as there are no tables yet |
| `backend/auth.py` (new) | `current_user(...) -> User`, with `User(id: str, email: str)`, from `Authorization: Bearer` |
| `backend/main.py` | Migrate in the lifespan; put every `/api` route on one router that depends on `current_user`; turn off `/docs`, `/redoc` and `/openapi.json`; serve `frontend/dist` at `/` when it exists |
| `tests/backend/conftest.py`, `test_auth.py`, `test_database.py`, `test_settings.py` (new), `test_health.py` | See Proof |

`current_user` checks the signature against `{SUPABASE_URL}/auth/v1/.well-known/jwks.json` (ES256 or RS256 only), the expiry, the issuer `{SUPABASE_URL}/auth/v1` and the audience `authenticated`. A bad or missing token gets 401. If the keys can't be fetched, 503.

### Part B, sign-in subagent: the frontend shell

| File | Change |
|---|---|
| `frontend/src/auth/supabase.ts` (new) | The one Supabase client |
| `frontend/src/auth/useSession.ts` (new) | `useSession(): Session \| null \| undefined` (`undefined` while loading) |
| `frontend/src/auth/SignIn.tsx` (new) | Email, password, "Sign in" button, error message. No sign-up or reset link |
| `frontend/src/auth/apiFetch.ts` (new) | `apiFetch(path: string): Promise<Response>`, adds the token; a 401 signs out |
| `frontend/src/App.tsx`, `App.test.tsx` | Sign-in screen when signed out; top bar and today's content when signed in. In phase 3, mounts `UserMenu` |
| `frontend/src/main.tsx`, `frontend/src/app.css` (new) | Layout of the top bar and sign-in screen, using the theme tokens |
| `frontend/src/auth/*.test.tsx` (new) | See Proof |

### Part C, end-to-end subagent: `e2e/`

| File | Change |
|---|---|
| `e2e/fake-supabase.ts` (new) | A small local server for sign-in, the signed-in user, refresh, sign out and JWKS. Signs ES256 tokens with a key made at start (`node:crypto`). Two made-up people, one with a display name and one without |
| `e2e/dev.ts` (new) | Starts backend and frontend together. With `--fake`, also the fake, on SQLite, ignoring `.env` |
| `e2e/sign-in.ts` (new) | `signIn(page, person)` helper |
| `e2e/sign-in.spec.ts`, `user-menu.spec.ts` (new), `health.spec.ts`, `brand.spec.ts`, `dark-mode.spec.ts` | See Proof |
| `playwright.config.ts` | Start the fake, then build the frontend and serve it from FastAPI, as Render does. Fake settings and a SQLite file passed as environment variables |
| `.claude/agents/ui-check.md` | Use `npm run dev:fake` and the made-up sign-in |

### Part D, user menu subagent: menu and theme (phase 3)

| File | Change |
|---|---|
| `frontend/src/menu/UserMenu.tsx`, `menu.css`, `UserMenu.test.tsx` (new) | `UserMenu({ user, onSignOut }: { user: User; onSignOut: () => void })`, `User` from supabase-js. A button with the initials opens a native popover holding the name, a light/dark/system radio group and "Sign out" |
| `frontend/src/menu/person.ts`, `person.test.ts` (new) | `displayName(user)`: `user_metadata.display_name`, else email. `initials(name)` |
| `frontend/src/theme/theme.ts`, `theme.test.ts` | `Theme` gains `"system"`; same storage key; `watchSystemTheme(): () => void` follows the device while System is chosen |
| `frontend/src/theme/ThemeToggle.tsx`, `ThemeToggle.test.tsx` | Delete |
| `frontend/index.html` | The first-paint script handles `system` |

### Subagent structure

```
Lead: shared setup
  Phase 1:  A backend   ║  B sign-in   ║  C end-to-end      (in parallel)
  Phase 2:  nothing to build
  Phase 3:  D menu and theme  ║  C (menu tests), then B mounts UserMenu
Lead: render.yaml check, docs, npm run check, reviewer, ui-check
```

Use three subagents in phase 1 and one new one (D) in phase 3; resume B and C for phase 3 so they keep their context. All work in this one worktree, since no two share a file. While others are still working, each runs only its own tests; the lead runs `npm run check`.

## Order of work

Tests are written first in each step. Each phase ends with `npm run check` passing and a commit.

### Phase 1: sign-in and the database

1. **Lead:** dependencies, scripts, Vite config. Agree the contract: the three setting names, the `Bearer` header, and the screen labels "Email", "Password", "Sign in".
2. **A:** settings, then migrations, then `current_user`, then `main.py`.
3. **B:** client and session, sign-in screen, `apiFetch`, `App`.
4. **C:** fake Supabase, `dev.ts`, Playwright config, sign-in helper and specs. The old theme button stays until phase 3, so `dark-mode.spec.ts` only gains a sign-in.
5. **Lead:** run the checks, then `npm start` against the real Supabase project. This needs your `.env` and the dashboard settings under Risks.

### Phase 2: search

Nothing is built. There are no organizations, contacts or deals to find. It gets its own intent and plan once those sections exist, and the lead leaves "A search across all records" under "Not included" in `docs/spec.md`.

### Phase 3: the user menu

1. **D:** `person.ts`, then the system theme, then `UserMenu`; delete `ThemeToggle`.
2. **B:** replace `ThemeToggle` in the top bar with `UserMenu`, and call `watchSystemTheme` in an effect in `App`.
3. **C:** `user-menu.spec.ts`; move `dark-mode.spec.ts` to the menu.
4. **Lead:** checks, `render.yaml`, docs, reviewer, ui-check. Then deploy, follow `docs/IMPROVE.md` and merge.

## Risks

**Set these in Supabase before using the real project.** Only you can.

- **Sign-up is open by default.** Anyone with the publishable key, which every visitor gets, could create an account and get in. Turn off "Allow new users to sign up" and anonymous sign-ins.
- **Tables in `public` can be reached with the publishable key**, past the backend. That includes Alembic's version table. Turn off the Data API, as the app doesn't use it.
- **Signing keys must be asymmetric.** With the old shared secret, the JWKS list is empty and every request is refused. Check `/auth/v1/.well-known/jwks.json` returns a key.

**Deployment**

- Render has no IPv6, so `DATABASE_URL` must be the Session pooler string, not the direct one.
- The build needs both Node and uv in Render's Python runtime. Confirm on the first deploy; a Dockerfile is the fallback.
- The two `SUPABASE_` values are built into the frontend, so changing them in Render needs a new deploy.
- The free plan sleeps when idle, so the first visit is slow. A free Supabase project pauses after a week without use.
- No Render health check path is set, because every `/api` route needs a sign-in.

**Behaviour**

- A token is checked without asking Supabase, so a removed or signed-out person's token works until it expires (an hour by default).
- Sign out ends this browser's session only.
- The dashboard may not offer a way to edit a display name. Check, and write the way that works in `docs/STATUS.md`.
- The fake Supabase can differ from the real one. The `npm start` check in phase 1 is what catches that.
- One-second limit: the first test to import Alembic or make a key could be slow. Check with `pytest --durations=5`.

**Cases most likely to go wrong for a person**, each with a test in Proof: a wrong password; Supabase unreachable at sign-in; a session that expired while the tab was open; blocked browser storage; a blank display name.

## Proof

`npm run check` passes with `.env` present and with it moved away, and no test contacts Supabase.

### Unit tests: backend (pytest)

| Test | Shows |
|---|---|
| `test_auth.py` | A good token gives that user. 401 for: no header, not Bearer, garbage, expired, wrong key, wrong issuer, wrong audience, `alg: none`, HS256. 503 when the keys can't be fetched. A user named in the query or body is ignored |
| `test_auth.py::test_every_api_route_refuses_signed_out` | Walks `app.routes`, so a new unprotected route fails it |
| `test_health.py` | 200 with a token, 401 without; `/docs` and `/openapi.json` are not served |
| `test_database.py` | Upgrading a new SQLite file works, twice over |
| `test_settings.py` | Missing settings are named; the Postgres URL gets the psycopg driver |
| `test_health.py` (static) | With a built folder, `/` serves the page and `/api/health` still answers |

### Unit tests: frontend (Vitest, Supabase client mocked)

| Test | Shows |
|---|---|
| `SignIn.test.tsx` | Sends email and password; a wrong password shows a message; unreachable shows a different one; no sign-up link |
| `useSession.test.tsx` | Loading, signed out, signed in, and back to signed out |
| `apiFetch.test.tsx` | Sends the token; a 401 signs out |
| `App.test.tsx` | Signed out shows only the sign-in screen; signed in shows the backend status, or "unreachable" |
| `person.test.ts` | Display name, else email, including a blank name. Initials for one word, several words and an email |
| `theme.test.ts` | Light by default; a saved `dark` is kept; `system` follows the device and its changes; blocked storage still switches |
| `UserMenu.test.tsx` | Shows initials and name; choosing a theme applies and saves it; "Sign out" calls `onSignOut` |
| `tokens.test.ts` (existing) | No color outside `tokens.css`, and contrast still passes |

### End-to-end tests (Playwright, built app, fake Supabase)

| Test | Shows |
|---|---|
| `sign-in.spec.ts` | Signed out shows the sign-in screen and `/api/health` answers 401; wrong password stays there; right password reaches the app; a reload stays signed in |
| `health.spec.ts` | Signed in, the page reaches the backend |
| `brand.spec.ts` | Font and favicon are served by the built app |
| `dark-mode.spec.ts` | Light by default; dark chosen in the menu survives a reload and sign out; the sign-in screen follows it; no light flash |
| `user-menu.spec.ts` | Initials from a display name and from an email; System follows `emulateMedia` live and after a reload; the menu works by keyboard; Sign out returns to the sign-in screen, and a reload stays there |

### By hand

1. `npm start` with your `.env`: sign in with a real account, check the menu and sign out.
2. After deploy: the same at the onrender.com address, and `/api/health` signed out answers 401.
3. ui-check on `npm run dev:fake`, in light and dark.
