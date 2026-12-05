import { PlayerAvatar } from "../PlayerAvatar";
import { useState } from "react";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { adminRemoveScorer, adminSetScorerGoals } from "@/lib/admin.functions";
import { leaderboardsQuery } from "@/lib/queries";
import { topScorers, type ScorerRow } from "@/lib/stats";
import { useLiveTables } from "@/hooks/use-live";
import { useAdmin } from "@/components/halisaha/AdminGate";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function ScorersPanel() {
  const { pin, handleError } = useAdmin();
  const { data } = useSuspenseQuery(leaderboardsQuery());
  useLiveTables(["goals", "manual_goals"], ["leaderboards"]);
  const qc = useQueryClient();
  const setGoals = useServerFn(adminSetScorerGoals);
  const remove = useServerFn(adminRemoveScorer);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [total, setTotal] = useState("0");
  const refresh = async () => {
    await Promise.all([qc.invalidateQueries({ queryKey: ["leaderboards"] }), qc.invalidateQueries({ queryKey: ["match"] }), qc.invalidateQueries({ queryKey: ["matches"] })]);
  };
  const save = async (player: string, goals: number) => {
    setBusy(true);
    try {
      await setGoals({ data: { pin, name: player, total: goals } });
      await refresh();
      toast.success("Gol toplamı kaydedildi");
      return true;
    } catch (error) { handleError(error); return false; }
    finally { setBusy(false); }
  };
  return (
    <div className="space-y-5">
      <form className="flex flex-wrap items-end gap-2" onSubmit={async (event) => {
        event.preventDefault();
        if (await save(name, Number(total))) { setName(""); setTotal("0"); }
      }}>
        <label className="min-w-0 flex-1 space-y-1 text-sm">Oyuncu
          <Input aria-label="Golcü adı" value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={40} required />
        </label>
        <label className="w-20 space-y-1 text-sm">Toplam gol
          <Input aria-label="Yeni oyuncunun toplam golü" type="number" min={0} max={500} step={1} value={total} onChange={(event) => setTotal(event.target.value)} required />
        </label>
        <Button type="submit" variant="hero" disabled={busy || name.trim().length < 2}><Plus /> Ekle</Button>
      </form>
      <ul className="space-y-2">
        {topScorers(data.goals).map((row) => <ScorerEditor key={row.player_name} row={row} busy={busy} onSave={save} onRemove={async () => {
          if (!window.confirm(`${row.player_name} için tüm maç ve ek gol kayıtları silinsin mi?`)) return;
          setBusy(true);
          try { await remove({ data: { pin, name: row.player_name } }); await refresh(); toast.success("Golcü silindi"); }
          catch (error) { handleError(error); }
          finally { setBusy(false); }
        }} />)}
      </ul>
      {data.goals.length === 0 && <p className="text-sm text-muted-foreground">Henüz gol kaydı yok.</p>}
    </div>
  );
}

function ScorerEditor({ row, busy, onSave, onRemove }: { row: ScorerRow; busy: boolean; onSave: (name: string, goals: number) => Promise<boolean>; onRemove: () => Promise<void> }) {
  const [draft, setDraft] = useState<{ base: number; value: string } | null>(null);
  const value = draft?.base === row.goals ? draft.value : String(row.goals);
  return <li className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-card p-3">
    <PlayerAvatar name={row.player_name} playerId={row.player_id} url={row.avatar_url} />
    <div className="min-w-0 flex-1"><p className="break-words font-semibold">{row.player_name}</p><p className="text-xs text-muted-foreground">{row.matches} maç</p></div>
    <form className="flex items-center gap-1" onSubmit={async (event) => { event.preventDefault(); if (await onSave(row.player_name, Number(value))) setDraft(null); }}>
      <Input aria-label={`${row.player_name} toplam gol`} className="w-20" type="number" min={0} max={500} step={1} required value={value} onChange={(event) => setDraft({ base: row.goals, value: event.target.value })} />
      <Button type="submit" size="icon" variant="ghost" disabled={busy} title="Kaydet" aria-label={`${row.player_name} gollerini kaydet`}>{busy ? <Loader2 className="animate-spin" /> : <Save />}</Button>
    </form>
    <Button size="icon" variant="ghost" disabled={busy} className="text-destructive" title="Golcüyü sil" aria-label={`${row.player_name} gol kaydını sil`} onClick={onRemove}><Trash2 /></Button>
  </li>;
}
