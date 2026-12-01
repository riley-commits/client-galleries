"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { browserSupabase } from "@/lib/supabase/browser";
import * as ui from "@/components/admin/ui";

type Initial = {
  studio_name: string;
  tagline: string | null;
  about: string | null;
  contact_email: string | null;
  instagram: string | null;
  portfolio_enabled: boolean;
};

export function SettingsForm({ initial, accountEmail }: { initial: Initial; accountEmail: string | null }) {
  const router = useRouter();
  const [form, setForm] = useState({
    studio_name: initial.studio_name,
    tagline: initial.tagline ?? "",
    about: initial.about ?? "",
    contact_email: initial.contact_email ?? "",
    instagram: initial.instagram ?? "",
    portfolio_enabled: initial.portfolio_enabled,
  });
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.type === "checkbox" ? (e.target as HTMLInputElement).checked : e.target.value }));

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setStatus(null);
    const { error } = await browserSupabase()
      .from("studio_settings")
      .update({
        studio_name: form.studio_name.trim() || "Client Galleries",
        tagline: form.tagline.trim() || null,
        about: form.about.trim() || null,
        contact_email: form.contact_email.trim() || null,
        instagram: form.instagram.trim().replace(/^@/, "") || null,
        portfolio_enabled: form.portfolio_enabled,
      })
      .eq("id", 1);
    setSaving(false);
    setStatus(error ? error.message : "Changes saved.");
    if (!error) router.refresh();
  }

  return (
    <form onSubmit={save} className="mt-8 max-w-2xl space-y-6">
      <div>
        <label htmlFor="s-name" className={ui.label}>Studio name</label>
        <input id="s-name" required value={form.studio_name} onChange={set("studio_name")} className={ui.input} />
      </div>
      <div>
        <label htmlFor="s-tagline" className={ui.label}>Tagline</label>
        <input id="s-tagline" value={form.tagline} onChange={set("tagline")} placeholder="Weddings and portraits in Winnipeg" className={ui.input} />
      </div>
      <div>
        <label htmlFor="s-about" className={ui.label}>About</label>
        <textarea id="s-about" rows={6} value={form.about} onChange={set("about")} className={ui.input} />
        <p className={ui.hint}>Shown on your homepage. Leave a blank line between paragraphs.</p>
      </div>
      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <label htmlFor="s-email" className={ui.label}>Contact email</label>
          <input id="s-email" type="email" value={form.contact_email} onChange={set("contact_email")} className={ui.input} />
        </div>
        <div>
          <label htmlFor="s-ig" className={ui.label}>Instagram handle</label>
          <input id="s-ig" value={form.instagram} onChange={set("instagram")} placeholder="yourstudio" className={ui.input} />
        </div>
      </div>
      <label className="flex items-center gap-2.5 text-sm">
        <input type="checkbox" checked={form.portfolio_enabled} onChange={set("portfolio_enabled")} className="accent-ink" />
        Show my portfolio on the homepage
      </label>
      <div className="flex items-center gap-4">
        <button type="submit" disabled={saving} className={ui.primary}>
          {saving ? "Saving…" : "Save changes"}
        </button>
        {status ? <p className="text-sm text-silver" aria-live="polite">{status}</p> : null}
      </div>
      {accountEmail ? (
        <p className="border-t border-rule pt-6 text-sm text-silver">Signed in as {accountEmail}.</p>
      ) : null}
    </form>
  );
}
