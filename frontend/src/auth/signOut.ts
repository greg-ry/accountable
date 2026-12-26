import { supabase } from "./supabase";

export async function signOut(): Promise<void> {
  // "local" drops the stored session even when Supabase can't be reached,
  // so the error it returns then needs no handling.
  await supabase.auth.signOut({ scope: "local" });
}
