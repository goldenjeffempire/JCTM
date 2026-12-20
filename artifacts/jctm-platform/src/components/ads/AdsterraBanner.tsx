import { memo, useEffect, useRef, useState } from "react";
import {
  ADSTERRA_BANNERS,
  ADSTERRA_PLACEMENTS,
  type AdsterraBannerId,
  type AdsterraPlacementId,
} from "./adsterraBanners";

declare global {
  interface Window {
    atOptions?: {
      key: string;
      format: "iframe";
      height: number;
      width: number;
      params: Record<string, never>;
    };
  }
}

/**
 * Serialized queue so multiple Adsterra banners on the same page initialize
 * one at a time on the real jctm.org.ng document without ever overwriting
 * each other's global `window.atOptions`.
 */
let bannerInitQueue: Promise<void> = Promise.resolve();

function enqueueBannerInit(task: () => Promise<void>): void {
  bannerInitQueue = bannerInitQueue.then(task, task);
}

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
 * Adsterra Banner component.
 *
 * Mounts each supplied Adsterra banner script directly in its DOM slot on the
 * real `jctm.org.ng` document (preserving real hostname & Referer for Adsterra
 * verification) while serializing `window.atOptions` initialization through a
 * strict queue so concurrent banners never collide.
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
  const slotRef = useRef<HTMLDivElement | null>(null);
  const injectedKeyRef = useRef<string | null>(null);
  const [shouldMount, setShouldMount] = useState<boolean>(() => !lazy);
  const [hasContent, setHasContent] = useState(false);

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

  useEffect(() => {
    if (!shouldMount || !config.enabled || !placement.enabled) return;
    const slot = slotRef.current;
    if (!slot) return;

    const instanceToken = `${placementId}:${config.key}`;
    if (injectedKeyRef.current === instanceToken) return;
    injectedKeyRef.current = instanceToken;

    let cancelled = false;

    enqueueBannerInit(
      () =>
        new Promise<void>((resolve) => {
          if (cancelled || !slotRef.current || !slotRef.current.isConnected) {
            resolve();
            return;
          }

          const target = slotRef.current;
          target.innerHTML = "";

          // Set exact Adsterra atOptions immediately before injecting the script
          window.atOptions = {
            key: config.key,
            format: config.format,
            height: config.height,
            width: config.width,
            params: {},
          };

          const script = document.createElement("script");
          script.type = "text/javascript";
          script.setAttribute("data-cfasync", "false");
          script.src = config.scriptSrc;

          let settled = false;
          const finish = (loadedOk: boolean) => {
            if (settled) return;
            settled = true;
            window.clearTimeout(timer);
            if (!cancelled && loadedOk) {
              setHasContent(true);
            }
            // Brief yield so Adsterra's synchronous invoke code reads atOptions
            // before the next queued banner updates window.atOptions.
            window.setTimeout(resolve, 60);
          };

          const timer = window.setTimeout(() => finish(false), 5000);
          script.onload = () => finish(true);
          script.onerror = () => finish(false);

          target.appendChild(script);
        }),
    );

    return () => {
      cancelled = true;
    };
  }, [shouldMount, config, placement.enabled, placementId]);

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
            minHeight: hasContent ? config.height + 24 : undefined,
          }}
        >
          <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/70 mb-1 select-none">
            Advertisement
          </span>
          <div
            ref={slotRef}
            data-adsterra-slot={config.key}
            className="max-w-full overflow-hidden flex items-center justify-center"
            style={{
              width: config.width,
              minHeight: hasContent ? config.height : 0,
              maxWidth: "100%",
            }}
          />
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
  /** Banner rendered on >= 820px viewports */
  desktopUnit?: AdsterraBannerId;
  /** Banner rendered on 520px–819px viewports (falls back to mobileUnit if omitted) */
  tabletUnit?: AdsterraBannerId;
  /** Banner rendered on < 520px viewports (omitted = desktop-only placement) */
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
      key={`${placementId}:${selectedUnit}`}
      unit={selectedUnit}
      placementId={placementId}
      className={className}
      lazy={lazy}
    />
  );
}
