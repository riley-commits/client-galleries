import { PortfolioGrid } from "@/components/PortfolioGrid";
import type { Frame, Studio } from "@/lib/types";

export function PortfolioHome({ studio, frames }: { studio: Studio; frames: Frame[] }) {
  const instagram = studio.instagram?.replace(/^@/, "").trim();
  const hasContact = Boolean(studio.contact_email || instagram);
  const showPortfolio = studio.portfolio_enabled && frames.length > 0;

  return (
    <>
      <title>{studio.studio_name}</title>
      <header className="flex flex-col gap-6 px-5 pt-10 pb-8 sm:flex-row sm:items-end sm:justify-between sm:px-10 sm:pt-16 sm:pb-12">
        <div>
          <h1 className="max-w-[14ch] font-display text-[clamp(2.75rem,7.5vw,6rem)] leading-[0.92] tracking-[-0.025em]">
            {studio.studio_name}
          </h1>
          {studio.tagline ? <p className="mt-3 text-lg text-silver">{studio.tagline}</p> : null}
        </div>
        <nav className="flex gap-6 text-sm">
          {studio.about ? (
            <a href="#about" className="hover:underline">
              About
            </a>
          ) : null}
          {hasContact ? (
            <a href="#contact" className="hover:underline">
              Contact
            </a>
          ) : null}
        </nav>
      </header>

      {showPortfolio ? (
        <main className="px-1.5 sm:px-3">
          <PortfolioGrid frames={frames} />
        </main>
      ) : null}

      {studio.about ? (
        <section
          id="about"
          className="grid gap-6 border-t border-rule px-5 py-16 sm:mt-16 sm:grid-cols-[1fr_2fr] sm:px-10 sm:py-24"
        >
          <h2 className="font-display text-4xl tracking-[-0.01em]">About</h2>
          <div className="max-w-[60ch] space-y-5 font-display text-xl leading-relaxed text-ink/85">
            {studio.about.split(/\n{2,}/).map((para, i) => (
              <p key={i}>{para}</p>
            ))}
          </div>
        </section>
      ) : null}

      {hasContact ? (
        <section
          id="contact"
          className="grid gap-6 border-t border-rule px-5 py-16 sm:grid-cols-[1fr_2fr] sm:px-10 sm:py-24"
        >
          <h2 className="font-display text-4xl tracking-[-0.01em]">Contact</h2>
          <div className="space-y-3">
            {studio.contact_email ? (
              <a
                href={`mailto:${studio.contact_email}`}
                className="block break-all font-display text-[clamp(1.75rem,4vw,3rem)] leading-tight underline decoration-rule decoration-1 underline-offset-8 hover:decoration-ink"
              >
                {studio.contact_email}
              </a>
            ) : null}
            {instagram ? (
              <a
                href={`https://instagram.com/${encodeURIComponent(instagram)}`}
                className="inline-block text-silver hover:text-ink"
                rel="noopener"
              >
                Instagram: @{instagram}
              </a>
            ) : null}
          </div>
        </section>
      ) : null}

      <footer className="border-t border-rule px-5 py-8 text-sm text-silver sm:px-10">
        © {new Date().getFullYear()} {studio.studio_name}
      </footer>
    </>
  );
}
