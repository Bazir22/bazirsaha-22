import type { Lineup, Team } from "@/lib/lineup";
import { PlayerSlot } from "./PlayerSlot";
import { cn } from "@/lib/utils";

function TeamHalf({
  team,
  lineup,
  mine,
  onJoin,
  canJoin,
}: {
  team: Team;
  lineup: Lineup;
  mine: Set<string>;
  onJoin: (team: Team) => void;
  canJoin: boolean;
}) {
  const slots = team === "blue" ? lineup.blueSlots : lineup.redSlots;
  const free = team === "blue" ? lineup.blueFree : lineup.redFree;
  return (
    <div className="relative z-10 px-3 py-5">
      <div className="mb-4 flex items-center justify-between">
        <span
          className={cn(
            "rounded-full px-3 py-1 font-display text-sm font-bold uppercase tracking-wider shadow",
            team === "blue" ? "bg-team-blue text-team-blue-foreground" : "bg-team-red text-team-red-foreground",
          )}
        >
          {team === "blue" ? "1. Takım · Mavi" : "2. Takım · Kırmızı"}
        </span>
        <span className="rounded-full bg-background/40 px-2.5 py-1 text-xs font-bold text-foreground backdrop-blur">
          {free > 0 ? `${free} boş` : "Dolu"}
        </span>
      </div>
      <div className="flex flex-wrap justify-center gap-x-2 gap-y-4">
        {slots.map((s, i) => (
          <PlayerSlot
            key={s?.id ?? `empty-${team}-${i}`}
            signup={s}
            team={team}
            index={i}
            isMine={!!s && mine.has(s.id)}
            onJoin={() => onJoin(team)}
            disabled={!canJoin}
          />
        ))}
      </div>
    </div>
  );
}

export function PitchView({
  lineup,
  mine,
  onJoin,
  canJoin,
}: {
  lineup: Lineup;
  mine: Set<string>;
  onJoin: (team: Team) => void;
  canJoin: boolean;
}) {
  return (
    <div className="pitch-surface relative overflow-hidden rounded-3xl border-4 border-pitch-line/30 shadow-card">
      {/* Field markings */}
      <div aria-hidden className="pointer-events-none absolute inset-3 rounded-2xl border-2 border-pitch-line/50" />
      <div aria-hidden className="pointer-events-none absolute inset-x-3 top-1/2 h-0.5 -translate-y-1/2 bg-pitch-line/50" />
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 size-24 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-pitch-line/50" />
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-pitch-line/70" />
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-3 h-12 w-2/5 -translate-x-1/2 border-2 border-t-0 border-pitch-line/50" />
      <div aria-hidden className="pointer-events-none absolute bottom-3 left-1/2 h-12 w-2/5 -translate-x-1/2 border-2 border-b-0 border-pitch-line/50" />

      <TeamHalf team="blue" lineup={lineup} mine={mine} onJoin={onJoin} canJoin={canJoin} />
      <div className="h-6" />
      <TeamHalf team="red" lineup={lineup} mine={mine} onJoin={onJoin} canJoin={canJoin} />
    </div>
  );
}
