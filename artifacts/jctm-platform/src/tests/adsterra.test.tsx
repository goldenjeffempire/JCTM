import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import {
  ADSTERRA_POPUNDER_SRC,
  ADSTERRA_SMARTLINK_URL,
  ADSTERRA_SOCIAL_BAR_SRC,
  AdsterraSmartlink,
} from "@/components/ads/AdsterraSmartlink";
import {
  ADSTERRA_BANNERS,
  buildAdsterraBannerSrcDoc,
} from "@/components/ads/adsterraBanners";
import {
  AdsterraBanner,
  ResponsiveAdsterraBanner,
} from "@/components/ads/AdsterraBanner";
import { ADSENSE_ENABLED, AdSlot, ADSENSE_SLOTS } from "@/components/ads/AdSense";

vi.mock("wouter", () => ({
  useLocation: () => ["/" as string, () => {}] as [string, () => void],
}));

describe("Adsterra advertising integration", () => {
  const indexHtml = readFileSync(
    path.resolve(process.cwd(), "index.html"),
    "utf8",
  );

  it("places exactly one Popunder script with data-cfasync='false' immediately before </head>", () => {
    const popunderTag = `<script data-cfasync="false" src="${ADSTERRA_POPUNDER_SRC}"></script>`;
    const matches = indexHtml.split(popunderTag).length - 1;
    expect(matches).toBe(1);

    const headCloseMatch = indexHtml.match(
      new RegExp(
        `${popunderTag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*</head>`,
      ),
    );
    expect(headCloseMatch).not.toBeNull();
  });

  it("places exactly one Social Bar script with data-cfasync='false' immediately before </body>", () => {
    const socialBarTag = `<script data-cfasync="false" src="${ADSTERRA_SOCIAL_BAR_SRC}"></script>`;
    const matches = indexHtml.split(socialBarTag).length - 1;
    expect(matches).toBe(1);

    const bodyCloseMatch = indexHtml.match(
      new RegExp(
        `${socialBarTag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*</body>`,
      ),
    );
    expect(bodyCloseMatch).not.toBeNull();
  });

  it("never places </head> or </body> inside HTML comments (prevents Vite bundle comment-out)", () => {
    const comments = indexHtml.match(/<!--[\s\S]*?-->/g) ?? [];
    for (const comment of comments) {
      expect(comment).not.toMatch(/<\/head>/i);
      expect(comment).not.toMatch(/<\/body>/i);
    }
  });

  it("removes Google AdSense scripts and verification meta tags from index.html", () => {
    expect(indexHtml).not.toContain("pagead2.googlesyndication.com");
    expect(indexHtml).not.toContain("google-adsense-account");
  });

  it("disables AdSense slots in React so no AdSense markup is rendered", () => {
    expect(ADSENSE_ENABLED).toBe(false);
    const { container } = render(<AdSlot slot={ADSENSE_SLOTS.homeHero} />);
    expect(container.firstChild).toBeNull();
  });

  it("renders clearly labeled, accessible Smartlink anchors in card and compact variants", () => {
    const { rerender } = render(<AdsterraSmartlink variant="card" />);
    const cardLink = screen.getByRole("link", { name: /explore partner offer/i });
    expect(cardLink).toHaveAttribute("href", ADSTERRA_SMARTLINK_URL);
    expect(cardLink).toHaveAttribute("target", "_blank");
    expect(cardLink.getAttribute("rel")).toContain("noopener");
    expect(cardLink.getAttribute("rel")).toContain("noreferrer");
    expect(cardLink.getAttribute("rel")).toContain("sponsored");
    expect(screen.getByText("Sponsored")).toBeInTheDocument();

    rerender(<AdsterraSmartlink variant="compact" />);
    const compactLink = screen.getByRole("link", { name: /explore partner offer/i });
    expect(compactLink).toHaveAttribute("href", ADSTERRA_SMARTLINK_URL);
    expect(compactLink).toHaveAttribute("target", "_blank");
    expect(compactLink.getAttribute("rel")).toContain("sponsored");
  });

  it("configures all six supplied Adsterra banner units with exact keys, dimensions, and script URLs", () => {
    const expected = [
      { id: "banner468x60", key: "d56cf856bbb573e620a9c5749795f345", width: 468, height: 60 },
      { id: "banner160x300", key: "5a9300d5e6f7befe36f09f6fca456ff8", width: 160, height: 300 },
      { id: "banner320x50", key: "0f8a7df4729040db6e3082a619804218", width: 320, height: 50 },
      { id: "banner300x250", key: "e442f8ecdd8395cd90df013e3021463c", width: 300, height: 250 },
      { id: "banner160x600", key: "1790469284e54bd50444b2ce9935cfb8", width: 160, height: 600 },
      { id: "banner728x90", key: "3d62764ba127f98cd6a1597cbfcafb33", width: 728, height: 90 },
    ] as const;

    for (const item of expected) {
      const cfg = ADSTERRA_BANNERS[item.id];
      expect(cfg.key).toBe(item.key);
      expect(cfg.format).toBe("iframe");
      expect(cfg.width).toBe(item.width);
      expect(cfg.height).toBe(item.height);
      expect(cfg.params).toEqual({});
      expect(cfg.scriptSrc).toBe(`https://bauval.org/22/${item.key}`);

      const srcDoc = buildAdsterraBannerSrcDoc(cfg);
      expect(srcDoc).toContain(`'key': '${item.key}'`);
      expect(srcDoc).toContain(`'height': ${item.height}`);
      expect(srcDoc).toContain(`'width': ${item.width}`);
      expect(srcDoc).toContain(`<script data-cfasync="false" src="https://bauval.org/22/${item.key}"></script>`);
    }
  });

  it("serializes multiple banners on the real document without atOptions collisions", async () => {
    render(
      <>
        <AdsterraBanner unit="banner728x90" placementId="home-top" lazy={false} />
        <AdsterraBanner unit="banner300x250" placementId="blog-sidebar-rect" lazy={false} />
      </>,
    );

    // Wait for first queued banner script to be injected into its slot
    await new Promise((r) => setTimeout(r, 20));
    const firstSlot = document.querySelector('[data-adsterra-slot="3d62764ba127f98cd6a1597cbfcafb33"]');
    const firstScript = firstSlot?.querySelector("script");
    expect(firstScript).not.toBeNull();
    expect(firstScript?.getAttribute("data-cfasync")).toBe("false");
    expect(firstScript?.getAttribute("src")).toBe("https://bauval.org/22/3d62764ba127f98cd6a1597cbfcafb33");
    expect(window.atOptions?.key).toBe("3d62764ba127f98cd6a1597cbfcafb33");

    // Second banner must wait until first script finishes before overwriting window.atOptions
    const secondSlot = document.querySelector('[data-adsterra-slot="e442f8ecdd8395cd90df013e3021463c"]');
    expect(secondSlot?.querySelector("script")).toBeNull();

    // Simulate first script load completing -> second banner initializes cleanly
    firstScript?.dispatchEvent(new Event("load"));
    await new Promise((r) => setTimeout(r, 100));
    const secondScript = secondSlot?.querySelector("script");
    expect(secondScript).not.toBeNull();
    expect(secondScript?.getAttribute("data-cfasync")).toBe("false");
    expect(secondScript?.getAttribute("src")).toBe("https://bauval.org/22/e442f8ecdd8395cd90df013e3021463c");
    expect(window.atOptions?.key).toBe("e442f8ecdd8395cd90df013e3021463c");
    secondScript?.dispatchEvent(new Event("load"));
    await new Promise((r) => setTimeout(r, 80));
  });

  it("selects viewport-appropriate banners and hides desktop-only units on mobile", () => {
    const originalWidth = window.innerWidth;
    try {
      Object.defineProperty(window, "innerWidth", { writable: true, configurable: true, value: 390 });
      const { unmount } = render(
        <>
          <ResponsiveAdsterraBanner
            placementId="home-top"
            desktopUnit="banner728x90"
            tabletUnit="banner468x60"
            mobileUnit="banner320x50"
            lazy={false}
          />
          <ResponsiveAdsterraBanner
            placementId="sermon-detail-sidebar-skyscraper"
            desktopUnit="banner160x600"
            lazy={false}
          />
        </>,
      );

      const mobileSlots = document.querySelectorAll("[data-adsterra-slot]");
      expect(mobileSlots).toHaveLength(1);
      expect(mobileSlots[0].getAttribute("data-adsterra-slot")).toBe("0f8a7df4729040db6e3082a619804218");
      unmount();

      Object.defineProperty(window, "innerWidth", { writable: true, configurable: true, value: 1280 });
      render(
        <ResponsiveAdsterraBanner
          placementId="home-top"
          desktopUnit="banner728x90"
          tabletUnit="banner468x60"
          mobileUnit="banner320x50"
          lazy={false}
        />,
      );

      const desktopSlots = document.querySelectorAll("[data-adsterra-slot]");
      expect(desktopSlots).toHaveLength(1);
      expect(desktopSlots[0].getAttribute("data-adsterra-slot")).toBe("3d62764ba127f98cd6a1597cbfcafb33");
    } finally {
      Object.defineProperty(window, "innerWidth", { writable: true, configurable: true, value: originalWidth });
    }
  });
});
