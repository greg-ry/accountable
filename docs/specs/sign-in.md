# Sign-in and the user menu

## Sign-in

Everyone signs in with an email and password.

- Signed out, every page shows the sign-in screen, and the API refuses every request.
- There is no sign-up page. People are added in Supabase's dashboard.
- The app knows who you are from your sign-in, never from what a request says.

## User menu

A menu under your initials, in the top bar of every page, holds:

- The theme: light, dark or system. See `docs/specs/look-and-feel.md`.
- Sign out, which returns to the sign-in screen.

A person shows by the display name set in Supabase, or by their email if there is none. The initials come from the same.
