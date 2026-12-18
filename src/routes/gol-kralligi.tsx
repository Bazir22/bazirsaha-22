import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Crown, Trophy } from "lucide-react";
import { leaderboardsQuery } from "@/lib/queries";
import { useLiveTables } from "@/hooks/use-live";
import { topScorers } from "@/lib/stats";
import { PlayerAvatar } from "@/components/halisaha/PlayerAvatar";
import { PlayerDetailsSheet, type PublicPlayer } from "@/components/halisaha/PlayerDetailsSheet";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/gol-kralligi")({
  head: () => ({
    meta: [
      { title: "Gol Krallığı — BAZIRSAHA" },
      { name: "description", content: "Halı saha maçlarında en çok gol atanlar. Her maçın golleri işlendikçe sıralama güncellenir." },
      { property: "og:title", content: "Gol Krallığı — BAZIRSAHA" },
      { property: "og:description", content: "Halı saha maçlarında en çok gol atanlar. Her maçın golleri işlendikçe sıralama güncellenir." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(leaderboardsQuery()),
  component: TopScorersPage,
});

function TopScorersPage() {
  const [selectedPlayer, setSelectedPlayer] = useState<PublicPlayer | null>(null);
  const { data } = useSuspenseQuery(leaderboardsQuery());
  useLiveTables(["goals", "manual_goals"], ["leaderboards"]);
  const rows = topScorers(data.goals);
  const [first, second, third] = rows;
  const podium = [second, first, third];

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 pb-16 pt-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-widest text-primary">Sezon tablosu</p>
        <h1 className="flex items-center gap-2 font-display text-4xl font-extrabold uppercase leading-none sm:text-5xl">
          <Trophy className="size-8 text-gold" /> Gol Krallığı
        </h1>
      </header>

      {rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-10 text-center">
          <Trophy className="mx-auto size-8 text-muted-foreground" />
          <p className="mt-3 font-display text-xl font-bold uppercase">Henüz gol yok</p>
          <p className="mt-1 text-sm text-muted-foreground">Yönetici maç sonu golleri girdiğinde sıralama burada oluşur.</p>
        </div>
      ) : (
        <>
          <section className="grid grid-cols-3 items-end gap-2 sm:gap-4">
            {podium.map((r, i) =>
              r ? (
                <div key={r.player_name} className="flex flex-col items-center text-center">
                  <span
                    className={cn(
                      "relative grid place-items-center rounded-full font-display font-bold",
                      i === 1 ? "size-20 bg-gold text-2xl text-gold-foreground" : "size-16 bg-secondary text-xl",
                    )}
                  >
                    <PlayerAvatar name={r.player_name} playerId={r.player_id} url={r.avatar_url} className={i === 1 ? "size-20 text-2xl" : "size-16 text-xl"} />
                    {i === 1 && <Crown className="absolute -top-4 size-6 fill-gold text-gold" />}
                  </span>
                  <button type="button" aria-label={`${r.player_name} podyum profilini aç`} onClick={() => setSelectedPlayer(r)} className="mt-2 min-h-11 max-w-full truncate text-sm font-semibold focus-visible:outline-2 focus-visible:outline-primary">{r.player_name}</button>
                  <div
                    className={cn(
                      "mt-2 flex w-full flex-col items-center justify-center rounded-t-2xl border border-b-0 border-border scoreboard-panel",
                      i === 1 ? "h-28" : i === 0 ? "h-20" : "h-16",
                    )}
                  >
                    <span className={cn("font-digital text-3xl font-black tabular", i === 1 ? "text-gold" : "text-scoreboard-digit")}>
                      {r.goals}
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">gol</span>
                  </div>
                </div>
              ) : (
                <div key={i} />
              ),
            )}
          </section>

          <section className="overflow-hidden rounded-2xl border border-border bg-card">
            <div className="grid grid-cols-[2.5rem_1fr_4rem_4rem] gap-2 border-b border-border px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              <span>#</span>
              <span>Oyuncu</span>
              <span className="text-right">Maç</span>
              <span className="text-right">Gol</span>
            </div>
            <ol>
              {rows.map((r, i) => (
                <li
                  key={r.player_name}
                  className="grid grid-cols-[2.5rem_1fr_4rem_4rem] items-center gap-2 border-b border-border px-4 py-3 last:border-0"
                >
                  <span className={cn("font-digital text-sm font-black", i === 0 ? "text-gold" : "text-muted-foreground")}>{i + 1}</span>
                  <button type="button" aria-label={`${r.player_name} oyuncu profilini aç`} onClick={() => setSelectedPlayer(r)} className="flex min-h-11 min-w-0 items-center gap-2 text-left font-semibold focus-visible:outline-2 focus-visible:outline-primary"><PlayerAvatar name={r.player_name} playerId={r.player_id} url={r.avatar_url} className="size-8" /><span className="truncate">{r.player_name}</span></button>
                  <span className="text-right text-sm text-muted-foreground tabular">{r.matches}</span>
                  <span className="text-right font-digital text-lg font-black text-primary tabular">{r.goals}</span>
                </li>
              ))}
            </ol>
          </section>
        </>
      )}
      <PlayerDetailsSheet player={selectedPlayer} onClose={() => setSelectedPlayer(null)} />
    </main>
  );
}
