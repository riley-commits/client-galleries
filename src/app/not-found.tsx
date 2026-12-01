import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-[100svh] flex-col justify-end px-5 pb-16 sm:px-10 sm:pb-24">
      <h1 className="max-w-[16ch] font-display text-[clamp(2.5rem,6vw,4.5rem)] leading-[0.95] tracking-[-0.02em]">
        This gallery isn&apos;t available
      </h1>
      <p className="mt-4 max-w-[48ch] text-lg text-silver">
        The link may be mistyped, or the gallery may not be published yet. Check the link you were sent,
        or ask your photographer for a new one.
      </p>
      <Link href="/" className="mt-8 self-start text-sm underline underline-offset-4">
        Go to the homepage
      </Link>
    </main>
  );
}
