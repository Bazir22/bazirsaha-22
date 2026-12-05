import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Armchair, Check, Loader2, Search, UserRound } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { playersQuery } from "@/lib/queries";
import { addMySignup, getDeviceToken, setLastName } from "@/lib/device";
import {
  freeOfPosition,
  joinOutcome,
  normalizeName,
  POSITION_LABEL,
  POSITIONS,
  slotLabel,
  TEAM_SHORT,
  type Lineup,
  type Position,
  type Signup,
  type Team,
} from "@/lib/lineup";
import { cn } from "@/lib/utils";
import { PlayerAvatar } from "./PlayerAvatar";
import { useLiveTables } from "@/hooks/use-live";

export function JoinDrawer({
  open,
  onOpenChange,
  matchId,
  lineup,
  signups,
  initialTeam,
  initialSlot,
  lastName,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  matchId: string;
  lineup: Lineup;
  signups: Signup[];
  initialTeam: Team | null;
  /** Empty pitch spot the user tapped; joining books exactly this spot. */
  initialSlot: number | null;
  lastName: string;
}) {
  const qc = useQueryClient();
  useLiveTables(["matches"], ["players"]);
  const { data: roster = [] } = useQuery({ ...playersQuery(), enabled: open });
  const [name, setName] = useState("");
  const [team, setTeam] = useState<Team | null>(null);
  const [position, setPosition] = useState<Position | null>(null);
  const [slot, setSlot] = useState<number | null>(null);

  const taken = useMemo(
    () => new Set(signups.map((s) => s.player_name.toLocaleLowerCase("tr-TR"))),
    [signups],
  );
  const lastAvailable = lastName && !taken.has(lastName.toLocaleLowerCase("tr-TR"));

  useEffect(() => {
    if (!open) return;
    setName(lastAvailable ? lastName : "");
    setPosition(null);
    setSlot(initialSlot);
    if (initialTeam) setTeam(initialTeam);
    else if (lineup.blueFree > 0 || lineup.redFree > 0)
      setTeam(lineup.blueFree >= lineup.redFree ? "blue" : "red");
    else setTeam("blue");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const q = normalizeName(name).toLocaleLowerCase("tr-TR");
  const names = roster.map((p) => p.name);
  const suggestions = names
    .filter((n) => !taken.has(n.toLocaleLowerCase("tr-TR")))
    .filter((n) => !q || n.toLocaleLowerCase("tr-TR").includes(q))
    .filter((n) => n.toLocaleLowerCase("tr-TR") !== q)
    .slice(0, 10);

  const bothFull = lineup.blueFree === 0 && lineup.redFree === 0;
  const pinned = slot !== null && !!team;
  const pinnedPosition = pinned ? (lineup.formation[slot] ?? null) : null;
  const pinnedTaken = pinned && !!(team === "blue" ? lineup.blueSlots : lineup.redSlots)[slot];
  const outcome = pinned ? (pinnedTaken ? "position-full" : "main") : team ? joinOutcome(lineup, team, position) : null;
  const clean = normalizeName(name);
  const known = roster.find((p) => p.name.toLocaleLowerCase("tr-TR") === clean.toLocaleLowerCase("tr-TR"));
  useEffect(() => {
    if (known?.position) setPosition((cur) => cur ?? (known.position as Position));
  }, [known?.position]);
  const nameTaken = taken.has(clean.toLocaleLowerCase("tr-TR"));
  const placeOk = pinned ? !pinnedTaken : !!position && (outcome === "main" || outcome === "bench");
  const valid = clean.length >= 2 && clean.length <= 40 && !!team && placeOk && !nameTaken;

  const join = useMutation({
    mutationFn: async () => {
      if (!team) throw new Error("Takım seçimi gerekli");
      const { data, error } = await supabase.rpc("join_match", {
        p_match_id: matchId,
        p_name: clean,
        p_team: team,
        p_position: (pinned ? pinnedPosition : position) as string,
        p_slot: (pinned ? slot : null) as number,
        p_token: getDeviceToken(),
      });
      if (error) throw new Error(error.message);
      return data as unknown as Signup;
    },
    onSuccess: (row) => {
      addMySignup(row.id);
      setLastName(row.player_name);
      toast.success(
        row.is_substitute
          ? `${row.player_name} yedek kulübesine yazıldı`
          : `${row.player_name} ${TEAM_SHORT[row.team as Team]} takıma ${slotLabel(lineup.perTeam, row.slot, lineup.formation) ?? ""} olarak yazıldı ⚽`,
      );
      qc.invalidateQueries({ queryKey: ["match", matchId] });
      qc.invalidateQueries({ queryKey: ["matches"] });
      qc.invalidateQueries({ queryKey: ["players"] });
      onOpenChange(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="mx-auto flex max-h-[92dvh] max-w-lg flex-col gap-0 rounded-t-3xl border-border bg-popover p-0 pb-[env(safe-area-inset-bottom)]"
      >
        <div aria-hidden className="mx-auto mt-3 h-1.5 w-12 rounded-full bg-muted" />
        <SheetHeader className="p-4 text-left">
          <SheetTitle className="font-display text-2xl font-bold uppercase tracking-wide">Kadroya Yaz</SheetTitle>
          <SheetDescription>
            {pinned ? "Adını yaz, seçtiğin pozisyona yazılırsın. Üyelik yok." : "Adını yaz, takımını ve mevkini seç. Üyelik yok."}
          </SheetDescription>
        </SheetHeader>

        <form
          className="space-y-5 overflow-y-auto px-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (valid) join.mutate();
          }}
        >
          <div className="space-y-2">
            <label htmlFor="player-name" className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
              Ad Soyad
            </label>
            <div className="relative">
              <UserRound className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="player-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Örn: Burak Yılmaz"
                autoComplete="off"
                maxLength={40}
                className="h-12 rounded-2xl pl-10 text-base"
              />
            </div>
            {nameTaken && <p className="text-xs font-semibold text-destructive">Bu isim zaten listede.</p>}
            {suggestions.length > 0 && (
              <div>
                <p className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold text-muted-foreground">
                  <Search className="size-3" /> Listeden seç
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {suggestions.map((n) => (
                    <Button
                      key={n}
                      type="button"
                      onClick={() => setName(n)}
                      variant="outline"
                      className="h-auto rounded-full border border-border bg-secondary px-3 py-1.5 text-sm font-medium transition-colors hover:border-primary hover:text-primary"
                    >
                      <PlayerAvatar name={n} playerId={roster.find(p => p.name === n)?.id} url={roster.find(p => p.name === n)?.avatar_url} className="size-5 text-[10px]" />
                      {n}
                    </Button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {pinned ? (
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Pozisyonun</p>
              <div
                className={cn(
                  "flex items-center gap-3 rounded-2xl border-2 p-4",
                  team === "blue" ? "border-team-blue bg-team-blue/15" : "border-team-red bg-team-red/15",
                )}
              >
                <span className={cn("size-4 shrink-0 rounded-full", team === "blue" ? "bg-team-blue" : "bg-team-red")} />
                <div className="min-w-0 flex-1">
                  <p className="font-display text-lg font-bold uppercase leading-tight">
                    {slotLabel(lineup.perTeam, slot, lineup.formation)}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {team ? TEAM_SHORT[team] : ""} takım · {pinnedPosition ? POSITION_LABEL[pinnedPosition] : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPosition(pinnedPosition);
                    setSlot(null);
                  }}
                  className="text-xs font-semibold text-primary underline-offset-2 hover:underline"
                >
                  Değiştir
                </button>
              </div>
              {pinnedTaken && (
                <p className="text-xs font-semibold text-destructive">Bu pozisyon az önce doldu, başka bir yer seç.</p>
              )}
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Takım</p>
                <div className="grid grid-cols-2 gap-3">
                  {(["blue", "red"] as const).map((t) => {
                    const free = t === "blue" ? lineup.blueFree : lineup.redFree;
                    const disabled = free === 0 && !bothFull;
                    const active = team === t;
                    return (
                      <button
                        key={t}
                        type="button"
                        disabled={disabled}
                        onClick={() => setTeam(t)}
                        className={cn(
                          "relative rounded-2xl border-2 p-4 text-left transition-all disabled:opacity-40",
                          active
                            ? t === "blue"
                              ? "border-team-blue bg-team-blue/15"
                              : "border-team-red bg-team-red/15"
                            : "border-border bg-card",
                        )}
                      >
                        {active && (
                          <span className="absolute right-2.5 top-2.5 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground">
                            <Check className="size-3" strokeWidth={3} />
                          </span>
                        )}
                        <span className={cn("block size-4 rounded-full", t === "blue" ? "bg-team-blue" : "bg-team-red")} />
                        <span className="mt-2 block font-display text-lg font-bold uppercase">
                          {t === "blue" ? "1. Takım" : "2. Takım"}
                        </span>
                        <span className="block text-sm text-muted-foreground">
                          {TEAM_SHORT[t]} · {free > 0 ? `${free} boş` : "Dolu"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <label htmlFor="join-position" className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                  Mevki Seçimi <span className="text-destructive">*</span>
                </label>
                <Select value={position ?? ""} onValueChange={(v) => setPosition(v as Position)}>
                  <SelectTrigger id="join-position" className="h-12 rounded-2xl text-base">
                    <SelectValue placeholder="Mevkini seç" />
                  </SelectTrigger>
                  <SelectContent>
                    {POSITIONS.map((p) => {
                      const free = team ? freeOfPosition(lineup, team, p) : 0;
                      return (
                        <SelectItem key={p} value={p} disabled={!bothFull && free === 0} className="py-2.5">
                          {POSITION_LABEL[p]}
                          <span className="ml-2 text-xs text-muted-foreground">
                            {bothFull ? "yedek" : free > 0 ? `${free} boş` : "dolu"}
                          </span>
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
                {!position && <p className="text-[11px] text-muted-foreground">Mevki seçmeden kayıt olunmaz.</p>}
                {position && outcome === "other-team" && (
                  <p className="text-xs font-semibold text-destructive">
                    Bu takımda {POSITION_LABEL[position]} yeri dolu, diğer takımda boş yer var.
                  </p>
                )}
                {position && outcome === "position-full" && (
                  <p className="text-xs font-semibold text-destructive">
                    {POSITION_LABEL[position]} yerleri iki takımda da dolu, başka bir mevki seç.
                  </p>
                )}
              </div>
            </>
          )}

          {bothFull && (
            <div className="flex items-start gap-3 rounded-2xl bg-warning/15 p-3 text-sm">
              <Armchair className="mt-0.5 size-4 shrink-0 text-warning" />
              <p>
                Asıl kadro dolu. <strong>Yedek kulübesine</strong> yazılacaksın; biri çıkarsa sırayla otomatik oyuna girersin.
              </p>
            </div>
          )}
        </form>

        <SheetFooter className="p-4">
          <Button
            variant="hero"
            size="xl"
            className="w-full"
            disabled={!valid || join.isPending}
            onClick={() => join.mutate()}
          >
            {join.isPending ? <Loader2 className="animate-spin" /> : null}
            {outcome === "bench" ? "Yedeğe Yaz" : "Kadroya Yaz"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
