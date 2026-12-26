import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const isConfigured = Boolean(
  __SUPABASE_URL__ && __SUPABASE_PUBLISHABLE_KEY__,
);

// createClient throws on empty settings; App shows a message and never uses it.
export const supabase = isConfigured
  ? createClient(__SUPABASE_URL__, __SUPABASE_PUBLISHABLE_KEY__)
  : (undefined as unknown as SupabaseClient);
