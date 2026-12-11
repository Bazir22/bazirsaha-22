import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Goal } from "lucide-react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { matchQuery } from "@/lib/queries";
import { buildLineup, formationLines, lineForViewer, type Team } from "@/lib/lineup";
import { PlayerAvatar } from "./PlayerAvatar";

export function MiniLineup({ matchId }: { matchId: string }) {
  const { data } = useSuspenseQuery(matchQuery(matchId));
  const lineup = buildLineup(data.signups, data.match.capacity, data.match.formation_slots);
  const lines = formationLines(lineup.perTeam, lineup.formation);
  return <section id="kadro-saha" className="min-w-0 scroll-mt-28">
    <div className="mb-3 flex items-center justify-between"><h2 className="flex items-center gap-2 font-display text-xl font-bold uppercase"><Goal className="size-4 text-success" /> Canlı kadro dizilişi</h2><Link to="/mac/$matchId" params={{ matchId }} className="flex items-center gap-1 text-xs font-semibold text-primary">Kadroyu gör <ArrowUpRight className="size-3.5" /></Link></div>
    <Link to="/mac/$matchId" params={{ matchId }} aria-label="Maç kadrosunu aç" className="mini-pitch pitch-surface relative grid grid-cols-2 overflow-hidden rounded-2xl border border-pitch-line/30 p-3">
      <div aria-hidden className="pointer-events-none absolute inset-2 rounded-lg border border-pitch-line/50" />
      <div aria-hidden className="pointer-events-none absolute inset-y-2 left-1/2 border-l border-pitch-line/50" />
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 size-14 -translate-x-1/2 -translate-y-1/2 rounded-full border border-pitch-line/50" />
      {(["blue", "red"] as Team[]).map(team => <div key={team} className="relative z-10 flex items-stretch justify-evenly gap-1">{(team === "blue" ? lines : [...lines].reverse()).map((line, i) => <div key={i} className="flex min-w-0 flex-1 flex-col justify-evenly gap-1">{lineForViewer(team, line).map(slot => {
        const player = (team === "blue" ? lineup.blueSlots : lineup.redSlots)[slot.index];
        return <span key={slot.index} className="flex min-w-0 flex-col items-center gap-0.5">{player ? <PlayerAvatar name={player.player_name} playerId={player.player_id} url={player.avatar_url} className="size-6 border border-pitch-line/70 text-[9px]" /> : <span className={`grid size-6 place-items-center rounded-full border border-pitch-line/50 text-[10px] ${team === "blue" ? "bg-team-blue text-team-blue-foreground" : "bg-team-red text-team-red-foreground"}`}>{slot.position === "GK" ? "KL" : "+"}</span>}<span className="max-w-full truncate text-[8px] text-foreground">{player?.player_name.split(" ")[0] ?? ""}</span></span>;
      })}</div>)}</div>)}
    </Link>
  </section>;
}