import "server-only";
import { cookies } from "next/headers";
import { isUuid } from "@/lib/util";

// One cookie per gallery: the access key proves the client entered the password,
// the visitor token links their favourites to the email they gave.
export const accessCookieName = (slug: string) => `ga_${slug}`;
export const visitorCookieName = (slug: string) => `gv_${slug}`;

export const galleryCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: 60 * 60 * 24 * 180,
};

export async function readGalleryCookies(slug: string) {
  const store = await cookies();
  const access = store.get(accessCookieName(slug))?.value;
  const visitor = store.get(visitorCookieName(slug))?.value;
  return {
    accessKey: isUuid(access) ? access : null,
    visitorToken: isUuid(visitor) ? visitor : null,
  };
}
