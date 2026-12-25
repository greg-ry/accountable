Added the project-scoped brand skill at .claude/skills/brand/SKILL.md, copied from docs/BRAND.md.

Added `npm run check`, `npm run check:quick` and `npm run format`, with a minimal skeleton to run them on: a React page in `frontend/`, a FastAPI `/api/health` in `backend/`, unit tests in `frontend/src` and `tests/backend`, and an end-to-end test in `e2e/`. `gitleaks` must be installed (`brew install gitleaks`).

Added hooks: lefthook pre-commit (installed by `npm install`, through the `prepare` script), and Claude Code hooks in `.claude/settings.json` that run `npm run check:quick` when a turn ends and block edits to `.env` files.

Pushed to the fork at `greg-ry/accountable`; `origin` is the fork and `upstream` is `ed-donner/accountable`.

Added `.github/workflows/ci.yml`: one job, `check`, on every push. It runs gitleaks first, then `npm run check` with the runner's Google Chrome, and uploads the Playwright report if it fails. It uses no secrets.

Added `docs/IMPROVE.md`, the harness improvement step that AGENTS.md says to follow at Deploy, after the review fixes and before the merge.

Started dark mode (`docs/changes/dark-mode/`): `frontend/src/theme/` has `tokens.css` (the light and dark colors), `theme.ts` (saves the choice in localStorage), and `ThemeToggle.tsx` (the "Dark mode" button, on the page now). An inline script in `frontend/index.html` sets dark before first paint. Tests: unit tests in `frontend/src/theme/` (storage, toggle, WCAG AA contrast, no color outside `tokens.css`) and `e2e/dark-mode.spec.ts` (default light, toggle, remembered after reload, set before the body is drawn). Still to do, once the sections exist: use the tokens in every section, dark chart and stage colors, the toggle in the app shell, and the e2e tests for every page, dialogs, charts and console errors.

Added two subagents in `.claude/agents/`: `reviewer` (read-only review with `docs/REVIEW.md` and ponytail-review; `.claude/hooks/reviewer-bash.mjs` limits its shell to commands that read) and `ui-check` (checks the running app in the browser). The ponytail-review skill is copied into `.claude/skills/` (MIT), and the project settings turn on the Playwright plugin. `ui-check` also uses `ui-design-kit`, a personal skill that is not in the repo.

Added the Instrument Sans font, bundled through `@fontsource-variable/instrument-sans` so it works offline, and a favicon in `frontend/public/`. `e2e/brand.spec.ts` checks both.
