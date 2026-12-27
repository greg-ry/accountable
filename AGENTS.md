# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: a short summary of what the product is and does today, with an index. Read this first.
- `docs/specs/`: the detail, one file per area. Read only the files the current change touches. Keep the files a change affects, and `docs/spec.md` if the summary changes, up to date in the same change.
- `docs/changes/<branch name>/`: the current change, with its `intent.md` (what we're changing and why) and `plan.md` (how). Read only the folder for the branch you're on, and ignore the other folders in `docs/changes/`. A slice branch, such as `mvp-contacts`, uses the folder of the change it belongs to, `mvp`.
- `docs/TECH_STACK.md`: the stack
- `docs/BRAND.md`: the look, for UI work
- `docs/STANDARDS.md`: the standards code must meet
- `docs/REVIEW.md`: what to check when reviewing code
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work, and correct its older lines that the work made untrue. Search `docs/` for the names of files and commands you deleted or renamed.

Describe everything a person can see in its area file in `docs/specs/`, including small screens, messages and error states.

Follow `docs/IMPROVE.md` at the end of every stage (Plan, Design, Build, Test) and of every slice of a build, before its merge.

## Checking your work

Before you call a test done, break the code it covers on purpose and see the test fail. Four reviews in a row found tests that passed with the bug in place.

To look at the built app, set `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `DATABASE_URL` to the fake ones before `npm run build`, as the end-to-end tests do. Otherwise the build uses the live Supabase in `.env`.

Run `npm run check` before you finish. It runs Prettier and ESLint (TypeScript, React Hooks, accessibility, complexity 15), ruff format and ruff check (including C901, complexity 15), tsc, ty, gitleaks, and all tests with at least 80% unit test coverage, and fails if any fails. `npm run check:quick` skips the end-to-end tests. `npm run format` fixes the formatting. Don't weaken a rule to make a check pass: ask first.

Hooks: a lefthook pre-commit hook (`lefthook.yml`) formats the staged files, then runs lint, types and gitleaks. Two Claude Code hooks (`.claude/settings.json`) run `npm run check:quick` when you finish a turn, sending a failure back to you once, and block edits to `.env` files, which only the user edits.
