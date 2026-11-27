import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Armchair, ArrowLeft, ChevronDown, ExternalLink, Loader2, Lock, MoreVertical, Pencil, Scale, Unlock, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { leaderboardsQuery, matchQuery } from "@/lib/queries";
import { useLiveMatch } from "@/hooks/use-live";
import { adminAddPlayer, adminMoveSignup, adminRemoveSignup, adminSetGoals, adminSetPosition, adminSetTeams, updateMatch } from "@/lib/admin.functions";
import { buildLineup, normalizeName, slotLabel, POSITION_LABEL, POSITION_SHORT, POSITIONS, TEAM_SHORT, type Position, type Signup, type Team } from "@/lib/lineup";
import { fairSplit, goalsAllowed } from "@/lib/stats";
import { useNow } from "@/hooks/use-now";
import { buildWhatsAppText } from "@/lib/whatsapp";
import { ScoreEditor } from "@/components/halisaha/admin/ScoreEditor";
import { GoalsEditor } from "@/components/halisaha/admin/GoalsEditor";
import { PaymentsPanel } from "@/components/halisaha/admin/PaymentsPanel";
import { RatingsPanel } from "@/components/halisaha/admin/RatingsPanel";
import { SignupProfileEditor } from "@/components/halisaha/admin/SignupProfileEditor";
import { WhatsAppShare } from "@/components/halisaha/WhatsAppShare";
import { formatMatchDate, formatTime, initials } from "@/lib/format";
import { AdminGate, useAdmin } from "@/components/halisaha/AdminGate";
import { MatchForm } from "@/components/halisaha/MatchForm";
import { CapacityMeter } from "@/components/halisaha/CapacityMeter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
  const move = useServerFn(adminMoveSignup);
  const remove = useServerFn(adminRemoveSignup);
  const setGoals = useServerFn(adminSetGoals);
  const setPosition = useServerFn(adminSetPosition);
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

  const playerActions = (s: Signup) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`${s.player_name} için işlemler`}>
          <MoreVertical />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {(["blue", "red"] as const)
          .filter((t) => s.is_substitute || s.team !== t)
          .map((t) => (
            <DropdownMenuItem key={t} onClick={() => act(() => move({ data: { pin, signupId: s.id, target: t } }), `${s.player_name} → ${TEAM_SHORT[t]}`)}>
              <span className={cn("size-2.5 rounded-full", t === "blue" ? "bg-team-blue" : "bg-team-red")} />
              {TEAM_SHORT[t]} takıma al
            </DropdownMenuItem>
          ))}
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-xs text-muted-foreground">Mevki</DropdownMenuLabel>
        {POSITIONS.map((p) => (
          <DropdownMenuItem
            key={p}
            onClick={() => act(() => setPosition({ data: { pin, signupId: s.id, position: p } }), `${s.player_name}: ${POSITION_LABEL[p]}`)}
          >
            <span className={cn("w-6 text-xs font-bold", s.position === p ? "text-primary" : "text-muted-foreground")}>{POSITION_SHORT[p]}</span>
            {POSITION_LABEL[p]}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        {!s.is_substitute && (
          <DropdownMenuItem onClick={() => act(() => move({ data: { pin, signupId: s.id, target: "bench" } }), `${s.player_name} yedeğe alındı`)}>
            <Armchair /> Yedeğe al (sıranın sonuna)
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="text-destructive focus:text-destructive"
          onClick={() => act(() => remove({ data: { pin, signupId: s.id } }), `${s.player_name} listeden çıkarıldı`)}
        >
          Listeden çıkar
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const renderRow = (s: Signup, i: number, tone: "blue" | "red" | "bench") => (
    <li key={s.id} className="flex items-center gap-3 rounded-2xl bg-muted/50 py-1.5 pl-2 pr-1">
      <span className="w-5 text-center text-xs font-bold text-muted-foreground tabular">{i + 1}</span>
      <Button type="button" variant="ghost" onClick={() => setProfileSignup(s)} aria-label={`${s.player_name} profilini düzenle`} className="h-auto min-w-0 flex-1 justify-start gap-3 rounded-xl px-1 py-1 text-left">
        <span
          className={cn(
            "grid size-8 shrink-0 place-items-center overflow-hidden rounded-full font-display text-sm font-bold",
            tone === "blue" && "bg-team-blue text-team-blue-foreground",
            tone === "red" && "bg-team-red text-team-red-foreground",
            tone === "bench" && "bg-secondary",
          )}
        >
          {s.avatar_url ? <img src={s.avatar_url} alt="" className="size-full object-cover" /> : initials(s.player_name)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{s.player_name}</span>
          {!s.is_substitute && slotLabel(lineup.perTeam, s.slot) && (
            <span className="block text-[11px] font-normal text-muted-foreground">{slotLabel(lineup.perTeam, s.slot)}</span>
          )}
        </span>
      </Button>
      {s.position ? (
        <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-bold text-primary">{POSITION_SHORT[s.position]}</span>
      ) : (
        <span className="rounded-full border border-dashed border-border px-2 py-0.5 text-[10px] font-bold text-muted-foreground">?</span>
      )}
      {playerActions(s)}
    </li>
  );

  const renderGroup = (title: string, list: Signup[], tone: "blue" | "red" | "bench", max?: number) => (
    <section className="rounded-3xl border border-border bg-card p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="flex items-center gap-2 font-display text-lg font-bold uppercase">
          {tone === "bench" ? (
            <Armchair className="size-4 text-warning" />
          ) : (
            <span className={cn("size-3 rounded-full", tone === "blue" ? "bg-team-blue" : "bg-team-red")} />
          )}
          {title}
        </h3>
        <span className="text-xs font-bold tabular text-muted-foreground">
          {list.length}
          {max !== undefined ? `/${max}` : ""}
        </span>
      </div>
      {list.length === 0 ? (
        <p className="text-sm text-muted-foreground">Kimse yok.</p>
      ) : (
        <ol className="space-y-1.5">
          {list.map((s, i) => renderRow(s, i, tone))}
        </ol>
      )}
    </section>
  );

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

      <div className="grid gap-4 sm:grid-cols-2">
        {renderGroup("Mavi Takım", lineup.blue, "blue", lineup.perTeam)}
        {renderGroup("Kırmızı Takım", lineup.red, "red", lineup.perTeam)}
      </div>
      {renderGroup("Yedekler", lineup.bench, "bench")}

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
