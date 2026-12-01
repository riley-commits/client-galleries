import { NextResponse, type NextRequest } from "next/server";
import { accessCookieName, galleryCookieOptions } from "@/lib/gallery-cookies";
import { publicSupabase } from "@/lib/supabase/public";
import { isSlug, isUuid } from "@/lib/util";

export async function POST(request: NextRequest, ctx: RouteContext<"/api/g/[slug]/unlock">) {
  const { slug } = await ctx.params;
  if (!isSlug(slug)) return NextResponse.json({ error: "This gallery doesn't exist." }, { status: 404 });

  const body = await request.json().catch(() => null);
  const password = typeof body?.password === "string" ? body.password.slice(0, 200) : "";

  const { data, error } = await publicSupabase().rpc("gallery_unlock", {
    p_slug: slug,
    p_password: password,
  });
  if (error) {
    return NextResponse.json(
      { error: "The password couldn't be checked right now. Try again in a moment." },
      { status: 500 },
    );
  }
  if (!isUuid(data)) {
    return NextResponse.json({ error: "That password doesn't match this gallery." }, { status: 401 });
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(accessCookieName(slug), data, galleryCookieOptions);
  return response;
}
