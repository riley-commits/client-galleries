"use client";

import { useState } from "react";

export function CopyLinkButton({ slug, className }: { slug: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={className ?? "text-sm text-silver hover:text-ink"}
      onClick={async () => {
        await navigator.clipboard.writeText(`${window.location.origin}/g/${slug}`);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
    >
      {copied ? "Link copied" : "Copy link"}
    </button>
  );
}
