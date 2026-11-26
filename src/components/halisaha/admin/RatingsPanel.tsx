import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, RotateCcw, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { adminDeleteRating, adminListRatings, adminResetRater, adminUpdateRating, type AdminRatingRow } from "@/lib/admin.functions";
import { useAdmin } from "@/components/halisaha/AdminGate";
import { useLiveTables } from "@/hooks/use-live";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function RatingsPanel({ matchId, players }: { matchId: string; players: { player_name: string }[] }) {
  const { pin, handleError } = useAdmin();
  const list = useServerFn(adminListRatings);
  const update = useServerFn(adminUpdateRating);
  const remove = useServerFn(adminDeleteRating);
  const reset = useServerFn(adminResetRater);
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const queryKey = ["admin-ratings", matchId];
  const { data: rows = [], isPending, error } = useQuery({ queryKey, queryFn: () => list({ data: { pin, matchId } }), retry: false, gcTime: 0 });
  useLiveTables(["ratings"], queryKey);
  const names = new Map<string, string>();
  for (const name of [...players.map((player) => player.player_name), ...rows.map((row) => row.rater_name)]) names.set(name.trim().toLocaleLowerCase("tr-TR"), name);
  const act = async (action: () => Promise<unknown>, message: string) => {
    setBusy(true);
    try {
      await action();
      await Promise.all([qc.invalidateQueries({ queryKey }), qc.invalidateQueries({ queryKey: ["match", matchId] }), qc.invalidateQueries({ queryKey: ["leaderboards"] }), qc.invalidateQueries({ queryKey: ["matches"] })]);
      toast.success(message);
    } catch (err) { handleError(err); }
    finally { setBusy(false); }
  };
  if (isPending) return <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Puanlar yükleniyor…</p>;
  if (error) return <p role="alert" className="text-sm text-destructive">{error.message}</p>;
  return <section className="space-y-4" aria-label="Puan yönetimi">
    <h2 className="font-display text-xl font-bold uppercase">Puanlar</h2>
    {Array.from(names.values()).sort((a, b) => a.localeCompare(b, "tr")).map((name) => {
      const votes = rows.filter((row) => row.rater_name.trim().toLocaleLowerCase("tr-TR") === name.trim().toLocaleLowerCase("tr-TR"));
      return <div key={name} className="border-b border-border pb-4 last:border-0">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0"><h3 className="break-words font-semibold">{name}</h3><p className="text-xs text-muted-foreground">{votes.length} oyuncuya oy verdi</p></div>
          <Button size="sm" variant="secondary" disabled={busy || votes.length === 0} onClick={() => {
            if (!window.confirm(`${name} tarafından verilen tüm puanlar silinsin mi? Herhangi bir cihazdan yeniden oy verebilecek.`)) return;
            void act(() => reset({ data: { pin, matchId, rater: name } }), "Oylar sıfırlandı");
          }}><RotateCcw /> Oyunu sıfırla</Button>
        </div>
        <ul className="space-y-2">{votes.map((row) => <RatingEditor key={row.id} row={row} busy={busy} onSave={(score) => act(() => update({ data: { pin, id: row.id, score } }), "Puan kaydedildi")} onRemove={() => {
          if (!window.confirm(`${name} → ${row.ratee_name} puanı silinsin mi?`)) return;
          void act(() => remove({ data: { pin, id: row.id } }), "Puan silindi");
        }} />)}</ul>
      </div>;
    })}
    {names.size === 0 && <p className="text-sm text-muted-foreground">Bu maçta oyuncu veya oy yok.</p>}
  </section>;
}

function RatingEditor({ row, busy, onSave, onRemove }: { row: AdminRatingRow; busy: boolean; onSave: (score: number) => Promise<void>; onRemove: () => void }) {
  const [draft, setDraft] = useState<{ base: number; value: string } | null>(null);
  const value = draft?.base === row.score ? draft.value : String(row.score);
  return <li className="flex flex-wrap items-center gap-2 rounded-2xl bg-muted/50 p-2">
    <span className="min-w-0 flex-1 break-words text-sm">{row.rater_name} → {row.ratee_name}</span>
    <form className="flex items-center gap-1" onSubmit={async (event) => { event.preventDefault(); await onSave(Number(value)); }}>
      <Input className="w-16" aria-label={`${row.rater_name} → ${row.ratee_name} puanı`} type="number" min={1} max={10} step={1} required value={value} onChange={(event) => setDraft({ base: row.score, value: event.target.value })} />
      <Button type="submit" size="icon" variant="ghost" disabled={busy} aria-label={`${row.rater_name} → ${row.ratee_name} puanını kaydet`} title="Puanı kaydet"><Save /></Button>
    </form>
    <Button size="icon" variant="ghost" className="text-destructive" disabled={busy} onClick={onRemove} aria-label={`${row.rater_name} → ${row.ratee_name} puanını sil`} title="Puanı sil"><Trash2 /></Button>
  </li>;
}
