import { memo, useEffect, useMemo, useRef, useState } from "react";
import {
  ADSTERRA_BANNERS,
  ADSTERRA_PLACEMENTS,
  type AdsterraBannerId,
  type AdsterraPlacementId,
  buildAdsterraBannerSrcDoc,
} from "./adsterraBanners";

export interface AdsterraBannerProps {
  unit: AdsterraBannerId;
  placementId: AdsterraPlacementId;
  className?: string;
  /** Lazy-load via IntersectionObserver (default true) */
  lazy?: boolean;
  /** Accessible label for the advertisement region */
  ariaLabel?: string;
}

/**
 * Isolated Adsterra Banner component.
 *
 * Renders the exact supplied Adsterra snippet inside a dedicated `srcDoc`
 * iframe with exact native dimensions so:
 * - Each banner has its own isolated `atOptions` scope.
 * - Multiple banners on the same page never overwrite each other's config.
 * - React re-renders never re-inject or duplicate external scripts.
 * - Container stays strictly bounded (`max-w-full overflow-hidden`) to prevent
 *   horizontal scrolling.
 */
export const AdsterraBanner = memo(function AdsterraBanner({
  unit,
  placementId,
  className = "",
  lazy = true,
  ariaLabel,
}: AdsterraBannerProps) {
  const config = ADSTERRA_BANNERS[unit];
  const placement = ADSTERRA_PLACEMENTS[placementId];
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [shouldMount, setShouldMount] = useState<boolean>(() => !lazy);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!lazy || shouldMount) return;
    const node = containerRef.current;
    if (!node) return;

    if (typeof IntersectionObserver === "undefined") {
      setShouldMount(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldMount(true);
          observer.disconnect();
        }
      },
      { rootMargin: "300px 0px" },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [lazy, shouldMount]);

  const srcDoc = useMemo(() => buildAdsterraBannerSrcDoc(config), [config]);

  if (!config.enabled || !placement.enabled) {
    return null;
  }

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label={ariaLabel ?? `Advertisement (${config.label})`}
      data-adsterra-banner={config.id}
      data-adsterra-placement={placementId}
      className={`w-full max-w-full overflow-hidden flex flex-col items-center justify-center ${className}`}
    >
      {shouldMount ? (
        <div
          className="flex flex-col items-center max-w-full overflow-hidden rounded-xl border border-border/40 bg-card/40 px-1 sm:px-2 py-1.5"
          style={{
            minHeight: loaded ? config.height + 24 : 0,
            transition: "min-height 200ms ease",
          }}
        >
          <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/70 mb-1 select-none">
            Advertisement
          </span>
          <div
            className="max-w-full overflow-hidden flex items-center justify-center"
            style={{ width: config.width, height: config.height }}
          >
            <iframe
              key={`${placementId}:${config.key}`}
              title={`Adsterra ${config.label}`}
              srcDoc={srcDoc}
              width={config.width}
              height={config.height}
              scrolling="no"
              frameBorder={0}
              loading={lazy ? "lazy" : "eager"}
              referrerPolicy="strict-origin-when-cross-origin"
              onLoad={() => setLoaded(true)}
              style={{
                width: `${config.width}px`,
                height: `${config.height}px`,
                maxWidth: "100%",
                border: 0,
                display: "block",
                overflow: "hidden",
                background: "transparent",
              }}
            />
          </div>
        </div>
      ) : (
        <div aria-hidden="true" className="h-1 w-full" />
      )}
    </div>
  );
});

type ViewportTier = "desktop" | "tablet" | "mobile";

function getViewportTier(): ViewportTier {
  if (typeof window === "undefined") return "desktop";
  const width = window.innerWidth;
  if (width >= 820) return "desktop";
  if (width >= 520) return "tablet";
  return "mobile";
}

export interface ResponsiveAdsterraBannerProps {
  placementId: AdsterraPlacementId;
  /** Banner rendered on >= 768px viewports */
  desktopUnit?: AdsterraBannerId;
  /** Banner rendered on 500px–767px viewports (falls back to mobileUnit if omitted) */
  tabletUnit?: AdsterraBannerId;
  /** Banner rendered on < 500px viewports (omitted = desktop-only placement) */
  mobileUnit?: AdsterraBannerId;
  className?: string;
  lazy?: boolean;
}

/**
 * Viewport-aware Adsterra Banner selector.
 *
 * Selects ONE appropriately sized banner for the active screen width so:
 * - Desktop banners (728x90, 468x60, 160x300, 160x600) never mount on mobile.
 * - Mobile screens receive compact 320x50 or 300x250 units that fit cleanly.
 * - No horizontal overflow or unnecessary hidden ad requests occur.
 */
export function ResponsiveAdsterraBanner({
  placementId,
  desktopUnit,
  tabletUnit,
  mobileUnit,
  className = "",
  lazy = true,
}: ResponsiveAdsterraBannerProps) {
  const [tier, setTier] = useState<ViewportTier>(() => getViewportTier());

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleResize = () => {
      const next = getViewportTier();
      setTier((prev) => (prev === next ? prev : next));
    };
    window.addEventListener("resize", handleResize, { passive: true });
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const selectedUnit: AdsterraBannerId | undefined =
    tier === "desktop"
      ? desktopUnit
      : tier === "tablet"
        ? (tabletUnit ?? mobileUnit)
        : mobileUnit;

  if (!selectedUnit) {
    return null;
  }

  return (
    <AdsterraBanner
      unit={selectedUnit}
      placementId={placementId}
      className={className}
      lazy={lazy}
    />
  );
}
