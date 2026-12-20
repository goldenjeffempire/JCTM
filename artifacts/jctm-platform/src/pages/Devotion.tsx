import { useState, useEffect, useCallback } from "react";
import { Layout } from "@/components/layout/Layout";
import { AdSlot, ADSENSE_SLOTS, useAdPageTracker } from "@/components/ads/AdSense";
import { ResponsiveAdsterraBanner } from "@/components/ads/AdsterraBanner";
import { AdsterraSmartlink } from "@/components/ads/AdsterraSmartlink";
import { SEO } from "@/components/SEO";
import DevotionEmailSubscribe from "@/components/DevotionEmailSubscribe";
import { format } from "date-fns";
import { Copy, Share2, Check } from "lucide-react";
import { toast } from "sonner";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

interface DailyDevotion {
  date: string;
  title: string;
  scripture: string;
  reference: string;
  reflection: string;
  propheticWord: string;
  prayerFocus: string;
  declaration: string;
  introduction?: string;
  application?: string;
  scriptureVersion?: string;
  category?: string;
}

// Read the server-pre-rendered devotion injected by the API server into the HTML.
// If present, this seeds the initial state so the page is fully rendered on
// first paint — no loading spinner, no client-side fetch delay for Google.
function getServerDevotion(): DailyDevotion | null {
  try {
    const w = window as unknown as { __DEVOTION__?: DailyDevotion };
    return w.__DEVOTION__ ?? null;
  } catch {
    return null;
  }
}

