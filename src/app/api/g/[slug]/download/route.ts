import { NextResponse, type NextRequest } from "next/server";
import { readGalleryCookies } from "@/lib/gallery-cookies";
import { downloadUrl, r2Configured } from "@/lib/r2";
import { publicSupabase } from "@/lib/supabase/public";
import { baseName, isSlug, isUuid } from "@/lib/util";

type Item = { id: string; filename: string; object_key: string; is_original: boolean };

// Sends the client to a short-lived storage link that saves the photo as a file.
export async function GET(request: NextRequest, ctx: RouteContext<"/api/g/[slug]/download">) {
  const { slug } = await ctx.params;
  const photoId = request.nextUrl.searchParams.get("photo");
  if (!isSlug(slug) || !isUuid(photoId)) {
    return NextResponse.json({ error: "Unknown photo." }, { status: 404 });
  }
  if (!r2Configured) {
    return NextResponse.json({ error: "Downloads aren't available yet." }, { status: 503 });
  }

  const { accessKey } = await readGalleryCookies(slug);
  const { data, error } = await publicSupabase().rpc("gallery_download_items", {
    p_slug: slug,
    p_access_key: accessKey,
    p_photo_id: photoId,
  });
  const item = (data as Item[] | null)?.[0];
  if (error || !item) {
    return NextResponse.json({ error: "This photo can't be downloaded." }, { status: 404 });
  }

  const filename = item.is_original ? item.filename : `${baseName(item.filename)}.jpg`;
  return NextResponse.redirect(await downloadUrl(item.object_key, filename), 302);
}
