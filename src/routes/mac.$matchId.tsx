import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft, CalendarDays, Clock, Lock, MapPin, Share2, StickyNote, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { matchQuery } from "@/lib/queries";
import { useLiveMatch } from "@/hooks/use-live";
import { useDevice } from "@/hooks/use-device";
import { buildLineup, type Team } from "@/lib/lineup";
import { formatMatchDate, formatTime, matchStart } from "@/lib/format";
import { CapacityMeter } from "@/components/halisaha/CapacityMeter";
import { PitchView } from "@/components/halisaha/PitchView";
import { BenchList } from "@/components/halisaha/BenchList";
import { JoinDrawer } from "@/components/halisaha/JoinDrawer";
import { MyEntries } from "@/components/halisaha/MyEntries";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/mac/$matchId")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(matchQuery(params.matchId)),
  head: ({ loaderData }) => {
    if (!loaderData) return { meta: [{ title: "Maç bulunamadı — HalıSaha" }, { name: "robots", content: "noindex" }] };
    const m = loaderData.match;
    const filled = loaderData.signups.filter((s) => !s.is_substitute).length;
    const title = `${m.title} · ${formatMatchDate(m.match_date)} ${formatTime(m.match_time)} — HalıSaha`;
    const desc = `${m.field_name} · ${filled}/${m.capacity} dolu. Adını yaz, takımını seç, kadroya gir.`;
    return {
      meta: [
        { title },
        { name: "description", content: desc },
        { property: "og:title", content: title },
        { property: "og:description", content: desc },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  notFoundComponent: () => (
    <main className="mx-auto max-w-md px-4 py-20 text-center">
      <h1 className="font-display text-3xl font-bold uppercase">Maç bulunamadı</h1>
      <p className="mt-2 text-muted-foreground">Bu maç silinmiş olabilir.</p>
      <Button asChild variant="hero" className="mt-6">
        <Link to="/">Maçlara dön</Link>
      </Button>
    </main>
  ),
  component: MatchPage,
});

function Countdown({ date, time }: { date: string; time: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  if (now === null) return null;
  const diff = matchStart(date, time).getTime() - now;
  if (diff < -2 * 3600_000) return <span className="text-muted-foreground">Maç oynandı</span>;
  if (diff < 0) return <span className="text-primary">Maç başladı</span>;
  const d = Math.floor(diff / 86_400_000);
  const h = Math.floor((diff % 86_400_000) / 3600_000);
  const m = Math.floor((diff % 3600_000) / 60_000);
  return (
    <span className="text-primary">
      {d > 0 ? `${d} gün ` : ""}
      {h > 0 ? `${h} sa ` : ""}
      {d === 0 ? `${m} dk` : ""} kaldı
    </span>
  );
}

function MatchPage() {
  const { matchId } = Route.useParams();
  const { data } = useSuspenseQuery(matchQuery(matchId));
  const { match, signups } = data;
  useLiveMatch(matchId);
  const { mine: mineList, lastName } = useDevice();
  const mine = useMemo(() => new Set(mineList), [mineList]);
  const lineup = useMemo(() => buildLineup(signups, match.capacity), [signups, match.capacity]);
  const myEntries = signups.filter((s) => mine.has(s.id));

  const [open, setOpen] = useState(false);
  const [team, setTeam] = useState<Team | null>(null);
  const openJoin = (t: Team | null) => {
    if (!match.is_open) return;
    setTeam(t);
    setOpen(true);
  };

  const share = async () => {
    const url = window.location.href;
    const text = `⚽ ${match.title} — ${formatMatchDate(match.match_date)} ${formatTime(match.match_time)}, ${match.field_name}. ${lineup.filled}/${match.capacity} dolu, sen de yazıl:`;
    if (navigator.share) {
      try {
        await navigator.share({ title: match.title, text, url });
        return;
      } catch {
        /* cancelled */
      }
    }
    await navigator.clipboard.writeText(`${text} ${url}`);
    toast.success("Davet metni kopyalandı, gruba yapıştır!");
  };

  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    [match.field_name, match.location].filter(Boolean).join(" "),
  )}`;

  return (
    <main className="mx-auto max-w-3xl space-y-5 px-4 pb-32 pt-4">
      <div className="flex items-center justify-between">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link to="/">
            <ArrowLeft /> Maçlar
          </Link>
        </Button>
        <Button variant="glass" size="sm" onClick={share}>
          <Share2 /> Paylaş
        </Button>
      </div>

      <header>
        <div className="flex flex-wrap items-center gap-2">
          {match.is_open ? (
            <span className="rounded-full bg-success/15 px-2.5 py-1 text-xs font-bold text-success">Kayıt açık</span>
          ) : (
            <span className="flex items-center gap-1 rounded-full bg-destructive/15 px-2.5 py-1 text-xs font-bold text-destructive">
              <Lock className="size-3" /> Kayıtlar kapalı
            </span>
          )}
          <span className="text-xs font-semibold">
            <Countdown date={match.match_date} time={match.match_time} />
          </span>
        </div>
        <h1 className="mt-2 font-display text-4xl font-extrabold uppercase leading-none sm:text-5xl">{match.title}</h1>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <CalendarDays className="size-4 text-foreground" /> {formatMatchDate(match.match_date)}
          </span>
          <span className="flex items-center gap-1.5">
            <Clock className="size-4 text-foreground" /> {formatTime(match.match_time)}
          </span>
          <a href={mapsUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 underline-offset-4 hover:text-primary hover:underline">
            <MapPin className="size-4 text-foreground" /> {match.field_name}
            {match.location ? ` · ${match.location}` : ""}
          </a>
        </div>
        {match.notes && (
          <p className="mt-3 flex items-start gap-2 rounded-2xl bg-muted/60 px-3 py-2 text-sm">
            <StickyNote className="mt-0.5 size-4 shrink-0 text-warning" /> {match.notes}
          </p>
        )}
      </header>

      <CapacityMeter lineup={lineup} />
      <MyEntries entries={myEntries} matchId={matchId} />
      <PitchView lineup={lineup} mine={mine} onJoin={openJoin} canJoin={match.is_open} />
      <BenchList bench={lineup.bench} mine={mine} />

      {match.is_open && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/85 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-xl">
          <div className="mx-auto max-w-3xl">
            <Button variant="hero" size="xl" className="w-full" onClick={() => openJoin(null)}>
              <UserPlus className="size-5" />
              {lineup.isFull ? "Yedek Kulübesine Yazıl" : myEntries.length ? "Bir Arkadaşını Ekle" : "Maça Katıl"}
            </Button>
          </div>
        </div>
      )}

      <JoinDrawer
        open={open}
        onOpenChange={setOpen}
        matchId={matchId}
        lineup={lineup}
        signups={signups}
        initialTeam={team}
        lastName={lastName}
      />
    </main>
  );
}
