# Look and feel

The look follows `docs/BRAND.md`, which takes priority over any general design guidance. It is designed for a laptop or desktop screen. Every screen is sharp, modern and professional, and the dashboard is visually striking.

## Light and dark mode

The app has a light mode and a dark mode. Light mode is the default.

- A toggle in the app shell, on every page, switches between the two. Every section follows the mode, including charts, dialogs and messages.
- The choice is remembered in the browser, so it is still there after a refresh and when the app restarts. Opening the app in dark mode never flashes light first.
- The data reset command does not change the choice, as it is not part of the data.
- Dark mode uses the dark surfaces and ink in `docs/BRAND.md`. Its text meets WCAG AA: 4.5:1 for normal text, and 3:1 for large text and for UI elements such as chart lines and icons.
- The app does not follow the computer's own dark mode setting. The toggle is the only way to change the mode.
