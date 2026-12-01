import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { PortfolioHome } from "@/components/PortfolioHome";
import { viewUrl } from "@/lib/r2";
import { publicSupabase } from "@/lib/supabase/public";
import type { Frame, Studio } from "@/lib/types";

export default function Home() {
  return (
    <Suspense fallback={<div className="min-h-[100svh]" />}>
      <Portfolio />
    </Suspense>
  );
}

type PortfolioPhoto = {
  id: string;
  filename: string;
  key_thumb: string;
  key_web: string;
  width: number | null;
  height: number | null;
};

async function Portfolio() {
  await connection();
  const supabase = publicSupabase();
  const [studioResult, photosResult] = await Promise.all([
    supabase.rpc("public_studio"),
    supabase.rpc("public_portfolio"),
  ]);
  if (studioResult.error) throw new Error(studioResult.error.message);
  const studio = studioResult.data as Studio;

  if (!studio.has_owner) return <FirstRun />;

  const photos = (photosResult.data as PortfolioPhoto[] | null) ?? [];
  const frames: Frame[] = await Promise.all(
    photos.map(async (p) => ({
      id: p.id,
      filename: p.filename,
      width: p.width,
      height: p.height,
      thumbUrl: await viewUrl(p.key_thumb),
      webUrl: await viewUrl(p.key_web),
    })),
  );
  return <PortfolioHome studio={studio} frames={frames} />;
}

function FirstRun() {
  return (
    <main className="flex min-h-[100svh] flex-col justify-end px-5 pb-16 sm:px-10 sm:pb-24">
      <h1 className="max-w-[14ch] font-display text-[clamp(2.75rem,7.5vw,6rem)] leading-[0.92] tracking-[-0.025em]">
        Your gallery site is ready
      </h1>
      <p className="mt-5 max-w-[48ch] text-lg text-silver">
        Create your photographer account to start uploading. The first account created becomes the
        owner, and sign-ups close after that.
      </p>
      <Link href="/admin/setup" className="mt-8 self-start bg-ink px-5 py-3 text-sm text-white">
        Set up your studio
      </Link>
    </main>
  );
}
