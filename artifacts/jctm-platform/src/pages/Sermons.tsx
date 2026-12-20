import { Fragment, useState, useEffect, useRef, useCallback } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { T } from "@/components/T";
import { useQueryClient } from "@tanstack/react-query";
import { useGetSermonStats, getGetSermonStatsQueryKey } from "@workspace/api-client-react";
import { Layout } from "@/components/layout/Layout";
import googlePlayIcon from "@assets/vecteezy_google-play-store-icon-logo-symbol_22484501_1783000016861.png";
import templeTVAppIcon from "@assets/TempleTV_logo_transparent.png";
import { SEO } from "@/components/SEO";
import { YouTubeEmbed } from "@/components/YouTubeEmbed";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { motion, AnimatePresence } from "framer-motion";
import { Search, Volume2, Play, RefreshCw, Zap, Star, Radio, Loader2, Bot, X, Lock, Share2, Link2, CheckCheck, Clock, Download } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";
import { Link, useLocation } from "wouter";
import { DualStreamToggle, useStreamQuality } from "@/components/DualStreamToggle";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import { ADSENSE_SLOTS, AdSlot, useAdPageTracker } from "@/components/ads/AdSense";
import { ResponsiveAdsterraBanner } from "@/components/ads/AdsterraBanner";
import { safeLocalGetJson, safeLocalSetJson } from "@/lib/utils";
import { useLivestreamStatus } from "@/hooks/useLivestreamStatus";
import { useLiveViewerCount } from "@/hooks/useLiveViewerCount";
import { StreamPlayer } from "@/components/StreamPlayer";
import MediaDownloadSheet from "@/components/MediaDownloadSheet";
import { VideoDownloadButton } from "@/components/VideoDownloadButton";
import { emitTrackJob } from "@/components/MediaJobsPanel";

const CATEGORIES = [
  { id: "all", label: "All Sermons", emoji: "📖" },
  { id: "correction", label: "Correction Mandate", emoji: "⚡" },
  { id: "holiness", label: "Holiness", emoji: "✨" },
  { id: "primitive", label: "Primitive Christianity", emoji: "🕊️" },
  { id: "prophecy", label: "Prophecy", emoji: "🔥" },
  { id: "baptism", label: "Water Baptism", emoji: "💧" },
  { id: "prayer", label: "Prayer", emoji: "🙏" },
  { id: "endtimes", label: "End Times", emoji: "⏳" },
  { id: "family", label: "Family & Marriage", emoji: "❤️" },
  { id: "healing", label: "Healing & Miracles", emoji: "🌟" },
];

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  correction: ["correction", "mandate", "error", "false", "prosperity", "apostle", "prophet"],
  holiness: ["holiness", "holy", "sanctif", "separated", "consecrat"],
  primitive: ["primitive", "original", "apostolic", "first century", "restoration"],
  prophecy: ["prophec", "prophetic", "revelation", "vision", "end time"],
  baptism: ["baptism", "baptize", "water", "immersion"],
  prayer: ["prayer", "pray", "intercession", "fasting"],
  endtimes: ["rapture", "end time", "second coming", "antichrist", "revelation"],
  family: ["family", "marriage", "husband", "wife", "children"],
  healing: ["healing", "miracle", "deliver", "sick", "restoration"],
};

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
const PAGE_SIZE = 50;

interface SermonItem {
  id: number;
  videoId: string;
  title: string;
  thumbnailUrl: string;
  publishedAt: string;
  description?: string | null;
  isFeatured?: boolean;
  isLive?: boolean;
}

declare global {
  interface Window { _searchTimeout: number }
}

async function fetchSermonsPage(search: string, offset: number): Promise<SermonItem[]> {
  const params = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String(offset) });
  if (search) params.set("search", search);
  const res = await fetch(`${BASE}/api/sermons?${params}`);
  if (!res.ok) throw new Error("Failed to fetch sermons");
  return res.json();
}

