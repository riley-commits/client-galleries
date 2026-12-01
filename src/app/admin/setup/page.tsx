import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { SetupForm } from "@/components/admin/SetupForm";
import { publicSupabase } from "@/lib/supabase/public";
import type { Studio } from "@/lib/types";

export const metadata: Metadata = { title: "Set up your studio" };

export default function SetupPage() {
  return (
    <main className="flex min-h-[100svh] flex-col justify-center px-5 py-16 sm:px-10">
      <div className="w-full max-w-md">
        <Suspense>
          <Setup />
        </Suspense>
      </div>
    </main>
  );
}

async function Setup() {
  await connection();
  const { data } = await publicSupabase().rpc("public_studio");
  const studio = data as Studio | null;

  if (studio?.has_owner) {
    return (
      <>
        <h1 className="font-display text-5xl leading-none tracking-[-0.02em]">Already set up</h1>
        <p className="mt-4 text-silver">
          This studio already has an owner account, so new sign-ups are closed.
        </p>
        <Link href="/admin/login" className="mt-8 inline-block bg-ink px-4 py-2.5 text-sm text-white">
          Sign in
        </Link>
      </>
    );
  }

  return (
    <>
      <h1 className="font-display text-5xl leading-none tracking-[-0.02em]">Set up your studio</h1>
      <p className="mt-4 text-silver">
        Create the owner account. Only one account can manage this site, and sign-ups close once it
        exists.
      </p>
      <SetupForm />
    </>
  );
}
