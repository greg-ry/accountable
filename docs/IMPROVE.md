# Improve the harness

Run this at the end of every stage and every slice of a build, after the review fixes and before the merge. If nothing went wrong, change nothing.

1. Look at what went wrong since the last time this ran: the review's findings, what the person corrected and what the checks caught.
2. A mistake has happened twice if it is already in the log below, or if two reviews of this change found it. Add each mistake from step 1 to the log, one line each. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead.
3. Remove anything out of date, here and in the other docs. Check that the files and commands they name still exist.
4. Improve this file, so that the next round makes a better change. Keep this as the last step.

## Log

One line per mistake: the change, then what went wrong.

- dark-mode: a plan step that records how things look before the change (screenshots) was skipped, so "light mode unchanged" can't be shown.
- dark-mode: a test was named for what it should prove ("before the app code runs") but checked something weaker. It passed with the bug in place.
- dark-mode: `docs/STATUS.md` was not updated until the review pointed it out, though AGENTS.md says to.
- dark-mode: the plan relied on sections (dashboard, pipeline) that were not built yet, so the proof screenshots could not be taken.
- multi-user: two reviews in a row found screens and messages that the spec didn't describe (now in AGENTS.md).
- multi-user: `docs/STATUS.md` still described a file the change had deleted (second time, now in AGENTS.md).
- multi-user: the Stop hook failed because the shell had moved to another folder (fixed in the hook).
- multi-user: a setup command failed, the script carried on in the real repo, and its cleanup deleted a folder nobody had looked at. Use a new folder from `mktemp -d`, and stop the script when a step fails.
- mvp, Plan: several planned tests would have passed with the bug in place (second time, now in `docs/REVIEW.md`).
- mvp, Plan: a race between two people saving at once, which SQLite hides and Postgres shows. The plan now locks the row and runs the backend tests on Postgres too.
- mvp, Plan: tasks used names that a later task makes, or didn't say which parts of the plan to read, though each builder sees only its own task.
- mvp, foundation: tests that passed with the bug in place, now in the build too: a stub kinder than a real browser, and a request without the header a browser sends (now in `AGENTS.md`, for whoever writes the test).
- mvp, foundation: a page kept its open form when the address changed to another record, so it could save to the wrong one. Give a record's page a `key` with its id.
- mvp, foundation: `docs/STATUS.md` had stale lines in two reviews, though AGENTS.md covers it.
- mvp, foundation: port 5173 was taken by another project, so ui-check couldn't start the app. Serve the built app with the fake Supabase on spare ports and give ui-check the address.
- mvp, contacts and deals: a stage chosen by mistake and changed back lost the close date and the chance of closing. The tests changed the stage once only (now in `docs/REVIEW.md`: changing a choice back).
- mvp, contacts and deals: a guard with two conditions had a test for one of them only.
- mvp, contacts and deals: text wrapped badly in tables and panels, in two browser checks in a row: too long for its cell, then wrapped with room to spare (now in `docs/REVIEW.md`).
- mvp, activities: `npm run build` by hand reads `.env`, so a browser check sent one made-up sign-in to the live Supabase (now in `AGENTS.md`).
- mvp, activities: the edit form sent a value it had loaded earlier and nobody had touched, which undid a change saved a moment before. Its test waited for the reload, so it passed with the bug in place (now in `docs/REVIEW.md`).
- mvp, activities: date fields had no limits, so a mistyped year was saved or failed with a message that didn't help.
- mvp, pipeline and dashboard: a message for a failed save was lost when the person left the page, and out of view when they had scrolled (now in `docs/REVIEW.md`).
- mvp, pipeline and dashboard: the keyboard lost its place when an item moved or left a list, in both parts of the slice (now in `docs/REVIEW.md`).
- mvp, pipeline and dashboard: tests checked the color tokens, not the colors the charts and headings use, so a wrong color would have passed.
- mvp, pipeline and dashboard: a review reported a bug that a setting in our own code already prevented. The builder tried to see it fail first, and found out.
- mvp, pipeline and dashboard: two moves at once locked the same rows in different orders, as the plan had asked. Tests on Postgres with two people at once caught it.
- mvp, search: a deal's value typed as "45,000" was saved as $45 where a comma marks the decimals. Four reviews and all tests missed it, as they typed digits only and ran in US English. A walk by hand found it (now in `docs/REVIEW.md`).
- mvp, search: a link in an open form was dropped without a word when a teammate deleted the record. The spec had the right message, and no test for this case.
- mvp, search: a test for one layer lying over another could not fail, as the browser's `elementFromPoint` skips what lets clicks through.
- mvp, search: each section was right on its own, and the walk through the whole app still found five defects between sections. Keep that walk as the last step of a change with more than one slice.
- mvp, final review: no table had row-level security, so one switch in Supabase was all that protected customer data. Four slice reviews missed it, though the plan named the risk. A test now reads every table from Postgres's catalog, so a new table without it fails.
- mvp, final review: the Postgres tests connected as a superuser, whom Postgres lets past its access rules, so they couldn't have shown a fault in them. They now use an ordinary role.
- mvp, final review: a page left open could undo a teammate's work from hours before. The same kind of mistake as the edit form in the activities slice, but the rule in `docs/REVIEW.md` covered only changes on the same page (now widened).
- mvp, final review: two tests expected a dialog to be gone at once, and failed only on a busy computer. Wait for whatever closes after a save.
- mvp, final review: a test measured the scrollbar, which macOS gives no width without a mouse, so it failed once the mouse was unplugged. A test sets what it needs from the computer itself.
