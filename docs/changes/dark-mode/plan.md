# Plan: dark mode

Implements `intent.md`. The product behavior is in `docs/spec.md` ("Light and dark mode").

## Starting point

The repo is still the skeleton: `frontend/src/App.tsx` shows the backend status, and there is no CSS, app shell, dashboard, pipeline, chart or dialog yet. This plan describes the work against the structure those sections will have once built. If the sections do not exist when this change starts, Phase 1 is all that can be done, and the rest waits for them. Paths marked "new" do not exist today.

## Approach

- **Tokens.** Every color is a CSS custom property in one file. `:root` holds the light values, and `[data-theme="dark"]` on `<html>` overrides the same names. Components use only `var(--...)`, so they need no per-mode code. There are no new dependencies.
- **Charts.** SVG `fill` and `stroke` accept `var(--chart-1)`, so the chart library reads the same tokens. No second palette in JavaScript.
- **Remembering.** The choice is stored in localStorage under one key. A short inline script in `index.html` sets `data-theme` before the page paints, so dark never flashes light.
- **Toggle.** One button in the app shell, so it is on every page without being added page by page.

## Files that change

New:

- `frontend/src/theme/tokens.css`: all colors, both modes: surfaces, ink, the five brand colors with their text colors, stage and chart series colors, overdue and error states, focus ring, shadows.
- `frontend/src/theme/theme.ts`: read, validate and save the stored choice, and set `data-theme`. An unknown stored value counts as light.
- `frontend/src/theme/ThemeToggle.tsx`: the button, with an accessible name and `aria-pressed`.
- `frontend/src/theme/theme.test.ts`, `ThemeToggle.test.tsx`, `tokens.test.ts`: see Proof.
- `e2e/dark-mode.spec.ts`: see Proof.

Changed:

- `frontend/index.html`: the inline script that sets `data-theme` before paint.
- `frontend/src/main.tsx`: imports `tokens.css`.
- The app shell (new, with the sections): renders `ThemeToggle`.
- Every stylesheet or style in the dashboard, tables, pipeline board, record pages, forms, dialogs, toasts and messages: hard-coded colors replaced by tokens. The light values must equal today's, so light mode does not change.
- The chart components: series, grid, axis and tooltip colors from tokens.
- `docs/BRAND.md` and `.claude/skills/brand/SKILL.md` (a copy, kept in step): the dark-mode values for stage and chart colors and for text on the brand fills.
- `docs/spec.md`: already updated. Re-check it at the end.
- `docs/STATUS.md`: what was added.

Not touched: the backend, the database and the API.

## Order of work

**Phase 1: baseline and tokens (light mode only).**
1. Take light-mode screenshots of every screen before any change. They are the reference for "light looks exactly as today".
2. Create `tokens.css` with the light values copied from the existing styles. Move every hard-coded color to a token.
3. Light mode takes the brand colors from BRAND.md, which is the one accepted change to how it looks. Compare the light screenshots against the baseline and fix any difference. The app has no dark mode yet at this point, and nothing is visible to the user.

**Phase 2: dark values.**
4. Choose the dark values in `[data-theme="dark"]`: surfaces `#04232E` and black panels, ink Sea Mist `#CDD8DB`, Sea Green and Marigold lightened for text. Pick dark chart and stage colors, and pick dark-mode text for the Cerulean and Raspberry fills (white on them is below 4.5:1).
5. Write `tokens.test.ts` first, so the contrast rule is checked as the values are tuned. Record the chosen values in BRAND.md and the brand skill.

**Phase 3: switching and remembering.**
6. Write `theme.ts` and its tests, then the inline script in `index.html`.
7. Write `ThemeToggle` and its tests, and add it to the shell.

**Phase 4: every section by eye.**
8. In dark mode, go through the dashboard, organizations, contacts, deals, pipeline (including a card being dragged), record pages, forms, the delete dialog, validation messages, empty states and toasts. Fix anything that still uses a fixed color, in the token file and not in a component.
9. Check the browser console for errors in both modes.

