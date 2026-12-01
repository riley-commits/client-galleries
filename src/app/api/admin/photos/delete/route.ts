import { NextResponse, type NextRequest } from "next/server";
import { deleteKeys, r2Configured } from "@/lib/r2";
import { getOwner } from "@/lib/supabase/server";
import { isUuid } from "@/lib/util";

export async function POST(request: NextRequest) {
  const owner = await getOwner();
  if (!owner) return NextResponse.json({ error: "Sign in again to delete photos." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const ids: string[] = Array.isArray(body?.ids) ? body.ids.filter(isUuid).slice(0, 1000) : [];
  if (ids.length === 0) return NextResponse.json({ error: "No photos to delete." }, { status: 400 });

  const { data: photos, error } = await owner.supabase
    .from("photos")
    .select("id, key_thumb, key_web, key_original")
    .in("id", ids);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!photos?.length) return NextResponse.json({ deleted: 0 });

  // Remove the database rows first so clients stop seeing the photos, then clear storage.
  const { error: deleteError } = await owner.supabase.from("photos").delete().in("id", photos.map((p) => p.id));
  if (deleteError) return NextResponse.json({ error: deleteError.message }, { status: 500 });

  if (r2Configured) {
    await deleteKeys(photos.flatMap((p) => [p.key_thumb, p.key_web, p.key_original ?? ""])).catch(() => undefined);
  }
  return NextResponse.json({ deleted: photos.length });
}
