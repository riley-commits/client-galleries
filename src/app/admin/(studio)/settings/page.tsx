import type { Metadata } from "next";
import { Suspense } from "react";
import { SettingsForm } from "@/components/admin/SettingsForm";
import * as ui from "@/components/admin/ui";
import { requireOwner } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <>
      <h1 className={ui.pageTitle}>Settings</h1>
      <p className="mt-2 text-silver">How your studio appears on your homepage and in every gallery.</p>
      <Suspense fallback={<p className="mt-8 text-silver">Loading settings…</p>}>
        <Settings />
      </Suspense>
    </>
  );
}

async function Settings() {
  const { supabase, email } = await requireOwner();
  const { data, error } = await supabase
    .from("studio_settings")
    .select("studio_name, tagline, about, contact_email, instagram, portfolio_enabled")
    .eq("id", 1)
    .single();
  if (error) throw new Error(error.message);
  return <SettingsForm initial={data} accountEmail={email} />;
}
