import { Armchair, Users } from "lucide-react";
import type { Lineup } from "@/lib/lineup";
import { cn } from "@/lib/utils";

export function CapacityMeter({ lineup, compact = false }: { lineup: Lineup; compact?: boolean }) {
  const { filled, capacity, free, blue, red, bench, perTeam } = lineup;
  const bluePct = capacity ? (blue.length / capacity) * 100 : 0;
  const redPct = capacity ? (red.length / capacity) * 100 : 0;

  return (
    <div className={cn("rounded-3xl border border-border bg-card-gradient shadow-card", compact ? "p-4" : "p-5")}>
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Kontenjan</p>
          <p className={cn("font-display font-extrabold leading-none tabular", compact ? "text-4xl" : "text-6xl")}>
            <span key={filled} className="inline-block animate-pop-in text-primary">
              {filled}
            </span>
            <span className="text-muted-foreground">/{capacity}</span>
          </p>
        </div>
        <div className="text-right">
          {free > 0 ? (
            <p className="font-display text-2xl font-bold leading-none text-foreground">
              {free} <span className="text-base font-semibold text-muted-foreground">boş yer</span>
            </p>
          ) : (
            <p className="rounded-full bg-warning px-3 py-1 text-xs font-bold uppercase tracking-wide text-warning-foreground">
              Kadro dolu
            </p>
          )}
          <p className="mt-1.5 flex items-center justify-end gap-1 text-xs text-muted-foreground">
            <Armchair className="size-3.5" /> {bench.length} yedek
          </p>
        </div>
      </div>

      <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-muted">
        <div className="h-full bg-team-blue transition-all duration-500" style={{ width: `${bluePct}%` }} />
        <div className="h-full bg-team-red transition-all duration-500" style={{ width: `${redPct}%` }} />
      </div>

      <div className="mt-3 flex items-center justify-between text-xs font-semibold">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-team-blue" /> Mavi {blue.length}/{perTeam}
        </span>
        <span className="flex items-center gap-1 text-muted-foreground">
          <Users className="size-3.5" /> takım başı {perTeam}
        </span>
        <span className="flex items-center gap-1.5">
          Kırmızı {red.length}/{perTeam} <span className="size-2.5 rounded-full bg-team-red" />
        </span>
      </div>
    </div>
  );
}
