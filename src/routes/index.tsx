import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, CalendarDays, Clock, History, Lock, Star, Trophy, Users, NotebookPen } from "lucide-react";
import stadium from "@/assets/stadium-dusk.jpg.asset.json";
import { matchesQuery, matchQuery } from "@/lib/queries";
import { LiveCountdown } from "@/components/halisaha/LiveCountdown";
import { PlayerAvatar } from "@/components/halisaha/PlayerAvatar";
import { MiniLineup } from "@/components/halisaha/MiniLineup";
import { manOfTheMatch } from "@/lib/stats";
import { useLiveMatches } from "@/hooks/use-live";
import { MatchCard } from "@/components/halisaha/MatchCard";
import { Button } from "@/components/ui/button";
import { formatMatchDate, formatShortDate, formatTime } from "@/lib/format";
import { todayIstanbul } from "@/lib/today";
import type { MatchSummary } from "@/lib/matches.functions";
import { MatchWeather } from "@/components/halisaha/MatchWeather";
import { MatchLocation } from "@/components/halisaha/MatchLocation";

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): { weather?: string } => typeof search["weather"] === "string" ? { weather: search["weather"] } : {},
  head: () => ({ meta: [
    { title: "BAZIRSAHA — Maçlar, Skorlar ve Kadrolar" },
    { name: "description", content: "Kadroyu kur, sahaya çık. Sıradaki halı saha maçı, canlı kadrolar, skorlar ve oyuncu puanları. Üyeliksiz hızlı katılım." },
    { property: "og:title", content: "BAZIRSAHA — Maçlar, Skorlar ve Kadrolar" },
    { property: "og:description", content: "Kadroyu kur, sahaya çık. Canlı kadrolar, maç skorları, gol krallığı ve oyuncu puanları." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
    ...(stadium.url.startsWith("https://") ? [{ property: "og:image", content: stadium.url }, { name: "twitter:image", content: stadium.url }] : []),
  ] }),
  loader: async ({ context }) => {
    const matches = await context.queryClient.ensureQueryData(matchesQuery());
    const last = lastPlayed(matches);
    const featured = featuredMatch(matches);
    await Promise.all([...new Set([last?.id, featured?.id].filter((id): id is string => Boolean(id)))].map(id => context.queryClient.ensureQueryData(matchQuery(id))));
  },
  component: Index,
});

function byStart(a: MatchSummary, b: MatchSummary) { return (a.match_date + a.match_time).localeCompare(b.match_date + b.match_time); }
function lastPlayed(matches: MatchSummary[]) { return [...matches].filter(m => m.blue_score !== null && m.red_score !== null).sort((a, b) => byStart(b, a))[0]; }
function featuredMatch(matches: MatchSummary[]) { const upcoming = matches.filter(m => m.match_date >= todayIstanbul()).sort(byStart); return upcoming.find(m => m.is_open) ?? upcoming[0]; }

function Index() {
  const { data: matches } = useSuspenseQuery(matchesQuery());
  useLiveMatches();
  const last = lastPlayed(matches);
  const featured = featuredMatch(matches);
  const today = todayIstanbul();
  const rest = matches.filter(m => m.match_date >= today && m.id !== featured?.id).sort(byStart);
  const past = matches.filter(m => m.match_date < today).sort((a, b) => byStart(b, a)).slice(0, 10);
  return <main className="pb-12">
    <section className="home-hero relative isolate overflow-hidden">
      <img src={stadium.url} alt="Sıcak stadyum ışıkları altında halı saha" width={1600} height={912} className="absolute inset-0 -z-20 h-full w-full object-cover object-center" />
      <div className="absolute inset-0 -z-10 bg-hero-fade" />
      <div className="mx-auto max-w-6xl px-4 pb-12 pt-9 sm:pt-12 lg:px-6">
        <p className="inline-flex items-center gap-2 rounded-full border border-success/25 bg-background/50 px-3 py-1.5 text-[11px] font-semibold text-success backdrop-blur-md"><span className="size-1.5 rounded-full bg-success" /> Canlı kadro takibi</p>
        <h1 className="mt-4 font-display text-5xl font-extrabold uppercase leading-[0.95] sm:text-6xl lg:text-7xl">Kadroyu kur,<br />sahaya <span className="text-primary">çık.</span></h1>
        <p className="mt-4 max-w-md text-sm leading-relaxed text-muted-foreground">Aynı saha, aynı heyecan. Takımını seç, yerini al.<br className="hidden sm:block" /> Üyelik yok, şifre yok. Sadece futbol.</p>
      </div>
    </section>
    <div className="relative mx-auto max-w-6xl space-y-7 px-4 lg:px-6">
      {featured ? <FeaturedMatch match={featured} last={last} /> : <section className="rounded-2xl border border-dashed border-border p-8 text-center"><CalendarDays className="mx-auto size-8 text-primary" /><h2 className="mt-3 font-display text-2xl font-bold uppercase">Henüz planlanmış maç yok</h2><p className="mt-2 text-sm text-muted-foreground">Yeni maçlar burada görünecek.</p></section>}
      {rest.length > 0 && <section><h2 className="mb-4 font-display text-2xl font-bold uppercase">Diğer maçlar</h2><div className="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-2">{rest.map(m => <MatchCard key={m.id} match={m} />)}</div></section>}
      {past.length > 0 && <section><h2 className="mb-4 flex items-center gap-2 font-display text-2xl font-bold uppercase"><History className="size-5 text-primary" /> Geçmiş maçlar</h2><div className="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-2">{past.map(m => <MatchCard key={m.id} match={m} past />)}</div></section>}
    </div>
  </main>;
}

