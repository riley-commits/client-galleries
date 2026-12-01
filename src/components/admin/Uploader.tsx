"use client";

import { useRef, useState } from "react";
import { browserSupabase } from "@/lib/supabase/browser";
import { makeVariants } from "@/lib/client/resize";
import { ORIGINAL_TYPES, UPLOAD_CACHE_CONTROL } from "@/lib/util";
import * as ui from "@/components/admin/ui";

type Item = { id: string; file: File; status: "waiting" | "working" | "done" | "failed"; error?: string };

type Props = {
  galleryId: string;
  existingNames: Set<string>;
  onUploaded: (firstPhotoId: string | null) => void;
};

const ACCEPT = Object.keys(ORIGINAL_TYPES);
const PARALLEL = 3;
const UNREACHABLE = "storage-unreachable";

export function Uploader({ galleryId, existingNames, onUploaded }: Props) {
  const [items, setItems] = useState<Item[]>([]);
  const [keepOriginals, setKeepOriginals] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const running = useRef(false);
  const diagnosis = useRef<Promise<string> | null>(null);

  // When the browser can't reach storage, ask the server which setting is wrong (once per batch).
  function diagnose() {
    diagnosis.current ??= fetch("/api/admin/storage-check", { cache: "no-store" })
      .then((r) => r.json())
      .then((body) => (body?.message as string) ?? "Storage couldn't be reached.")
      .catch(() => "Storage couldn't be reached. Check your connection and try again.");
    return diagnosis.current;
  }

  const update = (id: string, patch: Partial<Item>) =>
    setItems((list) => list.map((item) => (item.id === id ? { ...item, ...patch } : item)));

  async function uploadOne(item: Item) {
    update(item.id, { status: "working", error: undefined });
    try {
      const { width, height, web, thumb } = await makeVariants(item.file);
      const originalType = keepOriginals && ORIGINAL_TYPES[item.file.type] ? item.file.type : null;

      const response = await fetch("/api/admin/upload-urls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ galleryId, photos: [{ id: item.id, originalType }] }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error ?? "Upload links couldn't be created.");
      const urls = body.photos[0] as {
        thumb: { key: string; url: string };
        web: { key: string; url: string };
        original: { key: string; url: string } | null;
      };

      await put(urls.thumb.url, thumb, "image/jpeg");
      await put(urls.web.url, web, "image/jpeg");
      if (urls.original && originalType) await put(urls.original.url, item.file, originalType);

      const { error } = await browserSupabase()
        .from("photos")
        .insert({
          id: item.id,
          gallery_id: galleryId,
          filename: item.file.name,
          key_thumb: urls.thumb.key,
          key_web: urls.web.key,
          key_original: urls.original?.key ?? null,
          width,
          height,
          size_bytes: thumb.size + web.size + (urls.original ? item.file.size : 0),
        });
      if (error) throw new Error(error.message);
      update(item.id, { status: "done" });
      return true;
    } catch (error) {
      let message = error instanceof Error ? error.message : "Upload failed.";
      if (message === UNREACHABLE) message = await diagnose();
      update(item.id, { status: "failed", error: message });
      return false;
    }
  }

  async function run(queue: Item[]) {
    if (running.current || queue.length === 0) return;
    running.current = true;
    diagnosis.current = null;
    const pending = [...queue];
    const succeeded: Item[] = [];
    await Promise.all(
      Array.from({ length: Math.min(PARALLEL, pending.length) }, async () => {
        for (let next = pending.shift(); next; next = pending.shift()) {
          if (await uploadOne(next)) succeeded.push(next);
        }
      }),
    );
    running.current = false;
    if (succeeded.length > 0) {
      const first = [...succeeded].sort((a, b) => a.file.name.localeCompare(b.file.name))[0];
      onUploaded(first?.id ?? null);
    }
  }

  function addFiles(list: FileList | File[]) {
    const files = Array.from(list);
    const images = files.filter((f) => ACCEPT.includes(f.type));
    const fresh = images.filter((f) => !existingNames.has(f.name.toLowerCase()));
    const notes: string[] = [];
    if (files.length > images.length) {
      notes.push(`${files.length - images.length} skipped: only JPEG, PNG and WebP files can be uploaded.`);
    }
    if (images.length > fresh.length) {
      notes.push(`${images.length - fresh.length} skipped: a photo with the same file name is already here.`);
    }
    setMessage(notes.length ? notes.join(" ") : null);
    if (fresh.length === 0) return;
    const queued: Item[] = fresh.map((file) => ({ id: crypto.randomUUID(), file, status: "waiting" }));
    setItems((current) => [...current.filter((i) => i.status !== "done"), ...queued]);
    void run(queued);
  }

  const done = items.filter((i) => i.status === "done").length;
  const failed = items.filter((i) => i.status === "failed");
  const active = items.some((i) => i.status === "waiting" || i.status === "working");

  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          addFiles(e.dataTransfer.files);
        }}
        className={`border border-dashed px-6 py-10 text-center transition-colors ${
          dragging ? "border-ink bg-paper" : "border-silver/50 bg-paper/60"
        }`}
      >
        <p className="font-display text-2xl">Drop photos here</p>
        <p className="mt-1 text-sm text-silver">
          JPEG, PNG or WebP. Photos are resized in your browser before upload, so big files are fine.
        </p>
        <label className={`${ui.primary} mt-5 cursor-pointer`}>
          Choose photos
          <input
            type="file"
            multiple
            accept={ACCEPT.join(",")}
            className="sr-only"
            onChange={(e) => {
              if (e.target.files) addFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </label>
        <label className="mx-auto mt-5 flex max-w-lg items-start justify-center gap-2 text-left text-sm">
          <input
            type="checkbox"
            checked={keepOriginals}
            onChange={(e) => setKeepOriginals(e.target.checked)}
            className="mt-0.5 accent-ink"
          />
          <span>
            Also keep full-resolution originals for client downloads.{" "}
            <span className="text-silver">
              Uses about 10× more storage. When off, clients download the 2048px copy.
            </span>
          </span>
        </label>
      </div>

      {message ? <p className="mt-3 text-sm text-silver">{message}</p> : null}

      {items.length > 0 ? (
        <div className="mt-4 text-sm" aria-live="polite">
          <p>
            {active ? `Uploading ${done} of ${items.length}` : `Uploaded ${done} of ${items.length}`}
            {failed.length ? <span className="text-marker"> ({failed.length} failed)</span> : null}
          </p>
          <div className="mt-2 h-1 bg-paper">
            <div className="h-1 bg-ink transition-[width]" style={{ width: `${(done / items.length) * 100}%` }} />
          </div>
          {failed.length > 0 && !active ? (
            <div className="mt-3">
              <ul className="space-y-1 text-marker">
                {failed.slice(0, 5).map((f) => (
                  <li key={f.id}>
                    {f.file.name}: {f.error}
                  </li>
                ))}
              </ul>
              <button type="button" onClick={() => void run(failed)} className={`${ui.secondary} mt-3`}>
                Retry failed uploads
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

async function put(url: string, body: Blob, contentType: string) {
  const response = await fetch(url, {
    method: "PUT",
    body,
    headers: { "Content-Type": contentType, "Cache-Control": UPLOAD_CACHE_CONTROL },
  }).catch(() => {
    throw new Error(UNREACHABLE);
  });
  if (!response.ok) {
    throw new Error(
      response.status === 403
        ? "Storage refused the upload. Check the R2 API token has write access."
        : `Storage returned an error (${response.status}).`,
    );
  }
}
