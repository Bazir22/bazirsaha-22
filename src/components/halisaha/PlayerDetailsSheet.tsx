import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Sparkles, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { leaderboardsQuery } from "@/lib/queries";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { PlayerAvatar } from "./PlayerAvatar";
import { AchievementsGrid } from "./AchievementsGrid";

export interface PublicPlayer {
  player_name: string;
  player_id?: string | null | undefined;
  avatar_url?: string | null | undefined;
}

export function PlayerDetailsSheet({ player, onClose }: { player: PublicPlayer | null; onClose: () => void }) {
  const { data } = useQuery({ ...leaderboardsQuery(), enabled: !!player });
  const rating = data?.ratings.find(row => player?.player_id ? row.player_id === player.player_id : !row.player_id && row.player_name === player?.player_name);
  return <Sheet open={!!player} onOpenChange={open => { if (!open) onClose(); }}>
    <SheetContent className="w-full overflow-y-auto border-border bg-background sm:max-w-md">
      <SheetHeader><SheetTitle className="font-display text-2xl uppercase">Oyuncu Profili</SheetTitle><SheetDescription>Oyuncunun puanları ve kazandığı rozetler</SheetDescription></SheetHeader>
      {player && <>
        <div className="mt-8 flex items-center gap-5">
          <PlayerAvatar name={player.player_name} playerId={player.player_id} url={player.avatar_url ?? rating?.avatar_url} className="size-16 text-2xl" />
          <div className="min-w-0"><h2 className="break-words font-display text-2xl font-bold">{player.player_name}</h2><p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground"><Star className="size-4 text-gold" /> {rating ? `${rating.avg_score.toFixed(1)} ortalama · ${rating.votes} oy` : "Henüz puan yok"}</p></div>
        </div>
        {player.player_id && <Button asChild variant="hero" className="mt-6 w-full"><Link to="/wrapped/$playerId" params={{ playerId: player.player_id }} onClick={onClose}><Sparkles /> Wrapped'ını gör</Link></Button>}
        <AchievementsGrid playerId={player.player_id} name={player.player_name} />
      </>}
    </SheetContent>
  </Sheet>;
}