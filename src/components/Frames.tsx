"use client";

import type { ReactNode } from "react";
import type { Frame } from "@/lib/types";

export function aspectOf(frame: { width: number | null; height: number | null }) {
  if (!frame.width || !frame.height) return 1.5;
  return Math.min(4, Math.max(0.3, frame.width / frame.height));
}

type Props = {
  frames: Frame[];
  onOpen: (index: number) => void;
  /** Photos the client picked get a china-marker frame, like a circled frame on a contact sheet. */
  marked?: Set<string>;
  overlay?: (frame: Frame, index: number) => ReactNode;
};

/** Justified rows that keep the photographer's order (unlike column masonry). */
export function Frames({ frames, onOpen, marked, overlay }: Props) {
  return (
    <div className="frames">
      {frames.map((frame, index) => {
        const aspect = aspectOf(frame);
        const isMarked = marked?.has(frame.id) ?? false;
        return (
          <figure
            key={frame.id}
            className="group relative m-0 overflow-hidden bg-paper"
            style={{ flexGrow: aspect, flexBasis: `calc(var(--row-h) * ${aspect})` }}
          >
            <i aria-hidden className="block" style={{ paddingBottom: `${100 / aspect}%` }} />
            <button
              type="button"
              onClick={() => onOpen(index)}
              className="absolute inset-0 block cursor-zoom-in focus-visible:outline-offset-[-4px]"
              aria-label={`Open ${frame.filename}`}
            >
              {frame.thumbUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- signed R2 links, resized at upload
                <img
                  src={frame.thumbUrl}
                  alt=""
                  width={frame.width ?? undefined}
                  height={frame.height ?? undefined}
                  loading={index < 12 ? "eager" : "lazy"}
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              ) : null}
            </button>
            {isMarked ? (
              <span aria-hidden className="pointer-events-none absolute inset-0 ring-[3px] ring-marker ring-inset" />
            ) : null}
            {overlay?.(frame, index)}
          </figure>
        );
      })}
    </div>
  );
}
