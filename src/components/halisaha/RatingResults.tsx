import { Crown, Star } from "lucide-react";
import type { RatingRow } from "@/lib/stats";
import { manOfTheMatch } from "@/lib/stats";
import { PlayerAvatar } from "./PlayerAvatar";
import { cn } from "@/lib/utils";

export function ManOfTheMatchCard({ row, label = "Maçın Adamı" }: { row: RatingRow; label?: string }) {
  return (
    <div className="relative overflow-hidden rounded-3xl border border-gold/40 bg-card-gradient p-4 shadow-card">
      <div aria-hidden className="absolute -right-6 -top-6 size-28 rounded-full bg-gold/15 blur-2xl" />
      <div className="relative flex items-center gap-4">
        <span className="relative grid size-14 shrink-0 place-items-center rounded-full bg-gold font-display text-xl font-bold text-gold-foreground">
          <PlayerAvatar name={row.player_name} playerId={row.player_id} url={row.avatar_url} className="size-full text-xl" />
          <Crown className="absolute -top-3 left-1/2 size-5 -translate-x-1/2 fill-gold text-gold" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold uppercase tracking-widest text-gold">{label}</p>
          <p className="truncate font-display text-2xl font-extrabold uppercase leading-tight">{row.player_name}</p>
          <p className="text-xs text-muted-foreground">{row.votes} oy</p>
        </div>
        <span className="font-digital text-3xl font-black text-gold tabular">{row.avg_score.toFixed(1)}</span>
      </div>
    </div>
  );
}

export function RatingResults({ ratings, voterCount, playerCount }: { ratings: RatingRow[]; voterCount: number; playerCount: number }) {
  const motm = manOfTheMatch(ratings);
  return (
    <div className="space-y-3">
      {motm && <ManOfTheMatchCard row={motm} />}
      <div className="rounded-3xl border border-border bg-card p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 font-display text-lg font-bold uppercase">
            <Star className="size-4 fill-gold text-gold" /> Oyuncu puanları
          </h3>
          <span className="text-xs font-semibold text-muted-foreground">
            {voterCount}/{playerCount} kişi oy verdi
          </span>
        </div>
        {ratings.length === 0 ? (
          <p className="text-sm text-muted-foreground">Henüz kimse puan vermedi. İlk puanı sen ver!</p>
        ) : (
          <ol className="space-y-2">
            {ratings.map((r, i) => (
              <li key={r.player_name} className="flex items-center gap-3">
                <span className="w-5 text-center text-xs font-bold text-muted-foreground tabular">{i + 1}</span>
                <span className="flex w-28 min-w-0 items-center gap-2 text-sm font-semibold sm:w-40"><PlayerAvatar name={r.player_name} playerId={r.player_id} url={r.avatar_url} className="size-7 text-xs" /><span className="truncate">{r.player_name}</span></span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn("h-full rounded-full", motm?.player_name === r.player_name ? "bg-gold" : "bg-primary")}
                    style={{ width: `${(r.avg_score / 10) * 100}%` }}
                  />
                </div>
                <span className="w-10 text-right font-digital text-sm font-black tabular">{r.avg_score.toFixed(1)}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
