import { Link } from "@tanstack/react-router";
import { ChevronRight, Clock, Lock, MapPin } from "lucide-react";
import type { MatchSummary } from "@/lib/matches.functions";
import { formatDayName, formatShortDate, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";

export function MatchCard({ match, past = false }: { match: MatchSummary; past?: boolean }) {
  const pct = Math.min(100, (match.main_count / match.capacity) * 100);
  const full = match.main_count >= match.capacity;
  return (
    <Link
      to="/mac/$matchId"
      params={{ matchId: match.id }}
      className={cn(
        "group flex items-center gap-4 rounded-3xl border border-border bg-card p-3 pr-4 transition-all hover:border-primary/40 active:scale-[0.99]",
        past && "opacity-60",
      )}
    >
      <div className="flex w-16 shrink-0 flex-col items-center rounded-2xl bg-secondary py-2">
        <span className="text-[11px] font-bold uppercase text-primary">{formatDayName(match.match_date)}</span>
        <span className="font-display text-xl font-bold leading-tight">{formatShortDate(match.match_date)}</span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 truncate font-semibold">
          {!match.is_open && <Lock className="size-3.5 shrink-0 text-muted-foreground" />}
          {match.title}
        </p>
        <p className="mt-0.5 flex items-center gap-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <Clock className="size-3" /> {formatTime(match.match_time)}
          </span>
          <span className="flex min-w-0 items-center gap-1 truncate">
            <MapPin className="size-3 shrink-0" /> {match.field_name}
          </span>
        </p>
        <div className="mt-2 flex items-center gap-2">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
            <div className={cn("h-full rounded-full", full ? "bg-warning" : "bg-primary")} style={{ width: `${pct}%` }} />
          </div>
          <span className="text-xs font-bold tabular">
            {match.main_count}/{match.capacity}
          </span>
          {match.bench_count > 0 && <span className="text-xs text-warning">+{match.bench_count}</span>}
        </div>
      </div>
      {match.blue_score !== null && match.red_score !== null && (
        <span className="shrink-0 rounded-xl bg-scoreboard px-2.5 py-1.5 font-digital text-sm font-black tabular">
          <span className="text-team-blue">{match.blue_score}</span>
          <span className="text-muted-foreground">-</span>
          <span className="text-team-red">{match.red_score}</span>
        </span>
      )}
      <ChevronRight className="size-5 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}
