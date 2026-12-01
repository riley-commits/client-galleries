"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Props = {
  slug: string;
  title: string;
  date: string;
  studioName: string;
  coverUrl: string | null;
};

export function PasswordGate({ slug, title, date, studioName, coverUrl }: Props) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setChecking(true);
    setError(null);
    const response = await fetch(`/api/g/${slug}/unlock`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    }).catch(() => null);
    if (response?.ok) {
      router.refresh();
      return;
    }
    const body = await response?.json().catch(() => null);
    setChecking(false);
    setError(body?.error ?? "The password couldn't be checked. Check your connection and try again.");
  }

  return (
    <main className="grid min-h-[100svh] lg:grid-cols-[1.5fr_1fr]">
      <div className="relative flex min-h-[42svh] items-center justify-center overflow-hidden bg-paper p-8 lg:min-h-[100svh] lg:p-16">
        {/* eslint-disable-next-line @next/next/no-img-element -- static backdrop, already sized */}
        <img src="/gallery-backdrop.jpg" alt="" fetchPriority="high" className="absolute inset-0 h-full w-full object-cover" />
        {coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- signed R2 link
          <img
            src={coverUrl}
            alt=""
            className="develop relative max-h-[32svh] w-auto max-w-full border-[8px] border-white shadow-[0_28px_60px_-24px_rgba(36,38,42,0.45)] lg:max-h-[72svh] lg:border-[10px]"
          />
        ) : null}
      </div>
      <section className="flex flex-col justify-center px-6 py-12 sm:px-14">
        <p className="text-sm text-silver">{studioName}</p>
        <h1 className="mt-2 max-w-[14ch] font-display text-5xl leading-[0.95] tracking-[-0.02em] sm:text-6xl">
          {title}
        </h1>
        {date ? <p className="mt-3 text-silver">{date}</p> : null}
        <form onSubmit={submit} className="mt-10 max-w-sm">
          <label htmlFor="gallery-password" className="block text-sm">
            This gallery is private. Enter the password {studioName} gave you.
          </label>
          <input
            id="gallery-password"
            type="password"
            required
            autoComplete="off"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-3 w-full border border-rule px-3 py-2.5 outline-none focus:border-ink"
          />
          {error ? <p className="mt-3 text-sm text-marker">{error}</p> : null}
          <button
            type="submit"
            disabled={checking}
            className="mt-5 bg-ink px-5 py-2.5 text-sm text-white disabled:opacity-60"
          >
            {checking ? "Checking…" : "View gallery"}
          </button>
        </form>
      </section>
    </main>
  );
}
