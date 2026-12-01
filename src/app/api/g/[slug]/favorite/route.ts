import { NextResponse, type NextRequest } from "next/server";
import { readGalleryCookies } from "@/lib/gallery-cookies";
import { publicSupabase } from "@/lib/supabase/public";
import { isSlug, isUuid } from "@/lib/util";

export async function POST(request: NextRequest, ctx: RouteContext<"/api/g/[slug]/favorite">) {
  const { slug } = await ctx.params;
  if (!isSlug(slug)) return NextResponse.json({ error: "This gallery doesn't exist." }, { status: 404 });

  const body = await request.json().catch(() => null);
  if (!isUuid(body?.photoId)) return NextResponse.json({ error: "Unknown photo." }, { status: 400 });

  const { visitorToken } = await readGalleryCookies(slug);
  if (!visitorToken) return NextResponse.json({ needsVisitor: true }, { status: 401 });

  const { data, error } = await publicSupabase().rpc("gallery_toggle_favorite", {
    p_slug: slug,
    p_token: visitorToken,
    p_photo_id: body.photoId,
  });
  if (error) {
    if (error.message.includes("not available")) {
      return NextResponse.json({ needsVisitor: true }, { status: 401 });
    }
    return NextResponse.json({ error: "That favourite wasn't saved." }, { status: 400 });
  }
  return NextResponse.json({ favorited: Boolean(data) });
}
