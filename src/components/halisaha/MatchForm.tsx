import { useState } from "react";
import { Loader2, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export interface MatchFormValues {
  title: string;
  field_name: string;
  location: string | null;
  match_date: string;
  match_time: string;
  capacity: number;
  notes: string | null;
}

const PRESETS = [10, 12, 14, 16];

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn("block space-y-1.5", className)}>
      <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

export function MatchForm({
  initial,
  submitLabel,
  busy,
  onSubmit,
}: {
  initial: MatchFormValues;
  submitLabel: string;
  busy?: boolean;
  onSubmit: (v: MatchFormValues) => void;
}) {
  const [v, setV] = useState(initial);
  const set = <K extends keyof MatchFormValues>(k: K, val: MatchFormValues[K]) => setV((p) => ({ ...p, [k]: val }));
  const inputCls = "h-12 rounded-2xl text-base";

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({
          ...v,
          title: v.title.trim() || "Halı Saha Maçı",
          field_name: v.field_name.trim(),
          location: v.location?.trim() || null,
          notes: v.notes?.trim() || null,
        });
      }}
    >
      <Field label="Maç adı">
        <Input className={inputCls} value={v.title} maxLength={60} onChange={(e) => set("title", e.target.value)} placeholder="Perşembe Akşam Maçı" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Saha adı">
          <Input className={inputCls} required value={v.field_name} maxLength={80} onChange={(e) => set("field_name", e.target.value)} placeholder="Yıldız Halı Saha" />
        </Field>
        <Field label="Konum">
          <Input className={inputCls} value={v.location ?? ""} maxLength={120} onChange={(e) => set("location", e.target.value)} placeholder="Kadıköy, İstanbul" />
        </Field>
      </div>
      <Field label="Konum Yönetici Notu">
        <Textarea className="rounded-2xl text-base" rows={2} maxLength={300} value={v.notes ?? ""} onChange={(e) => set("notes", e.target.value)} placeholder="Sahaya giriş, otopark veya buluşma bilgisi..." />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Tarih">
          <Input className={inputCls} type="date" required value={v.match_date} onChange={(e) => set("match_date", e.target.value)} />
        </Field>
        <Field label="Saat">
          <Input className={inputCls} type="time" required value={v.match_time} onChange={(e) => set("match_time", e.target.value)} />
        </Field>
      </div>
      <Field label={`Toplam oyuncu (takım başı ${v.capacity / 2})`}>
        <div className="flex items-center gap-2">
          <Button type="button" variant="secondary" size="icon" className="size-12 rounded-2xl" onClick={() => set("capacity", Math.max(2, v.capacity - 2))} aria-label="Azalt">
            <Minus />
          </Button>
          <span className="w-14 text-center font-display text-3xl font-bold tabular">{v.capacity}</span>
          <Button type="button" variant="secondary" size="icon" className="size-12 rounded-2xl" onClick={() => set("capacity", Math.min(40, v.capacity + 2))} aria-label="Artır">
            <Plus />
          </Button>
          <div className="ml-auto flex gap-1.5">
            {PRESETS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => set("capacity", p)}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-xs font-bold transition-colors",
                  v.capacity === p ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground",
                )}
              >
                {p}
              </button>
            ))}
          </div>
        </div>
      </Field>
      <Button type="submit" variant="hero" size="xl" className="w-full" disabled={busy || !v.field_name.trim()}>
        {busy && <Loader2 className="animate-spin" />} {submitLabel}
      </Button>
    </form>
  );
}
