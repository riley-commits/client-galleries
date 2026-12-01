"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { browserSupabase } from "@/lib/supabase/browser";
import { slugify } from "@/lib/util";
import * as ui from "@/components/admin/ui";

export function NewGalleryForm() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const base = slugify(title) || "gallery";
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const slug = attempt === 0 ? base : `${base}-${Math.random().toString(36).slice(2, 6)}`;
      const { data, error: insertError } = await browserSupabase()
        .from("galleries")
        .insert({ title: title.trim(), slug, event_date: date || null })
        .select("id")
        .single();
      if (!insertError && data) {
        router.push(`/admin/galleries/${data.id}`);
        return;
      }
      if (insertError?.code !== "23505") {
        setError(insertError?.message ?? "The gallery couldn't be created.");
        break;
      }
    }
    setBusy(false);
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={ui.primary}>
        <Plus className="size-4" /> New gallery
      </button>
    );
  }

  return (
    <form onSubmit={create} className="flex flex-col gap-4 border border-rule p-5 sm:flex-row sm:items-end">
      <div className="flex-1">
        <label htmlFor="new-title" className={ui.label}>
          Gallery name
        </label>
        <input
          id="new-title"
          required
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Patel family session"
          className={ui.input}
        />
      </div>
      <div>
        <label htmlFor="new-date" className={ui.label}>
          Shoot date <span className="text-silver">(optional)</span>
        </label>
        <input id="new-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className={ui.input} />
      </div>
      <div className="flex items-center gap-4">
        <button type="submit" disabled={busy} className={ui.primary}>
          {busy ? "Creating…" : "Create gallery"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className={ui.quiet}>
          Cancel
        </button>
      </div>
      {error ? <p className="text-sm text-marker sm:basis-full">{error}</p> : null}
    </form>
  );
}
