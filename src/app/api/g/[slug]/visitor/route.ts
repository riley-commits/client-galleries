import { NextResponse, type NextRequest } from "next/server";
import { galleryCookieOptions, readGalleryCookies, visitorCookieName } from "@/lib/gallery-cookies";
import { publicSupabase } from "@/lib/supabase/public";
import { isSlug, isUuid } from "@/lib/util";

// A client gives their email the first time they favourite a photo.
export async function POST(request: NextRequest, ctx: RouteContext<"/api/g/[slug]/visitor">) {
  const { slug } = await ctx.params;
  if (!isSlug(slug)) return NextResponse.json({ error: "This gallery doesn't exist." }, { status: 404 });

  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().slice(0, 254) : "";
  const name = typeof body?.name === "string" ? body.name.trim().slice(0, 120) : "";
  if (!email) return NextResponse.json({ error: "Enter your email address." }, { status: 400 });

  const supabase = publicSupabase();
  const { accessKey } = await readGalleryCookies(slug);
  const { data: token, error } = await supabase.rpc("gallery_register_visitor", {
    p_slug: slug,
    p_access_key: accessKey,
    p_email: email,
    p_name: name,
  });
  if (error) {
    const invalid = error.message.includes("valid email");
    return NextResponse.json(
      { error: invalid ? "Enter a valid email address." : "Your email couldn't be saved. Try again." },
      { status: invalid ? 400 : 500 },
    );
  }
  if (!isUuid(token)) {
    return NextResponse.json({ error: "Favourites are turned off for this gallery." }, { status: 403 });
  }

  const { data: state } = await supabase.rpc("gallery_visitor_state", { p_slug: slug, p_token: token });
  const response = NextResponse.json({ favorites: (state as { favorites?: string[] } | null)?.favorites ?? [] });
  response.cookies.set(visitorCookieName(slug), token, galleryCookieOptions);
  return response;
}
