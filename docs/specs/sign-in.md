# Sign-in and the user menu

## Sign-in

Everyone signs in with an email and password.

- Signed out, every page shows the sign-in screen, with the product's name, and the API refuses every request.
- After signing in you stay signed in, including after a refresh, until you sign out or the API refuses your sign-in.
- An ordinary expiry, about every hour, renews itself without a sign, and an open form stays as it is.
- If the sign-in ends while someone works, the sign-in screen takes the place of the page, and text that wasn't saved is lost, also in an open form. That happens at once after signing out in another tab of the same browser. If Supabase ended the sign-in, it happens when the API next refuses a request, or when the sign-in can't be renewed, up to an hour later. With no connection, nobody is signed out.
- The sign-in screen says why a sign-in didn't work, above its button:
  - "Wrong email or password."
  - "Can't reach the sign-in service. Try again."
  - "Your sign-in was not accepted. Sign in again.", when the API refused it, also in the middle of work.
  - "Couldn't sign in. Try again.", for anything else.
- If the app was built without its Supabase settings, it says instead "Sign-in is not set up. Add SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY, then build the app again."
- There is no sign-up page. People are added in Supabase's dashboard.
- The app knows who you are from your sign-in, never from what a request says.

## User menu

A menu under your initials, in the top bar of every page. A screen reader calls its button "User menu for Ada Example, AE", and it can be opened by voice with the initials. It holds:

- The person's name, and their email if it differs.
- The theme: light, dark or system. See `docs/specs/look-and-feel.md`.
- Sign out, which returns to the sign-in screen. It signs out this browser only, and works even when Supabase can't be reached.

The menu closes with Escape, a click outside it, Tab past its last item, or Shift+Tab back from its button.

A person shows by the display name set in Supabase, or by their email if there is none. The initials come from the same.

## After signing in

A link opened signed out leads to its page after signing in. The home address is the dashboard.
