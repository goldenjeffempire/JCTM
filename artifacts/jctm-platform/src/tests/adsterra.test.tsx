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
});
