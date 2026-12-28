import {
  isAuthApiError,
  isAuthRetryableFetchError,
} from "@supabase/supabase-js";
import { useState, type FormEvent } from "react";
import { PageTitle } from "../ui/PageTitle";
import { setRefused, wasRefused } from "./refusal";
import { supabase } from "./supabase";

const REFUSED = "Your sign-in was not accepted. Sign in again.";
const OTHER_ERROR = "Couldn't sign in. Try again.";

function messageFor(error: unknown): string {
  if (isAuthRetryableFetchError(error))
    return "Can't reach the sign-in service. Try again.";
  if (isAuthApiError(error) && error.code === "invalid_credentials")
    return "Wrong email or password.";
  return OTHER_ERROR;
}

export function SignIn() {
  const [errorMessage, setErrorMessage] = useState(wasRefused() ? REFUSED : "");
  const [sending, setSending] = useState(false);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setErrorMessage("");
    setRefused(false);
    setSending(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: String(form.get("email")),
        password: String(form.get("password")),
      });
      // On success the session changes and this screen goes away.
      if (!error) return;
      setErrorMessage(messageFor(error));
    } catch {
      setErrorMessage(OTHER_ERROR);
    }
    setSending(false);
  }

  return (
    <main className="sign-in">
      <PageTitle page="Sign in" />
      <form onSubmit={signIn}>
        <p className="product-name">Accountable</p>
        <h1>Sign in</h1>
        <label>
          Email
          <input type="email" name="email" autoComplete="email" required />
        </label>
        <label>
          Password
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            required
          />
        </label>
        {errorMessage && <p role="alert">{errorMessage}</p>}
        <button type="submit" disabled={sending}>
          Sign in
        </button>
      </form>
    </main>
  );
}
