import { useEffect, useId, useRef, useState } from "react";
import { Globe, ShieldCheck } from "lucide-react";

export const PAYPAL_CLIENT_ID =
  "BAA_y_UyJYvXbRRKZaaFgE9xxBjDkqAFquHP9sDMurGCYm2WcvpKXokcvZzDobE56LlCbbaZq3JrAEXp-0";

export const PAYPAL_SDK_URL =
  `https://www.paypal.com/sdk/js?client-id=${PAYPAL_CLIENT_ID}&components=hosted-buttons&disable-funding=venmo&currency=USD`;

export const PAYPAL_HOSTED_BUTTON_ID = "UEH6G4E54WA4L";

export const PAYPAL_HOSTED_PAYMENT_URL =
  `https://www.paypal.com/ncp/payment/${PAYPAL_HOSTED_BUTTON_ID}`;

interface PayPalHostedButtonsInstance {
  render: (selector: string | HTMLElement) => Promise<void> | void;
}

interface PayPalNamespace {
  HostedButtons?: (options: {
    hostedButtonId: string;
  }) => PayPalHostedButtonsInstance;
}

declare global {
  interface Window {
    paypal?: PayPalNamespace;
  }
}

let sdkLoadPromise: Promise<PayPalNamespace> | null = null;

/**
 * Loads the official PayPal JavaScript SDK once per browser session.
 * Prevents duplicate script tags across React re-renders and route changes.
 */
export function loadPayPalSdk(): Promise<PayPalNamespace> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return Promise.reject(new Error("PayPal SDK requires a browser environment"));
  }

  if (window.paypal?.HostedButtons) {
    return Promise.resolve(window.paypal);
  }

  if (sdkLoadPromise) {
    return sdkLoadPromise;
  }

  sdkLoadPromise = new Promise<PayPalNamespace>((resolve, reject) => {
    const existing = Array.from(document.querySelectorAll<HTMLScriptElement>("script")).find(
      (s) => s.src === PAYPAL_SDK_URL || s.getAttribute("src") === PAYPAL_SDK_URL,
    );

    if (existing) {
      if (window.paypal?.HostedButtons) {
        resolve(window.paypal);
        return;
      }
      existing.addEventListener(
        "load",
        () => {
          if (window.paypal?.HostedButtons) {
            resolve(window.paypal);
          } else {
            sdkLoadPromise = null;
            reject(new Error("PayPal HostedButtons component unavailable"));
          }
        },
        { once: true },
      );
      existing.addEventListener(
        "error",
        () => {
          sdkLoadPromise = null;
          reject(new Error("Failed to load PayPal SDK"));
        },
        { once: true },
      );
      return;
    }

    const script = document.createElement("script");
    script.src = PAYPAL_SDK_URL;
    script.async = true;
    script.setAttribute("data-paypal-sdk", "hosted-buttons");
    script.onload = () => {
      if (window.paypal?.HostedButtons) {
        resolve(window.paypal);
      } else {
        sdkLoadPromise = null;
        reject(new Error("PayPal HostedButtons component unavailable"));
      }
    };
    script.onerror = () => {
      sdkLoadPromise = null;
      reject(new Error("Failed to load PayPal SDK"));
    };
    document.head.appendChild(script);
  });

  return sdkLoadPromise;
}

/**
 * Reset helper for unit tests only.
 */
export function __resetPayPalSdkLoaderForTests(): void {
  sdkLoadPromise = null;
}

/**
 * Official PayPal Hosted Buttons SDK (Stacked Buttons) component.
 * Renders PayPal's stacked USD payment interface (Venmo disabled) into a
 * dedicated container with single-render protection.
 */
export function PayPalStackedButtons({
  className = "",
}: {
  className?: string;
}) {
  const reactId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const containerId = `paypal-container-${PAYPAL_HOSTED_BUTTON_ID}-${reactId}`;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const renderedRef = useRef(false);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    let active = true;
    const container = containerRef.current;
    if (!container || renderedRef.current) return;

    loadPayPalSdk()
      .then(async (paypal) => {
        if (!active || !containerRef.current || renderedRef.current) return;
        if (!paypal.HostedButtons) {
          setStatus("error");
          return;
        }
        renderedRef.current = true;
        containerRef.current.innerHTML = "";
        await paypal
          .HostedButtons({ hostedButtonId: PAYPAL_HOSTED_BUTTON_ID })
          .render(`#${containerId}`);
        if (active) setStatus("ready");
      })
      .catch(() => {
        if (active) setStatus("error");
      });

    return () => {
      active = false;
    };
  }, [containerId]);

  return (
    <div
      className={`w-full max-w-full overflow-hidden ${className}`}
      data-paypal-widget="stacked-buttons"
    >
      {status === "loading" && (
        <div className="py-3 text-center text-xs text-muted-foreground">
          Loading PayPal checkout options…
        </div>
      )}
      <div
        id={containerId}
        ref={containerRef}
        className="w-full max-w-[360px] mx-auto"
      />
      {status === "error" && (
        <p className="mt-2 text-center text-xs text-muted-foreground">
          Use the official PayPal button below to complete your USD contribution securely on PayPal.
        </p>
      )}
    </div>
  );
}

