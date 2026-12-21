# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with one toggle in the app shell (sidebar or header), so it is on every page, across every section.

## Constraints

- Light mode stays the default, and the app remembers the choice in the browser (localStorage), with no backend change. The page must not flash light before dark loads.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Dark mode meets WCAG AA: 4.5:1 for normal text, 3:1 for large text and UI elements such as chart lines and icons. spec.md has no contrast rules, so this is the standard. Dark surfaces and ink follow docs/BRAND.md, with Sea Green and Marigold lightened for text.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Docs to update

When done, spec.md changes: "light mode only" in Look and feel and "Dark mode" under Not included are removed.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
