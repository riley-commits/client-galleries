import type { Metadata } from "next";
import { Suspense } from "react";
import { PortfolioManager } from "@/components/admin/PortfolioManager";
import * as ui from "@/components/admin/ui";
import { viewUrl } from "@/lib/r2";
import { requireOwner } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Portfolio" };

export default function PortfolioPage() {
  return (
    <>
      <h1 className={ui.pageTitle}>Portfolio</h1>
      <p className="mt-2 max-w-[60ch] text-silver">
        These photos appear on your public homepage, newest first. Add photos from any gallery with the
        star under each photo.
      </p>
      <Suspense fallback={<p className="mt-8 text-silver">Loading portfolio…</p>}>
        <Portfolio />
      </Suspense>
    </>
  );
}

async function Portfolio() {
  const { supabase } = await requireOwner();
  const [{ data, error }, { data: settings }] = await Promise.all([
    supabase
      .from("photos")
      .select("id, filename, key_thumb, width, height, galleries(title)")
      .eq("in_portfolio", true)
      .order("created_at", { ascending: false })
      .limit(500),
    supabase.from("studio_settings").select("portfolio_enabled").eq("id", 1).maybeSingle(),
  ]);
  if (error) throw new Error(error.message);

  const photos = await Promise.all(
    ((data ?? []) as unknown as {
      id: string;
      filename: string;
      key_thumb: string;
      galleries: { title: string } | null;
    }[]).map(async (p) => ({
      id: p.id,
      filename: p.filename,
      galleryTitle: p.galleries?.title ?? "",
      thumbUrl: await viewUrl(p.key_thumb),
    })),
  );

  return <PortfolioManager photos={photos} portfolioEnabled={settings?.portfolio_enabled ?? true} />;
}
