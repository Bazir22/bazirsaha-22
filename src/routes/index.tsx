import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, CalendarDays, Clock, History, Lock, Star, Trophy, Users } from "lucide-react";
import stadium from "@/assets/stadium-dusk.jpg.asset.json";
import { leaderboardsQuery, matchesQuery, matchQuery } from "@/lib/queries";
import { LiveCountdown } from "@/components/halisaha/LiveCountdown";
import { PlayerAvatar } from "@/components/halisaha/PlayerAvatar";
import { MiniLineup } from "@/components/halisaha/MiniLineup";
import { manOfTheMatch, topScorers } from "@/lib/stats";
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
    const [matches] = await Promise.all([context.queryClient.ensureQueryData(matchesQuery()), context.queryClient.ensureQueryData(leaderboardsQuery())]);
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
  const { data: boards } = useSuspenseQuery(leaderboardsQuery());
  useLiveMatches();
  const last = lastPlayed(matches);
  const featured = featuredMatch(matches);
  const today = todayIstanbul();
  const rest = matches.filter(m => m.match_date >= today && m.id !== featured?.id).sort(byStart);
  const past = matches.filter(m => m.match_date < today).sort((a, b) => byStart(b, a)).slice(0, 10);
  const scorers = topScorers(boards.goals).slice(0, 3);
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
      {featured ? <><FeaturedMatch match={featured} /><MiniLineup matchId={featured.id} /></> : <section className="rounded-2xl border border-dashed border-border p-8 text-center"><CalendarDays className="mx-auto size-8 text-primary" /><h2 className="mt-3 font-display text-2xl font-bold uppercase">Henüz planlanmış maç yok</h2><p className="mt-2 text-sm text-muted-foreground">Yeni maçlar burada görünecek.</p></section>}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
        {last ? <LastMatchSummaries match={last} /> : <><section className="home-summary min-w-0 rounded-2xl border border-border bg-card p-4 sm:p-5"><SummaryHeading title="Son maç" icon="match" /><p className="mt-8 text-sm text-muted-foreground">Henüz skor girilmedi.</p></section><section className="home-summary min-w-0 rounded-2xl border border-border bg-card p-4 sm:p-5"><SummaryHeading title="Haftanın oyuncusu" icon="star" /><p className="mt-8 text-sm text-muted-foreground">İlk yıldızını bekliyor.</p></section></>}
        <section className="home-summary min-w-0 rounded-2xl border border-border bg-card p-4 sm:col-span-2 sm:p-5 lg:col-span-1">
          <div className="flex items-center justify-between gap-2"><SummaryHeading title="Gol Krallığı" icon="trophy" /><Link to="/gol-kralligi" className="flex shrink-0 items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-primary">Tümü <ArrowRight className="size-3.5" /></Link></div>
          {scorers.length ? <ol className="mt-4 space-y-3">{scorers.map((s, i) => <li key={s.player_id ?? s.player_name} className="flex items-center gap-2.5"><span className="w-3 text-xs font-bold text-muted-foreground">{i + 1}</span><PlayerAvatar name={s.player_name} playerId={s.player_id} url={s.avatar_url} className="size-8 text-xs" /><span className="min-w-0 flex-1 truncate text-sm font-semibold">{s.player_name}</span><span className="text-sm font-bold text-primary tabular">{s.goals} <span className="text-[10px] font-medium text-muted-foreground">gol</span></span></li>)}</ol> : <p className="mt-8 text-sm text-muted-foreground">İlk golü kim atacak?</p>}
        </section>
      </div>
      {rest.length > 0 && <section><h2 className="mb-4 font-display text-2xl font-bold uppercase">Diğer maçlar</h2><div className="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-2">{rest.map(m => <MatchCard key={m.id} match={m} />)}</div></section>}
      {past.length > 0 && <section><h2 className="mb-4 flex items-center gap-2 font-display text-2xl font-bold uppercase"><History className="size-5 text-primary" /> Geçmiş maçlar</h2><div className="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-2">{past.map(m => <MatchCard key={m.id} match={m} past />)}</div></section>}
    </div>
  </main>;
}

function SummaryHeading({ title, icon }: { title: string; icon: "match" | "star" | "trophy" }) { const Icon = icon === "star" ? Star : icon === "trophy" ? Trophy : CalendarDays; return <h2 className="flex min-w-0 items-center gap-2 font-display text-base font-bold uppercase sm:text-lg"><Icon className={`size-4 shrink-0 ${icon === "match" ? "text-primary" : "text-gold"}`} />{title}</h2>; }

