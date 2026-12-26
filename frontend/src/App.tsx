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

// Stays mounted across token refreshes, so the status is fetched once per sign-in.
function SignedIn({ user }: { user: User }) {
  const backendStatus = useBackendStatus();
  return (
    <>
      <header className="top-bar">
        <span className="product-name">Accountable</span>
        <UserMenu user={user} onSignOut={signOut} />
      </header>
      <main>
        <h1>Accountable</h1>
        <p>Backend: {backendStatus}</p>
      </main>
    </>
  );
}

function useBackendStatus(): string {
  const [status, setStatus] = useState("checking");

  useEffect(() => {
    apiFetch("/api/health")
      .then(async (response) => {
        if (!response.ok) return setStatus("unreachable");
        const body: { status: string } = await response.json();
        setStatus(body.status);
      })
      .catch(() => setStatus("unreachable"));
  }, []);

  return status;
}
