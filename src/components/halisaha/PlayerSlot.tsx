import { Plus } from "lucide-react";
import { POSITION_SHORT, type Signup, type Team } from "@/lib/lineup";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

const teamCircle: Record<Team, string> = {
  blue: "bg-team-blue text-team-blue-foreground",
  red: "bg-team-red text-team-red-foreground",
};

export function PlayerSlot({
  signup,
  team,
  isMine,
  index,
  onJoin,
  disabled,
}: {
  signup: Signup | null;
  team: Team;
  isMine: boolean;
  index: number;
  onJoin?: () => void;
  disabled?: boolean;
}) {
  if (signup) {
    return (
      <div className="flex w-[22%] min-w-16 flex-col items-center gap-1 animate-pop-in">
        <div
          className={cn(
            "relative grid size-12 place-items-center rounded-full font-display text-lg font-bold shadow-lg sm:size-14",
            teamCircle[team],
            isMine && "ring-[3px] ring-primary ring-offset-2 ring-offset-pitch",
          )}
        >
          {initials(signup.player_name)}
          {signup.position && (
            <span className="absolute -left-1 -top-1 rounded-full bg-background px-1 text-[9px] font-bold leading-4 text-primary">
              {POSITION_SHORT[signup.position]}
            </span>
          )}
          <span className="absolute -bottom-1 -right-1 grid size-5 place-items-center rounded-full bg-background text-[10px] font-bold text-foreground">
            {index + 1}
          </span>
        </div>
        <span className="line-clamp-1 max-w-full text-center text-[11px] font-semibold leading-tight text-foreground drop-shadow sm:text-xs">
          {signup.player_name}
        </span>
        {isMine && (
          <span className="-mt-0.5 rounded-full bg-primary px-1.5 text-[9px] font-bold uppercase text-primary-foreground">
            Sen
          </span>
        )}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onJoin}
      disabled={disabled}
      aria-label={`${team === "blue" ? "Mavi" : "Kırmızı"} takımdaki boş yere katıl`}
      className="group flex w-[22%] min-w-16 flex-col items-center gap-1 disabled:cursor-not-allowed"
    >
      <span className="grid size-12 place-items-center rounded-full border-2 border-dashed border-pitch-line/60 bg-background/10 text-pitch-line transition-all group-hover:scale-105 group-hover:border-primary group-hover:text-primary group-disabled:opacity-50 sm:size-14">
        <Plus className="size-5" />
      </span>
      <span className="text-[11px] font-semibold text-pitch-line/80">Boş</span>
    </button>
  );
}
