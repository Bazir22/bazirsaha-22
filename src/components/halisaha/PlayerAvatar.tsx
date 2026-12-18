import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { initials } from "@/lib/format";
import { leaderboardsQuery } from "@/lib/queries";
import { playerTiers, type PlayerTier, type RatingRow } from "@/lib/stats";
import { cn } from "@/lib/utils";

// All observers share the existing query key; derive tiers once per ratings result.
const tierCache = new WeakMap<RatingRow[], ReadonlyMap<string, PlayerTier>>();
function selectTiers(data: { ratings: RatingRow[] }) {
  const cached = tierCache.get(data.ratings);
  if (cached) return cached;
  const tiers = playerTiers(data.ratings);
  tierCache.set(data.ratings, tiers);
  return tiers;
}

const colors = ["bg-team-blue text-team-blue-foreground", "bg-team-red text-team-red-foreground", "bg-primary text-primary-foreground", "bg-gold text-gold-foreground"];
export function PlayerAvatar({ name, playerId, url, className }: { name: string; playerId?: string | null | undefined; url?: string | null | undefined; className?: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  const { data: tiers } = useQuery({ ...leaderboardsQuery(), select: selectTiers, enabled: Boolean(playerId) });
  const tier = playerId ? tiers?.get(playerId) ?? "new" : "new";
  const hash = [...(playerId ?? name)].reduce((value, char) => (value * 31 + char.charCodeAt(0)) >>> 0, 0);
  return <span data-player-tier={tier} className={cn("player-avatar relative inline-grid size-9 shrink-0 place-items-center rounded-full font-display text-sm font-bold", colors[hash % colors.length], className)}>
    {tier !== "new" && <span aria-hidden="true" className="player-avatar-frame"><span className="player-avatar-frame-glow" /></span>}
    <span className="grid size-full place-items-center overflow-hidden rounded-full">
      {url && failed !== url ? <img src={url} alt={name} className="size-full object-cover" onError={() => setFailed(url)} /> : initials(name)}
    </span>
  </span>;
}