"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { browserSupabase } from "@/lib/supabase/browser";
import * as ui from "@/components/admin/ui";

export function SetupForm() {
  const router = useRouter();
  const [studioName, setStudioName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const { data, error: signUpError } = await browserSupabase().auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?next=/admin`,
        data: { studio_name: studioName.trim() },
      },
    });
    setBusy(false);
    if (signUpError) {
      setError(
        signUpError.message.includes("closed") || signUpError.message.includes("Database error")
          ? "Sign-ups are closed: this studio already has an owner."
          : signUpError.message,
      );
      return;
    }
    if (data.session) {
      router.replace("/admin");
      router.refresh();
      return;
    }
    setSentTo(email);
  }

  if (sentTo) {
    return (
      <div className="mt-10 border-t border-rule pt-8">
        <p className="font-display text-2xl">Check your email</p>
        <p className="mt-2 text-silver">
          We sent a confirmation link to {sentTo}. Open it to finish setting up, then sign in.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mt-10 space-y-5">
      <div>
        <label htmlFor="studio" className={ui.label}>
          Studio name
        </label>
        <input
          id="studio"
          required
          value={studioName}
          onChange={(e) => setStudioName(e.target.value)}
          placeholder="Riverbend Photography"
          className={ui.input}
        />
        <p className={ui.hint}>Shown on your homepage and every gallery. You can change it later.</p>
      </div>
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
          minLength={8}
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={ui.input}
        />
        <p className={ui.hint}>At least 8 characters.</p>
      </div>
      {error ? <p className="text-sm text-marker">{error}</p> : null}
      <button type="submit" disabled={busy} className={ui.primary}>
        {busy ? "Creating account…" : "Create account"}
      </button>
    </form>
  );
}
