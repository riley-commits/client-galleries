"use client";

import { useState } from "react";
import { Frames } from "@/components/Frames";
import { Lightbox } from "@/components/Lightbox";
import type { Frame } from "@/lib/types";

export function PortfolioGrid({ frames }: { frames: Frame[] }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <>
      <Frames frames={frames} onOpen={setOpen} />
      {open !== null ? (
        <Lightbox frames={frames} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />
      ) : null}
    </>
  );
}
