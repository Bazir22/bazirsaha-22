import { Armchair } from "lucide-react";
import type { Signup } from "@/lib/lineup";
import { TEAM_SHORT } from "@/lib/lineup";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

export function BenchList({ bench, mine }: { bench: Signup[]; mine: Set<string> }) {
  return (
    <section className="rounded-3xl border border-border bg-card p-5">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 font-display text-xl font-bold uppercase tracking-wide">
          <Armchair className="size-5 text-warning" /> Yedek Kulübesi
        </h2>
        <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-bold tabular">{bench.length}</span>
      </div>
      {bench.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">
          Kulübe boş. Asıl kadro dolunca gelenler sırayla buraya yazılır, yer açılınca ilk sıradaki otomatik oyuna girer.
        </p>
      ) : (
        <ol className="mt-4 space-y-2">
          {bench.map((s, i) => (
            <li
              key={s.id}
              className={cn(
                "flex items-center gap-3 rounded-2xl bg-muted/60 px-3 py-2.5",
                mine.has(s.id) && "ring-2 ring-primary",
              )}
            >
              <span className="w-5 text-center font-display text-lg font-bold text-warning tabular">{i + 1}</span>
              <span className="grid size-9 place-items-center overflow-hidden rounded-full bg-secondary font-display text-sm font-bold">
                {s.avatar_url ? <img src={s.avatar_url} alt="" className="size-full object-cover" /> : initials(s.player_name)}
              </span>
              <span className="flex-1 truncate font-semibold">{s.player_name}</span>
              {mine.has(s.id) && (
                <span className="rounded-full bg-primary px-1.5 text-[10px] font-bold uppercase text-primary-foreground">Sen</span>
              )}
              {s.team && (
                <span className="text-xs text-muted-foreground">
                  tercih: <span className={s.team === "blue" ? "text-team-blue" : "text-team-red"}>{TEAM_SHORT[s.team]}</span>
                </span>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
