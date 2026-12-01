import { NextResponse, type NextRequest } from "next/server";
import { readGalleryCookies } from "@/lib/gallery-cookies";
import { fetchUrl, r2Configured } from "@/lib/r2";
import { publicSupabase } from "@/lib/supabase/public";
import { baseName, isSlug } from "@/lib/util";

type Item = { id: string; filename: string; object_key: string; is_original: boolean };

// Lists every photo with a short-lived link; the browser zips them itself (no server time limits).
export async function GET(_request: NextRequest, ctx: RouteContext<"/api/g/[slug]/download-all">) {
  const { slug } = await ctx.params;
  if (!isSlug(slug)) return NextResponse.json({ error: "This gallery doesn't exist." }, { status: 404 });
  if (!r2Configured) {
    return NextResponse.json({ error: "Downloads aren't available yet." }, { status: 503 });
  }

  const { accessKey } = await readGalleryCookies(slug);
  const { data, error } = await publicSupabase().rpc("gallery_download_items", {
    p_slug: slug,
    p_access_key: accessKey,
    p_photo_id: null,
  });
  const items = (data as Item[] | null) ?? [];
  if (error || items.length === 0) {
    return NextResponse.json({ error: "This gallery can't be downloaded." }, { status: 404 });
  }

  const seen = new Map<string, number>();
  const files = await Promise.all(
    items.map(async (item) => {
      const wanted = item.is_original ? item.filename : `${baseName(item.filename)}.jpg`;
      const count = seen.get(wanted.toLowerCase()) ?? 0;
      seen.set(wanted.toLowerCase(), count + 1);
      const stem = baseName(wanted);
      const name = count === 0 ? wanted : `${stem} (${count + 1})${wanted.slice(stem.length)}`;
      return { name, url: await fetchUrl(item.object_key) };
    }),
  );

  return NextResponse.json({ files }, { headers: { "Cache-Control": "no-store" } });
}
