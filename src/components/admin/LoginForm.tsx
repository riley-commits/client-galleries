"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { browserSupabase } from "@/lib/supabase/browser";
import * as ui from "@/components/admin/ui";

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(
    params.get("link") === "expired" ? "That confirmation link has expired or was already used. Sign in below." : null,
  );
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const { error: signInError } = await browserSupabase().auth.signInWithPassword({ email, password });
    if (signInError) {
      setBusy(false);
      setError(
        signInError.message.toLowerCase().includes("confirm")
          ? "Confirm your email first: open the link we sent when you created your account."
          : "That email and password don't match.",
      );
      return;
    }
    router.replace("/admin");
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="mt-10 space-y-5">
      <div>
        <label htmlFor="email" className={ui.label}>
          Email
        </label>
        <input
          id="email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={ui.input}
        />
      </div>
      <div>
        <label htmlFor="password" className={ui.label}>
          Password
        </label>
        <input
          id="password"
          type="password"
          required
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={ui.input}
        />
      </div>
      {error ? <p className="text-sm text-marker">{error}</p> : null}
      <div className="flex items-center gap-5 pt-2">
        <button type="submit" disabled={busy} className={ui.primary}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
        <Link href="/admin/setup" className={ui.quiet}>
          First time? Set up your studio
        </Link>
      </div>
    </form>
  );
}
