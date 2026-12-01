"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, Heart } from "lucide-react";
import { Frames } from "@/components/Frames";
import { Lightbox } from "@/components/Lightbox";
import { VisitorDialog } from "@/components/gallery/VisitorDialog";
import { saveGalleryZip } from "@/lib/client/zip";
import type { Frame } from "@/lib/types";

type Props = {
  slug: string;
  title: string;
  date: string;
  description: string | null;
  studioName: string;
  allowDownloads: boolean;
  allowFavorites: boolean;
  frames: Frame[];
  cover: Frame | null;
  visitor: { email: string; name: string | null; favorites: string[] } | null;
};

type ZipState = { phase: "idle" } | { phase: "working"; done: number; total: number };

export function GalleryView(props: Props) {
  const { slug, title, date, description, studioName, allowDownloads, allowFavorites, frames, cover } =
    props;
  const [favorites, setFavorites] = useState(() => new Set(props.visitor?.favorites ?? []));
  const [hasVisitor, setHasVisitor] = useState(Boolean(props.visitor));
  const [view, setView] = useState<"all" | "favorites">("all");
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [pendingFavorite, setPendingFavorite] = useState<string | null>(null);
  const [zip, setZip] = useState<ZipState>({ phase: "idle" });
  const [notice, setNotice] = useState<string | null>(null);

  const shown = useMemo(
    () => (view === "all" ? frames : frames.filter((f) => favorites.has(f.id))),
    [view, frames, favorites],
  );

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  const setFavorite = (photoId: string, on: boolean) =>
    setFavorites((current) => {
      const next = new Set(current);
      if (on) next.add(photoId);
      else next.delete(photoId);
      return next;
    });

  const toggleFavorite = useCallback(
    async (photoId: string, visitorKnown = hasVisitor) => {
      if (!visitorKnown) {
        setPendingFavorite(photoId);
        return;
      }
      const was = favorites.has(photoId);
      setFavorite(photoId, !was);
      const response = await fetch(`/api/g/${slug}/favorite`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ photoId }),
      }).catch(() => null);
      if (response?.status === 401) {
        setFavorite(photoId, was);
        setHasVisitor(false);
        setPendingFavorite(photoId);
        return;
      }
      if (!response?.ok) {
        setFavorite(photoId, was);
        setNotice("That favourite wasn't saved. Check your connection and try again.");
        return;
      }
      const body = await response.json();
      setFavorite(photoId, Boolean(body.favorited));
    },
    [favorites, hasVisitor, slug],
  );

  async function downloadAll() {
    if (zip.phase === "working") return;
    setZip({ phase: "working", done: 0, total: frames.length });
    try {
      const saved = await saveGalleryZip(`/api/g/${slug}/download-all`, `${slug}.zip`, (done, total) =>
        setZip({ phase: "working", done, total }),
      );
      if (saved) setNotice("Download complete.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "The download stopped. Try again.");
    } finally {
      setZip({ phase: "idle" });
    }
  }

  const heart = (frame: Frame, variant: "frame" | "lightbox") => {
    const on = favorites.has(frame.id);
    const label = on ? `Remove ${frame.filename} from favourites` : `Add ${frame.filename} to favourites`;
    if (variant === "lightbox") {
      return (
        <button
          type="button"
          onClick={() => toggleFavorite(frame.id)}
          aria-pressed={on}
          aria-label={label}
          className={`rounded-sm p-2 ${on ? "text-marker" : "text-white/80 hover:text-white"}`}
        >
          <Heart className="size-5" fill={on ? "currentColor" : "none"} strokeWidth={1.75} />
        </button>
      );
    }
    return (
      <button
        type="button"
        onClick={() => toggleFavorite(frame.id)}
        aria-pressed={on}
        aria-label={label}
        className={`pointer-events-auto rounded-full p-2 transition-opacity ${
          on
            ? "bg-white text-marker"
            : "bg-black/35 text-white backdrop-blur-sm hover:bg-black/55 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-focus-within:opacity-100 [@media(hover:hover)]:group-hover:opacity-100"
        }`}
      >
        <Heart className="size-4" fill={on ? "currentColor" : "none"} strokeWidth={2} />
      </button>
    );
  };

  const download = (frame: Frame, variant: "frame" | "lightbox") => (
    <a
      href={`/api/g/${slug}/download?photo=${frame.id}`}
      aria-label={`Download ${frame.filename}`}
      className={
        variant === "lightbox"
          ? "rounded-sm p-2 text-white/80 hover:text-white"
          : "pointer-events-auto rounded-full bg-black/35 p-2 text-white backdrop-blur-sm transition-opacity hover:bg-black/55 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-focus-within:opacity-100 [@media(hover:hover)]:group-hover:opacity-100"
      }
    >
      <Download className={variant === "lightbox" ? "size-5" : "size-4"} strokeWidth={2} />
    </a>
  );

  return (
    <>
      {/* Calm backdrop with the cover shown whole, like a print on a wall, instead of cropped to fill the screen. */}
      <section className="relative min-h-[100svh] overflow-hidden bg-paper">
        {/* eslint-disable-next-line @next/next/no-img-element -- static backdrop, already sized */}
        <img src="/gallery-backdrop.jpg" alt="" fetchPriority="high" className="absolute inset-0 h-full w-full object-cover" />
        <div className="relative flex min-h-[100svh] flex-col justify-end gap-10 px-6 pt-10 pb-10 sm:px-12 sm:pb-14 lg:grid lg:grid-cols-[1fr_1.2fr] lg:items-center lg:gap-16 lg:py-16">
          {cover?.webUrl ? (
            <div className="flex flex-1 items-center justify-center lg:order-2 lg:justify-end">
              {/* eslint-disable-next-line @next/next/no-img-element -- signed R2 link */}
              <img
                src={cover.webUrl}
                alt=""
                width={cover.width ?? undefined}
                height={cover.height ?? undefined}
                className="develop h-auto max-h-[46svh] w-auto max-w-full border-[8px] border-white shadow-[0_28px_60px_-24px_rgba(36,38,42,0.45)] sm:border-[10px] lg:max-h-[74svh]"
              />
            </div>
          ) : null}
          <div className="rise lg:order-1 lg:self-end lg:pb-4">
            <p className="text-sm text-ink/70">{studioName}</p>
            <h1 className="mt-3 max-w-[14ch] font-display text-[clamp(2.75rem,7vw,6rem)] leading-[0.92] tracking-[-0.025em]">
              {title}
            </h1>
            {date ? <p className="mt-4 text-ink/70">{date}</p> : null}
            <a
              href="#photos"
              className="mt-8 inline-block border border-ink/70 px-5 py-2.5 text-sm hover:bg-ink hover:text-white"
            >
              View gallery
            </a>
          </div>
        </div>
      </section>

      <div id="photos" className="sticky top-0 z-30 border-b border-rule bg-wall/95 backdrop-blur">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
          <p className="min-w-0 flex-1 truncate font-display text-xl">{title}</p>
          {allowFavorites ? (
            <div className="flex gap-5 text-sm" role="tablist" aria-label="Show">
              {(["all", "favorites"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  role="tab"
                  aria-selected={view === v}
                  onClick={() => setView(v)}
                  className={`border-b-2 pb-0.5 ${
                    view === v ? "border-ink text-ink" : "border-transparent text-silver hover:text-ink"
                  }`}
                >
                  {v === "all" ? "All photos" : "Favourites"}{" "}
                  <span className="tabular-nums text-silver">
                    {v === "all" ? frames.length : favorites.size}
                  </span>
                </button>
              ))}
            </div>
          ) : null}
          {allowDownloads && frames.length > 0 ? (
            <button
              type="button"
              onClick={downloadAll}
              disabled={zip.phase === "working"}
              className="inline-flex items-center gap-2 border border-ink px-3.5 py-1.5 text-sm hover:bg-ink hover:text-white disabled:opacity-70"
            >
              <Download className="size-4" strokeWidth={2} />
              {zip.phase === "working"
                ? `Preparing ${zip.done} of ${zip.total}`
                : "Download all"}
            </button>
          ) : null}
        </div>
      </div>

      <main className="px-1.5 pt-1.5 pb-16 sm:px-3 sm:pt-3">
        {description && view === "all" ? (
          <p className="max-w-[62ch] px-3 py-8 font-display text-xl leading-relaxed text-ink/85 sm:py-12">
            {description}
          </p>
        ) : null}

        {shown.length > 0 ? (
          <Frames
            frames={shown}
            onOpen={setOpenIndex}
            marked={allowFavorites ? favorites : undefined}
            overlay={(frame) =>
              allowDownloads || allowFavorites ? (
                <div className="pointer-events-none absolute right-0 bottom-0 flex gap-1.5 p-2">
                  {allowDownloads ? download(frame, "frame") : null}
                  {allowFavorites ? heart(frame, "frame") : null}
                </div>
              ) : null
            }
          />
        ) : view === "favorites" ? (
          <div className="px-6 py-28 text-center">
            <p className="font-display text-3xl">No favourites yet</p>
            <p className="mt-2 text-silver">Tap the heart on any photo to add it here.</p>
          </div>
        ) : (
          <div className="px-6 py-28 text-center">
            <p className="font-display text-3xl">No photos yet</p>
            <p className="mt-2 text-silver">{studioName} hasn&apos;t added photos to this gallery yet.</p>
          </div>
        )}
      </main>

      <footer className="border-t border-rule px-6 py-10 text-sm text-silver">{studioName}</footer>

      {openIndex !== null && shown[openIndex] ? (
        <Lightbox
          frames={shown}
          index={openIndex}
          onIndex={setOpenIndex}
          onClose={() => setOpenIndex(null)}
          actions={(frame) => (
            <>
              {allowDownloads ? download(frame, "lightbox") : null}
              {allowFavorites ? heart(frame, "lightbox") : null}
            </>
          )}
        />
      ) : null}

      {pendingFavorite ? (
        <VisitorDialog
          slug={slug}
          studioName={studioName}
          onCancel={() => setPendingFavorite(null)}
          onSaved={(saved) => {
            const photoId = pendingFavorite;
            setPendingFavorite(null);
            setHasVisitor(true);
            setFavorites(new Set(saved));
            if (photoId && !saved.includes(photoId)) void toggleFavorite(photoId, true);
          }}
        />
      ) : null}

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-5 z-[70] flex justify-center px-4">
        {notice ? <p className="bg-ink px-4 py-2.5 text-sm text-white shadow-lg">{notice}</p> : null}
      </div>
    </>
  );
}
