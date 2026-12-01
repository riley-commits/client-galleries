"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import type { Frame } from "@/lib/types";

type Props = {
  frames: Frame[];
  index: number;
  onClose: () => void;
  onIndex: (index: number) => void;
  actions?: (frame: Frame) => ReactNode;
};

export function Lightbox({ frames, index, onClose, onIndex, actions }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const touchX = useRef<number | null>(null);
  const frame = frames[index];
  const count = frames.length;

  const go = (delta: number) => {
    if (count === 0) return;
    onIndex((index + delta + count) % count);
  };

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus?.();
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowRight") onIndex((index + 1) % count);
      if (event.key === "ArrowLeft") onIndex((index - 1 + count) % count);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, count, onClose, onIndex]);

  // Warm the cache for the neighbours so arrowing through feels instant.
  useEffect(() => {
    [index + 1, index - 1].forEach((i) => {
      const next = frames[(i + count) % count];
      if (next?.webUrl) {
        const img = new Image();
        img.src = next.webUrl;
      }
    });
  }, [index, count, frames]);

  if (!frame) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={frame.filename}
      className="on-dark fixed inset-0 z-50 flex flex-col bg-darkroom text-white"
      onTouchStart={(e) => {
        touchX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (touchX.current === null) return;
        const dx = (e.changedTouches[0]?.clientX ?? touchX.current) - touchX.current;
        touchX.current = null;
        if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
      }}
    >
      <div className="flex items-center gap-4 px-4 py-3 text-sm sm:px-6">
        <p className="tabular-nums text-white/70">
          {index + 1} of {count}
        </p>
        <p className="min-w-0 flex-1 truncate text-white/50">{frame.filename}</p>
        <div className="flex items-center gap-1">{actions?.(frame)}</div>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          className="-mr-2 rounded-sm p-2 text-white/80 hover:text-white"
          aria-label="Close"
        >
          <X className="size-6" strokeWidth={1.5} />
        </button>
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center px-2 pb-4 sm:px-16 sm:pb-8">
        {frame.webUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- signed R2 links, resized at upload
          <img
            key={frame.id}
            src={frame.webUrl}
            alt={frame.filename}
            className="max-h-full max-w-full select-none object-contain"
            draggable={false}
          />
        ) : null}
        {count > 1 ? (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              className="absolute top-1/2 left-1 hidden -translate-y-1/2 rounded-sm p-3 text-white/60 hover:text-white sm:block"
              aria-label="Previous photo"
            >
              <ChevronLeft className="size-8" strokeWidth={1.25} />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              className="absolute top-1/2 right-1 hidden -translate-y-1/2 rounded-sm p-3 text-white/60 hover:text-white sm:block"
              aria-label="Next photo"
            >
              <ChevronRight className="size-8" strokeWidth={1.25} />
            </button>
          </>
        ) : null}
      </div>
    </div>
  );
}
