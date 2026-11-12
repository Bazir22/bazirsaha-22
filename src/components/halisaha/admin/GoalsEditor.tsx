import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import type { Signup } from "@/lib/lineup";
import type { GoalRow } from "@/lib/stats";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function GoalsEditor({
  players,
  goals,
  onSet,
  locked = false,
}: {
  locked?: boolean;
  players: Signup[];
  goals: GoalRow[];
  onSet: (name: string, goals: number) => Promise<void>;
}) {
  const [pending, setPending] = useState<string | null>(null);
  const count = (name: string) =>
    goals.find((g) => g.player_name.toLocaleLowerCase("tr-TR") === name.toLocaleLowerCase("tr-TR"))?.goals ?? 0;
  const change = async (name: string, next: number) => {
    setPending(name);
    try {
      await onSet(name, Math.max(0, Math.min(50, next)));
    } finally {
      setPending(null);
    }
  };
  return (
    <section className="rounded-3xl border border-border bg-card p-4">
      <h2 className="mb-1 font-display text-lg font-bold uppercase">⚽ Goller</h2>
      <p className="mb-3 text-xs text-muted-foreground">Her gol için + bas. Gol Krallığı tablosu anında güncellenir.</p>
      {locked ? (
        <p className="rounded-2xl bg-muted/50 p-3 text-sm text-muted-foreground">Maç henüz başlamadı. Goller maç saatinden sonra girilebilir.</p>
      ) : players.length === 0 ? (
        <p className="text-sm text-muted-foreground">Kadroda oyuncu yok.</p>
      ) : (
        <ul className="grid gap-1.5 sm:grid-cols-2">
          {players.map((p) => {
            const n = count(p.player_name);
            return (
              <li key={p.id} className="flex items-center gap-2 rounded-2xl bg-muted/50 py-1 pl-3 pr-1">
                <span className={cn("size-2.5 shrink-0 rounded-full", p.team === "blue" ? "bg-team-blue" : p.team === "red" ? "bg-team-red" : "bg-muted-foreground")} />
                <span className="flex-1 truncate text-sm font-semibold">{p.player_name}</span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8"
                  disabled={n === 0 || pending === p.player_name}
                  aria-label={`${p.player_name} gol azalt`}
                  onClick={() => change(p.player_name, n - 1)}
                >
                  <Minus />
                </Button>
                <span className={cn("w-6 text-center font-digital font-black tabular", n > 0 ? "text-primary" : "text-muted-foreground")}>{n}</span>
                <Button
                  variant="secondary"
                  size="icon"
                  className="size-8"
                  disabled={pending === p.player_name}
                  aria-label={`${p.player_name} gol ekle`}
                  onClick={() => change(p.player_name, n + 1)}
                >
                  <Plus />
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
