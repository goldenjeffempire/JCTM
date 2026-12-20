import { ExternalLink, Sparkles } from "lucide-react";

export const ADSTERRA_SOCIAL_BAR_SRC =
  "https://bauval.org/14/c47163d0284c0f028eede3e855879c14";

export const ADSTERRA_POPUNDER_SRC =
  "https://abscloud.org/1/6c0f95d6c32be19eff29b767e1de1724";

export const ADSTERRA_SMARTLINK_URL =
  "https://araplhn.org/4/343af95d0c9e31a201c518378158de64";

interface AdsterraSmartlinkProps {
  variant?: "card" | "compact";
  className?: string;
  heading?: string;
  description?: string;
  ctaLabel?: string;
}

/**
 * Clearly labeled Adsterra Smartlink component.
 * Uses a standard HTML hyperlink with target="_blank" and
 * rel="noopener noreferrer sponsored" so visitors are never misled about
 * external advertising links and existing ministry navigation stays intact.
 */
export function AdsterraSmartlink({
  variant = "card",
  className = "",
  heading = "Support Temple TV Digital Ministry",
  description = "Explore curated partner offers. Visiting sponsored links helps keep JCTM broadcasts and online resources free.",
  ctaLabel = "Explore Partner Offer",
}: AdsterraSmartlinkProps) {
  if (variant === "compact") {
    return (
      <aside
        aria-label="Sponsored partner link"
        className={`rounded-xl border border-border/70 bg-background/70 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${className}`}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-0.5">
            <span className="inline-flex items-center rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-accent">
              Sponsored
            </span>
            <span className="text-xs font-semibold text-primary">
              Partner Advertisement
            </span>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {description}
          </p>
        </div>
        <a
          href={ADSTERRA_SMARTLINK_URL}
          target="_blank"
          rel="noopener noreferrer sponsored"
          aria-label={`${ctaLabel} (opens external sponsored partner site in a new tab)`}
          className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-lg border border-primary/20 bg-primary text-primary-foreground hover:bg-primary/90 px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
        >
          {ctaLabel}
          <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        </a>
      </aside>
    );
  }

  return (
    <aside
      aria-label="Sponsored partner offer"
      className={`rounded-2xl border border-border/70 bg-gradient-to-br from-secondary/40 via-background to-accent/5 p-5 sm:p-6 shadow-sm ${className}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <div className="inline-flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-accent/15 border border-accent/25 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.16em] text-accent">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              Sponsored
            </span>
            <span className="text-[11px] font-medium text-muted-foreground">
              External Partner Offer
            </span>
          </div>
          <h3 className="text-base sm:text-lg font-serif font-bold text-primary">
            {heading}
          </h3>
          <p className="text-sm text-muted-foreground leading-relaxed">
            {description}
          </p>
        </div>

        <a
          href={ADSTERRA_SMARTLINK_URL}
          target="_blank"
          rel="noopener noreferrer sponsored"
          aria-label={`${ctaLabel} (opens external sponsored partner site in a new tab)`}
          className="shrink-0 inline-flex items-center justify-center gap-2 rounded-full bg-primary hover:bg-primary/90 text-primary-foreground px-5 py-2.5 text-sm font-semibold shadow-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
        >
          {ctaLabel}
          <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
        </a>
      </div>
    </aside>
  );
}
