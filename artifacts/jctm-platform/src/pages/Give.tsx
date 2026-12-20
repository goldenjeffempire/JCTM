import { useState, useEffect } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { T } from "@/components/T";
import { Layout } from "@/components/layout/Layout";
import { SEO } from "@/components/SEO";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { motion } from "framer-motion";
import { Heart, Shield, Star, CheckCircle, Globe, Copy, Check } from "lucide-react";
import { toast } from "sonner";
import { useGeo } from "@/contexts/GeoContext";
import { TempleAppCTAStrip } from "@/components/TempleAppCTAStrip";
import { PayPalDonationCard } from "@/components/payments/PayPalPayment";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

const PRESET_NGN = [1000, 2000, 5000, 10000, 20000, 50000];
const PRESET_USD = [5, 10, 25, 50, 100, 250];

const GIVING_TYPES = [
  { id: "tithe", label: "Tithe", icon: "🏛️" },
  { id: "offering", label: "Offering", icon: "🙏" },
  { id: "missions", label: "Missions", icon: "🌍" },
];

export default function Give() {
  const { t } = useLanguage();
  const { geo, isNigeria, isLoading: geoLoading } = useGeo();
  const [currency, setCurrency] = useState<"NGN" | "USD">("NGN");
  const [geoDetected, setGeoDetected] = useState(false);
  const [amount, setAmount] = useState("");
  const [givingType, setGivingType] = useState("offering");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [step, setStep] = useState<"form" | "success">("form");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copiedAccount, setCopiedAccount] = useState<string | null>(null);

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedAccount(text);
      toast.success(`${label} copied!`);
      setTimeout(() => setCopiedAccount(null), 2000);
    }).catch(() => toast.error("Failed to copy to clipboard"));
  };

  const presets = currency === "NGN" ? PRESET_NGN : PRESET_USD;
  const symbol = currency === "NGN" ? "₦" : "$";

  useEffect(() => { document.title = "Give | JCTM Digital Sanctuary"; }, []);

  useEffect(() => {
    if (geoLoading || geoDetected) return;
    if (geo) {
      setCurrency(isNigeria ? "NGN" : "USD");
      setGeoDetected(true);
    }
  }, [geo, geoLoading, isNigeria, geoDetected]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = parseFloat(amount);
    if (!numAmount || numAmount <= 0) { setError("Please enter a valid amount."); return; }
    if (!email) { setError("Email is required for payment confirmation."); return; }
    setError("");
    setLoading(true);

    try {
      const res = await fetch(`${BASE}/api/giving/initiate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: numAmount,
          currency,
          givingType,
          donorName: name || undefined,
          donorEmail: email,
        }),
      });
      const data = await res.json();
      if (res.ok && data.paymentUrl) {
        toast.success("Redirecting to payment...", {
          description: "You will be securely redirected to complete your giving.",
        });
        window.location.href = data.paymentUrl;
      } else if (res.ok) {
        setStep("success");
        toast.success("Payment Processed", {
          description: "Your gift has been received. May God multiply it back to you.",
        });
      } else {
        setError(data.error ?? "Payment could not be initiated. Please try again.");
      }
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  if (step === "success") {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-24 flex justify-center">
          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="glass-panel rounded-3xl p-12 max-w-md text-center border border-accent/20">
            <CheckCircle className="h-14 w-14 text-accent mx-auto mb-5" />
            <h2 className="text-3xl font-serif font-bold text-primary mb-3">Thank You!</h2>
            <p className="text-muted-foreground mb-6">Your giving has been received. May God multiply it back to you a hundredfold.</p>
            <p className="text-accent italic font-medium mb-8">"Give, and it will be given to you — pressed down, shaken together, running over." — Luke 6:38</p>
            <Button onClick={() => { setStep("form"); setAmount(""); }} className="rounded-full bg-accent text-white hover:bg-accent/90 px-8">Give Again</Button>
          </motion.div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <SEO
        title="Give to JCTM — Support Jesus Christ Temple Ministry"
        description="Give online to support Jesus Christ Temple Ministry (JCTM). Sow into the Correction Mandate, Temple TV broadcasts, and the spread of apostolic Christianity across Nigeria and the world."
        path="/give"
        keywords="give to JCTM, donate Jesus Christ Temple Ministry, support Temple TV, tithe JCTM, offering JCTM Nigeria, church donation Nigeria online, support holiness ministry Nigeria"
        breadcrumbs={[
          { name: "Home", url: "https://jctm.org.ng/" },
          { name: "Give", url: "https://jctm.org.ng/give" },
        ]}
        jsonLd={[
          {
            "@context": "https://schema.org",
            "@type": "DonateAction",
            "name": "Give to Jesus Christ Temple Ministry (JCTM)",
            "description": "Support the Correction Mandate, Temple TV broadcasts, and the spread of apostolic Christianity worldwide through JCTM.",
            "url": "https://jctm.org.ng/give",
            "recipient": {
              "@type": "ReligiousOrganization",
              "name": "Jesus Christ Temple Ministry (JCTM)",
              "url": "https://jctm.org.ng",
              "address": {
                "@type": "PostalAddress",
                "addressLocality": "Warri",
                "addressRegion": "Delta State",
                "addressCountry": "NG"
              }
            }
          },
          {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            "mainEntity": [
              {
                "@type": "Question",
                "name": "How can I give to JCTM online?",
                "acceptedAnswer": {
                  "@type": "Answer",
                  "text": "You can give to Jesus Christ Temple Ministry (JCTM) online at jctm.org.ng/give. We accept Naira (NGN) payments via Paystack and US Dollar (USD) payments via PayPal and Stripe, as well as direct bank transfers. You can give tithes, offerings, or missions support to fund Temple TV broadcasts and the Correction Mandate outreach."
                }
              },
              {
                "@type": "Question",
                "name": "What does my giving to JCTM support?",
                "acceptedAnswer": {
                  "@type": "Answer",
                  "text": "Your giving to JCTM supports: Temple TV YouTube broadcasts reaching 40+ nations, the Correction Mandate outreach, church programmes and events in Warri, printing of discipleship materials, and caring for ministry workers dedicated to spreading apostolic Christianity."
                }
              }
            ]
          }
        ]}
      />
      <div className="container mx-auto px-4 py-16">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="text-center mb-12">
          <span className="inline-block text-xs font-semibold text-accent uppercase tracking-widest mb-4 border border-accent/30 rounded-full px-4 py-1.5">Kingdom Giving</span>
          <h1 className="text-4xl md:text-5xl font-serif font-bold text-primary mb-4"><T>Give to the Ministry</T></h1>
          <p className="text-muted-foreground text-lg max-w-xl mx-auto">Your generosity fuels the Correction Mandate and takes the Gospel to the nations.</p>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-8 max-w-5xl mx-auto">
          <div className="lg:col-span-3">
            <div className="glass-panel rounded-2xl p-8 border border-border/50">
              <div className="mb-6">
                <div className="flex gap-2 p-1 bg-muted rounded-full">
                  {(["NGN", "USD"] as const).map(c => (
                    <button key={c} onClick={() => { setCurrency(c); setAmount(""); }}
                      className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-full text-sm font-medium transition-all ${currency === c ? "bg-white shadow text-primary" : "text-muted-foreground hover:text-primary"}`}>
                      {c === "NGN" ? "🇳🇬 Naira (NGN)" : "🌐 Dollar (USD)"}
                    </button>
                  ))}
                </div>
                {geoDetected && geo && (
                  <p className="text-[11px] text-muted-foreground text-center mt-2">
                    {isNigeria
                      ? `🇳🇬 NGN auto-selected for ${geo.country} — switch to USD anytime`
                      : `🌐 USD auto-selected for ${geo.country} — switch to NGN anytime`}
                  </p>
                )}
              </div>

              <form onSubmit={handleSubmit} className="space-y-6">
                <div>
                  <label className="text-sm font-semibold text-primary mb-2 block">Giving Type</label>
                  <div className="flex flex-wrap gap-2">
                    {GIVING_TYPES.map(gt => (
                      <button key={gt.id} type="button" onClick={() => setGivingType(gt.id)}
                        className={`text-xs px-4 py-2 rounded-full border transition-colors flex items-center gap-1.5 ${givingType === gt.id ? "bg-accent text-white border-accent" : "border-border text-muted-foreground hover:border-accent hover:text-accent"}`}>
                        <span>{gt.icon}</span> {gt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label htmlFor="give-amount" className="text-sm font-semibold text-primary mb-2 block">Amount ({currency})</label>
                  <div className="flex flex-wrap gap-2 mb-3">
                    {presets.map(p => (
                      <button key={p} type="button" onClick={() => setAmount(String(p))}
                        className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${amount === String(p) ? "bg-accent text-white border-accent" : "border-border text-muted-foreground hover:border-accent hover:text-accent"}`}>
                        {symbol}{p.toLocaleString()}
                      </button>
                    ))}
                  </div>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground font-semibold">{symbol}</span>
                    <Input
                      id="give-amount"
                      type="number"
                      min="1"
                      step="1"
                      value={amount}
                      onChange={e => setAmount(e.target.value)}
                      placeholder="Or enter custom amount"
                      className="bg-white pl-8 text-lg h-12 font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="give-name" className="text-sm font-semibold text-primary mb-1.5 block">Full Name (optional)</label>
                    <Input id="give-name" value={name} onChange={e => setName(e.target.value)} placeholder="Your name" className="bg-white" />
                  </div>
                  <div>
                    <label htmlFor="give-email" className="text-sm font-semibold text-primary mb-1.5 block">Email *</label>
                    <Input id="give-email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="For confirmation" required aria-required="true" className="bg-white" />
                  </div>
                </div>

                {error && (
                  <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg p-3">{error}</div>
                )}

                <Button type="submit" disabled={loading || !amount || !email} className="w-full bg-accent text-white hover:bg-accent/90 rounded-full h-12 text-base font-semibold shadow-lg shadow-accent/20">
                  <Heart className="h-4 w-4 mr-2" />
                  {loading ? "Processing..." : `Give ${amount ? `${symbol}${parseFloat(amount).toLocaleString()}` : ""} Now`}
                </Button>

                <div className="flex items-center justify-center gap-4 text-xs text-muted-foreground">
                  <div className="flex items-center gap-1"><Shield className="h-3.5 w-3.5" /> Secured by {currency === "NGN" ? "Paystack" : "Stripe"}</div>
                  <div className="flex items-center gap-1"><Globe className="h-3.5 w-3.5" /> Encrypted payment</div>
                </div>
              </form>
            </div>

            <PayPalDonationCard className="mt-6" />
          </div>

          <div className="lg:col-span-2 space-y-4">
            <div className="glass-panel rounded-2xl p-6 border border-accent/20">
              <Star className="h-6 w-6 text-accent mb-3" />
              <h3 className="font-serif font-bold text-primary mb-2">Where Your Gift Goes</h3>
              <ul className="space-y-2 text-sm text-muted-foreground">
                {[
                  "Temple TV broadcasts reaching 40+ nations",
                  "The Correction Mandate outreach & teachings",
                  "Warri crusades, revivals & local programmes",
                  "Printing of discipleship & doctrinal materials",
                  "Ministry workers serving full-time in the gospel",
                  "Spreading the genuine apostolic Gospel of Christ",
                ].map(item => (
                  <li key={item} className="flex items-start gap-2"><span className="text-accent mt-0.5">✓</span>{item}</li>
                ))}
              </ul>
            </div>

            <div className="glass-panel rounded-2xl p-6 border border-border/50">
              <h3 className="font-serif font-bold text-primary mb-1">Direct Transfer</h3>
              <p className="text-xs text-muted-foreground mb-4">For direct bank transfers, use any of the accounts below:</p>

              {/* NGN Accounts */}
              <p className="text-[10px] font-bold uppercase tracking-widest text-accent mb-2">🇳🇬 NGN Accounts</p>
              <p className="text-xs font-semibold text-primary mb-2">Account Name: Jesus Christ Temple Ministry</p>
              <div className="space-y-2 text-sm mb-5">
                {[
                  { bank: "UBA", number: "1018953924" },
                  { bank: "FCMB", number: "4642959015" },
                  { bank: "GTBank", number: "0165388758" },
                  { bank: "Zenith Bank", number: "1015851298" },
                ].map(({ bank, number }) => (
                  <div key={bank} className="flex items-center justify-between py-1.5 border-b border-border/40 last:border-0">
                    <span className="text-muted-foreground font-medium">{bank}</span>
                    <button
                      onClick={() => copyToClipboard(number, `${bank} account number`)}
                      className="flex items-center gap-1.5 font-mono font-bold text-primary tracking-wide hover:text-accent transition-colors group"
                      title="Copy account number"
                    >
                      <span>{number}</span>
                      {copiedAccount === number
                        ? <Check className="h-3.5 w-3.5 text-green-500 shrink-0" />
                        : <Copy className="h-3.5 w-3.5 opacity-0 group-hover:opacity-60 shrink-0 transition-opacity" />}
                    </button>
                  </div>
                ))}
              </div>

              {/* USD Account */}
              <p className="text-[10px] font-bold uppercase tracking-widest text-accent mb-2">🌐 USD Account</p>
              <div className="space-y-1.5 text-sm bg-accent/5 rounded-xl p-3 border border-accent/15">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Account Name</span>
                  <span className="font-semibold text-primary">Evomobor Amos</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Bank</span>
                  <span className="font-semibold text-primary">Guaranty Trust Bank</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Account No</span>
                  <button
                    onClick={() => copyToClipboard("0737296821", "USD account number")}
                    className="flex items-center gap-1.5 font-mono font-bold text-primary tracking-wide hover:text-accent transition-colors group"
                    title="Copy account number"
                  >
                    <span>0737296821</span>
                    {copiedAccount === "0737296821"
                      ? <Check className="h-3.5 w-3.5 text-green-500 shrink-0" />
                      : <Copy className="h-3.5 w-3.5 opacity-0 group-hover:opacity-60 shrink-0 transition-opacity" />}
                  </button>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Swift Code</span>
                  <button
                    onClick={() => copyToClipboard("GTBINGLA", "Swift code")}
                    className="flex items-center gap-1.5 font-mono font-bold text-accent tracking-widest hover:opacity-70 transition-opacity group"
                    title="Copy swift code"
                  >
                    <span>GTBINGLA</span>
                    {copiedAccount === "GTBINGLA"
                      ? <Check className="h-3.5 w-3.5 text-green-500 shrink-0" />
                      : <Copy className="h-3.5 w-3.5 opacity-0 group-hover:opacity-60 shrink-0 transition-opacity" />}
                  </button>
                </div>
              </div>
            </div>

            <div className="glass-panel rounded-2xl p-6 border border-border/50 text-center">
              <p className="text-muted-foreground text-sm italic leading-relaxed">
                "Each of you should give what you have decided in your heart to give, not reluctantly or under compulsion, for God loves a cheerful giver."
              </p>
              <p className="text-primary font-semibold text-xs mt-3">— 2 Corinthians 9:7</p>
            </div>
          </div>
        </div>

        <TempleAppCTAStrip
          className="mt-10 max-w-5xl mx-auto"
          message="Watch Temple TV sermons, give on the go, and stay connected to JCTM — download the free app."
        />
      </div>
    </Layout>
  );
}
