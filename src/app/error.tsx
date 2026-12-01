"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="flex min-h-[100svh] flex-col justify-end px-5 pb-16 sm:px-10 sm:pb-24">
      <h1 className="max-w-[16ch] font-display text-[clamp(2.5rem,6vw,4.5rem)] leading-[0.95] tracking-[-0.02em]">
        This page didn&apos;t load
      </h1>
      <p className="mt-4 max-w-[48ch] text-lg text-silver">
        The connection to the gallery server dropped. Try again in a moment.
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-8 self-start bg-ink px-5 py-3 text-sm text-white"
      >
        Try again
      </button>
    </main>
  );
}
