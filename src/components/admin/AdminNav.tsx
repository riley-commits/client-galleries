"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { browserSupabase } from "@/lib/supabase/browser";

const links = [
  { href: "/admin", label: "Galleries", match: (p: string) => p === "/admin" || p.startsWith("/admin/galleries") },
  { href: "/admin/portfolio", label: "Portfolio", match: (p: string) => p.startsWith("/admin/portfolio") },
  { href: "/admin/settings", label: "Settings", match: (p: string) => p.startsWith("/admin/settings") },
];

export function AdminNav() {
  const router = useRouter();

  async function signOut() {
    await browserSupabase().auth.signOut();
    router.replace("/admin/login");
    router.refresh();
  }

  return (
    <header className="flex flex-wrap items-center gap-x-8 gap-y-3 border-b border-rule px-5 py-4 sm:px-10">
      <nav className="flex flex-1 gap-6 text-sm">
        {/* The current URL is only known at request time, so the active marker streams in. */}
        <Suspense fallback={<Links pathname={null} />}>
          <ActiveLinks />
        </Suspense>
      </nav>
      <div className="flex gap-6 text-sm">
        <a href="/" target="_blank" rel="noopener" className="text-silver hover:text-ink">
          View site
        </a>
        <button type="button" onClick={signOut} className="text-silver hover:text-ink">
          Sign out
        </button>
      </div>
    </header>
  );
}

function ActiveLinks() {
  return <Links pathname={usePathname()} />;
}

function Links({ pathname }: { pathname: string | null }) {
  return (
    <>
      {links.map((link) => {
        const active = pathname ? link.match(pathname) : false;
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={`border-b-2 pb-0.5 ${active ? "border-ink" : "border-transparent text-silver hover:text-ink"}`}
          >
            {link.label}
          </Link>
        );
      })}
    </>
  );
}
