import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Armchair, ArrowLeft, ChevronDown, ExternalLink, Loader2, Lock, MoreVertical, Pencil, Unlock, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { matchQuery } from "@/lib/queries";
import { useLiveMatch } from "@/hooks/use-live";
import { adminAddPlayer, adminMoveSignup, adminRemoveSignup, updateMatch } from "@/lib/admin.functions";
import { buildLineup, normalizeName, TEAM_SHORT, type Signup, type Team } from "@/lib/lineup";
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
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/mac/$matchId")({
  head: () => ({
    meta: [
      { title: "Kadro Yönetimi — HalıSaha" },
      { name: "description", content: "Maç bilgilerini ve kadroyu düzenle." },
      { property: "og:title", content: "Kadro Yönetimi — HalıSaha" },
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
  const { match, signups } = data;
  useLiveMatch(matchId);
  const qc = useQueryClient();
  const lineup = useMemo(() => buildLineup(signups, match.capacity), [signups, match.capacity]);

  const update = useServerFn(updateMatch);
  const add = useServerFn(adminAddPlayer);
  const move = useServerFn(adminMoveSignup);
  const remove = useServerFn(adminRemoveSignup);

  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [team, setTeam] = useState<Team>("blue");
  const [adding, setAdding] = useState(false);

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
      <span
        className={cn(
          "grid size-8 place-items-center rounded-full font-display text-sm font-bold",
          tone === "blue" && "bg-team-blue text-team-blue-foreground",
          tone === "red" && "bg-team-red text-team-red-foreground",
          tone === "bench" && "bg-secondary",
        )}
      >
        {initials(s.player_name)}
      </span>
      <span className="flex-1 truncate text-sm font-semibold">{s.player_name}</span>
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
            await act(() => add({ data: { pin, matchId, name: clean, team } }), `${clean} eklendi`);
            setName("");
            setAdding(false);
          }}
        >
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ad Soyad" maxLength={40} className="h-11 rounded-2xl" />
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

      <div className="grid gap-4 sm:grid-cols-2">
        {renderGroup("Mavi Takım", lineup.blue, "blue", lineup.perTeam)}
        {renderGroup("Kırmızı Takım", lineup.red, "red", lineup.perTeam)}
      </div>
      {renderGroup("Yedekler", lineup.bench, "bench")}
    </main>
  );
}