export default function Devotion() {
  useAdPageTracker("/devotion", 1);
  const serverDevotion = getServerDevotion();
  const [devotion, setDevotion] = useState<DailyDevotion | null>(serverDevotion);
  const [isLoading, setIsLoading] = useState(serverDevotion === null);
  const [error, setError] = useState("");
  const [history, setHistory] = useState<DailyDevotion[]>([]);
  const [expandedHistory, setExpandedHistory] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const today = new Date();
  const dateLabel = devotion?.date
    ? format(new Date(devotion.date + "T12:00:00Z"), "EEEE, MMMM d, yyyy")
    : today.toLocaleDateString("en-GB", { timeZone: "Africa/Lagos", weekday: "long", month: "long", day: "numeric", year: "numeric" });

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setIsLoading(true);
    setError("");
    try {
      const res = await fetch(`${BASE}/api/devotion/daily`);
      if (!res.ok) {
        if (res.status === 503 || res.status === 404) setDevotion(null);
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as { devotion: DailyDevotion };
      setDevotion(data.devotion);
    } catch {
      setError("Could not load today's devotion. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    // Skip the initial fetch when the server already pre-rendered today's devotion
    // into window.__DEVOTION__. The "Reload" button still calls load() manually.
    if (serverDevotion !== null) return;
    load();
  }, [load, serverDevotion]);

  useEffect(() => {
    const refreshAtNewDay = () => {
      if (document.visibilityState === "visible") void load(true);
    };
    window.addEventListener("focus", refreshAtNewDay);
    document.addEventListener("visibilitychange", refreshAtNewDay);
    const timer = window.setInterval(refreshAtNewDay, 60000);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", refreshAtNewDay);
      document.removeEventListener("visibilitychange", refreshAtNewDay);
    };
  }, [devotion?.date, load]);

  useEffect(() => {
    const refreshHistory = () => fetch(`${BASE}/api/devotion/history?limit=14`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { devotions?: DailyDevotion[] } | null) => {
        if (!data?.devotions) return;
        const todayStr = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());
        setHistory(data.devotions.filter((d) => d.date !== todayStr).slice(0, 13));
      })
      .catch(() => {});
    void refreshHistory();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refreshHistory();
    }, 60000);
    return () => clearInterval(timer);
  }, [devotion?.date]);

  return (
    <Layout>
      <SEO
        title="Daily Devotion | JCTM Digital Sanctuary"
        description="JCTM Daily Devotion — fresh scripture, prophetic reflection, prayer focus, and declaration for every day."
        path="/devotion"
      />

      <article className="max-w-2xl mx-auto px-5 sm:px-6 pt-24 sm:pt-28 pb-20 text-foreground">
        <header className="mb-12 sm:mb-14">
          <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.18em] text-accent mb-3">
            {dateLabel}
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl font-bold text-primary leading-tight tracking-tight">
            Daily Devotion
          </h1>
          <p className="mt-3 text-sm sm:text-[15px] text-primary/60">
            Jesus Christ Temple Ministry · Warri, Nigeria
          </p>
          <div className="mt-6 h-px w-16 bg-accent/60" aria-hidden />
        </header>

        {error && (
          <div className="mb-10 rounded-lg border border-red-200 bg-red-50/60 px-4 py-3">
            <p className="text-[15px] text-red-800 font-medium">{error}</p>
            <button
              onClick={() => void load()}
              className="mt-2 text-sm font-semibold text-primary underline underline-offset-2 hover:text-accent transition-colors"
            >
              Try again
            </button>
          </div>
        )}

        {isLoading && !error && (
          <div className="space-y-12 sm:space-y-14 animate-pulse" aria-label="Loading devotion…">
            <div className="space-y-3">
              <div className="h-8 w-3/4 rounded-lg bg-primary/8" />
              <div className="h-8 w-1/2 rounded-lg bg-primary/5" />
            </div>
            <div className="pl-6 border-l-2 border-accent/20 space-y-3">
              <div className="h-6 w-full rounded bg-primary/6" />
              <div className="h-6 w-5/6 rounded bg-primary/6" />
              <div className="h-6 w-4/6 rounded bg-primary/5" />
              <div className="h-3 w-24 rounded mt-2 bg-accent/15" />
            </div>
            <div className="space-y-3">
              <div className="h-3 w-20 rounded-full bg-accent/15" />
              <div className="h-5 w-full rounded bg-primary/6" />
              <div className="h-5 w-full rounded bg-primary/6" />
              <div className="h-5 w-4/5 rounded bg-primary/5" />
            </div>
            <div className="space-y-3">
              <div className="h-3 w-28 rounded-full bg-accent/15" />
              <div className="h-5 w-full rounded bg-primary/6" />
              <div className="h-5 w-3/4 rounded bg-primary/5" />
            </div>
            <div className="rounded-xl border border-accent/20 bg-accent/[0.04] px-6 py-6 space-y-3">
              <div className="h-3 w-32 rounded-full bg-accent/20" />
              <div className="h-6 w-full rounded bg-primary/6" />
              <div className="h-6 w-2/3 rounded bg-primary/5" />
            </div>
          </div>
        )}

        {devotion && !isLoading && (
          <div className="space-y-12 sm:space-y-14">
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-primary leading-[1.15] tracking-tight text-balance">
              {devotion.title}
            </h2>

            <section>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-accent mb-4">
                Scripture
              </p>
              <figure className="relative pl-6 sm:pl-7 border-l-2 border-accent/50">
                <span
                  aria-hidden
                  className="absolute -left-2 -top-3 text-accent/25 font-serif text-5xl leading-none select-none"
                >
                  &ldquo;
                </span>
                <blockquote className="font-serif italic text-xl sm:text-2xl leading-[1.55] text-primary/90 text-balance">
                  {devotion.scripture}
                </blockquote>
                <figcaption className="mt-4 text-[11px] sm:text-xs font-semibold uppercase tracking-[0.18em] text-accent">
                  {devotion.reference}{devotion.scriptureVersion ? ` · ${devotion.scriptureVersion}` : ""}
                </figcaption>
              </figure>
            </section>

            {devotion.introduction && (
              <section>
                <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-accent mb-4">Introduction · {devotion.category}</h2>
                <p className="text-[17px] leading-[1.8] text-primary/85">{devotion.introduction}</p>
              </section>
            )}
            <section>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-accent mb-4">
                {devotion.introduction ? "Today's Message" : "Reflection"}
              </p>
              <div className="space-y-5 text-[17px] sm:text-[18px] leading-[1.8] text-primary/85 font-medium devotion-prose">
                {devotion.reflection
                  .split(/\n+/)
                  .filter(Boolean)
                  .map((p, i) => (
                    <p key={i}>{p}</p>
                  ))}
              </div>
            </section>

            {!devotion.introduction && <section>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-accent mb-4">
                Prophetic Word
              </p>
              <p className="text-[17px] sm:text-[18px] leading-[1.75] text-primary/90 font-medium">
                {devotion.propheticWord}
              </p>
              <p className="mt-3 text-xs sm:text-sm font-semibold uppercase tracking-[0.16em] text-primary/55">
                — Through Prophet Amos Evomobor · JCTM
              </p>
            </section>}

            {devotion.application && (
              <section className="rounded-xl border border-accent/25 bg-accent/[0.06] p-6">
                <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-accent mb-4">Put It into Practice</h2>
                <p className="text-[17px] leading-[1.8] text-primary/85">{devotion.application}</p>
              </section>
            )}

            <section>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-accent mb-4">
                {devotion.introduction ? "Closing Prayer" : "Prayer Focus"}
              </p>
              <p className="text-[17px] sm:text-[18px] leading-[1.8] text-primary/85 font-medium">
                {devotion.prayerFocus}
              </p>
            </section>

            <section>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-accent mb-4">
                Declaration
              </p>
              <div className="rounded-xl border border-accent/25 bg-accent/[0.06] px-6 sm:px-7 py-6 sm:py-7">
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-accent mb-3">
                  Speak this aloud
                </p>
                <blockquote className="font-serif text-xl sm:text-2xl leading-[1.5] font-semibold text-primary text-balance">
                  &ldquo;{devotion.declaration}&rdquo;
                </blockquote>
              </div>
            </section>

            <div className="pt-6 border-t border-border/70 flex flex-wrap items-center gap-3">
              <a
                href="/scripture-study"
                className="text-[15px] font-semibold text-primary underline underline-offset-4 decoration-accent/50 hover:decoration-accent transition-colors"
              >
                Study this scripture
              </a>
              <a
                href="/prayer"
                className="text-[15px] font-semibold text-primary underline underline-offset-4 decoration-accent/50 hover:decoration-accent transition-colors"
              >
                Generate a prayer
              </a>
              <button
                onClick={() => void load()}
                className="text-[15px] font-semibold text-primary/60 underline underline-offset-4 decoration-primary/30 hover:text-primary hover:decoration-primary/60 transition-colors"
              >
                Reload
              </button>
              <div className="ml-auto flex items-center gap-2">
                <button
                  onClick={() => {
                    const text = `${devotion.title}\n\n"${devotion.scripture}" — ${devotion.reference}\n\nDeclaration: "${devotion.declaration}"\n\nJCTM Daily Devotion · jctm.org.ng/devotion`;
                    navigator.clipboard.writeText(text).then(() => {
                      setCopied(true);
                      toast.success("Devotion copied to clipboard");
                      setTimeout(() => setCopied(false), 2500);
                    }).catch(() => toast.error("Could not copy"));
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary/60 border border-border rounded-full px-3 py-1.5 hover:text-primary hover:border-primary/40 transition-colors"
                  title="Copy devotion"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-green-600" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? "Copied" : "Copy"}
                </button>
                <button
                  onClick={() => {
                    const text = encodeURIComponent(`"${devotion.scripture}" — ${devotion.reference}\n\nDeclaration: "${devotion.declaration}"\n\nJCTM Daily Devotion · jctm.org.ng/devotion`);
                    window.open(`https://wa.me/?text=${text}`, "_blank", "noopener,noreferrer");
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary/60 border border-border rounded-full px-3 py-1.5 hover:text-green-700 hover:border-green-400 transition-colors"
                  title="Share on WhatsApp"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  Share
                </button>
              </div>
            </div>

            <section className="mt-10 pt-8 border-t border-border/70">
              <DevotionEmailSubscribe source="devotion-page" />
            </section>
          </div>
        )}

        <ResponsiveAdsterraBanner
          placementId="devotion-mid"
          desktopUnit="banner468x60"
          tabletUnit="banner468x60"
          mobileUnit="banner320x50"
          className="mt-12"
        />

        {/* Static editorial content — always visible without JavaScript */}
        <section className="mt-12 pt-10 border-t border-border/70 space-y-6">
          <h2 className="font-serif text-2xl font-bold text-primary tracking-tight">About the JCTM Daily Devotion</h2>
          <p className="text-[16px] leading-[1.8] text-primary/75 font-medium">
            The JCTM Daily Devotion is a ministry gift from Jesus Christ Temple Ministry — a holiness-preaching, apostolic church founded in Warri, Nigeria by Prophet Amos Evomobor. For years, the devotional tradition of JCTM has been rooted in the conviction that believers must feed daily on the Word of God. As Jesus declared, "Man shall not live by bread alone, but by every word that proceeds from the mouth of God" (Matthew 4:4). The daily devotion brings this tradition into the digital age, ensuring that JCTM's scriptural depth and prophetic anointing reaches believers worldwide — every morning, wherever they are.
          </p>
          <p className="text-[16px] leading-[1.8] text-primary/75 font-medium">
            New daily readings include a <strong>Scripture</strong> passage from the King James Version, an original introduction, a biblical message, a practical application, and a closing prayer. Each explores a specific new lesson across faith, prayer, love, forgiveness, holiness, spiritual growth, and everyday Christian living. Earlier published devotions remain available in their original format. JCTM's commitment to Primitive Christianity places Scripture, faithful discipleship, and practical love at the centre of every reading.
          </p>
          <p className="text-[16px] leading-[1.8] text-primary/75 font-medium">
            The <strong>Prophetic Word</strong> section brings the immediacy of prophetic ministry into the devotion — a faith-building, Spirit-led word released through the prophetic anointing of the ministry and attributed to Prophet Amos Evomobor. This is followed by a focused <strong>Prayer</strong> — not a formal religious recitation, but a genuine, heartfelt petition aligned with the day's scripture and theme. Finally, the <strong>Declaration</strong> section gives believers a power-filled statement of faith to speak aloud — because Scripture affirms that "death and life are in the power of the tongue" (Proverbs 18:21), and the holy practice of declaring God's Word over one's life has spiritual authority.
          </p>
          <p className="text-[16px] leading-[1.8] text-primary/75 font-medium">
            JCTM's devotional approach is not generic Christian encouragement. It is prophetically sharp, doctrinally sound, and unapologetically holiness-focused. Topics covered across the devotional calendar include holiness and consecration, spiritual warfare, the Correction Mandate, end-times readiness, healing and faith, family and relationships, prayer and fasting, and the fear of the Lord. Believers who engage consistently with the JCTM Daily Devotion report a deepened prayer life, greater clarity in spiritual warfare, and a stronger foundation in the apostolic faith that the global church is being called back to in these last days.
          </p>
          <p className="text-[16px] leading-[1.8] text-primary/75 font-medium">
            You can also subscribe to receive the JCTM Daily Devotion by email — never miss a day of scripture-anchored pastoral nourishment. Past devotions from the preceding two weeks are available in the archive below, each expandable to show the full scripture, reflection, prophetic word, prayer focus, and declaration. For deeper study of any scripture featured in a devotion, use the <a href="/scripture-study" className="font-semibold text-primary underline underline-offset-4 decoration-accent/50 hover:decoration-accent transition-colors">JCTM Scripture Study tool</a>. To generate a personalised prayer for your situation, visit the <a href="/prayer" className="font-semibold text-primary underline underline-offset-4 decoration-accent/50 hover:decoration-accent transition-colors">Prayer Room</a>. All of these resources are free — a ministry gift from Jesus Christ Temple Ministry to the body of Christ worldwide.
          </p>
        </section>

        {history.length > 0 && (
          <section className="mt-16 pt-10 border-t border-border/70">
            <h2 className="font-serif text-2xl font-bold text-primary mb-6 tracking-tight">
              Past Devotions
            </h2>
            <ul className="space-y-5">
              {history.map((past) => {
                const isOpen = expandedHistory === past.date;
                const pastLabel = format(new Date(past.date + "T00:00:00Z"), "EEEE, MMMM d");
                return (
                  <li key={past.date} className="border-b border-border/60 pb-5">
                    <button
                      onClick={() => setExpandedHistory(isOpen ? null : past.date)}
                      className="w-full text-left group"
                    >
                      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">
                        {pastLabel}
                      </p>
                      <p className="font-serif font-bold text-lg text-primary mt-1.5 group-hover:text-accent transition-colors">
                        {past.title}
                      </p>
                      <p className="text-sm text-primary/55 mt-1 font-medium">{past.reference}</p>
                    </button>
                    {isOpen && (
                      <div className="mt-4 pl-4 border-l-2 border-accent/30 space-y-3 text-[15px] leading-[1.7] text-primary/80">
                        <p className="font-serif italic text-primary/90">&ldquo;{past.scripture}&rdquo;</p>
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
                          {past.reference}
                        </p>
                        {past.introduction && <p><strong>Introduction: </strong>{past.introduction}</p>}
                        {past.reflection
                          .split(/\n+/)
                          .filter(Boolean)
                          .map((p, i) => (
                            <p key={i}>{p}</p>
                          ))}
                        {!past.introduction && <p>
                          <span className="font-bold text-primary">Prophetic Word: </span>
                          {past.propheticWord}
                        </p>}
                        {past.application && <p><strong>Put It into Practice: </strong>{past.application}</p>}
                        <p>
                          <span className="font-bold text-primary">{past.introduction ? "Closing Prayer: " : "Prayer Focus: "}</span>
                          {past.prayerFocus}
                        </p>
                        <p className="font-serif italic font-semibold text-primary">
                          Declaration: &ldquo;{past.declaration}&rdquo;
                        </p>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <AdsterraSmartlink variant="card" className="mt-12" />
      </article>
    </Layout>
  );
}
