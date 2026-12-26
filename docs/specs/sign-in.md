# Sign-in and the user menu

## Sign-in

Everyone signs in with an email and password.

- Signed out, every page shows the sign-in screen, with the product's name, and the API refuses every request.
- If the app was built without its Supabase settings, it says that sign-in is not set up instead.
- There is no sign-up page. People are added in Supabase's dashboard.
- The app knows who you are from your sign-in, never from what a request says.

## User menu

A menu under your initials, in the top bar of every page, holds:

- The person's name, and their email if it differs.
- The theme: light, dark or system. See `docs/specs/look-and-feel.md`.
- Sign out, which returns to the sign-in screen. It signs out this browser only, and works even when Supabase can't be reached.

A person shows by the display name set in Supabase, or by their email if there is none. The initials come from the same.
