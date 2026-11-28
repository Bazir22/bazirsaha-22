import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, CalendarDays, Clock, History, Lock, MapPin, Trophy, Users } from "lucide-react";
import heroImg from "@/assets/pitch-night.jpg";
import { leaderboardsQuery, matchesQuery, matchQuery } from "@/lib/queries";
import { LiveCountdown } from "@/components/halisaha/LiveCountdown";
import { Scoreboard } from "@/components/halisaha/Scoreboard";
import { ManOfTheMatchCard } from "@/components/halisaha/RatingResults";
import { manOfTheMatch, topScorers } from "@/lib/stats";
import { formatShortDate } from "@/lib/format";
import { useLiveMatches } from "@/hooks/use-live";
import { MatchCard } from "@/components/halisaha/MatchCard";
import { Button } from "@/components/ui/button";
import { formatMatchDate, formatTime } from "@/lib/format";
import { todayIstanbul } from "@/lib/today";
import type { MatchSummary } from "@/lib/matches.functions";
import { MatchWeather } from "@/components/halisaha/MatchWeather";

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): { weather?: string } => typeof search["weather"] === "string" ? { weather: search["weather"] } : {},
  head: () => ({
    meta: [
      { title: "BAZIRSAHA — Maçlar, Skorlar ve Kadrolar" },
      { name: "description", content: "Sıradaki halı saha maçı, canlı geri sayım, son maçın skoru ve maçın adamı. Üyeliksiz kadroya yazıl." },
      { property: "og:title", content: "BAZIRSAHA — Maçlar, Skorlar ve Kadrolar" },
      { property: "og:description", content: "Sıradaki halı saha maçı, canlı geri sayım, son maçın skoru ve maçın adamı. Üyeliksiz kadroya yazıl." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: async ({ context }) => {
    const [matches] = await Promise.all([
      context.queryClient.ensureQueryData(matchesQuery()),
      context.queryClient.ensureQueryData(leaderboardsQuery()),
    ]);
    const last = lastPlayed(matches);
    if (last) await context.queryClient.ensureQueryData(matchQuery(last.id));
  },
  component: Index,
});

function byStart(a: MatchSummary, b: MatchSummary) {
  return (a.match_date + a.match_time).localeCompare(b.match_date + b.match_time);
}

function lastPlayed(matches: MatchSummary[]) {
  return [...matches]
    .filter((m) => m.blue_score !== null && m.red_score !== null)
    .sort((a, b) => byStart(b, a))[0];
}

function Index() {
  const { data: matches } = useSuspenseQuery(matchesQuery());
  const { data: boards } = useSuspenseQuery(leaderboardsQuery());
  useLiveMatches();
  const last = lastPlayed(matches);
  const scorers = topScorers(boards.goals).slice(0, 3);

  const today = todayIstanbul();
  const upcoming = matches.filter((m) => m.match_date >= today).sort(byStart);
  const past = matches.filter((m) => m.match_date < today).sort((a, b) => byStart(b, a)).slice(0, 10);
  const featured = upcoming.find((m) => m.is_open) ?? upcoming[0];
  const rest = upcoming.filter((m) => m.id !== featured?.id);

  return (
    <main className="pb-16">
      <section className="relative isolate overflow-hidden">
        <img
          src={heroImg}
          alt="Işıkları yanan gece halı sahası"
          width={1600}
          height={912}
          className="absolute inset-0 -z-10 h-full w-full object-cover"
        />
        <div className="absolute inset-0 -z-10 bg-hero-fade" />
        <div className="mx-auto max-w-3xl px-4 pb-10 pt-14 sm:pt-20">
          <p className="inline-flex items-center gap-2 rounded-full border border-border bg-background/50 px-3 py-1 text-xs font-semibold backdrop-blur">
            <span className="size-2 rounded-full bg-primary animate-pulse-ring" /> Canlı kadro takibi
          </p>
          <h1 className="mt-4 font-display text-5xl font-extrabold uppercase leading-[0.9] sm:text-7xl">
            Kadroyu kur,
            <br />
            <span className="text-primary">sahaya çık.</span>
          </h1>
          <p className="mt-4 max-w-md text-base text-muted-foreground">
            Üyelik yok, şifre yok. Adını yaz, takımını seç; maç bitince skoru gör, arkadaşlarını puanla, gollerini izle.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-3xl space-y-8 px-4">
        {featured ? (
          <FeaturedMatch match={featured} />
        ) : (
          <div className="rounded-3xl border border-dashed border-border p-8 text-center">
            <CalendarDays className="mx-auto size-8 text-muted-foreground" />
            <p className="mt-3 font-display text-xl font-bold uppercase">Henüz planlanmış maç yok</p>
            <p className="mt-1 text-sm text-muted-foreground">Yönetici yeni bir maç oluşturduğunda burada görünecek.</p>
          </div>
        )}

        {last && <LastMatch match={last} />}

        {scorers.length > 0 && (
          <section className="rounded-3xl border border-border bg-card p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-display text-xl font-bold uppercase tracking-wide">
                <Trophy className="size-5 text-gold" /> Gol Krallığı
              </h2>
              <Link to="/gol-kralligi" className="flex items-center gap-1 text-xs font-semibold text-primary">
                Tümü <ArrowRight className="size-3.5" />
              </Link>
            </div>
            <ol className="grid grid-cols-3 gap-2">
              {scorers.map((s, i) => (
                <li key={s.player_name} className="rounded-2xl bg-secondary p-3 text-center">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{i + 1}.</span>
                  <p className="font-digital text-3xl font-black text-primary tabular">{s.goals}</p>
                  <p className="truncate text-xs font-semibold">{s.player_name}</p>
                </li>
              ))}
            </ol>
          </section>
        )}

        {rest.length > 0 && (
          <section>
            <h2 className="mb-3 font-display text-xl font-bold uppercase tracking-wide">Diğer maçlar</h2>
            <div className="space-y-3">
              {rest.map((m) => (
                <MatchCard key={m.id} match={m} />
              ))}
            </div>
          </section>
        )}

        {past.length > 0 && (
          <section>
            <h2 className="mb-3 flex items-center gap-2 font-display text-xl font-bold uppercase tracking-wide text-muted-foreground">
              <History className="size-5" /> Geçmiş maçlar
            </h2>
            <div className="space-y-3">
              {past.map((m) => (
                <MatchCard key={m.id} match={m} past />
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

function FeaturedMatch({ match }: { match: MatchSummary }) {
  const { weather } = Route.useSearch();
  const free = Math.max(0, match.capacity - match.main_count);
  const pct = Math.min(100, (match.main_count / match.capacity) * 100);
  return (
    <section className="relative -mt-4 overflow-hidden rounded-3xl border border-primary/25 bg-card-gradient shadow-card">
      <div className="p-5">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-bold uppercase tracking-widest text-primary">Sıradaki maç</span>
          {match.is_open ? (
            <span className="rounded-full bg-success/15 px-2.5 py-1 text-xs font-bold text-success">Kayıt açık</span>
          ) : (
            <span className="flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-xs font-bold text-muted-foreground">
              <Lock className="size-3" /> Kapalı
            </span>
          )}
        </div>
        <h2 className="mt-2 font-display text-3xl font-extrabold uppercase leading-none">{match.title}</h2>
        <div className="mt-3 grid gap-1.5 text-sm text-muted-foreground">
          <span className="flex items-center gap-2">
            <CalendarDays className="size-4 text-foreground" /> {formatMatchDate(match.match_date)}
          </span>
          <span className="flex items-center gap-2">
            <Clock className="size-4 text-foreground" /> {formatTime(match.match_time)}
          </span>
          <span className="flex items-center gap-2">
            <MapPin className="size-4 text-foreground" /> {match.field_name}
            {match.location ? ` · ${match.location}` : ""}
          </span>
        </div>

        <MatchWeather date={match.match_date} time={match.match_time} fieldName={match.field_name} preview={weather ?? ""} />
        <LiveCountdown date={match.match_date} time={match.match_time} className="mt-4" />

        <div className="mt-5 flex items-end justify-between">
          <p className="font-display text-5xl font-extrabold leading-none tabular">
            <span className="text-primary">{match.main_count}</span>
            <span className="text-muted-foreground">/{match.capacity}</span>
          </p>
          <p className="flex items-center gap-1.5 text-sm font-semibold">
            <Users className="size-4" />
            {free > 0 ? `${free} boş yer` : `Dolu · ${match.bench_count} yedek`}
          </p>
        </div>
        <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-lime-gradient transition-all" style={{ width: `${pct}%` }} />
        </div>
      </div>
      <div className="border-t border-border p-4">
        <Button asChild variant="hero" size="xl" className="w-full">
          <Link to="/mac/$matchId" params={{ matchId: match.id }}>
            {match.is_open ? (free > 0 ? "Kadroya Gir" : "Yedeğe Yazıl") : "Kadroyu Gör"}
          </Link>
        </Button>
      </div>
    </section>
  );
}

function LastMatch({ match }: { match: MatchSummary }) {
  const { data } = useSuspenseQuery(matchQuery(match.id));
  const motm = manOfTheMatch(data.ratings);
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl font-bold uppercase tracking-wide">Son maç</h2>
        <Link to="/mac/$matchId" params={{ matchId: match.id }} className="flex items-center gap-1 text-xs font-semibold text-primary">
          Detaylar <ArrowRight className="size-3.5" />
        </Link>
      </div>
      <Link to="/mac/$matchId" params={{ matchId: match.id }} className="block transition-transform active:scale-[0.99]">
        <Scoreboard blue={match.blue_score} red={match.red_score} caption={`${formatShortDate(match.match_date)} · ${match.title}`} />
      </Link>
      {motm && <ManOfTheMatchCard row={motm} label="Haftanın Maçın Adamı" />}
    </section>
  );
}
