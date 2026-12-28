# Review

- Flag any code that behaves in a way the spec doesn't describe. The spec is `docs/spec.md` and the area files it indexes in `docs/specs/`: read the files for the areas the change touches.
- Flag a change in behaviour that leaves its area file, or the summary in `docs/spec.md`, out of date.
- Check the change against `docs/STANDARDS.md`.
- Flag any test that would still pass with the bug it is named for in place, and say what it should check.
- In a form where one choice changes other fields, follow the choice there and back before saving. Flag anything the person had entered that is lost.
- For a change to a table or panel, flag missing proof in a real browser, at 1280 and 1920 pixels, that ordinary text stays on one line when there is room, and that very long text doesn't make the page scroll sideways.
- For a form that edits something the page can also change directly, such as a checkbox, check what is saved when the form is sent before the page has reloaded, and when that reload fails.
- For anything saved in the background, check that a person who has scrolled away, or left the page and come back, still learns that it failed, and what it was.
- When a control or an item in focus can move or go away, check where the keyboard goes, also when two go at once or the save is refused.
- For a field that takes a number, a date or an amount, check what is saved for each way a person could type it, and in a browser set to a region with a decimal comma. The app refuses what it can't be sure of and never guesses.
- For a page that edits a record, check what is saved when it was left open while a teammate changed the same record, and the person comes back and edits at once.
