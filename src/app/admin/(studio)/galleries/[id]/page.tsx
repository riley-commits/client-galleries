import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { GalleryManager } from "@/components/admin/GalleryManager";
import { allPhotos } from "@/lib/admin-data";
import { r2Configured, viewUrl } from "@/lib/r2";
import { requireOwner } from "@/lib/supabase/server";
import type { AdminPhoto, AdminVisitor, GalleryRow } from "@/lib/types";
import { isUuid } from "@/lib/util";

export const metadata: Metadata = { title: "Gallery" };

export default function GalleryAdminPage({ params }: PageProps<"/admin/galleries/[id]">) {
  return (
    <Suspense fallback={<p className="text-silver">Loading gallery…</p>}>
      <Manager params={params} />
    </Suspense>
  );
}

type VisitorRow = {
  id: string;
  email: string;
  name: string | null;
  created_at: string;
  last_seen_at: string;
  favorites: { photo_id: string }[];
};

async function Manager({ params }: { params: PageProps<"/admin/galleries/[id]">["params"] }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { supabase } = await requireOwner();

  const { data: gallery, error } = await supabase.from("galleries").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!gallery) notFound();
  const g = gallery as GalleryRow;

  const [rows, visitorsResult] = await Promise.all([
    allPhotos(supabase, id),
    supabase
      .from("gallery_visitors")
      .select("id, email, name, created_at, last_seen_at, favorites(photo_id)")
      .eq("gallery_id", id)
      .order("last_seen_at", { ascending: false }),
  ]);

  const photos: AdminPhoto[] = await Promise.all(
    rows.map(async (p) => ({
      id: p.id,
      filename: p.filename,
      width: p.width,
      height: p.height,
      sizeBytes: Number(p.size_bytes),
      hasOriginal: Boolean(p.key_original),
      inPortfolio: p.in_portfolio,
      thumbUrl: await viewUrl(p.key_thumb),
    })),
  );

  const visitors: AdminVisitor[] = ((visitorsResult.data as VisitorRow[] | null) ?? []).map((v) => ({
    id: v.id,
    email: v.email,
    name: v.name,
    createdAt: v.created_at,
    lastSeenAt: v.last_seen_at,
    favoriteIds: v.favorites.map((f) => f.photo_id),
  }));

  return (
    <>
      <title>{`${g.title} | Studio admin`}</title>
      <GalleryManager
        gallery={{
          id: g.id,
          title: g.title,
          slug: g.slug,
          eventDate: g.event_date,
          description: g.description,
          status: g.status,
          coverPhotoId: g.cover_photo_id,
          hasPassword: Boolean(g.password_hash),
          allowDownloads: g.allow_downloads,
          allowFavorites: g.allow_favorites,
        }}
        photos={photos}
        visitors={visitors}
        uploadsEnabled={r2Configured}
      />
    </>
  );
}
