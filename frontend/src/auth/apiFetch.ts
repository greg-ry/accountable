import { setRefused } from "./refusal";
import { signOut } from "./signOut";
import { supabase } from "./supabase";

export async function apiFetch(
  path: string,
  init?: RequestInit,
): Promise<Response> {
  const { data, error } = await supabase.auth.getSession();
  // Asking without a token would get a 401 and sign out someone who is only offline.
  if (error) throw error;

  const token = data.session?.access_token;
  const headers = new Headers(init?.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const response = await fetch(path, { ...init, headers });
  if (response.status === 401) {
    setRefused(true);
    await signOut();
  }
  return response;
}
