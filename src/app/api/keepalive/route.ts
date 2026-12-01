import { NextResponse, connection } from "next/server";
import { publicSupabase } from "@/lib/supabase/public";

// Vercel calls this once a day (see vercel.json). Free Supabase projects pause after a week
// without activity, which would take client galleries offline; a daily query prevents that.
export async function GET() {
  await connection();
  const { error } = await publicSupabase().rpc("public_studio");
  return NextResponse.json({ ok: !error }, { status: error ? 500 : 200 });
}
