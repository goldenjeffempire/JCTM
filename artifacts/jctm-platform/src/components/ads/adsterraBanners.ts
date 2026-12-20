/**
 * Centralized Adsterra Banner Advertising Configuration
 *
 * Holds all six supplied Adsterra banner units (exact keys, script URLs,
 * dimensions, and configuration parameters) plus a placement registry so any
 * individual unit or placement can be enabled, disabled, or repositioned from
 * one file.
 */

export type AdsterraBannerId =
  | "banner468x60"
  | "banner160x300"
  | "banner320x50"
  | "banner300x250"
  | "banner160x600"
  | "banner728x90";

export interface AdsterraBannerConfig {
  id: AdsterraBannerId;
  label: string;
  key: string;
  format: "iframe";
  width: number;
  height: number;
  params: Record<string, never>;
  scriptSrc: string;
  enabled: boolean;
}

export const ADSTERRA_BANNERS: Record<AdsterraBannerId, AdsterraBannerConfig> = {
  banner468x60: {
    id: "banner468x60",
    label: "Banner 468 × 60",
    key: "d56cf856bbb573e620a9c5749795f345",
    format: "iframe",
    width: 468,
    height: 60,
    params: {},
    scriptSrc: "https://bauval.org/22/d56cf856bbb573e620a9c5749795f345",
    enabled: true,
  },
  banner160x300: {
    id: "banner160x300",
    label: "Banner 160 × 300",
    key: "5a9300d5e6f7befe36f09f6fca456ff8",
    format: "iframe",
    width: 160,
    height: 300,
    params: {},
    scriptSrc: "https://bauval.org/22/5a9300d5e6f7befe36f09f6fca456ff8",
    enabled: true,
  },
  banner320x50: {
    id: "banner320x50",
    label: "Banner 320 × 50",
    key: "0f8a7df4729040db6e3082a619804218",
    format: "iframe",
    width: 320,
    height: 50,
    params: {},
    scriptSrc: "https://bauval.org/22/0f8a7df4729040db6e3082a619804218",
    enabled: true,
  },
  banner300x250: {
    id: "banner300x250",
    label: "Banner 300 × 250",
    key: "e442f8ecdd8395cd90df013e3021463c",
    format: "iframe",
    width: 300,
    height: 250,
    params: {},
    scriptSrc: "https://bauval.org/22/e442f8ecdd8395cd90df013e3021463c",
    enabled: true,
  },
  banner160x600: {
    id: "banner160x600",
    label: "Banner 160 × 600",
    key: "1790469284e54bd50444b2ce9935cfb8",
    format: "iframe",
    width: 160,
    height: 600,
    params: {},
    scriptSrc: "https://bauval.org/22/1790469284e54bd50444b2ce9935cfb8",
    enabled: true,
  },
  banner728x90: {
    id: "banner728x90",
    label: "Banner 728 × 90",
    key: "3d62764ba127f98cd6a1597cbfcafb33",
    format: "iframe",
    width: 728,
    height: 90,
    params: {},
    scriptSrc: "https://bauval.org/22/3d62764ba127f98cd6a1597cbfcafb33",
    enabled: true,
  },
};

export type AdsterraPlacementId =
  | "home-top"
  | "home-footer-adjacent"
  | "sermons-feed"
  | "sermon-detail-sidebar-rect"
  | "sermon-detail-sidebar-skyscraper"
  | "blog-sidebar-rect"
  | "blog-sidebar-vertical"
  | "blog-post-header"
  | "blog-post-footer"
  | "devotion-mid"
  | "events-header"
  | "topics-mid";

export const ADSTERRA_PLACEMENTS: Record<
  AdsterraPlacementId,
  { enabled: boolean; description: string }
> = {
  "home-top": {
    enabled: true,
    description: "Home page horizontal leaderboard below featured section (728x90 / 468x60 / 320x50)",
  },
  "home-footer-adjacent": {
    enabled: true,
    description: "Home page footer-adjacent horizontal banner (728x90 / 468x60 / 320x50)",
  },
  "sermons-feed": {
    enabled: true,
    description: "Sermons library in-feed horizontal separator (728x90 / 468x60 / 320x50)",
  },
  "sermon-detail-sidebar-rect": {
    enabled: true,
    description: "Sermon detail desktop sidebar rectangle (300x250)",
  },
  "sermon-detail-sidebar-skyscraper": {
    enabled: true,
    description: "Sermon detail long desktop sidebar wide skyscraper (160x600)",
  },
  "blog-sidebar-rect": {
    enabled: true,
    description: "Blog sidebar medium rectangle (300x250)",
  },
  "blog-sidebar-vertical": {
    enabled: true,
    description: "Blog desktop sidebar vertical banner (160x300)",
  },
  "blog-post-header": {
    enabled: true,
    description: "Blog article below header horizontal banner (468x60 / 320x50)",
  },
  "blog-post-footer": {
    enabled: true,
    description: "Blog article below content rectangle (300x250)",
  },
  "devotion-mid": {
    enabled: true,
    description: "Daily devotion horizontal banner below reading section (468x60 / 320x50)",
  },
  "events-header": {
    enabled: true,
    description: "Events page horizontal banner below page header (728x90 / 468x60 / 320x50)",
  },
  "topics-mid": {
    enabled: true,
    description: "Topics page horizontal banner between topic cards and CTA (468x60 / 320x50)",
  },
};

/**
 * Builds an isolated HTML document (`srcDoc`) for a single Adsterra banner unit.
 *
 * Running each banner inside its own `srcDoc` iframe guarantees:
 * 1. An isolated `window.atOptions` per unit — zero cross-banner overwrite conflicts.
 * 2. Native synchronous `<script>` execution so Adsterra's `document.write()` works
 *    reliably inside a React SPA.
 * 3. Exact preservation of the supplied `atOptions` object, `data-cfasync="false"`,
 *    and script URL.
 */
export function buildAdsterraBannerSrcDoc(config: AdsterraBannerConfig): string {
  return [
    "<!doctype html>",
    '<html lang="en">',
    "<head>",
    '<meta charset="utf-8" />',
    '<meta name="viewport" content="width=device-width,initial-scale=1" />',
    "<style>html,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:transparent;display:flex;align-items:center;justify-content:center;}</style>",
    "</head>",
    "<body>",
    "<script>",
    "  atOptions = {",
    `    'key': '${config.key}',`,
    `    'format': '${config.format}',`,
    `    'height': ${config.height},`,
    `    'width': ${config.width},`,
    "    'params': {}",
    "  };",
    "</script>",
    `<script data-cfasync="false" src="${config.scriptSrc}"></script>`,
    "</body>",
    "</html>",
  ].join("\n");
}
