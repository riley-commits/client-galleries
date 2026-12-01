import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/admin/LoginForm";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main className="flex min-h-[100svh] flex-col justify-center px-5 py-16 sm:px-10">
      <div className="w-full max-w-sm">
        <h1 className="font-display text-5xl leading-none tracking-[-0.02em]">Sign in</h1>
        <p className="mt-3 text-silver">Manage your galleries, uploads and portfolio.</p>
        <Suspense>
          <LoginForm />
        </Suspense>
      </div>
    </main>
  );
}
