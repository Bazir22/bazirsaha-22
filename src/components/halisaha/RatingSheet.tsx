import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, Loader2, Star } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { getDeviceToken, setLastName } from "@/lib/device";
import { useDevice } from "@/hooks/use-device";
import { PlayerAvatar } from "./PlayerAvatar";
import type { Signup } from "@/lib/lineup";
import { cleanRatings, MAX_SCORE, MIN_SCORE } from "@/lib/stats";
import { cn } from "@/lib/utils";

const SCORES = Array.from({ length: MAX_SCORE - MIN_SCORE + 1 }, (_, i) => i + MIN_SCORE);

export function RatingSheet({
  open,
  onOpenChange,
  matchId,
  players,
  voters,
  suggestedName,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  matchId: string;
  players: Signup[];
  voters: string[];
  suggestedName: string;
}) {
  const qc = useQueryClient();
  const [rater, setRater] = useState<string | null>(null);
  const [scores, setScores] = useState<Record<string, number>>({});
  const { mine } = useDevice();
  const eligiblePlayers = players.filter(p => mine.includes(p.id));

  useEffect(() => {
    if (!open) return;
    const match = eligiblePlayers.find((p) => p.player_name.toLocaleLowerCase("tr-TR") === suggestedName.toLocaleLowerCase("tr-TR"));
    setRater(match?.player_name ?? null);
    setScores({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const voted = useMemo(() => new Set(voters.map((v) => v.toLocaleLowerCase("tr-TR"))), [voters]);
  const others = players.filter((p) => p.player_name !== rater);
  const clean = rater ? cleanRatings(rater, scores) : {};
  const count = Object.keys(clean).length;

  const submit = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("submit_ratings", {
        p_match_id: matchId,
        p_rater: rater!,
        p_scores: clean,
        p_token: getDeviceToken(),
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      setLastName(rater!);
      toast.success("Puanların kaydedildi ⭐");
      qc.invalidateQueries({ queryKey: ["match", matchId] });
      qc.invalidateQueries({ queryKey: ["leaderboards"] });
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
          <SheetTitle className="font-display text-2xl font-bold uppercase tracking-wide">Maç Sonu Puanla</SheetTitle>
          <SheetDescription>
            {rater ? "Arkadaşlarına 1 ile 10 arasında puan ver. Kimin ne verdiği görünmez." : "Önce kendi adını seç."}
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-5 overflow-y-auto px-4 pb-2">
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Sen kimsin?</p>
            {eligiblePlayers.length === 0 && <p role="alert" className="text-sm text-warning">Puan vermek için bu maça bu cihazdan katılmış olmalısın.</p>}
            <div className="flex flex-wrap gap-1.5">
              {eligiblePlayers.map((p) => {
                const active = rater === p.player_name;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setRater(p.player_name);
                      setScores({});
                    }}
                    className={cn(
                      "flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors",
                      active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-secondary hover:border-primary",
                    )}
                  >
                    {active && <Check className="size-3.5" strokeWidth={3} />}
                    <PlayerAvatar name={p.player_name} playerId={p.player_id} url={p.avatar_url} className="size-5 text-[10px]" />{p.player_name}
                    {voted.has(p.player_name.toLocaleLowerCase("tr-TR")) && (
                      <Star className={cn("size-3", active ? "fill-current" : "fill-gold text-gold")} aria-label="oy verdi" />
                    )}
                  </button>
                );
              })}
            </div>
            {rater && voted.has(rater.toLocaleLowerCase("tr-TR")) && (
              <p className="text-xs text-muted-foreground">Daha önce oy vermişsin; yeniden gönderirsen eski puanların değişir.</p>
            )}
          </div>

          {rater && (
            <ul className="space-y-2">
              {others.map((p) => (
                <li key={p.id} className="rounded-2xl border border-border bg-card p-3">
                  <div className="mb-2 flex items-center gap-2">
                    <PlayerAvatar name={p.player_name} playerId={p.player_id} url={p.avatar_url} className="size-8" />
                    <span className="flex-1 truncate text-sm font-semibold">{p.player_name}</span>
                    <span className="font-digital text-lg font-black text-primary tabular">{scores[p.player_name] ?? "–"}</span>
                  </div>
                  <div className="grid grid-cols-10 gap-1">
                    {SCORES.map((n) => {
                      const active = scores[p.player_name] === n;
                      return (
                        <button
                          key={n}
                          type="button"
                          aria-label={`${p.player_name} için ${n} puan`}
                          aria-pressed={active}
                          onClick={() => setScores((s) => ({ ...s, [p.player_name]: n }))}
                          className={cn(
                            "aspect-square rounded-lg text-xs font-bold tabular transition-all",
                            active ? "scale-110 bg-lime-gradient text-primary-foreground shadow-glow" : "bg-secondary hover:bg-accent",
                          )}
                        >
                          {n}
                        </button>
                      );
                    })}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <SheetFooter className="p-4">
          <Button
            variant="hero"
            size="xl"
            className="w-full"
            disabled={!rater || count === 0 || submit.isPending}
            onClick={() => submit.mutate()}
          >
            {submit.isPending && <Loader2 className="animate-spin" />}
            {count > 0 ? `${count} oyuncuya puanı gönder` : "Puan seç"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