function SummaryHeading({ title, icon }: { title: string; icon: "match" | "star" | "trophy" }) { const Icon = icon === "star" ? Star : icon === "trophy" ? Trophy : CalendarDays; return <h2 className="flex min-w-0 items-center gap-2 font-display text-base font-bold uppercase sm:text-lg"><Icon className={`size-4 shrink-0 ${icon === "match" ? "text-primary" : "text-gold"}`} />{title}</h2>; }

function FeaturedMatch({ match, last }: { match: MatchSummary; last: MatchSummary | undefined }) {
  const { weather } = Route.useSearch();
  const { data } = useSuspenseQuery(matchQuery(match.id));
  const free = Math.max(0, match.capacity - match.main_count);
  const pct = Math.min(100, (match.main_count / match.capacity) * 100);
  const players = data.signups.filter(s => !s.is_substitute).slice(0, 5);
  return <><section className="relative -mt-3 overflow-hidden rounded-2xl border border-border bg-card-gradient shadow-card lg:-mt-5">
    <div className="p-5 md:p-7">
      <div className="grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] lg:items-start">
        <div className="min-w-0">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"><p className="text-[10px] font-bold uppercase text-primary md:text-xs">Sıradaki maç</p><span className="lg:hidden"><Registration open={match.is_open} /></span></div>
          <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"><h2 className="min-w-0 break-words font-display text-4xl font-extrabold uppercase leading-none lg:text-5xl">{match.title}</h2><span className="hidden shrink-0 lg:inline-flex"><Registration open={match.is_open} /></span></div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground sm:text-sm"><span className="flex items-center gap-1.5"><CalendarDays className="size-4 text-primary" />{formatMatchDate(match.match_date)}</span><span className="flex items-center gap-1.5"><Clock className="size-4 text-primary" />{formatTime(match.match_time)}</span></div>
          <div id="hava-konum" className="mt-4 scroll-mt-28 border-y border-border py-2"><MatchLocation fieldName={match.field_name} address={match.location} note={match.notes} /><MatchWeather date={match.match_date} time={match.match_time} fieldName={match.field_name} preview={weather ?? ""} /></div>
        </div>
        <LiveCountdown date={match.match_date} time={match.match_time} className="home-countdown min-w-0 border-0 bg-transparent p-0" />
      </div>
      <div className="mt-5 grid min-w-0 grid-cols-1 gap-5 border-t border-border pt-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
        <div className="min-w-0 lg:max-w-lg"><div className="flex items-center justify-between gap-3"><p className="flex flex-wrap items-center gap-1.5 text-sm font-semibold"><Users className="size-4 text-primary" /><span>{match.main_count}/{match.capacity} Oyuncu</span><span className="hidden text-muted-foreground sm:inline">· {free > 0 ? `${free} boş yer` : `${match.bench_count} yedek`}</span></p><div className="flex shrink-0 -space-x-2">{players.map(s => <PlayerAvatar key={s.id} name={s.player_name} playerId={s.player_id} url={s.avatar_url} className="size-7 border-2 border-card text-[10px]" />)}{data.signups.filter(s => !s.is_substitute).length > 5 && <span className="grid size-7 place-items-center rounded-full border-2 border-card bg-secondary text-[9px] font-bold">+{match.main_count - 5}</span>}</div></div><div className="mt-3 h-1.5 overflow-hidden rounded-full bg-secondary"><div className="h-full rounded-full bg-progress-gradient transition-all" style={{ width: `${pct}%` }} /></div><p className="mt-2 text-[11px] text-muted-foreground sm:hidden">{free > 0 ? `${free} boş yer` : `Kadro dolu · ${match.bench_count} yedek`}</p></div>
        <Button asChild variant="hero" size="xl" className="w-full whitespace-normal uppercase lg:w-auto lg:min-w-72"><Link to="/mac/$matchId" params={{ matchId: match.id }}>{match.is_open ? free > 0 ? "Maça Katıl / Kadroya Gir" : "Yedeğe Yazıl" : "Kadroyu Gör"}<ArrowRight /></Link></Button>
      </div>
    </div>
  </section>
    <div className="mt-6 grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,0.9fr)_minmax(0,1fr)] lg:items-start">
      <MiniLineup matchId={match.id} />
      <section className="min-w-0 border-y border-border py-5"><h2 className="flex items-center gap-2 font-display text-xl font-bold uppercase"><NotebookPen className="size-4 text-primary" />Günün maç notu & taktik</h2><p className="mt-4 whitespace-pre-wrap break-words text-sm leading-relaxed text-muted-foreground">{match.notes || "Bu maç için henüz not eklenmedi."}</p><Button asChild variant="outline" size="sm" className="mt-4"><Link to="/mac/$matchId" params={{ matchId: match.id }}>Maç & kadro <ArrowRight /></Link></Button></section>
      <div className="min-w-0 space-y-4">{last ? <LastMatchSummaries match={last} /> : <><section className="border-y border-border py-5"><SummaryHeading title="Haftanın oyuncusu" icon="star" /><p className="mt-4 text-sm text-muted-foreground">Henüz puan verilmedi.</p></section><section className="border-b border-border pb-5"><SummaryHeading title="Son maç" icon="match" /><p className="mt-4 text-sm text-muted-foreground">Henüz skor girilmedi.</p></section></>}</div>
    </div>
  </>;
}
function Registration({ open }: { open: boolean }) { return open ? <span className="inline-flex items-center gap-1.5 rounded-full border border-success/20 bg-success/10 px-2.5 py-1 text-[10px] font-semibold text-success"><span className="size-1.5 rounded-full bg-success" />Kayıt Açık</span> : <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-[10px] text-muted-foreground"><Lock className="size-3" />Kapalı</span>; }

function LastMatchSummaries({ match }: { match: MatchSummary }) {
  const { data } = useSuspenseQuery(matchQuery(match.id));
  const motm = manOfTheMatch(data.ratings);
  const result = match.blue_score === match.red_score ? "Berabere" : (match.blue_score ?? 0) > (match.red_score ?? 0) ? "Mavi takım kazandı" : "Kırmızı takım kazandı";
  return <>
    <section className="home-summary min-w-0 border-y border-border py-5"><SummaryHeading title="Son maç" icon="match" /><Link to="/mac/$matchId" params={{ matchId: match.id }} className="mt-5 block"><div className="flex items-center justify-between gap-2"><span className="text-[10px] font-semibold text-team-blue sm:text-xs">Mavi Takım</span><span className="text-[10px] font-semibold text-team-red sm:text-xs">Kırmızı Takım</span></div><p className="mt-2 text-center font-digital text-3xl font-black tabular lg:text-4xl">{match.blue_score}<span className="mx-3 text-muted-foreground">:</span>{match.red_score}</p><p className="mt-2 text-center text-[10px] text-muted-foreground">{result} · {formatShortDate(match.match_date)}</p></Link></section>
    <section className="home-summary min-w-0 border-y border-border py-5"><SummaryHeading title="Haftanın oyuncusu" icon="star" />{motm ? <Link to="/puanlar" className="mt-4 grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3"><div className="relative shrink-0"><PlayerAvatar name={motm.player_name} playerId={motm.player_id} url={motm.avatar_url} className="size-12 ring-2 ring-gold/30 sm:size-14" /><Star className="absolute -bottom-1 -right-1 size-5 fill-gold text-gold" /></div><div className="min-w-0 flex-1"><h3 className="min-w-0 break-words font-display text-lg font-bold uppercase leading-tight sm:text-xl">{motm.player_name}</h3><p className="mt-1 text-[10px] text-muted-foreground">Maçın Adamı · {motm.votes} oy</p></div><span className="shrink-0 font-display text-3xl font-extrabold text-gold tabular">{motm.avg_score.toFixed(1)}</span></Link> : <p className="mt-8 text-sm text-muted-foreground">Henüz puan verilmedi.</p>}</section>
  </>;
}
