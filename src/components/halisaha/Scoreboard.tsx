import { cn } from "@/lib/utils";

function Digits({ value }: { value: number | null }) {
  const text = value === null ? "-" : String(value);
  return (
    <span className="relative inline-grid font-digital text-6xl font-black leading-none tabular sm:text-7xl">
      <span aria-hidden className="col-start-1 row-start-1 text-primary/10">
        {"8".repeat(Math.max(1, text.length))}
      </span>
      <span className="col-start-1 row-start-1 text-scoreboard-digit drop-shadow-[0_0_14px_var(--scoreboard-glow)]">{text}</span>
    </span>
  );
}

/** Stadium-style digital scoreboard. */
export function Scoreboard({
  blue,
  red,
  caption,
  className,
}: {
  blue: number | null;
  red: number | null;
  caption?: string;
  className?: string;
}) {
  const played = blue !== null && red !== null;
  const leader = played ? (blue! > red! ? "blue" : red! > blue! ? "red" : "draw") : null;
  return (
    <section
      aria-label={played ? `Skor: Mavi ${blue} - ${red} Kırmızı` : "Skor henüz girilmedi"}
      className={cn("scoreboard-panel relative overflow-hidden rounded-3xl border-2 border-scoreboard-frame p-4 shadow-card", className)}
    >
      <div aria-hidden className="scoreboard-dots pointer-events-none absolute inset-0 opacity-40" />
      <div className="relative flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-[0.3em] text-muted-foreground">
        <span>BAZIRSAHA</span>
        <span className="flex items-center gap-1.5">
          <span className={cn("size-1.5 rounded-full", played ? "bg-primary" : "bg-muted-foreground")} />
          {caption ?? (played ? "Maç sonucu" : "Skor bekleniyor")}
        </span>
      </div>
      <div className="relative mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <div className="flex flex-col items-center gap-2">
          <span
            className={cn(
              "rounded-full bg-team-blue px-3 py-1 font-display text-sm font-bold uppercase tracking-wider text-team-blue-foreground",
              leader === "blue" && "ring-2 ring-primary ring-offset-2 ring-offset-scoreboard",
            )}
          >
            Mavi
          </span>
          <Digits value={blue} />
        </div>
        <span className="font-digital text-4xl font-black text-muted-foreground">:</span>
        <div className="flex flex-col items-center gap-2">
          <span
            className={cn(
              "rounded-full bg-team-red px-3 py-1 font-display text-sm font-bold uppercase tracking-wider text-team-red-foreground",
              leader === "red" && "ring-2 ring-primary ring-offset-2 ring-offset-scoreboard",
            )}
          >
            Kırmızı
          </span>
          <Digits value={red} />
        </div>
      </div>
      {leader && (
        <p className="relative mt-3 text-center text-xs font-bold uppercase tracking-widest text-primary">
          {leader === "draw" ? "Berabere" : `${leader === "blue" ? "Mavi" : "Kırmızı"} takım kazandı`}
        </p>
      )}
    </section>
  );
}
