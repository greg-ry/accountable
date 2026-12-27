import type { User } from "@supabase/supabase-js";
import { QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { BrowserRouter, Navigate, NavLink, Route, Routes } from "react-router";
import { newQueryClient } from "./api/queries";
import { SignIn } from "./auth/SignIn";
import { signOut } from "./auth/signOut";
import { isConfigured } from "./auth/supabase";
import { useSession } from "./auth/useSession";
import { ContactPage } from "./contacts/ContactPage";
import { ContactsPage } from "./contacts/ContactsPage";
import { DealPage } from "./deals/DealPage";
import { DealsPage } from "./deals/DealsPage";
import { UserMenu } from "./menu/UserMenu";
import { OrganizationPage } from "./organizations/OrganizationPage";
import { OrganizationsPage } from "./organizations/OrganizationsPage";
import { sections } from "./sections";
import { watchSystemTheme } from "./theme/theme";
import { NotFoundPage } from "./ui/NotFoundPage";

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
  if (!session) return <SignIn />;
  // The key gives each person a cache of their own, so nobody sees another's data.
  return <SignedIn key={session.user.id} user={session.user} />;
}

function SignedIn({ user }: { user: User }) {
  const [queryClient] = useState(newQueryClient);
  return (
    <QueryClientProvider client={queryClient}>
      {/* Without transitions, so that a delete can leave a page before it goes on. */}
      <BrowserRouter useTransitions={false}>
        <header className="top-bar">
          <span className="product-name">Accountable</span>
          <nav>
            {sections.map(({ path, label }) => (
              <NavLink key={path} to={path}>
                {label}
              </NavLink>
            ))}
          </nav>
          <UserMenu user={user} onSignOut={signOut} />
        </header>
        <main>
          <Routes>
            <Route
              path="/"
              element={<Navigate to="/organizations" replace />}
            />
            <Route path="/organizations" element={<OrganizationsPage />} />
            <Route path="/organizations/:id" element={<OrganizationPage />} />
            <Route path="/contacts" element={<ContactsPage />} />
            <Route path="/contacts/:id" element={<ContactPage />} />
            <Route path="/deals" element={<DealsPage />} />
            <Route path="/deals/:id" element={<DealPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </main>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
