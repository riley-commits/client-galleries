"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  slug: string;
  studioName: string;
  onSaved: (favorites: string[]) => void;
  onCancel: () => void;
};

export function VisitorDialog({ slug, studioName, onSaved, onCancel }: Props) {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    emailRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    const response = await fetch(`/api/g/${slug}/visitor`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, name }),
    }).catch(() => null);
    const body = await response?.json().catch(() => null);
    setSaving(false);
    if (!response?.ok) {
      setError(body?.error ?? "Your email couldn't be saved. Check your connection and try again.");
      return;
    }
    onSaved(body.favorites ?? []);
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/55 sm:items-center"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="visitor-title"
        onSubmit={submit}
        className="w-full bg-wall px-6 pt-7 pb-8 text-ink sm:max-w-md sm:px-8"
      >
        <h2 id="visitor-title" className="font-display text-3xl leading-tight">
          Save your favourites
        </h2>
        <p className="mt-2 text-silver">
          Enter your email so {studioName} can see which photos you picked. Use the same email on
          another device to see the same favourites.
        </p>
        <label className="mt-6 block text-sm" htmlFor="visitor-email">
          Email
        </label>
        <input
          ref={emailRef}
          id="visitor-email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mt-1.5 w-full border border-rule px-3 py-2.5 outline-none focus:border-ink"
        />
        <label className="mt-4 block text-sm" htmlFor="visitor-name">
          Name <span className="text-silver">(optional)</span>
        </label>
        <input
          id="visitor-name"
          type="text"
          autoComplete="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="mt-1.5 w-full border border-rule px-3 py-2.5 outline-none focus:border-ink"
        />
        {error ? <p className="mt-4 text-sm text-marker">{error}</p> : null}
        <div className="mt-7 flex items-center gap-5">
          <button
            type="submit"
            disabled={saving}
            className="bg-ink px-5 py-2.5 text-sm text-white disabled:opacity-60"
          >
            {saving ? "Saving…" : "Save favourites"}
          </button>
          <button type="button" onClick={onCancel} className="text-sm text-silver hover:text-ink">
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
