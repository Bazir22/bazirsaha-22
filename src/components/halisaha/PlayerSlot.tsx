import { Plus } from "lucide-react";
import { POSITION_SHORT, type Position, type Signup, type Team } from "@/lib/lineup";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

const teamCircle: Record<Team, string> = {
  blue: "bg-team-blue text-team-blue-foreground",
  red: "bg-team-red text-team-red-foreground",
};

export function PlayerSlot({
  signup,
  team,
  label,
  position,
  isMine,
  onJoin,
  disabled,
}: {
  signup: Signup | null;
  team: Team;
  label: string;
  position: Position;
  isMine: boolean;
  onJoin?: () => void;
  disabled?: boolean;
}) {
  if (signup) {
    return (
      <div className="flex w-[4.75rem] flex-col items-center gap-1 animate-pop-in">
        <div
          className={cn(
            "relative grid size-12 place-items-center rounded-full font-display text-lg font-bold shadow-lg sm:size-14",
            teamCircle[team],
            isMine && "ring-[3px] ring-primary ring-offset-2 ring-offset-pitch",
          )}
        >
          {signup.avatar_url ? (
            <img src={signup.avatar_url} alt="" className="absolute inset-0 size-full rounded-full object-cover" />
          ) : (
            initials(signup.player_name)
          )}
          <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-full bg-background px-1.5 text-[9px] font-bold leading-4 text-primary">
            {POSITION_SHORT[position]}
          </span>
        </div>
        <span className="line-clamp-1 max-w-full text-center text-[11px] font-semibold leading-tight text-foreground drop-shadow sm:text-xs">
          {signup.player_name}
        </span>
        {isMine && (
          <span className="-mt-0.5 rounded-full bg-primary px-1.5 text-[9px] font-bold uppercase text-primary-foreground">Sen</span>
        )}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onJoin}
      disabled={disabled}
      aria-label={`${team === "blue" ? "Mavi" : "Kırmızı"} takım ${label} pozisyonuna katıl`}
      className="group flex w-[4.75rem] flex-col items-center gap-1 disabled:cursor-not-allowed"
    >
      <span className="relative grid size-12 place-items-center rounded-full border-2 border-dashed border-pitch-line/70 bg-background/15 text-pitch-line transition-all group-hover:scale-105 group-hover:border-primary group-hover:bg-primary/15 group-hover:text-primary group-active:scale-95 group-disabled:opacity-50 sm:size-14">
        <Plus className="size-5" />
        <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-full bg-background/80 px-1.5 text-[9px] font-bold leading-4 text-pitch-line">
          {POSITION_SHORT[position]}
        </span>
      </span>
      <span className="line-clamp-1 max-w-full text-center text-[11px] font-semibold text-pitch-line/90">{label}</span>
    </button>
  );
}
