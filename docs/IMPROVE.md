# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught.
2. A mistake has happened twice if it is already in the log below. Add each mistake from step 1 to the log, one line each. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead.
3. Remove anything out of date.
4. Improve this file, so that the next round makes a better change. Keep this as the last step.

## Log

One line per mistake: the change, then what went wrong.

- dark-mode: a plan step that records how things look before the change (screenshots) was skipped, so "light mode unchanged" can't be shown.
- dark-mode: a test was named for what it should prove ("before the app code runs") but checked something weaker. It passed with the bug in place.
- dark-mode: `docs/STATUS.md` was not updated until the review pointed it out, though AGENTS.md says to.
- dark-mode: the plan relied on sections (dashboard, pipeline) that were not built yet, so the proof screenshots could not be taken.
