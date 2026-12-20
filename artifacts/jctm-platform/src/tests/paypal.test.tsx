import { afterEach, describe, it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import {
  PAYPAL_CLIENT_ID,
  PAYPAL_HOSTED_BUTTON_ID,
  PAYPAL_HOSTED_PAYMENT_URL,
  PAYPAL_SDK_URL,
  PayPalDonationCard,
  PayPalSingleButton,
  PayPalStackedButtons,
  __resetPayPalSdkLoaderForTests,
} from "@/components/payments/PayPalPayment";

describe("PayPal payment integration", () => {
  afterEach(() => {
    __resetPayPalSdkLoaderForTests();
    delete window.paypal;
    document
      .querySelectorAll('script[data-paypal-sdk="hosted-buttons"]')
      .forEach((el) => el.remove());
  });

  it("uses the exact supplied PayPal Client ID, SDK URL, Hosted Button ID, and payment URL", () => {
    expect(PAYPAL_CLIENT_ID).toBe(
      "BAA_y_UyJYvXbRRKZaaFgE9xxBjDkqAFquHP9sDMurGCYm2WcvpKXokcvZzDobE56LlCbbaZq3JrAEXp-0",
    );
    expect(PAYPAL_SDK_URL).toBe(
      "https://www.paypal.com/sdk/js?client-id=BAA_y_UyJYvXbRRKZaaFgE9xxBjDkqAFquHP9sDMurGCYm2WcvpKXokcvZzDobE56LlCbbaZq3JrAEXp-0&components=hosted-buttons&disable-funding=venmo&currency=USD",
    );
    expect(PAYPAL_HOSTED_BUTTON_ID).toBe("UEH6G4E54WA4L");
    expect(PAYPAL_HOSTED_PAYMENT_URL).toBe(
      "https://www.paypal.com/ncp/payment/UEH6G4E54WA4L",
    );
  });

  it("renders the official single hosted payment form with exact action, method, button class, and branding", () => {
    const { container } = render(<PayPalSingleButton />);
    const form = container.querySelector("form");
    expect(form).not.toBeNull();
    expect(form?.getAttribute("action")).toBe(
      "https://www.paypal.com/ncp/payment/UEH6G4E54WA4L",
    );
    expect(form?.getAttribute("method")).toBe("post");
    expect(form?.getAttribute("target")).toBe("_blank");

    const submit = screen.getByRole("button", { name: "Pay Now" });
    expect(submit).toHaveClass("pp-UEH6G4E54WA4L");
    expect(submit).toHaveAttribute("type", "submit");

    const cardsImg = screen.getByAltText("Debit and credit cards accepted");
    expect(cardsImg).toHaveAttribute(
      "src",
      "https://www.paypalobjects.com/images/Debit_Credit.svg",
    );

    const wordmark = screen.getByAltText("PayPal");
    expect(wordmark).toHaveAttribute(
      "src",
      "https://www.paypalobjects.com/paypal-ui/logos/svg/paypal-wordmark-color.svg",
    );
  });

  it("loads the PayPal SDK script once and initializes HostedButtons with UEH6G4E54WA4L", async () => {
    const renderSpy = vi.fn();
    const hostedButtonsSpy = vi.fn(() => ({ render: renderSpy }));

    render(
      <>
        <PayPalStackedButtons />
        <PayPalStackedButtons />
      </>,
    );

    const scripts = document.querySelectorAll<HTMLScriptElement>(
      'script[data-paypal-sdk="hosted-buttons"]',
    );
    expect(scripts).toHaveLength(1);
    expect(scripts[0].getAttribute("src")).toBe(PAYPAL_SDK_URL);

    window.paypal = { HostedButtons: hostedButtonsSpy };
    scripts[0].dispatchEvent(new Event("load"));

    await waitFor(() => {
      expect(hostedButtonsSpy).toHaveBeenCalledTimes(2);
    });
    expect(hostedButtonsSpy).toHaveBeenCalledWith({
      hostedButtonId: "UEH6G4E54WA4L",
    });
    expect(renderSpy).toHaveBeenCalledTimes(2);
  });

  it("renders the full PayPalDonationCard with both stacked buttons and single hosted payment button", () => {
    render(<PayPalDonationCard />);
    expect(screen.getByText("Donate with PayPal (USD)")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pay Now" })).toBeInTheDocument();
    expect(
      document.querySelector('[data-paypal-widget="stacked-buttons"]'),
    ).not.toBeNull();
    expect(
      document.querySelector('[data-paypal-widget="single-hosted-button"]'),
    ).not.toBeNull();
  });
});
