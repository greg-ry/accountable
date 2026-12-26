import type { User } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { apiFetch } from "./auth/apiFetch";
import { SignIn } from "./auth/SignIn";
import { signOut } from "./auth/signOut";
import { isConfigured } from "./auth/supabase";
import { useSession } from "./auth/useSession";
import { UserMenu } from "./menu/UserMenu";
import { watchSystemTheme } from "./theme/theme";

export function App() {
  // Here, so that the sign-in screen follows the device too.
  useEffect(() => watchSystemTheme(), []);

  if (!isConfigured)
    return (
      <main>
        <p role="alert">
          Sign-in is not set up. Add SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY,
          then build the app again.
        </p>
      </main>
    );
  return <SessionGate />;
}

function SessionGate() {
  const session = useSession();
  if (session === undefined) return null;
  return session ? <SignedIn user={session.user} /> : <SignIn />;
}

// Stays mounted across token refreshes, so the connection is checked once per sign-in.
function SignedIn({ user }: { user: User }) {
  const connection = useConnection();
  return (
    <>
      <header className="top-bar">
        <span className="product-name">Accountable</span>
        <UserMenu user={user} onSignOut={signOut} />
      </header>
      <main>
        <h1>Home</h1>
        <p>{connection}</p>
      </main>
    </>
  );
}

const CANT_CONNECT = "Can't reach Accountable. Reload the page to try again.";

function useConnection(): string {
  const [status, setStatus] = useState("Connecting…");

  useEffect(() => {
    apiFetch("/api/health")
      .then((response) => setStatus(response.ok ? "Connected" : CANT_CONNECT))
      .catch(() => setStatus(CANT_CONNECT));
  }, []);

  return status;
}
