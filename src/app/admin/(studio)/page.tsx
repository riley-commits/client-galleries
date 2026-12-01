import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { Lock } from "lucide-react";
import { NewGalleryForm } from "@/components/admin/NewGalleryForm";
import { CopyLinkButton } from "@/components/admin/CopyLinkButton";
import * as ui from "@/components/admin/ui";
import { viewUrl } from "@/lib/r2";
import { requireOwner } from "@/lib/supabase/server";
import { formatBytes, formatDate } from "@/lib/util";

export const metadata: Metadata = { title: "Galleries" };

// Cloudflare R2's free tier includes 10 GB of storage a month.
const FREE_STORAGE_BYTES = 10 * 1024 * 1024 * 1024;

type Row = {
  id: string;
  title: string;
  slug: string;
  status: "draft" | "published";
  event_date: string | null;
  created_at: string;
  photo_count: number;
  total_bytes: number;
  cover_key: string | null;
  has_password: boolean;
};

export default function GalleriesPage() {
  return (
    <Suspense fallback={<p className="text-silver">Loading galleries…</p>}>
      <Galleries />
    </Suspense>
  );
}

async function Galleries() {
  const { supabase } = await requireOwner();
  const { data, error } = await supabase.rpc("admin_gallery_list");
  if (error) throw new Error(error.message);
  const rows = (data as Row[]) ?? [];
  const covers = await Promise.all(rows.map((r) => (r.cover_key ? viewUrl(r.cover_key) : "")));
  const used = rows.reduce((sum, r) => sum + Number(r.total_bytes), 0);
  const share = Math.min(1, used / FREE_STORAGE_BYTES);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <h1 className={ui.pageTitle}>Galleries</h1>
        <div className="w-full max-w-xs text-sm sm:w-64">
          <p className="text-silver">
            {formatBytes(used)} of 10 GB free storage used
          </p>
          <div className="mt-2 h-1 bg-paper" aria-hidden>
            <div className={`h-1 ${share > 0.85 ? "bg-marker" : "bg-ink"}`} style={{ width: `${share * 100}%` }} />
          </div>
        </div>
      </div>

      <div className="mt-8">
        <NewGalleryForm />
      </div>

      {rows.length === 0 ? (
        <div className="mt-12 border-t border-rule pt-12">
          <p className="font-display text-3xl">No galleries yet</p>
          <p className="mt-2 max-w-[52ch] text-silver">
            Create a gallery for each shoot, upload the photos, then publish it and send your client the link.
          </p>
        </div>
      ) : (
        <ul className="mt-10 border-t border-rule">
          {rows.map((row, i) => (
            <li key={row.id} className="flex items-center gap-4 border-b border-rule py-4 sm:gap-6">
              <Link href={`/admin/galleries/${row.id}`} className="block h-16 w-24 shrink-0 bg-paper sm:h-20 sm:w-28">
                {covers[i] ? (
                  // eslint-disable-next-line @next/next/no-img-element -- signed R2 link
                  <img src={covers[i]} alt="" className="h-full w-full object-cover" loading="lazy" />
                ) : null}
              </Link>
              <div className="min-w-0 flex-1">
                <Link
                  href={`/admin/galleries/${row.id}`}
                  className="block truncate font-display text-2xl leading-tight hover:underline"
                >
                  {row.title}
                </Link>
                <p className="mt-1 flex items-center gap-1.5 truncate text-sm text-silver">
                  {row.has_password ? <Lock className="size-3.5 shrink-0" aria-label="Password protected" /> : null}
                  /g/{row.slug}
                </p>
              </div>
              <div className="hidden w-32 text-sm text-silver md:block">{formatDate(row.event_date)}</div>
              <div className="hidden w-28 text-right text-sm tabular-nums text-silver sm:block">
                {row.photo_count} {Number(row.photo_count) === 1 ? "photo" : "photos"}
              </div>
              <div className="w-24 text-right text-sm">
                {row.status === "published" ? (
                  <span>Published</span>
                ) : (
                  <span className="text-silver">Draft</span>
                )}
              </div>
              <div className="hidden w-24 text-right lg:block">
                {row.status === "published" ? <CopyLinkButton slug={row.slug} /> : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