/**
 * Official PayPal Single Payment Button (Hosted Payment Form).
 * Preserves exact PayPal hosted URL, button ID, styling, and branding assets.
 */
export function PayPalSingleButton({
  className = "",
}: {
  className?: string;
}) {
  return (
    <div
      className={`inline-flex max-w-full justify-center ${className}`}
      data-paypal-widget="single-hosted-button"
    >
      <style>{`
        .pp-UEH6G4E54WA4L {
          text-align: center;
          border: none;
          border-radius: 0.25rem;
          min-width: 11.625rem;
          padding: 0 2rem;
          height: 2.625rem;
          font-weight: bold;
          background-color: #FFD140;
          color: #000000;
          font-family: "Helvetica Neue", Arial, sans-serif;
          font-size: 1rem;
          line-height: 1.25rem;
          cursor: pointer;
          transition: filter 150ms ease;
        }
        .pp-UEH6G4E54WA4L:hover {
          filter: brightness(0.96);
        }
      `}</style>

      <form
        action={PAYPAL_HOSTED_PAYMENT_URL}
        method="post"
        target="_blank"
        style={{
          display: "inline-grid",
          justifyItems: "center",
          alignContent: "start",
          gap: "0.5rem",
          maxWidth: "100%",
        }}
      >
        <input
          className="pp-UEH6G4E54WA4L"
          type="submit"
          value="Pay Now"
        />

        <img
          src="https://www.paypalobjects.com/images/Debit_Credit.svg"
          alt="Debit and credit cards accepted"
          className="max-w-full h-auto"
        />

        <section style={{ fontSize: "0.75rem" }}>
          Powered by{" "}
          <img
            src="https://www.paypalobjects.com/paypal-ui/logos/svg/paypal-wordmark-color.svg"
            alt="PayPal"
            style={{ height: "0.875rem", verticalAlign: "middle", display: "inline" }}
          />
        </section>
      </form>
    </div>
  );
}

/**
 * Full PayPal International Giving Card combining the Stacked Buttons SDK
 * interface and the Single Hosted Payment Form for the Giving page.
 */
export function PayPalDonationCard({
  id = "paypal",
  heading = "Donate with PayPal (USD)",
  subtitle = "For international supporters and USD contributions. Processed securely through PayPal — no card details are collected or stored on JCTM.",
  className = "",
}: {
  id?: string;
  heading?: string;
  subtitle?: string;
  className?: string;
}) {
  return (
    <section
      id={id}
      aria-label="Donate with PayPal"
      className={`glass-panel rounded-2xl p-6 sm:p-8 border border-[#0070BA]/25 bg-gradient-to-br from-[#0070BA]/[0.04] via-card to-card ${className}`}
    >
      <div className="text-center mb-6">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#0070BA] bg-[#0070BA]/10 border border-[#0070BA]/20 rounded-full px-3.5 py-1 mb-3">
          <Globe className="h-3.5 w-3.5" /> International USD Giving
        </span>
        <h2 className="text-2xl font-serif font-bold text-primary mb-2">
          {heading}
        </h2>
        <p className="text-sm text-muted-foreground max-w-lg mx-auto leading-relaxed">
          {subtitle}
        </p>
      </div>

      {/* Stacked Buttons via Official PayPal Hosted Buttons SDK */}
      <div className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground text-center mb-3">
          Express Checkout (PayPal &amp; Cards)
        </p>
        <PayPalStackedButtons />
      </div>

      <div className="relative flex items-center justify-center my-5">
        <div className="border-t border-border/60 w-full" />
        <span className="px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground bg-card shrink-0">
          Or Direct PayPal Checkout
        </span>
        <div className="border-t border-border/60 w-full" />
      </div>

      {/* Single Payment Button via Official PayPal Hosted Payment Form */}
      <div className="flex justify-center py-1">
        <PayPalSingleButton />
      </div>

      <div className="mt-6 pt-4 border-t border-border/50 flex flex-wrap items-center justify-center gap-4 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 text-[#0070BA]" /> Official PayPal HTTPS Checkout
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Globe className="h-3.5 w-3.5 text-[#0070BA]" /> USD Currency
        </span>
      </div>
    </section>
  );
}
