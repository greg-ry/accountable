Added the project-scoped brand skill at .claude/skills/brand/SKILL.md, copied from docs/BRAND.md.

Added `npm run check`, `npm run check:quick` and `npm run format`, with a minimal skeleton to run them on: a React page in `frontend/`, a FastAPI `/api/health` in `backend/`, unit tests in `frontend/src` and `tests/backend`, and an end-to-end test in `e2e/`. `gitleaks` must be installed (`brew install gitleaks`).

Added hooks: lefthook pre-commit (installed by `npm install`, through the `prepare` script), and Claude Code hooks in `.claude/settings.json` that run `npm run check:quick` when a turn ends and block edits to `.env` files.

Pushed to the fork at `greg-ry/accountable`; `origin` is the fork and `upstream` is `ed-donner/accountable`.

Added `.github/workflows/ci.yml`: one job, `check`, on every push. It runs gitleaks first, then `npm run check` with the runner's Google Chrome, and uploads the Playwright report if it fails. It uses no secrets.

Added `docs/IMPROVE.md`, the harness improvement step that AGENTS.md says to follow at Deploy, after the review fixes and before the merge.