function FeaturedMatch({ match }: { match: MatchSummary }) {
  const { weather } = Route.useSearch();
  const { data } = useSuspenseQuery(matchQuery(match.id));
  const free = Math.max(0, match.capacity - match.main_count);
  const pct = Math.min(100, (match.main_count / match.capacity) * 100);
  const players = data.signups.filter(s => !s.is_substitute).slice(0, 5);
  return <section className="relative -mt-3 overflow-hidden rounded-2xl border border-border bg-card-gradient shadow-card lg:-mt-5">
    <div className="p-5 md:p-7">
      <div className="grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <div className="min-w-0">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"><p className="text-[10px] font-bold uppercase text-primary md:text-xs">Sıradaki maç</p><span className="lg:hidden"><Registration open={match.is_open} /></span></div>
          <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"><h2 className="min-w-0 break-words font-display text-4xl font-extrabold uppercase leading-none lg:text-5xl">{match.title}</h2><span className="hidden shrink-0 lg:inline-flex"><Registration open={match.is_open} /></span></div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground sm:text-sm"><span className="flex items-center gap-1.5"><CalendarDays className="size-4 text-primary" />{formatMatchDate(match.match_date)}</span><span className="flex items-center gap-1.5"><Clock className="size-4 text-primary" />{formatTime(match.match_time)}</span></div>
          <MatchLocation fieldName={match.field_name} address={match.location} note={match.notes} />
          <MatchWeather date={match.match_date} time={match.match_time} fieldName={match.field_name} preview={weather ?? ""} />
        </div>
        <LiveCountdown date={match.match_date} time={match.match_time} className="min-w-0 border-0 bg-transparent p-0 lg:w-[340px] lg:shrink-0" />
      </div>
      <div className="mt-5 grid min-w-0 grid-cols-1 gap-5 border-t border-border pt-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
        <div className="min-w-0 lg:max-w-lg"><div className="flex items-center justify-between gap-3"><p className="flex flex-wrap items-center gap-1.5 text-sm font-semibold"><Users className="size-4 text-primary" /><span>{match.main_count}/{match.capacity} Oyuncu</span><span className="hidden text-muted-foreground sm:inline">· {free > 0 ? `${free} boş yer` : `${match.bench_count} yedek`}</span></p><div className="flex shrink-0 -space-x-2">{players.map(s => <PlayerAvatar key={s.id} name={s.player_name} playerId={s.player_id} url={s.avatar_url} className="size-7 border-2 border-card text-[10px]" />)}{data.signups.filter(s => !s.is_substitute).length > 5 && <span className="grid size-7 place-items-center rounded-full border-2 border-card bg-secondary text-[9px] font-bold">+{match.main_count - 5}</span>}</div></div><div className="mt-3 h-1.5 overflow-hidden rounded-full bg-secondary"><div className="h-full rounded-full bg-progress-gradient transition-all" style={{ width: `${pct}%` }} /></div><p className="mt-2 text-[11px] text-muted-foreground sm:hidden">{free > 0 ? `${free} boş yer` : `Kadro dolu · ${match.bench_count} yedek`}</p></div>
        <Button asChild variant="hero" size="xl" className="w-full whitespace-normal uppercase lg:w-auto lg:min-w-72"><Link to="/mac/$matchId" params={{ matchId: match.id }}>{match.is_open ? free > 0 ? "Maça Katıl / Kadroya Gir" : "Yedeğe Yazıl" : "Kadroyu Gör"}<ArrowRight /></Link></Button>
      </div>
    </div>
  </section>;
}
function Registration({ open }: { open: boolean }) { return open ? <span className="inline-flex items-center gap-1.5 rounded-full border border-success/20 bg-success/10 px-2.5 py-1 text-[10px] font-semibold text-success"><span className="size-1.5 rounded-full bg-success" />Kayıt Açık</span> : <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-[10px] text-muted-foreground"><Lock className="size-3" />Kapalı</span>; }

function LastMatchSummaries({ match }: { match: MatchSummary }) {
  const { data } = useSuspenseQuery(matchQuery(match.id));
  const motm = manOfTheMatch(data.ratings);
  const result = match.blue_score === match.red_score ? "Berabere" : (match.blue_score ?? 0) > (match.red_score ?? 0) ? "Mavi takım kazandı" : "Kırmızı takım kazandı";
  return <>
    <section className="home-summary min-w-0 rounded-2xl border border-border bg-card p-4 sm:p-5"><SummaryHeading title="Son maç" icon="match" /><Link to="/mac/$matchId" params={{ matchId: match.id }} className="mt-5 block"><div className="flex items-center justify-between gap-2"><span className="text-[10px] font-semibold text-team-blue sm:text-xs">Mavi Takım</span><span className="text-[10px] font-semibold text-team-red sm:text-xs">Kırmızı Takım</span></div><p className="mt-2 text-center font-digital text-3xl font-black tabular lg:text-4xl">{match.blue_score}<span className="mx-3 text-muted-foreground">:</span>{match.red_score}</p><p className="mt-2 text-center text-[10px] text-muted-foreground">{result} · {formatShortDate(match.match_date)}</p></Link></section>
    <section className="home-summary min-w-0 rounded-2xl border border-border bg-card p-4 sm:p-5"><SummaryHeading title="Haftanın oyuncusu" icon="star" />{motm ? <Link to="/puanlar" className="mt-4 grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3"><div className="relative shrink-0"><PlayerAvatar name={motm.player_name} playerId={motm.player_id} url={motm.avatar_url} className="size-12 ring-2 ring-gold/30 sm:size-14" /><Star className="absolute -bottom-1 -right-1 size-5 fill-gold text-gold" /></div><div className="min-w-0 flex-1"><h3 className="min-w-0 break-words font-display text-lg font-bold uppercase leading-tight sm:text-xl">{motm.player_name}</h3><p className="mt-1 text-[10px] text-muted-foreground">Maçın Adamı · {motm.votes} oy</p></div><span className="shrink-0 font-display text-3xl font-extrabold text-gold tabular">{motm.avg_score.toFixed(1)}</span></Link> : <p className="mt-8 text-sm text-muted-foreground">Henüz puan verilmedi.</p>}</section>
  </>;
}
