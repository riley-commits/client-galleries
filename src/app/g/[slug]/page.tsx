import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { GalleryView } from "@/components/gallery/GalleryView";
import { PasswordGate } from "@/components/gallery/PasswordGate";
import { readGalleryCookies } from "@/lib/gallery-cookies";
import { viewUrl } from "@/lib/r2";
import { publicSupabase } from "@/lib/supabase/public";
import type { Frame, Studio } from "@/lib/types";
import { formatDate, isSlug } from "@/lib/util";

// Client galleries are private links: keep them out of search engines.
export const metadata: Metadata = {
  title: "Gallery",
  robots: { index: false, follow: false },
};

type GalleryMeta = {
  id: string;
  title: string;
  slug: string;
  event_date: string | null;
  description: string | null;
  requires_password: boolean;
  cover: { key_web: string; key_thumb: string; width: number | null; height: number | null } | null;
};

type GalleryContent = {
  id: string;
  title: string;
  event_date: string | null;
  description: string | null;
  allow_downloads: boolean;
  allow_favorites: boolean;
  cover_photo_id: string | null;
  photos: {
    id: string;
    filename: string;
    key_thumb: string;
    key_web: string;
    width: number | null;
    height: number | null;
  }[];
};

export default function GalleryPage({ params }: PageProps<"/g/[slug]">) {
  return (
    <Suspense fallback={<div className="h-[100svh] bg-darkroom" />}>
      <Gallery params={params} />
    </Suspense>
  );
}

async function Gallery({ params }: { params: PageProps<"/g/[slug]">["params"] }) {
  const { slug } = await params;
  if (!isSlug(slug)) notFound();

  const supabase = publicSupabase();
  const { accessKey, visitorToken } = await readGalleryCookies(slug);

  const [metaResult, contentResult, studioResult] = await Promise.all([
    supabase.rpc("gallery_meta", { p_slug: slug }),
    supabase.rpc("gallery_content", { p_slug: slug, p_access_key: accessKey }),
    supabase.rpc("public_studio"),
  ]);
  if (metaResult.error) throw new Error(metaResult.error.message);
  const meta = metaResult.data as GalleryMeta | null;
  if (!meta) notFound();

  const studio = studioResult.data as Studio | null;
  const studioName = studio?.studio_name ?? "";
  const content = contentResult.data as GalleryContent | null;
  const date = formatDate(meta.event_date);

  if (!content) {
    const coverUrl = meta.cover ? await viewUrl(meta.cover.key_web) : null;
    return (
      <>
        <title>{meta.title}</title>
        <PasswordGate slug={slug} title={meta.title} date={date} studioName={studioName} coverUrl={coverUrl} />
      </>
    );
  }

  let visitor: { email: string; name: string | null; favorites: string[] } | null = null;
  if (visitorToken && content.allow_favorites) {
    const { data } = await supabase.rpc("gallery_visitor_state", { p_slug: slug, p_token: visitorToken });
    visitor = (data as typeof visitor) ?? null;
  }

  const frames: Frame[] = await Promise.all(
    content.photos.map(async (p) => ({
      id: p.id,
      filename: p.filename,
      width: p.width,
      height: p.height,
      thumbUrl: await viewUrl(p.key_thumb),
      webUrl: await viewUrl(p.key_web),
    })),
  );
  const cover = frames.find((f) => f.id === content.cover_photo_id) ?? frames[0] ?? null;

  return (
    <>
      <title>{content.title}</title>
      <GalleryView
        slug={slug}
        title={content.title}
        date={formatDate(content.event_date)}
        description={content.description}
        studioName={studioName}
        allowDownloads={content.allow_downloads}
        allowFavorites={content.allow_favorites}
        frames={frames}
        cover={cover}
        visitor={visitor}
      />
    </>
  );
}
