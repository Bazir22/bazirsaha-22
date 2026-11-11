import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { CalendarDays, Clock, History, Lock, MapPin, Users } from "lucide-react";
import heroImg from "@/assets/pitch-night.jpg";
import { matchesQuery } from "@/lib/queries";
import { useLiveMatches } from "@/hooks/use-live";
import { MatchCard } from "@/components/halisaha/MatchCard";
import { Button } from "@/components/ui/button";
import { formatMatchDate, formatTime } from "@/lib/format";
import { todayIstanbul } from "@/lib/today";
import type { MatchSummary } from "@/lib/matches.functions";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "HalıSaha — Maçlar ve Kadrolar" },
      { name: "description", content: "Yaklaşan halı saha maçları, boş yerler ve kadrolar. Adını yaz, takımını seç, sahaya çık." },
      { property: "og:title", content: "HalıSaha — Maçlar ve Kadrolar" },
      { property: "og:description", content: "Yaklaşan halı saha maçları, boş yerler ve kadrolar. Adını yaz, takımını seç, sahaya çık." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(matchesQuery()),
  component: Index,
});

function byStart(a: MatchSummary, b: MatchSummary) {
  return (a.match_date + a.match_time).localeCompare(b.match_date + b.match_time);
}

function Index() {
  const { data: matches } = useSuspenseQuery(matchesQuery());
  useLiveMatches();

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
            Üyelik yok, şifre yok. Adını yaz, takımını seç — kontenjan dolarsa yedek kulübesine otomatik geçersin.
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