export default function Sermons() {
  const { t } = useLanguage();
  useAdPageTracker("/sermons", 1);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sermons, setSermons] = useState<SermonItem[]>([]);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isHarvesting, setIsHarvesting] = useState(false);
  const [activeCategory, setActiveCategory] = useState("all");
  const [livePlaying, setLivePlaying] = useState(false);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [recentlyPlayed, setRecentlyPlayed] = useState<SermonItem[]>(
    () => safeLocalGetJson<SermonItem[]>("jctm_recently_played") ?? [],
  );

  const addToRecentlyPlayed = useCallback((sermon: SermonItem) => {
    setRecentlyPlayed(prev => {
      const filtered = prev.filter(s => s.videoId !== sermon.videoId);
      const updated = [sermon, ...filtered].slice(0, 5);
      safeLocalSetJson("jctm_recently_played", updated);
      return updated;
    });
  }, []);

  // Real-time live/rebroadcast state via SSE — no polling needed
  const liveStatus = useLivestreamStatus();
  const isLive = liveStatus.isLive;
  const liveVideoId = liveStatus.videoId;
  const liveTitle = liveStatus.title;
  const isRebroadcast = !isLive && liveStatus.rebroadcast.available;
  const rebroadcastVideoId = liveStatus.rebroadcast.videoId;
  const rebroadcastTitle = liveStatus.rebroadcast.title;
  const rebroadcastMode = liveStatus.rebroadcast.mode;
  const liveViewerCount = useLiveViewerCount(livePlaying && Boolean(liveVideoId), "live");
  const rebroadcastViewerCount = useLiveViewerCount(playingId === rebroadcastVideoId && Boolean(rebroadcastVideoId), "rebroadcast");
  const loaderRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();
  const { quality, toggle: toggleQuality } = useStreamQuality();
  const [, navigate] = useLocation();

  const { data: stats, refetch: refetchStats } = useGetSermonStats({
    query: { queryKey: getGetSermonStatsQueryKey() }
  });
  const sermonAuth = useAdminAuth("sermon");
  const [isSyncing, setIsSyncing] = useState(false);

  // Load first page whenever search changes
  const loadFirstPage = useCallback(async (searchTerm: string) => {
    setIsLoading(true);
    setSermons([]);
    setOffset(0);
    setHasMore(true);
    try {
      const results = await fetchSermonsPage(searchTerm, 0);
      setSermons(results);
      setOffset(results.length);
      setHasMore(results.length === PAGE_SIZE);
    } catch {
      toast.error("Could not load sermons. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFirstPage(debouncedSearch);
  }, [debouncedSearch, loadFirstPage]);

  const loadNextPage = useCallback(async () => {
    if (isLoadingMore || !hasMore) return;
    setIsLoadingMore(true);
    try {
      const results = await fetchSermonsPage(debouncedSearch, offset);
      setSermons(prev => {
        // deduplicate by id
        const ids = new Set(prev.map(s => s.id));
        const fresh = results.filter(s => !ids.has(s.id));
        return [...prev, ...fresh];
      });
      setOffset(prev => prev + results.length);
      setHasMore(results.length === PAGE_SIZE);
    } catch {
      toast.error("Could not load more sermons.");
    } finally {
      setIsLoadingMore(false);
    }
  }, [isLoadingMore, hasMore, debouncedSearch, offset]);

  // Infinite scroll — observe the sentinel div at the bottom
  useEffect(() => {
    const sentinel = loaderRef.current;
    if (!sentinel) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !isLoadingMore && !isLoading) {
          loadNextPage();
        }
      },
      { rootMargin: "200px" }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, isLoadingMore, isLoading, loadNextPage]);

  const handleSearch = (val: string) => {
    setSearch(val);
    clearTimeout(window._searchTimeout);
    window._searchTimeout = setTimeout(() => setDebouncedSearch(val), 400) as unknown as number;
  };

  const handleSync = async () => {
    if (!sermonAuth.adminToken) { toast.error("Sermon admin access required"); return; }
    setIsSyncing(true);
    try {
      const res = await fetch(`${BASE}/api/sermons`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${sermonAuth.adminToken}` },
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        if (res.status === 401) sermonAuth.logout();
        throw new Error(data.error ?? "Sync failed");
      }
      toast.success(data.message ?? "Sync complete");
      loadFirstPage(debouncedSearch);
      refetchStats();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Sync failed");
    } finally {
      setIsSyncing(false);
    }
  };

  const handleHarvest = async () => {
    if (!sermonAuth.adminToken) { toast.error("Sermon admin access required"); return; }
    const confirmed = confirm(
      "This will delete all sermons and re-fetch the full channel history (479+ videos). Continue?"
    );
    if (!confirmed) return;

    setIsHarvesting(true);
    const toastId = toast.loading("Harvesting full channel history…");
    try {
      const res = await fetch(`${BASE}/api/sermons?harvest=true`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${sermonAuth.adminToken}` },
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        if (res.status === 401) sermonAuth.logout();
        throw new Error(data.error ?? "Harvest failed");
      }
      toast.success(data.message ?? "Harvest complete", { id: toastId });
      await loadFirstPage(debouncedSearch);
      refetchStats();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Harvest failed";
      toast.error(msg, { id: toastId });
    } finally {
      setIsHarvesting(false);
    }
  };

  // SSE: real-time new sermon push
  const esRef = useRef<EventSource | null>(null);
  useEffect(() => {
    const es = new EventSource(`${BASE}/api/sermons/stream`);
    esRef.current = es;

    es.addEventListener("new_sermon", (e) => {
      try {
        const data = JSON.parse(e.data) as SermonItem & { isLive?: boolean; isFeatured?: boolean };
        const isLive = data.isLive;
        toast.success(
          isLive ? "📡 Rebroadcast Now — Prophet Amos" : "New Message from Prophet Amos",
          {
            description: data.title,
            duration: 8000,
            action: {
              label: "Watch",
              onClick: () => navigate("/sermons"),
            },
          }
        );
        // Prepend the new sermon to the top of the list
        setSermons(prev => {
          if (prev.some(s => s.id === data.id)) return prev;
          return [data, ...prev];
        });
        refetchStats();
      } catch { /* ignore */ }
    });

    es.addEventListener("sync_complete", () => {
      loadFirstPage(debouncedSearch);
      refetchStats();
    });

    return () => { es.close(); };
  }, [debouncedSearch, loadFirstPage, refetchStats]);

  // Close inline player when the live stream ends
  useEffect(() => {
    if (!isLive) setLivePlaying(false);
  }, [isLive]);

  const filteredSermons = activeCategory === "all"
    ? sermons
    : sermons.filter(s => {
        const keywords = CATEGORY_KEYWORDS[activeCategory] ?? [];
        const text = `${s.title} ${s.description ?? ""}`.toLowerCase();
        return keywords.some(kw => text.includes(kw));
      });

  return (
    <Layout>
      <SEO
        title="Sermons — Temple TV | Jesus Christ Temple Ministry"
        description="Watch and listen to sermons from Jesus Christ Temple Ministry (JCTM) and Temple TV. Teachings on holiness, the Correction Mandate, apostolic doctrine, and end-time preparation by Prophet Amos Evomobor."
        path="/sermons"
        keywords="JCTM sermons, Temple TV sermons, Jesus Christ Temple Ministry teachings, Prophet Amos Evomobor sermons, holiness preaching Nigeria, apostolic sermons, end time messages Nigeria, holiness church sermons, Correction Mandate sermons, primitive Christianity teachings"
        breadcrumbs={[
          { name: "Home", url: "https://jctm.org.ng/" },
          { name: "Sermons", url: "https://jctm.org.ng/sermons" },
        ]}
        jsonLd={[
          {
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            "name": "JCTM Sermon Library — Temple TV",
            "description": "Browse 479+ sermons and teachings from Jesus Christ Temple Ministry (JCTM) broadcast on Temple TV. Covering holiness, the Correction Mandate, apostolic doctrine, end times, water baptism, prayer, and family.",
            "url": "https://jctm.org.ng/sermons",
            "inLanguage": "en-NG",
            "about": {
              "@type": "ReligiousOrganization",
              "name": "Jesus Christ Temple Ministry (JCTM)",
              "url": "https://jctm.org.ng"
            },
            "author": {
              "@type": "Person",
              "name": "Prophet Amos Evomobor",
              "url": "https://jctm.org.ng/leadership"
            },
            "speakable": {
              "@type": "SpeakableSpecification",
              "cssSelector": ["h1", "h2"]
            }
          },
          {
            "@context": "https://schema.org",
            "@type": "ItemList",
            "name": "Temple TV Sermon Categories",
            "description": "Sermon categories available on Temple TV — Jesus Christ Temple Ministry",
            "itemListElement": [
              { "@type": "ListItem", "position": 1, "name": "Correction Mandate Sermons", "url": "https://jctm.org.ng/sermons?category=correction" },
              { "@type": "ListItem", "position": 2, "name": "Holiness Sermons", "url": "https://jctm.org.ng/sermons?category=holiness" },
              { "@type": "ListItem", "position": 3, "name": "Primitive Christianity Teachings", "url": "https://jctm.org.ng/sermons?category=primitive" },
              { "@type": "ListItem", "position": 4, "name": "Prophecy & End Times", "url": "https://jctm.org.ng/sermons?category=prophecy" },
              { "@type": "ListItem", "position": 5, "name": "Water Baptism Teachings", "url": "https://jctm.org.ng/sermons?category=baptism" },
              { "@type": "ListItem", "position": 6, "name": "Prayer & Intercession", "url": "https://jctm.org.ng/sermons?category=prayer" },
              { "@type": "ListItem", "position": 7, "name": "End Times Messages", "url": "https://jctm.org.ng/sermons?category=endtimes" },
              { "@type": "ListItem", "position": 8, "name": "Family & Marriage", "url": "https://jctm.org.ng/sermons?category=family" },
              { "@type": "ListItem", "position": 9, "name": "Healing & Miracles", "url": "https://jctm.org.ng/sermons?category=healing" }
            ]
          }
        ]}
      />
      {/* Netflix-style dark hero header */}
      <div className="bg-gradient-to-b from-primary via-primary/90 to-background pt-24 pb-8 px-4 mb-0">
        <div className="container mx-auto">
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6"
          >
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="w-1.5 h-8 bg-sky-400 rounded-full inline-block" />
                <span className="text-sky-300 text-xs font-bold uppercase tracking-widest"><T>Temple TV Library</T></span>
              </div>
              <h1 className="text-4xl md:text-5xl font-serif font-bold text-white mb-2">
                {t("Sermon Hub")}
              </h1>
              <p className="text-white/60 text-sm max-w-xl">
                <T>Teachings of Prophet Amos Evomobor — Primitive Christianity, Holiness & the Correction Mandate</T>
              </p>
            </div>
            <div className="flex items-center gap-3 flex-wrap">
              <DualStreamToggle quality={quality} onToggle={toggleQuality} />
              <Link href="/sermon-assistant">
                <Button className="gap-2 bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-300 rounded-xl">
                  <Bot className="w-4 h-4" /> Ask AI
                </Button>
              </Link>
              <a
                href="https://play.google.com/store/apps/details?id=com.templetv.jctm"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#01875f]/20 hover:bg-[#01875f]/35 border border-[#01875f]/50 text-[#4ade80] hover:text-white transition-all duration-200 group"
              >
                <img src={templeTVAppIcon} className="h-5 w-5 object-contain shrink-0" alt="" aria-hidden="true" />
                <span className="text-xs font-semibold whitespace-nowrap">Download App</span>
              </a>
            </div>
          </motion.div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8">

          {/* 🔴 LIVE banner */}
          <AnimatePresence>
            {isLive && (
              <motion.div
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.97 }}
                className="glass-panel rounded-2xl border border-red-400/30 bg-red-50/30 dark:bg-red-950/20 mb-6 overflow-hidden"
              >
                <div className="p-4 flex items-center gap-3">
                  <span className="relative flex h-3 w-3 shrink-0">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500" />
                  </span>
                  <Radio className="h-4 w-4 text-red-500 shrink-0" />
                  <span className="text-sm font-semibold text-red-600 dark:text-red-400 truncate">
                    🔴 Now Streaming Live{liveTitle ? ` — ${liveTitle}` : " — Warri Crusade Day 2"}
                  </span>
                  <Button
                    size="sm"
                    onClick={() => { setLivePlaying(p => !p); setPlayingId(null); }}
                    className={`ml-auto shrink-0 rounded-full text-xs gap-1 ${livePlaying ? "bg-gray-500 hover:bg-gray-600" : "bg-red-500 hover:bg-red-600"} text-white`}
                  >
                    {livePlaying ? <><X className="h-3 w-3" /> Close</> : <><Radio className="h-3 w-3" /> Watch Live</>}
                  </Button>
                </div>
                {livePlaying && liveVideoId && (
                  <div className="w-full aspect-video">
                    <StreamPlayer
                      className="w-full h-full"
                      hlsManifestUrl={liveStatus.stream.hlsManifestUrl}
                      dashManifestUrl={liveStatus.stream.dashManifestUrl}
                      youtubeVideoId={liveVideoId}
                      isLive={true}
                      autoPlay={true}
                      title={liveTitle ?? "Warri Crusade Day 2"}
                      viewerCount={liveViewerCount}
                    />
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* 📺 REBROADCAST banner — shows when today's service has ended and replays from start */}
          <AnimatePresence>
            {isRebroadcast && rebroadcastVideoId && (
              <motion.div
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.97 }}
                className={`glass-panel rounded-2xl border mb-6 overflow-hidden ${
                  rebroadcastMode === "scheduled"
                    ? "border-amber-400/30 bg-amber-50/30 dark:bg-amber-950/20"
                    : "border-indigo-400/20 bg-indigo-50/20 dark:bg-indigo-950/10"
                }`}
              >
                <div className="p-4 flex items-center gap-3">
                  <span className="relative flex h-3 w-3 shrink-0">
                    <span className={`relative inline-flex rounded-full h-3 w-3 ${rebroadcastMode === "scheduled" ? "bg-amber-500" : "bg-indigo-400"}`} />
                  </span>
                  <Volume2 className={`h-4 w-4 shrink-0 ${rebroadcastMode === "scheduled" ? "text-amber-600" : "text-indigo-500"}`} />
                  <span className={`text-sm font-semibold truncate ${rebroadcastMode === "scheduled" ? "text-amber-700 dark:text-amber-400" : "text-indigo-600 dark:text-indigo-400"}`}>
                    {rebroadcastMode === "scheduled"
                      ? `📺 Rebroadcast — ${rebroadcastTitle ?? "Today's Sunday Service"}`
                      : `📺 Temple TV — ${rebroadcastTitle ?? "Now Playing"}`}
                  </span>
                  <Button
                    size="sm"
                    onClick={() => { setPlayingId(rebroadcastVideoId); setLivePlaying(false); }}
                    className={`ml-auto shrink-0 rounded-full text-xs gap-1 ${
                      rebroadcastMode === "scheduled"
                        ? "bg-amber-500 hover:bg-amber-600"
                        : "bg-indigo-500 hover:bg-indigo-600"
                    } text-white`}
                  >
                    <Play className="h-3 w-3" /> Watch
                  </Button>
                </div>
                {playingId === rebroadcastVideoId && (
                  <div className="w-full aspect-video">
                    <StreamPlayer
                      className="w-full h-full"
                      hlsManifestUrl={liveStatus.stream.hlsManifestUrl}
                      dashManifestUrl={liveStatus.stream.dashManifestUrl}
                      youtubeVideoId={rebroadcastVideoId}
                      isLive={false}
                      autoPlay={true}
                      title={rebroadcastTitle ?? "Service Rebroadcast — JCTM"}
                      viewerCount={rebroadcastViewerCount}
                    />
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Continue Watching rail */}
          <AnimatePresence>
            {recentlyPlayed.length > 0 && (
              <motion.div
                key="recently-played"
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ type: "spring", stiffness: 200, damping: 22 }}
                className="mb-6"
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-accent" />
                    <span className="text-sm font-semibold text-foreground">Continue Watching</span>
                    <span className="text-[11px] text-muted-foreground bg-muted/60 px-2 py-0.5 rounded-full">
                      {recentlyPlayed.length} sermon{recentlyPlayed.length !== 1 ? "s" : ""}
                    </span>
                  </div>
                  <button
                    onClick={() => { setRecentlyPlayed([]); safeLocalSetJson("jctm_recently_played", []); }}
                    className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                  >
                    Clear
                  </button>
                </div>
                <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
                  {recentlyPlayed.map((sermon) => {
                    const isPlaying = playingId === sermon.videoId;
                    return (
                      <motion.button
                        key={sermon.videoId}
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => { setPlayingId(sermon.videoId); setLivePlaying(false); }}
                        className={`group flex-shrink-0 w-48 rounded-xl overflow-hidden border text-left transition-all ${
                          isPlaying
                            ? "border-accent/60 ring-1 ring-accent/40 shadow-[0_0_20px_rgba(56,189,248,0.15)]"
                            : "border-border/40 hover:border-accent/30"
                        }`}
                        style={{ background: "rgba(255,255,255,0.03)" }}
                      >
                        <div className="relative" style={{ aspectRatio: "16/9" }}>
                          <img
                            src={sermon.thumbnailUrl}
                            alt={sermon.title}
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                            <div className={`h-8 w-8 rounded-full flex items-center justify-center transition-all ${
                              isPlaying
                                ? "bg-accent/80"
                                : "bg-black/60 border border-white/20 opacity-0 group-hover:opacity-100"
                            }`}>
                              {isPlaying
                                ? <Volume2 className="h-4 w-4 text-white" />
                                : <Play className="h-3.5 w-3.5 text-white fill-white ml-0.5" />}
                            </div>
                          </div>
                          {isPlaying && (
                            <div className="absolute top-1.5 right-1.5 flex items-center gap-1 bg-accent/90 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                              <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                              Now Playing
                            </div>
                          )}
                        </div>
                        <div className="p-2.5">
                          <p className="text-xs font-medium text-foreground line-clamp-2 leading-snug">{sermon.title}</p>
                        </div>
                      </motion.button>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Stats row */}
          <div className="flex flex-wrap gap-3 mb-6">
            {stats && (
              <>
                <div className="glass-panel px-4 py-2.5 rounded-xl">
                  <span className="text-xl font-bold text-primary">{stats.total}</span>
                  <span className="text-xs text-muted-foreground ml-2">sermons</span>
                </div>
                {stats.totalViews && (
                  <div className="glass-panel px-4 py-2.5 rounded-xl">
                    <span className="text-xl font-bold text-primary">{stats.totalViews.toLocaleString()}</span>
                    <span className="text-xs text-muted-foreground ml-2">views</span>
                  </div>
                )}
              </>
            )}
            {!isLoading && sermons.length > 0 && (
              <div className="glass-panel px-4 py-2.5 rounded-xl">
                <span className="text-xl font-bold text-accent">{filteredSermons.length}</span>
                <span className="text-xs text-muted-foreground ml-2">showing</span>
              </div>
            )}
          </div>

          {/* Netflix-style category tabs */}
          <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-2 mb-6">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setActiveCategory(cat.id)}
                className={`flex-shrink-0 flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium transition-all ${
                  activeCategory === cat.id
                    ? "bg-primary text-white shadow-sm"
                    : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <span>{cat.emoji}</span>
                <span>{cat.label}</span>
                {activeCategory === cat.id && cat.id !== "all" && (
                  <span className="bg-white/20 text-white text-[10px] px-1.5 rounded-full ml-1">
                    {filteredSermons.length}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Controls */}
          <div className="flex gap-3 flex-wrap mb-8">
            <div className="relative flex-1 min-w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search sermons…"
                value={search}
                onChange={(e) => handleSearch(e.target.value)}
                className="pl-10 border-border bg-background"
              />
            </div>
            {sermonAuth.isAdmin ? (
              <>
                <Button
                  variant="outline"
                  onClick={handleSync}
                  disabled={isSyncing || isHarvesting}
                  className="flex items-center gap-2 text-primary"
                >
                  <RefreshCw className={`h-4 w-4 ${isSyncing ? "animate-spin" : ""}`} />
                  Sync
                </Button>
                <Button
                  variant="outline"
                  onClick={handleHarvest}
                  disabled={isSyncing || isHarvesting}
                  className="flex items-center gap-2 text-primary"
                >
                  {isHarvesting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
                  {isHarvesting ? "Harvesting…" : "Harvest All"}
                </Button>
              </>
            ) : (
              <Button
                variant="ghost"
                size="icon"
                title="Admin sync (sermon admins only)"
                className="text-muted-foreground hover:text-primary"
                onClick={() => toast.info("Use the Admin → Sermon Sync Controls panel to sync sermons")}
              >
                <Lock className="h-4 w-4" />
              </Button>
            )}
          </div>

        {/* Skeleton on first load */}
        {isLoading && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} className="glass-panel rounded-2xl overflow-hidden">
                <Skeleton className="aspect-video w-full" />
                <div className="p-4 space-y-2">
                  <Skeleton className="h-4 w-full rounded" />
                  <Skeleton className="h-3 w-2/3 rounded" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Sermon grid */}
        {!isLoading && (
          <>
            {/* Category section header */}
            {activeCategory !== "all" && (
              <motion.div
                key={activeCategory}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                className="flex items-center gap-3 mb-5"
              >
                <span className="text-2xl">{CATEGORIES.find(c => c.id === activeCategory)?.emoji}</span>
                <div>
                  <h2 className="text-xl font-serif font-bold text-primary">
                    {CATEGORIES.find(c => c.id === activeCategory)?.label}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {filteredSermons.length} sermons in this category
                  </p>
                </div>
              </motion.div>
            )}

            {filteredSermons.length === 0 ? (
              <div className="text-center py-20">
                <p className="text-muted-foreground text-lg">
                  {debouncedSearch
                    ? `No sermons match "${debouncedSearch}"`
                    : activeCategory !== "all"
                    ? `No sermons found in this category yet. Try "All Sermons".`
                    : 'No sermons found. Click "Harvest All" to load the full Temple TV library.'}
                </p>
              </div>
            ) : (
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeCategory}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5"
                >
                  {filteredSermons.map((sermon, i) => (
                    <Fragment key={sermon.id}>
                      <SermonCard
                        sermon={sermon}
                        index={i}
                        playingId={playingId}
                        onPlay={(id) => {
                          setPlayingId(id);
                          setLivePlaying(false);
                          const sermon = sermons.find(s => s.videoId === id);
                          if (sermon) addToRecentlyPlayed(sermon);
                        }}
                        onClose={() => setPlayingId(null)}
                      />
                      {i === 3 && (
                        <div className="md:col-span-2 lg:col-span-3 xl:col-span-4 py-2">
                          <ResponsiveAdsterraBanner
                            placementId="sermons-feed"
                            desktopUnit="banner728x90"
                            tabletUnit="banner468x60"
                            mobileUnit="banner320x50"
                          />
                        </div>
                      )}
                    </Fragment>
                  ))}
                </motion.div>
              </AnimatePresence>
            )}

            {/* Infinite scroll sentinel */}
            <div ref={loaderRef} className="mt-10 flex justify-center">
              {isLoadingMore && (
                <div className="flex items-center gap-2 text-muted-foreground text-sm">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Loading more sermons…
                </div>
              )}
              {!hasMore && sermons.length > 0 && (
                <p className="text-muted-foreground text-sm">
                  All {sermons.length} sermons loaded · <span className="text-accent font-medium">Glory to God</span>
                </p>
              )}
            </div>
          </>
        )}
      </div>
    </Layout>
  );
}

function SermonCard({ sermon, index, playingId, onPlay, onClose }: {
  sermon: SermonItem;
  index: number;
  playingId: string | null;
  onPlay: (id: string) => void;
  onClose: () => void;
}) {
  const [audioMode, setAudioMode] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [downloadOpen, setDownloadOpen] = useState(false);
  const playing = playingId === sermon.videoId;

  const sermonUrl = `${window.location.origin}${BASE}/sermons/${sermon.id}`;
  const sermonText = `"${sermon.title}" — JCTM Temple TV`;

  const copyLink = async (e: React.MouseEvent) => {
    e.stopPropagation();
    await navigator.clipboard.writeText(sermonUrl);
    setCopied(true);
    toast.success("Link copied!");
    setTimeout(() => { setCopied(false); setShareOpen(false); }, 2000);
  };

  const shareWhatsApp = (e: React.MouseEvent) => {
    e.stopPropagation();
    window.open(`https://wa.me/?text=${encodeURIComponent(sermonText + "\n" + sermonUrl)}`, "_blank", "noopener");
    setShareOpen(false);
  };

  const shareFacebook = (e: React.MouseEvent) => {
    e.stopPropagation();
    window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(sermonUrl)}`, "_blank", "noopener");
    setShareOpen(false);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: Math.min(index * 0.03, 0.6) }}
      className={`glass-panel rounded-2xl overflow-hidden group hover:shadow-lg transition-all duration-300 ${
        sermon.isLive
          ? "ring-2 ring-red-400/60 hover:shadow-red-200"
          : sermon.isFeatured
          ? "ring-1 ring-accent/40 hover:shadow-accent/10"
          : "hover:shadow-accent/10"
      }`}
    >
      <div className="relative bg-muted overflow-hidden" style={{ aspectRatio: "16/9" }}>
        {playing ? (
          <>
            <YouTubeEmbed
              videoId={sermon.videoId}
              title={sermon.title}
              thumbnailUrl={sermon.thumbnailUrl}
              mode="eager"
              analyticsPage="/sermons"
              className="absolute inset-0"
            />
            <button
              onClick={() => onClose()}
              className="absolute top-2 right-2 z-10 bg-black/70 hover:bg-black/90 text-white rounded-full p-1.5 transition-colors"
              title="Close player"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </>
        ) : audioMode ? (
          <>
            {/* Full-size iframe behind overlay — YouTube allows autoplay only when it
                detects real layout dimensions via IntersectionObserver */}
            <YouTubeEmbed
              videoId={sermon.videoId}
              title={`${sermon.title} audio`}
              thumbnailUrl={sermon.thumbnailUrl}
              mode="eager"
              analyticsPage="/sermons"
              className="absolute inset-0"
            />
            {/* Opaque overlay covering the video — pointer-events-none so the
                Watch / Audio Only buttons below remain clickable */}
            <div className="absolute inset-0 bg-primary z-[1] pointer-events-none flex flex-col items-center justify-center gap-3">
              <Volume2 className="h-10 w-10 text-accent animate-pulse" />
              <p className="text-white text-xs font-medium px-4 text-center line-clamp-2">{sermon.title}</p>
              <p className="text-white/50 text-[10px]">Audio Only Mode</p>
              <div className="flex items-end gap-0.5 h-7">
                {[3, 5, 4, 7, 5, 6, 4, 7, 5, 3].map((h, i) => (
                  <div
                    key={i}
                    className="w-1 bg-accent rounded-full"
                    style={{
                      height: `${h * 3}px`,
                      animation: `audioBar 0.9s ease-in-out ${i * 0.09}s infinite alternate`,
                    }}
                  />
                ))}
              </div>
            </div>
          </>
        ) : (
          <img
            src={sermon.thumbnailUrl}
            alt={sermon.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            onError={(e) => {
              (e.target as HTMLImageElement).src = `https://img.youtube.com/vi/${sermon.videoId}/hqdefault.jpg`;
            }}
            loading="lazy"
          />
        )}

        {!playing && (
          <>
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent pointer-events-none" />

            {sermon.isLive && (
              <div className="absolute top-2 left-2 flex items-center gap-1 bg-red-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-white" />
                </span>
                LIVE
              </div>
            )}
            {!sermon.isLive && sermon.isFeatured && (
              <div className="absolute top-2 left-2">
                <Badge className="bg-accent text-white text-[10px] px-2 py-0.5 gap-1 rounded-full">
                  <Star className="h-2.5 w-2.5 fill-white" /> Featured
                </Badge>
              </div>
            )}

            <div className="absolute bottom-3 left-3 right-3 flex justify-between items-end">
              <Button
                size="sm"
                onClick={() => onPlay(sermon.videoId)}
                className={`${
                  sermon.isLive ? "bg-red-500 hover:bg-red-600" : "bg-accent hover:bg-accent/90"
                } text-white rounded-full text-xs gap-1`}
              >
                <Play className="h-3 w-3 fill-white" />
                {sermon.isLive ? "Join Live" : "Watch"}
              </Button>
              <button
                onClick={() => setAudioMode(!audioMode)}
                className={`text-xs px-3 py-1.5 rounded-full flex items-center gap-1 transition-colors ${
                  audioMode ? "bg-accent text-white" : "bg-white/20 text-white hover:bg-white/30"
                }`}
              >
                <Volume2 className="h-3 w-3" />
                {audioMode ? "Audio On" : "Audio Only"}
              </button>
            </div>
          </>
        )}
      </div>

      <div className="p-4">
        <Link href={`/sermons/${sermon.id}`}>
          <h3 className="font-semibold text-primary text-sm leading-snug mb-1 line-clamp-2 hover:text-accent transition-colors cursor-pointer">
            {sermon.title}
          </h3>
        </Link>
        <div className="flex items-center justify-between mt-1">
          <p className="text-xs text-muted-foreground">
            {formatDistanceToNow(new Date(sermon.publishedAt), { addSuffix: true })}
          </p>
          <div className="flex items-center gap-0.5">
            <button
              onClick={(e) => { e.stopPropagation(); setDownloadOpen(true); }}
              className="p-1.5 rounded-full text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
              title="Download audio"
            >
              <Download className="h-3.5 w-3.5" />
            </button>
            <VideoDownloadButton
              videoId={sermon.videoId}
              title={sermon.title}
              thumbnailUrl={sermon.thumbnailUrl}
              variant="button"
              stopPropagation
              className="border-0 bg-transparent px-1.5 py-1 text-muted-foreground hover:text-primary"
            />
          <div className="relative">
            <button
              onClick={(e) => { e.stopPropagation(); setShareOpen(o => !o); }}
              className="p-1.5 rounded-full text-muted-foreground hover:text-accent hover:bg-accent/10 transition-colors"
              title="Share this sermon"
            >
              <Share2 className="h-3.5 w-3.5" />
            </button>
            <AnimatePresence>
              {shareOpen && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.9, y: 4 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.9, y: 4 }}
                  transition={{ duration: 0.15 }}
                  className="absolute bottom-full right-0 mb-2 bg-white border border-border rounded-xl shadow-xl z-50 py-1 min-w-[160px]"
                >
                  <button onClick={copyLink} className="flex items-center gap-2.5 w-full px-3 py-2 text-xs hover:bg-muted/60 transition-colors text-left">
                    {copied ? <CheckCheck className="h-3.5 w-3.5 text-green-500" /> : <Link2 className="h-3.5 w-3.5 text-muted-foreground" />}
                    {copied ? "Copied!" : "Copy Link"}
                  </button>
                  <button onClick={shareWhatsApp} className="flex items-center gap-2.5 w-full px-3 py-2 text-xs hover:bg-muted/60 transition-colors text-left">
                    <svg className="h-3.5 w-3.5 text-green-500" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
                    WhatsApp
                  </button>
                  <button onClick={shareFacebook} className="flex items-center gap-2.5 w-full px-3 py-2 text-xs hover:bg-muted/60 transition-colors text-left">
                    <svg className="h-3.5 w-3.5 text-blue-600" viewBox="0 0 24 24" fill="currentColor"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
                    Facebook
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          </div>
        </div>
      </div>

      <MediaDownloadSheet
        open={downloadOpen}
        onClose={() => setDownloadOpen(false)}
        type="youtube_audio"
        sourceId={sermon.videoId}
        title={sermon.title}
        thumbnailUrl={sermon.thumbnailUrl}
        onJobCreated={emitTrackJob}
      />
    </motion.div>
  );
}
