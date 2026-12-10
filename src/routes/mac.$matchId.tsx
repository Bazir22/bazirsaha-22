import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft, CalendarDays, Clapperboard, Clock, Lock, MapPin, Plus, Share2, Star, StickyNote, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { matchesQuery, matchQuery } from "@/lib/queries";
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
import { LiveCountdown } from "@/components/halisaha/LiveCountdown";
import { Scoreboard } from "@/components/halisaha/Scoreboard";
import { GoalsList } from "@/components/halisaha/GoalsList";
import { WhatsAppShare } from "@/components/halisaha/WhatsAppShare";
import { RatingSheet } from "@/components/halisaha/RatingSheet";
import { RatingResults } from "@/components/halisaha/RatingResults";
import { MediaCard } from "@/components/halisaha/MediaCard";
import { AddMediaSheet } from "@/components/halisaha/AddMediaSheet";
import { useNow } from "@/hooks/use-now";
import { buildWhatsAppText } from "@/lib/whatsapp";

export const Route = createFileRoute("/mac/$matchId")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(matchQuery(params.matchId)),
  head: ({ loaderData }) => {
    if (!loaderData) return { meta: [{ title: "Maç bulunamadı — BAZIRSAHA" }, { name: "robots", content: "noindex" }] };
    const m = loaderData.match;
    const filled = loaderData.signups.filter((s) => !s.is_substitute).length;
    const title = `${m.title} · ${formatMatchDate(m.match_date)} ${formatTime(m.match_time)} — BAZIRSAHA`;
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

function MatchPage() {
  const { matchId } = Route.useParams();
  const { data } = useSuspenseQuery(matchQuery(matchId));
  const { match, signups, goals, ratings, voters, media } = data;
  useLiveMatch(matchId);
  const { mine: mineList, lastName } = useDevice();
  const mine = useMemo(() => new Set(mineList), [mineList]);
  const lineup = useMemo(() => buildLineup(signups, match.capacity), [signups, match.capacity]);
  const myEntries = signups.filter((s) => mine.has(s.id));

  const now = useNow();
  const started = now !== null && now >= matchStart(match.match_date, match.match_time).getTime();
  const hasScore = match.blue_score !== null && match.red_score !== null;
  const [rateOpen, setRateOpen] = useState(false);
  const [mediaOpen, setMediaOpen] = useState(false);
  const { data: allMatches = [] } = useQuery({ ...matchesQuery(), enabled: mediaOpen });
  const mainPlayers = [...lineup.blue, ...lineup.red];
  const suggestedRater =
    signups.find((s) => mine.has(s.id) && !s.is_substitute)?.player_name ?? lastName;
  const whatsappText = () =>
    buildWhatsAppText({ match, lineup, goals, ratings, url: window.location.href });

  const [open, setOpen] = useState(false);
  const [team, setTeam] = useState<Team | null>(null);
  const [slot, setSlot] = useState<number | null>(null);
  const openJoin = (t: Team | null, s: number | null = null) => {
    if (!match.is_open) return;
    setTeam(t);
    setSlot(s);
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
    <main className="mx-auto max-w-5xl space-y-5 px-4 pb-32 pt-4">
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

      {hasScore || started ? (
        <Scoreboard blue={match.blue_score} red={match.red_score} />
      ) : (
        <LiveCountdown date={match.match_date} time={match.match_time} />
      )}
      <GoalsList goals={goals} signups={signups} />

      <WhatsAppShare getText={whatsappText} />

      <CapacityMeter lineup={lineup} />
      <MyEntries entries={myEntries} matchId={matchId} />
      <PitchView lineup={lineup} mine={mine} onJoin={openJoin} canJoin={match.is_open} />
      <BenchList bench={lineup.bench} mine={mine} />

      {started && mainPlayers.length > 1 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 font-display text-2xl font-bold uppercase">
              <Star className="size-5 fill-gold text-gold" /> Oyuncu Puanları
            </h2>
            <Button variant="hero" size="sm" onClick={() => setRateOpen(true)}>
              <Star /> Puan ver
            </Button>
          </div>
          <RatingResults ratings={ratings} voterCount={voters.length} playerCount={mainPlayers.length} />
        </section>
      )}

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-display text-2xl font-bold uppercase">
            <Clapperboard className="size-5 text-primary" /> Medya / Goller
          </h2>
          <Button variant="glass" size="sm" onClick={() => setMediaOpen(true)}>
            <Plus /> Video ekle
          </Button>
        </div>
        {media.length === 0 ? (
          <p className="rounded-3xl border border-dashed border-border p-5 text-center text-sm text-muted-foreground">
            Bu maçtan henüz video yok. Güzel bir golü ilk sen paylaş!
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {media.map((m) => (
              <MediaCard key={m.id} item={m} />
            ))}
          </div>
        )}
      </section>

      {match.is_open && !started && (
        <div className="match-sticky-action fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/85 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-xl">
          <div className="mx-auto max-w-5xl">
            <Button variant="hero" size="xl" className="w-full" onClick={() => openJoin(null)}>
              <UserPlus className="size-5" />
              {lineup.isFull ? "Yedek Kulübesine Yazıl" : myEntries.length ? "Bir Arkadaşını Ekle" : "Maça Katıl"}
            </Button>
          </div>
        </div>
      )}

      <RatingSheet
        open={rateOpen}
        onOpenChange={setRateOpen}
        matchId={matchId}
        players={mainPlayers}
        voters={voters}
        suggestedName={suggestedRater}
      />
      <AddMediaSheet open={mediaOpen} onOpenChange={setMediaOpen} matches={allMatches} defaultMatchId={matchId} />

      <JoinDrawer
        open={open}
        onOpenChange={setOpen}
        matchId={matchId}
        lineup={lineup}
        signups={signups}
        initialTeam={team}
        initialSlot={slot}
        lastName={lastName}
      />
    </main>
  );
}
