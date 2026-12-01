"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { browserSupabase } from "@/lib/supabase/browser";

type Photo = { id: string; filename: string; galleryTitle: string; thumbUrl: string };

export function PortfolioManager({ photos, portfolioEnabled }: { photos: Photo[]; portfolioEnabled: boolean }) {
  const router = useRouter();
  const [removed, setRemoved] = useState<Set<string>>(new Set());
  const visible = photos.filter((p) => !removed.has(p.id));

  async function remove(id: string) {
    const { error } = await browserSupabase().from("photos").update({ in_portfolio: false }).eq("id", id);
    if (!error) {
      setRemoved((s) => new Set(s).add(id));
      router.refresh();
    }
  }

  return (
    <div className="mt-8">
      {!portfolioEnabled ? (
        <p className="mb-6 border border-rule bg-paper px-5 py-4 text-sm">
          Your portfolio is hidden from the homepage. Turn it on in{" "}
          <Link href="/admin/settings" className="underline underline-offset-4">
            Settings
          </Link>
          .
        </p>
      ) : null}
      {visible.length === 0 ? (
        <div className="border-t border-rule pt-10">
          <p className="font-display text-2xl">Your portfolio is empty</p>
          <p className="mt-2 max-w-[56ch] text-silver">
            Open a gallery and click the star under a photo to show it on your homepage.
          </p>
        </div>
      ) : (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-x-3 gap-y-5">
          {visible.map((p) => (
            <li key={p.id}>
              <div className="aspect-[4/3] bg-paper">
                {p.thumbUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- signed R2 link
                  <img src={p.thumbUrl} alt={p.filename} loading="lazy" className="h-full w-full object-contain" />
                ) : null}
              </div>
              <p className="mt-1.5 truncate text-xs text-silver" title={`${p.galleryTitle}: ${p.filename}`}>
                {p.galleryTitle}
              </p>
              <button type="button" onClick={() => remove(p.id)} className="text-xs text-silver underline-offset-4 hover:text-ink hover:underline">
                Remove from portfolio
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
