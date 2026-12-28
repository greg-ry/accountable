# Look and feel

The look follows `docs/BRAND.md`, which takes priority over any general design guidance. It is designed for a laptop or desktop screen. Every screen is sharp, modern and professional, and the dashboard is visually striking.

## Layout

The mockups in `docs/changes/mvp/mockups/` set the look: `dashboard`, `pipeline`, `deals` (every table), `deal` (every record page) and `form` (every dialog), each in light and dark. `mockup.css` there has the colors and sizes.

- The top bar has the product's name, a link to each section with the current one filled in Sea Green, the search box and the user menu, all on one line in a window 1024 pixels wide or more. In a narrower one, the search box and the user menu move to a second line, where the box takes the width that is left.
- Everything fits a window 1280 pixels wide without scrolling sideways.
- A record's page stops growing at 88rem (1,408 pixels), so that an entry's time stays near its text on a large screen. Tables and the other pages use the full width of a window up to 1,920 pixels, and stop growing there.
- Names and labels are in Instrument Sans. Numbers and money that stand by themselves are in JetBrains Mono, as in tables, figures, charts, cards and forms. Amounts within a sentence of the History, such as "Value from $45,000 to $47,000", are in the text font, as in the mockup. So are dates, except in a form's fields, and counts in words, such as "in 9 open deals".
- A box to tick has the panel's color and a border, in light and dark, so that it never looks turned off. Ticked, it is filled in Cerulean.
- The user menu and the search results use the page color, so that their edges show over black panels.

## Moving between pages

- A page opens at the top, also one that was open before. Back and Forward bring back the place where the page was scrolled, also when it has to load again first, unless the person scrolls, clicks or types meanwhile. A refresh forgets the places.
- The browser's tab has the page's name, such as "Contacts, Accountable", or the record's, such as "Priya Nair, Accountable". Until a record has loaded, or if it was gone when its page opened, it has the section's. An address that isn't a page has "Page not found, Accountable", and the sign-in screen "Sign in, Accountable".

## Dates and times

- A date is "Mar 3, 2026".
- A time shows by the person's own time zone. Today it is "Today, 10:42 AM", or "today, 10:42 AM" after other words, such as in "Last changed". On another day it is "Mar 3, 3:10 PM", with the year if that isn't the current one: "Dec 4, 2025, 8:00 AM". Timelines, histories and "Last changed" use this.
- A follow-up's date also leaves out the current year.
- "Today" and "days late" are as of when the page was last drawn. A refresh corrects them.
- A time never breaks before AM or PM.

## Stage colors

The same everywhere: New is Sea Green, Qualified is Marigold, Proposal is Coral, Negotiation is Cerulean, Won is the ink color and Lost is gray. A stage's name is always written beside its color, or on it, as in the headings of the pipeline. There Negotiation is a darker Cerulean, so that its text is easy to read. Raspberry is only for what is late or wrong, and for the button that confirms a delete.

These fills are too light for the 3:1 rule in light mode, so nothing depends on seeing them: every one has its stage and figures in text beside or on it. The line and bar charts do meet 3:1. They use the ink color, with a softer shade for the bars of earlier months.

## Theme

The app has a light mode and a dark mode. The user menu offers light, dark and system. Light is the default until someone chooses.

- System follows the device's own light or dark setting.
- Every section follows the mode, including the sign-in screen, charts, dialogs and messages.
- The choice is remembered in the browser, so it is still there after a refresh, after signing out and when the app restarts. Opening the app in dark mode never flashes light first.
- The data reset command does not change the choice, as it is not part of the data.
- Dark mode uses the dark surfaces and ink in `docs/BRAND.md`. Its text meets WCAG AA: 4.5:1 for normal text, and 3:1 for large text and for UI elements such as chart lines and icons.
