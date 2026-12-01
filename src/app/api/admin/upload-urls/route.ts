import { NextResponse, type NextRequest } from "next/server";
import { r2Configured, uploadUrl } from "@/lib/r2";
import { getOwner } from "@/lib/supabase/server";
import { ORIGINAL_TYPES, isUuid, photoKeys } from "@/lib/util";

// Hands the photographer's browser short-lived links to upload straight to R2,
// so large files never pass through Vercel (which caps request bodies at 4.5 MB).
export async function POST(request: NextRequest) {
  const owner = await getOwner();
  if (!owner) return NextResponse.json({ error: "Sign in again to upload." }, { status: 401 });
  if (!r2Configured) return NextResponse.json({ error: "Photo storage isn't connected yet." }, { status: 503 });

  const body = await request.json().catch(() => null);
  const galleryId = body?.galleryId;
  const photos = Array.isArray(body?.photos) ? body.photos.slice(0, 50) : [];
  if (!isUuid(galleryId) || photos.length === 0) {
    return NextResponse.json({ error: "Invalid upload request." }, { status: 400 });
  }

  const { data: gallery } = await owner.supabase.from("galleries").select("id").eq("id", galleryId).maybeSingle();
  if (!gallery) return NextResponse.json({ error: "That gallery doesn't exist." }, { status: 404 });

  const result = [];
  for (const photo of photos as { id?: unknown; originalType?: unknown }[]) {
    if (!isUuid(photo.id)) return NextResponse.json({ error: "Invalid photo id." }, { status: 400 });
    const originalType = typeof photo.originalType === "string" ? photo.originalType : null;
    const ext = originalType ? ORIGINAL_TYPES[originalType] ?? null : null;
    const keys = photoKeys(galleryId, photo.id, ext);
    result.push({
      id: photo.id,
      thumb: { key: keys.thumb, url: await uploadUrl(keys.thumb, "image/jpeg") },
      web: { key: keys.web, url: await uploadUrl(keys.web, "image/jpeg") },
      original:
        keys.original && originalType
          ? { key: keys.original, url: await uploadUrl(keys.original, originalType) }
          : null,
    });
  }
  return NextResponse.json({ photos: result });
}
