import { useEffect, useState } from "react";
import { Calculator, Loader2, Minus, Plus, RotateCcw, Save } from "lucide-react";
import { Scoreboard } from "@/components/halisaha/Scoreboard";
import { Button } from "@/components/ui/button";

export function ScoreEditor({
  blue,
  red,
  fromGoals,
  onSave,
}: {
  blue: number | null;
  red: number | null;
  fromGoals: { blue: number; red: number };
  onSave: (blue: number | null, red: number | null) => Promise<void>;
}) {
  const [b, setB] = useState<number>(blue ?? 0);
  const [r, setR] = useState<number>(red ?? 0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setB(blue ?? 0);
    setR(red ?? 0);
  }, [blue, red]);

  const dirty = b !== (blue ?? -1) || r !== (red ?? -1);
  const save = async (nb: number | null, nr: number | null) => {
    setBusy(true);
    try {
      await onSave(nb, nr);
    } finally {
      setBusy(false);
    }
  };

  const stepper = (label: string, value: number, set: (n: number) => void, tone: "blue" | "red") => (
    <div className="flex flex-1 items-center justify-between gap-2 rounded-2xl bg-muted/50 p-2">
      <Button type="button" variant="secondary" size="icon" aria-label={`${label} skoru azalt`} onClick={() => set(Math.max(0, value - 1))}>
        <Minus />
      </Button>
      <span className={tone === "blue" ? "font-display font-bold uppercase text-team-blue" : "font-display font-bold uppercase text-team-red"}>
        {label}
      </span>
      <Button type="button" variant={tone === "blue" ? "teamBlue" : "teamRed"} size="icon" aria-label={`${label} skoru artır`} onClick={() => set(Math.min(99, value + 1))}>
        <Plus />
      </Button>
    </div>
  );

  return (
    <section className="space-y-3 rounded-3xl border border-border bg-card p-4">
      <h2 className="font-display text-lg font-bold uppercase">Skor Tabelası</h2>
      <Scoreboard blue={b} red={r} caption={blue === null ? "Henüz kaydedilmedi" : dirty ? "Kaydedilmedi" : "Yayında"} />
      <div className="flex gap-2">
        {stepper("Mavi", b, setB, "blue")}
        {stepper("Kırmızı", r, setR, "red")}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="hero" className="flex-1" disabled={busy || !dirty} onClick={() => save(b, r)}>
          {busy ? <Loader2 className="animate-spin" /> : <Save />} Skoru kaydet
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            setB(fromGoals.blue);
            setR(fromGoals.red);
          }}
        >
          <Calculator /> Gollerden doldur ({fromGoals.blue}-{fromGoals.red})
        </Button>
        {blue !== null && (
          <Button variant="ghost" className="text-muted-foreground" disabled={busy} onClick={() => save(null, null)}>
            <RotateCcw /> Sıfırla
          </Button>
        )}
      </div>
    </section>
  );
}
