import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createServerClient } from "@supabase/ssr";
import { SUPABASE_KEY, SUPABASE_URL, assertSupabaseEnv } from "@/lib/env";

/** Supabase client acting as the signed-in photographer (reads the session cookie). */
export async function serverSupabase() {
  // Read cookies first: it marks the page as request-time, so a missing setting
  // shows an error when the page is visited instead of failing the whole build.
  const cookieStore = await cookies();
  assertSupabaseEnv();
  return createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(toSet) {
        try {
          toSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Server Components can't set cookies; the proxy refreshes the session instead.
        }
      },
    },
  });
}

export type Owner = NonNullable<Awaited<ReturnType<typeof getOwner>>>;

/** Returns the studio owner's session, or null if the visitor isn't the signed-in owner. */
export async function getOwner() {
  const supabase = await serverSupabase();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return null;
  const { data: isOwner, error } = await supabase.rpc("am_i_owner");
  if (error || !isOwner) return null;
  return { supabase, userId, email: (data.claims.email as string | undefined) ?? null };
}

export async function requireOwner() {
  const owner = await getOwner();
  if (!owner) redirect("/admin/login");
  return owner;
}
