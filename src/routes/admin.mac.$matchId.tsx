import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, ChevronDown, ExternalLink, Loader2, Lock, Pencil, Scale, Unlock, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { leaderboardsQuery, matchQuery } from "@/lib/queries";
import { useLiveMatch } from "@/hooks/use-live";
import { adminAddPlayer, adminSetGoals, adminSetTeams, updateMatch } from "@/lib/admin.functions";
import { buildLineup, normalizeName, POSITION_LABEL, POSITIONS, TEAM_SHORT, type Position, type Signup, type Team } from "@/lib/lineup";
import { fairSplit, goalsAllowed } from "@/lib/stats";
import { useNow } from "@/hooks/use-now";
import { buildWhatsAppText } from "@/lib/whatsapp";
import { ScoreEditor } from "@/components/halisaha/admin/ScoreEditor";
import { GoalsEditor } from "@/components/halisaha/admin/GoalsEditor";
import { PaymentsPanel } from "@/components/halisaha/admin/PaymentsPanel";
import { RatingsPanel } from "@/components/halisaha/admin/RatingsPanel";
import { DraftPanel } from "@/components/halisaha/admin/DraftPanel";
import { ManualRosterEditor } from "@/components/halisaha/admin/ManualRosterEditor";
import { SignupProfileEditor } from "@/components/halisaha/admin/SignupProfileEditor";
import { WhatsAppShare } from "@/components/halisaha/WhatsAppShare";
import { formatMatchDate, formatTime } from "@/lib/format";
import { AdminGate, useAdmin } from "@/components/halisaha/AdminGate";
import { MatchForm } from "@/components/halisaha/MatchForm";
import { CapacityMeter } from "@/components/halisaha/CapacityMeter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/admin/mac/$matchId")({
  head: () => ({
    meta: [
      { title: "Kadro Yönetimi — BAZIRSAHA" },
      { name: "description", content: "Maç bilgilerini ve kadroyu düzenle." },
      { property: "og:title", content: "Kadro Yönetimi — BAZIRSAHA" },
      { property: "og:description", content: "Maç bilgilerini ve kadroyu düzenle." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: ({ context, params }) => context.queryClient.ensureQueryData(matchQuery(params.matchId)),
  component: () => (
    <AdminGate>
      <ManageMatch />
    </AdminGate>
  ),
});

function ManageMatch() {
  const { matchId } = Route.useParams();
  const { pin, handleError } = useAdmin();
  const { data } = useSuspenseQuery(matchQuery(matchId));
  const now = useNow();
  const { match, signups, goals, ratings } = data;
  const { data: boards } = useQuery(leaderboardsQuery());
  useLiveMatch(matchId);
  const qc = useQueryClient();
  const lineup = useMemo(() => buildLineup(signups, match.capacity), [signups, match.capacity]);

  const update = useServerFn(updateMatch);
  const add = useServerFn(adminAddPlayer);
  const setGoals = useServerFn(adminSetGoals);
  const setTeams = useServerFn(adminSetTeams);
  const [splitting, setSplitting] = useState(false);
  const [newPosition, setNewPosition] = useState<Position | null>(null);

  const ratingOf = (name: string) =>
    boards?.ratings.find((r) => r.player_name.toLocaleLowerCase("tr-TR") === name.toLocaleLowerCase("tr-TR"))?.avg_score ?? 6;
  const mainPlayers = [...lineup.blue, ...lineup.red];
  const goalsByTeam = goals.reduce(
    (acc, g) => {
      const t = signups.find((s) => s.player_name.toLocaleLowerCase("tr-TR") === g.player_name.toLocaleLowerCase("tr-TR"))?.team;
      if (t === "blue" || t === "red") acc[t] += g.goals;
      return acc;
    },
    { blue: 0, red: 0 },
  );

  const fairDistribute = async () => {
    const split = fairSplit(
      mainPlayers.map((s) => ({ id: s.id, name: s.player_name, position: s.position, rating: ratingOf(s.player_name) })),
    );
    const assignments = Object.entries(split).map(([id, team]) => ({ id, team }));
    const avg = (t: Team) => {
      const list = mainPlayers.filter((s) => split[s.id] === t);
      return list.length ? list.reduce((sum, s) => sum + ratingOf(s.player_name), 0) / list.length : 0;
    };
    setSplitting(true);
    try {
      await setTeams({ data: { pin, matchId, assignments } });
      toast.success(`Takımlar dağıtıldı · Mavi ort. ${avg("blue").toFixed(1)} · Kırmızı ort. ${avg("red").toFixed(1)}`);
      refresh();
    } catch (e) {
      handleError(e);
    } finally {
      setSplitting(false);
    }
  };

  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [team, setTeam] = useState<Team>("blue");
  const [adding, setAdding] = useState(false);
  const [profileSignup, setProfileSignup] = useState<Signup | null>(null);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["match", matchId] });
    qc.invalidateQueries({ queryKey: ["matches"] });
  };

  const act = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn();
      toast.success(ok);
      refresh();
    } catch (e) {
      handleError(e);
    }
  };

  return (
    <main className="mx-auto max-w-3xl space-y-5 px-4 pb-16 pt-4">
      <div className="flex items-center justify-between">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link to="/admin">
            <ArrowLeft /> Panel
          </Link>
        </Button>
        <Button asChild variant="glass" size="sm">
          <Link to="/mac/$matchId" params={{ matchId }}>
            <ExternalLink /> Herkese açık sayfa
          </Link>
        </Button>
      </div>

      <header className="rounded-3xl border border-border bg-card-gradient p-5 shadow-card">
        <h1 className="font-display text-3xl font-extrabold uppercase leading-none">{match.title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {formatMatchDate(match.match_date)} · {formatTime(match.match_time)} · {match.field_name}
          {match.location ? ` · ${match.location}` : ""}
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <label className="flex items-center gap-2 text-sm font-semibold">
            <Switch
              checked={match.is_open}
              onCheckedChange={(checked) =>
                act(() => update({ data: { pin, id: matchId, patch: { is_open: checked } } }), checked ? "Kayıtlar açıldı" : "Kayıtlar kapatıldı")
              }
            />
            {match.is_open ? (
              <span className="flex items-center gap-1 text-success">
                <Unlock className="size-3.5" /> Kayıtlar açık
              </span>
            ) : (
              <span className="flex items-center gap-1 text-muted-foreground">
                <Lock className="size-3.5" /> Kayıtlar kapalı
              </span>
            )}
          </label>
          <Button variant="secondary" size="sm" onClick={() => setEditing((e) => !e)}>
            <Pencil /> Bilgileri düzenle
            <ChevronDown className={cn("transition-transform", editing && "rotate-180")} />
          </Button>
        </div>
        {editing && (
          <div className="mt-4 border-t border-border pt-4">
            <MatchForm
              submitLabel="Kaydet"
              busy={busy}
              initial={{
                title: match.title,
                field_name: match.field_name,
                location: match.location ?? "",
                match_date: match.match_date,
                match_time: formatTime(match.match_time),
                capacity: match.capacity,
                notes: match.notes ?? "",
              }}
              onSubmit={async (values) => {
                setBusy(true);
                try {
                  await update({ data: { pin, id: matchId, patch: values } });
                  toast.success("Maç güncellendi");
                  setEditing(false);
                  refresh();
                } catch (e) {
                  handleError(e);
                } finally {
                  setBusy(false);
                }
              }}
            />
          </div>
        )}
      </header>

      <CapacityMeter lineup={lineup} compact />

      <WhatsAppShare
        getText={() =>
          buildWhatsAppText({ match, lineup, goals, ratings, url: `${window.location.origin}/mac/${matchId}` })
        }
      />

      <ScoreEditor
        blue={match.blue_score}
        red={match.red_score}
        fromGoals={goalsByTeam}
        onSave={async (b, r) => {
          await act(
            () => update({ data: { pin, id: matchId, patch: { blue_score: b, red_score: r } } }),
            b === null ? "Skor sıfırlandı" : `Skor kaydedildi: ${b} - ${r}`,
          );
        }}
      />

      <GoalsEditor
        locked={now === null || !goalsAllowed(match.match_date, match.match_time, now)}
        players={[...mainPlayers, ...lineup.bench]}
        goals={goals}
        onSet={async (name, n) => {
          try {
            await setGoals({ data: { pin, matchId, name, goals: n } });
            refresh();
            qc.invalidateQueries({ queryKey: ["leaderboards"] });
          } catch (e) {
            handleError(e);
          }
        }}
      />

      <section className="rounded-3xl border border-border bg-card p-4">
        <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-bold uppercase">
          <UserPlus className="size-4 text-primary" /> Oyuncu ekle
        </h2>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const clean = normalizeName(name);
            if (clean.length < 2) return;
            setAdding(true);
            await act(() => add({ data: { pin, matchId, name: clean, team, position: newPosition } }), `${clean} eklendi`);
            setName("");
            setNewPosition(null);
            setAdding(false);
          }}
        >
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ad Soyad" maxLength={40} className="h-11 rounded-2xl" />
          <div className="grid grid-cols-4 gap-1.5">
            {POSITIONS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setNewPosition((cur) => (cur === p ? null : p))}
                className={cn(
                  "rounded-xl border px-1 py-2 text-xs font-bold",
                  newPosition === p ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground",
                )}
              >
                {POSITION_LABEL[p]}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            {(["blue", "red"] as const).map((t) => (
              <Button
                key={t}
                type="button"
                variant={team === t ? (t === "blue" ? "teamBlue" : "teamRed") : "secondary"}
                className="flex-1"
                onClick={() => setTeam(t)}
              >
                {TEAM_SHORT[t]} ({t === "blue" ? lineup.blueFree : lineup.redFree} boş)
              </Button>
            ))}
            <Button type="submit" variant="hero" disabled={adding || normalizeName(name).length < 2}>
              {adding ? <Loader2 className="animate-spin" /> : "Ekle"}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">Kayıtlar kapalı olsa bile yönetici ekleyebilir. Takımlar doluysa yedeğe yazılır.</p>
        </form>
      </section>

      <section className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-primary/25 bg-card-gradient p-4">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold uppercase">
            <Scale className="size-4 text-primary" /> Adil Takım Dağıt
          </h2>
          <p className="text-xs text-muted-foreground">
            Mevkilere göre eşit böler, puan ortalamalarını dengeler. Mevkisi girilmemiş: {mainPlayers.filter((s) => !s.position).length}
          </p>
        </div>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="hero" disabled={splitting || mainPlayers.length < 2}>
              {splitting ? <Loader2 className="animate-spin" /> : <Scale />} Adil Takım Dağıt
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Takımlar yeniden dağıtılsın mı?</AlertDialogTitle>
              <AlertDialogDescription>
                Asıl kadrodaki {mainPlayers.length} oyuncu mevkilerine ve puan ortalamalarına göre Mavi ve Kırmızı takıma yeniden
                bölünecek. Yedekler değişmez.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Vazgeç</AlertDialogCancel>
              <AlertDialogAction onClick={fairDistribute}>Dağıt</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </section>

      <DraftPanel matchId={matchId} signups={signups} />

      <ManualRosterEditor signups={signups} matchId={matchId} capacity={match.capacity} pin={pin} onProfile={setProfileSignup} onError={handleError} />

      <PaymentsPanel pin={pin} matchId={matchId} players={[...mainPlayers, ...lineup.bench]} onError={handleError} />
      <RatingsPanel matchId={matchId} players={signups} />
      {profileSignup && (
        <SignupProfileEditor
          signup={profileSignup}
          pin={pin}
          onSaved={refresh}
          onError={handleError}
          onClose={() => setProfileSignup(null)}
        />
      )}
    </main>
  );
}
