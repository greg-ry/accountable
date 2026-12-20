Added the project-scoped brand skill at .claude/skills/brand/SKILL.md, copied from docs/BRAND.md.

Added `npm run check`, `npm run check:quick` and `npm run format`, with a minimal skeleton to run them on: a React page in `frontend/`, a FastAPI `/api/health` in `backend/`, unit tests in `frontend/src` and `tests/backend`, and an end-to-end test in `e2e/`. `gitleaks` must be installed (`brew install gitleaks`).

Added hooks: lefthook pre-commit (installed by `npm install`, through the `prepare` script), and Claude Code hooks in `.claude/settings.json` that run `npm run check:quick` when a turn ends and block edits to `.env` files.
