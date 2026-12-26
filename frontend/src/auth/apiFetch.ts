import { setRefused } from "./refusal";
import { signOut } from "./signOut";
import { supabase } from "./supabase";

export async function apiFetch(path: string): Promise<Response> {
  const { data, error } = await supabase.auth.getSession();
  // Asking without a token would get a 401 and sign out someone who is only offline.
  if (error) throw error;

  const token = data.session?.access_token;
  const response = await fetch(path, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (response.status === 401) {
    setRefused(true);
    await signOut();
  }
  return response;
}
