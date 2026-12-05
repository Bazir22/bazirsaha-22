import type { GoalRow } from "@/lib/stats";
import type { Signup } from "@/lib/lineup";
import { PlayerAvatar } from "./PlayerAvatar";
import { cn } from "@/lib/utils";

export function GoalsList({ goals, signups }: { goals: GoalRow[]; signups: Signup[] }) {
  if (!goals.length) return null;
  const teamOf = (name: string) =>
    signups.find((s) => s.player_name.toLocaleLowerCase("tr-TR") === name.toLocaleLowerCase("tr-TR"))?.team ?? null;
  return (
    <section className="rounded-3xl border border-border bg-card p-4">
      <h3 className="mb-3 font-display text-lg font-bold uppercase">⚽ Golcüler</h3>
      <ul className="flex flex-wrap gap-2">
        {[...goals]
          .sort((a, b) => b.goals - a.goals)
          .map((g) => {
            const t = teamOf(g.player_name);
            return (
              <li key={g.player_name} className="flex items-center gap-2 rounded-full bg-secondary py-1 pl-1 pr-3 text-sm font-semibold">
                <span
                  className={cn(
                    "grid size-6 place-items-center rounded-full font-digital text-xs font-black",
                    t === "blue" ? "bg-team-blue text-team-blue-foreground" : t === "red" ? "bg-team-red text-team-red-foreground" : "bg-muted",
                  )}
                >
                  {g.goals}
                </span>
                <PlayerAvatar name={g.player_name} playerId={g.player_id} url={g.avatar_url} className="size-6 text-xs" />{g.player_name}
              </li>
            );
          })}
      </ul>
    </section>
  );
}
