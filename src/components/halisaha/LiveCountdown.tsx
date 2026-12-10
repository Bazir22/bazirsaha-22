import { useEffect, useState } from "react";
import { Timer } from "lucide-react";
import { matchStart } from "@/lib/format";
import { cn } from "@/lib/utils";

function Block({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col items-center rounded-xl border border-border bg-background/60 px-1 py-3">
      <span className="font-digital text-2xl font-black tabular text-foreground sm:text-3xl">
        {String(value).padStart(2, "0")}
      </span>
      <span className="mt-0.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{label}</span>
    </div>
  );
}

/** Second-by-second countdown to kick-off. */
export function LiveCountdown({ date, time, className }: { date: string; time: string; className?: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const start = matchStart(date, time).getTime();
  const diff = now === null ? null : start - now;

  if (diff !== null && diff <= 0) {
    const live = diff > -2 * 3_600_000;
    return (
      <div className={cn("flex items-center justify-center gap-2 rounded-2xl border border-border bg-card px-4 py-3 text-sm font-bold", className)}>
        <span className={cn("size-2 rounded-full", live ? "bg-destructive animate-pulse" : "bg-muted-foreground")} />
        {live ? "Maç şu an oynanıyor" : "Maç oynandı"}
      </div>
    );
  }

  const d = diff === null ? 0 : Math.floor(diff / 86_400_000);
  const h = diff === null ? 0 : Math.floor((diff % 86_400_000) / 3_600_000);
  const m = diff === null ? 0 : Math.floor((diff % 3_600_000) / 60_000);
  const s = diff === null ? 0 : Math.floor((diff % 60_000) / 1000);

  return (
    <div className={cn("rounded-3xl border border-border bg-card p-3", className)}>
      <p className="mb-2 flex items-center gap-1.5 px-1 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
        <Timer className="size-3.5 text-primary" /> Maça kalan süre
      </p>
      <div className="flex gap-2" aria-live="off">
        <Block value={d} label="Gün" />
        <Block value={h} label="Saat" />
        <Block value={m} label="Dk" />
        <Block value={s} label="Sn" />
      </div>
    </div>
  );
}
