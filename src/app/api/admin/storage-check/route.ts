import { NextResponse, type NextRequest } from "next/server";
import { checkStorage } from "@/lib/r2";
import { getOwner } from "@/lib/supabase/server";

// Called by the uploader when a browser upload can't reach storage, to say which setting is wrong.
export async function GET(request: NextRequest) {
  const owner = await getOwner();
  if (!owner) return NextResponse.json({ message: "Sign in again to upload." }, { status: 401 });

  const result = await checkStorage();
  const message = result.ok
    ? `The R2 settings in Vercel work, so the browser upload is being blocked by the bucket's CORS policy. Its allowed origins must include ${request.nextUrl.origin} exactly, with no slash at the end.`
    : result.problem;
  return NextResponse.json({ ok: result.ok, message }, { headers: { "Cache-Control": "no-store" } });
}
