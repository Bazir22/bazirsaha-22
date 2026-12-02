import { formationLines, lineForViewer, type Lineup, type Team } from "@/lib/lineup";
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
  onJoin: (team: Team, slot: number) => void;
  canJoin: boolean;
}) {
  const slots = team === "blue" ? lineup.blueSlots : lineup.redSlots;
  const free = team === "blue" ? lineup.blueFree : lineup.redFree;
  // Blue defends the top goal, red the bottom: goalkeeper sits right in front of own goal.
  const lines = formationLines(lineup.perTeam, lineup.formation);
  const ordered = team === "blue" ? lines : [...lines].reverse();

  const teamChip = (
    <span
      className={cn(
        "rounded-full px-2.5 py-1 font-display text-xs font-bold uppercase tracking-wider shadow sm:text-sm",
        team === "blue" ? "bg-team-blue text-team-blue-foreground" : "bg-team-red text-team-red-foreground",
      )}
    >
      {team === "blue" ? "Mavi" : "Kırmızı"}
    </span>
  );
  const freeChip = (
    <span className="rounded-full bg-background/50 px-2.5 py-1 text-xs font-bold text-foreground backdrop-blur">
      {free > 0 ? `${free} boş` : "Dolu"}
    </span>
  );

  return (
    <div className={cn("relative z-10 flex flex-col gap-3 px-2", team === "blue" ? "pb-4 pt-2" : "pb-2 pt-4")}>
      {ordered.map((line, li) => (
        <div key={li} className="relative flex justify-evenly">
          {line[0]?.position === "GK" && (
            <>
              <div className={cn("absolute left-1", team === "blue" ? "top-1" : "bottom-6")}>{teamChip}</div>
              <div className={cn("absolute right-1", team === "blue" ? "top-1" : "bottom-6")}>{freeChip}</div>
            </>
          )}
          {lineForViewer(team, line).map((slot) => {
            const s = slots[slot.index] ?? null;
            return (
              <PlayerSlot
                key={slot.index}
                signup={s}
                team={team}
                label={slot.label}
                position={slot.position}
                isMine={!!s && mine.has(s.id)}
                onJoin={() => onJoin(team, slot.index)}
                disabled={!canJoin}
              />
            );
          })}
        </div>
      ))}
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
  onJoin: (team: Team, slot: number) => void;
  canJoin: boolean;
}) {
  return (
    <div className="pitch-surface relative overflow-hidden rounded-3xl border-4 border-pitch-line/30 shadow-card">
      {/* Field markings */}
      <div aria-hidden className="pointer-events-none absolute inset-3 rounded-2xl border-2 border-pitch-line/50" />
      <div aria-hidden className="pointer-events-none absolute inset-x-3 top-1/2 h-0.5 -translate-y-1/2 bg-pitch-line/50" />
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 size-24 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-pitch-line/50" />
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-pitch-line/70" />
      {/* Penalty areas + goals */}
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-3 h-20 w-1/2 -translate-x-1/2 rounded-b-2xl border-2 border-t-0 border-pitch-line/50" />
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-0 h-3 w-1/5 -translate-x-1/2 rounded-b-md border-2 border-t-0 border-pitch-line/70 bg-background/30" />
      <div aria-hidden className="pointer-events-none absolute bottom-3 left-1/2 h-20 w-1/2 -translate-x-1/2 rounded-t-2xl border-2 border-b-0 border-pitch-line/50" />
      <div aria-hidden className="pointer-events-none absolute bottom-0 left-1/2 h-3 w-1/5 -translate-x-1/2 rounded-t-md border-2 border-b-0 border-pitch-line/70 bg-background/30" />

      <div className="pt-4">
        <TeamHalf team="blue" lineup={lineup} mine={mine} onJoin={onJoin} canJoin={canJoin} />
      </div>
      <div className="h-4" />
      <div className="pb-4">
        <TeamHalf team="red" lineup={lineup} mine={mine} onJoin={onJoin} canJoin={canJoin} />
      </div>
    </div>
  );
}
