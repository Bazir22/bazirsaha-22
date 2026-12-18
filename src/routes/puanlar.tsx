import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Crown, Star } from "lucide-react";
import { leaderboardsQuery } from "@/lib/queries";
import { PlayerAvatar } from "@/components/halisaha/PlayerAvatar";
import { PlayerDetailsSheet, type PublicPlayer } from "@/components/halisaha/PlayerDetailsSheet";
import { cn } from "@/lib/utils";
import { useLiveTables } from "@/hooks/use-live";

export const Route = createFileRoute("/puanlar")({
  head: () => ({
    meta: [
      { title: "Oyuncu Puanları — BAZIRSAHA" },
      { name: "description", content: "Maç sonu arkadaşlarının verdiği 1-10 puanların ortalaması ve Maçın Adamı ödülleri." },
      { property: "og:title", content: "Oyuncu Puanları — BAZIRSAHA" },
      { property: "og:description", content: "Maç sonu arkadaşlarının verdiği 1-10 puanların ortalaması ve Maçın Adamı ödülleri." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(leaderboardsQuery()),
  component: RatingsPage,
});

function RatingsPage() {
  const [selectedPlayer, setSelectedPlayer] = useState<PublicPlayer | null>(null);
  const { data } = useSuspenseQuery(leaderboardsQuery());
  useLiveTables(["ratings", "matches"], ["leaderboards"]);
  const rows = data.ratings;
  const topMotm = Math.max(0, ...rows.map((r) => r.motm));

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 pb-16 pt-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-widest text-primary">Tüm maçlar</p>
        <h1 className="flex items-center gap-2 font-display text-4xl font-extrabold uppercase leading-none sm:text-5xl">
          <Star className="size-8 fill-gold text-gold" /> Oyuncu Puanları
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Maç bitince herkes kendi adını seçip arkadaşlarına 1-10 puan verir. Kim kime kaç verdi görünmez, sadece ortalamalar.
        </p>
      </header>

      {rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-10 text-center">
          <Star className="mx-auto size-8 text-muted-foreground" />
          <p className="mt-3 font-display text-xl font-bold uppercase">Henüz puan yok</p>
          <p className="mt-1 text-sm text-muted-foreground">Maç sonrası maç sayfasından "Puan ver" ile başla.</p>
        </div>
      ) : (
        <ol className="space-y-2">
          {rows.map((r, i) => (
            <li key={r.player_name} className={cn("flex items-center gap-3 rounded-2xl border bg-card p-3", i === 0 ? "border-gold/40" : "border-border")}>
              <span className={cn("w-6 text-center font-digital text-sm font-black", i === 0 ? "text-gold" : "text-muted-foreground")}>{i + 1}</span>
              <PlayerAvatar name={r.player_name} playerId={r.player_id} url={r.avatar_url} className="size-10" />
              <div className="min-w-0 flex-1">
                <button type="button" aria-label={`${r.player_name} oyuncu profilini aç`} onClick={() => setSelectedPlayer(r)} className="block min-h-11 w-full truncate text-left font-semibold focus-visible:outline-2 focus-visible:outline-primary">{r.player_name}</button>
                <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                  <span>{r.matches} maç · {r.votes} oy</span>
                  {r.motm > 0 && (
                    <span className={cn("flex items-center gap-0.5 font-bold", r.motm === topMotm ? "text-gold" : "text-foreground")}>
                      <Crown className="size-3" /> {r.motm}× Maçın Adamı
                    </span>
                  )}
                </p>
              </div>
              <div className="text-right">
                <span className="font-digital text-2xl font-black text-primary tabular">{r.avg_score.toFixed(1)}</span>
                <div className="mt-1 h-1.5 w-16 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-lime-gradient" style={{ width: `${r.avg_score * 10}%` }} />
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
      <PlayerDetailsSheet player={selectedPlayer} onClose={() => setSelectedPlayer(null)} />
    </main>
  );
}