**Phase 5: proof and docs.**
10. Write `e2e/dark-mode.spec.ts`.
11. Take the dashboard and pipeline screenshots in both modes and save them in `docs/changes/dark-mode/`.
12. Update STATUS.md, re-read spec.md, run `npm run check`.

## Risks

- **The sections may not exist yet.** See Starting point. Writing the tokens and the toggle first and the rest later means rework in every component, so build the sections to use tokens from the start.
- **Light mode drifts.** Moving colors into tokens can change a shade by accident. The Phase 1 screenshot comparison guards this. A light-mode pixel difference is a bug.
- **Brand pairs below AA.** White on Cerulean (about 4.0:1) and on Raspberry (about 3.6:1) fail 4.5:1 for normal text. Light mode must not change, so only the dark values can be fixed, and they need dark text or a lighter fill. The numbers were worked out by hand: `tokens.test.ts` will give the real ones.
- **Charts and libraries with their own colors.** The chart library, the table and the drag-and-drop layer may have built-in colors, such as default tooltips, grid lines and drag shadows. They need to be found and overridden through tokens, which is the likeliest source of "scattered overrides".
- **Flash of light.** If the inline script is late or blocked by a content security policy, dark users see light first. The e2e test checks the attribute before the app loads.
- **Contrast beyond text.** Chart lines, icons, the focus ring and disabled states need 3:1. Hover and selected states are easy to miss.
- **Colors back in scattered places.** Someone adds a hex value to a component later. `tokens.test.ts` fails on any color literal outside `tokens.css`.
- **Per-browser storage.** The choice is lost if the browser's storage is cleared, and it is not reset by `npm run seed`. This is deliberate, and it is in the spec.
- **Screenshots go stale.** They show the state at the time of the change. They are not tests.

## Proof

Unit tests (Vitest, in `frontend/src/theme/`):

- `theme.test.ts`
  - With nothing stored, the theme is light.
  - A stored `dark` gives dark, and a stored `light` gives light.
  - An unknown stored value gives light.
  - Saving writes the key and sets `data-theme` on `<html>`.
  - If storage throws (blocked in the browser), the theme still switches for the session and nothing crashes.
- `ThemeToggle.test.tsx`
  - It starts in the stored mode, with the right `aria-pressed` and accessible name.
  - Clicking it switches `data-theme` and the stored value, and a second click switches back.
- `tokens.test.ts`
  - Every dark-mode text and surface pair in the tokens is at least 4.5:1, and large text and UI pairs are at least 3:1.
  - The light-mode values keep the same ratios as today's pairs. This is a record, and it does not change them.
  - Both modes define exactly the same set of token names, so nothing is missing in dark.
  - No hex, `rgb()` or `hsl()` color appears in any file under `frontend/src` except `tokens.css`.

End-to-end tests (Playwright, `e2e/dark-mode.spec.ts`), with a fresh browser context for each test:

1. **Default is light.** A first visit has no `data-theme="dark"`, and the page background is `#F0F4F5`.
2. **The toggle switches the mode.** Clicking it makes the page background `#04232E` and the panels black, and clicking again returns to light.
3. **The choice survives a reload.** Switch to dark, reload, and the page is still dark. Switch back to light, reload, and it is light.
4. **No flash.** With dark stored, `data-theme` is `dark` on `<html>` before the app code runs (checked with an init script that watches the first paint).
5. **The toggle is on every page.** Visit the dashboard, organizations, contacts, deals and pipeline, and find the toggle on each. Open a record page, too.
6. **Dialogs, charts and messages follow the mode.** In dark mode, open the delete dialog and check that its background is not white. Check that the dashboard charts use the dark chart colors. Trigger a validation message and check its colors.
7. **No console errors** in either mode, on the dashboard and the pipeline.

Manual checks, because they need eyes:

- Light-mode screenshots match the Phase 1 baseline, except for the toggle.
- Dashboard and pipeline screenshots in both modes are saved in `docs/changes/dark-mode/`.
- Each screen has been looked at in dark mode, as listed in Phase 4.

Finish with `npm run check`, which must pass, including 80% unit test coverage.
