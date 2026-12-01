import "server-only";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_KEY, SUPABASE_URL, assertSupabaseEnv } from "@/lib/env";

/**
 * Anonymous client for the public site and client galleries.
 * Clients never get table access: everything goes through the gallery_* RPC functions,
 * which check the gallery is published and the password (access key) is right.
 */
export function publicSupabase() {
  assertSupabaseEnv();
  return createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
