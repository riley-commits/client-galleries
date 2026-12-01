import { NextResponse, type NextRequest } from "next/server";
import { deletePrefix, r2Configured } from "@/lib/r2";
import { getOwner } from "@/lib/supabase/server";
import { isUuid } from "@/lib/util";

export async function POST(request: NextRequest) {
  const owner = await getOwner();
  if (!owner) return NextResponse.json({ error: "Sign in again to delete galleries." }, { status: 401 });

  const body = await request.json().catch(() => null);
  if (!isUuid(body?.id)) return NextResponse.json({ error: "Unknown gallery." }, { status: 400 });

  const { data, error } = await owner.supabase.from("galleries").delete().eq("id", body.id).select("id");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data?.length) return NextResponse.json({ error: "That gallery doesn't exist." }, { status: 404 });

  // Photos, favourites and visitors are removed by the database cascade; clear the files too.
  if (r2Configured) await deletePrefix(`g/${body.id}/`).catch(() => undefined);
  return NextResponse.json({ deleted: true });
}
