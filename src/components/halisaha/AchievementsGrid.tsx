import { useQuery } from "@tanstack/react-query";
import { Award, CalendarCheck, Crown, Flame, Footprints, Heart, Loader2, LockKeyhole, Medal, ShieldCheck, Target, Trophy, Zap, type LucideIcon } from "lucide-react";
import { leaderboardsQuery } from "@/lib/queries";
import { getAchievementParticipation } from "@/lib/achievements.functions";
import { achievementsFor } from "@/lib/stats";
import { useLiveTables } from "@/hooks/use-live";
import { getDeviceToken } from "@/lib/device";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const icons: Record<string, LucideIcon> = {
  "first-goal": Target, "hat-trick": Flame, scorer: Trophy, "goal-machine": Zap,
  "first-match": Footprints, regular: CalendarCheck, loyal: Heart, fixture: ShieldCheck,
  motm: Crown, popular: Award, "goal-king": Medal,
};
const participationBadges = new Set(["first-match", "regular", "loyal", "fixture"]);

export function AchievementsGrid({ playerId, name, own = false }: { playerId?: string | null | undefined; name: string; own?: boolean }) {
  const board = useQuery(leaderboardsQuery());
  const participation = useQuery({
    queryKey: ["player-achievement-participation", playerId],
    queryFn: () => getAchievementParticipation({ data: { playerId: playerId!, token: getDeviceToken() } }),
    enabled: own && !!playerId, staleTime: 30_000, retry: false,
  });
  useLiveTables(["matches", "ratings", "goals", "manual_goals"], ["leaderboards"]);
  useLiveTables(["matches"], ["player-achievement-participation"]);
  if (board.isPending || (own && playerId && participation.isPending)) return <div className="mt-6 flex items-center gap-2 text-sm text-muted-foreground" role="status"><Loader2 className="size-4 motion-safe:animate-spin" /> Başarımlar yükleniyor</div>;
  if (board.isError || (own && playerId && participation.isError)) return <div className="mt-6 space-y-2"><p className="text-sm text-destructive">Başarımlar yalnızca oyuncunun maç kaydını oluşturduğun cihazda görüntülenebilir.</p><Button variant="outline" onClick={() => { void board.refetch(); if (own && playerId) void participation.refetch(); }}>Tekrar dene</Button></div>;
  const allBadges = achievementsFor({ player_id: playerId, player_name: name, goals: board.data?.goals ?? [], ratings: board.data?.ratings ?? [], participations: participation.data?.participations ?? 0 });
  const badges = own ? allBadges : allBadges.filter(badge => !participationBadges.has(badge.id));
  const earned = badges.filter(b => b.earned).length;
  return <section className="mt-8" aria-label="Başarımlar">
    <header className="mb-4 flex items-center justify-between gap-2">
      <h3 className="flex items-center gap-2 font-display text-2xl font-bold uppercase"><Award className="size-5 text-gold" /> Başarımlar</h3>
      <span className="rounded-full bg-gold/10 px-3 py-1 text-xs font-bold text-gold">{earned}/{badges.length} rozet</span>
    </header>
    {!own && <p className="mb-3 text-xs text-muted-foreground">Maç katılımı rozetleri yalnızca oyuncunun kendi profilinde görünür.</p>}
    <div className="grid grid-cols-2 gap-3">
      {badges.map(badge => {
        const Icon = icons[badge.id] ?? Award;
        return <article key={badge.id} data-achievement={badge.id} data-earned={badge.earned} className={cn("achievement-card relative min-h-44 min-w-0 overflow-hidden rounded-2xl border p-3.5", badge.earned ? "achievement-earned border-gold/35" : "border-border bg-muted/40 text-muted-foreground")}>
          <div className="mb-3 flex items-start justify-between gap-2">
            <span className={cn("grid size-11 place-items-center rounded-xl", badge.earned ? "bg-gold/15 text-gold" : "bg-secondary text-muted-foreground")}><Icon className="size-6" /></span>
            {badge.earned ? <span className="text-[10px] font-bold text-gold">Kazanıldı</span> : <LockKeyhole className="size-3.5 shrink-0 opacity-60" aria-label="Kilitli" />}
          </div>
          <h4 className={cn("break-words font-display text-lg font-bold leading-tight", badge.earned && "text-foreground")}>{badge.name}</h4>
          <p className="mt-1 text-[11px] leading-relaxed opacity-80">{badge.description}</p>
          <p className="mt-3 text-xs font-semibold tabular">{badge.detail ?? `${badge.current}/${badge.target}`}</p>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-background/50" role="progressbar" aria-label={`${badge.name} ilerlemesi`} aria-valuemin={0} aria-valuemax={badge.target} aria-valuenow={badge.current} aria-valuetext={badge.detail ?? `${badge.current}/${badge.target}`}><div className={cn("h-full rounded-full", badge.earned ? "bg-progress-gradient" : "bg-muted-foreground/40")} style={{ width: `${badge.progress}%` }} /></div>
        </article>;
      })}
    </div>
  </section>;
}
