"use client";

import { downloadZip } from "client-zip";

type SaveFilePicker = (options: {
  suggestedName?: string;
  types?: { description: string; accept: Record<string, string[]> }[];
}) => Promise<{ createWritable(): Promise<WritableStream> }>;

/**
 * Builds a zip of the whole gallery in the browser, fetching each photo straight from storage.
 * Where the browser supports it, the zip streams to disk so big galleries don't fill memory.
 * Returns false if the client cancelled the save dialog.
 */
export async function saveGalleryZip(
  listUrl: string,
  zipName: string,
  onProgress: (done: number, total: number) => void,
) {
  const picker = (window as unknown as { showSaveFilePicker?: SaveFilePicker }).showSaveFilePicker;
  let writable: WritableStream | null = null;

  // Ask where to save first, while the click still counts as a user gesture.
  if (picker) {
    try {
      const handle = await picker({
        suggestedName: zipName,
        types: [{ description: "Zip archive", accept: { "application/zip": [".zip"] } }],
      });
      writable = await handle.createWritable();
    } catch (error) {
      if ((error as DOMException)?.name === "AbortError") return false;
      writable = null;
    }
  }

  const list = await fetch(listUrl, { cache: "no-store" });
  if (!list.ok) {
    const body = await list.json().catch(() => null);
    throw new Error(body?.error ?? "The download list couldn't be loaded.");
  }
  const { files } = (await list.json()) as { files: { name: string; url: string }[] };
  let done = 0;
  onProgress(0, files.length);

  async function* entries() {
    for (const file of files) {
      const response = await fetch(file.url);
      if (!response.ok) throw new Error(`${file.name} couldn't be downloaded.`);
      yield { name: file.name, input: response };
      done += 1;
      onProgress(done, files.length);
    }
  }

  const zip = downloadZip(entries());
  if (writable && zip.body) {
    await zip.body.pipeTo(writable);
  } else {
    const blob = await zip.blob();
    const href = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = href;
    link.download = zipName;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(href), 60_000);
  }
  return true;
}
