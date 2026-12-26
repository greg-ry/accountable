import { afterEach, expect, it, vi } from "vitest";
import { signOut } from "./signOut";
import { supabase } from "./supabase";

// The real client, so this holds for the installed library and not a mock of it.
afterEach(() => vi.unstubAllGlobals());

it("signs this browser out when Supabase can't be reached", async () => {
  vi.stubGlobal("fetch", async () => {
    throw new TypeError("Failed to fetch");
  });
  localStorage.setItem(
    "sb-supabase-auth-token",
    JSON.stringify({
      access_token: "abc",
      refresh_token: "def",
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      token_type: "bearer",
      user: { id: "1" },
    }),
  );
  expect((await supabase.auth.getSession()).data.session).not.toBeNull();

  await signOut();

  expect((await supabase.auth.getSession()).data.session).toBeNull();
});
