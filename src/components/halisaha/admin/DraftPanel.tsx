import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Copy, ExternalLink, Loader2, Play, RotateCcw, X, Crown } from "lucide-react";
import { toast } from "sonner";
import { adminConfigureDraft, adminDraftAction } from "@/lib/admin.functions";
import { DEFAULT_DRAFT_COUNTS, draftSlots } from "@/lib/draft";
import { draftQuery, useDraftClock } from "@/hooks/use-draft";
import { POSITIONS, POSITION_LABEL, type Signup, type Position } from "@/lib/lineup";
import { useAdmin } from "../AdminGate";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";

export function DraftPanel({ matchId, signups }: { matchId: string; signups: Signup[] }) {
  const { pin, handleError } = useAdmin();
  const qc = useQueryClient();
  const { data: state, isError } = useQuery(draftQuery(matchId));
  useDraftClock(matchId, state, "", pin);
  const configure = useServerFn(adminConfigureDraft);
  const action = useServerFn(adminDraftAction);
  const [blue, setBlue] = useState("");
  const [red, setRed] = useState("");
  const [counts, setCounts] = useState<Record<Position, number>>({ ...DEFAULT_DRAFT_COUNTS });
  const [seconds, setSeconds] = useState(120);
  const [keys, setKeys] = useState<{ blue?: string; red?: string }>({});
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<"reset" | "cancel" | "links" | null>(null);
  const active = !!state && ["preferences", "coin", "drafting"].includes(state.status);
  const total = draftSlots(counts).length;
  const run = async (kind: "configure" | "start" | "reset" | "cancel" | "links") => {
    setBusy(true);
    try {
      const result = kind === "configure"
        ? await configure({ data: { pin, matchId, blue, red, counts, seconds } })
        : await action({ data: { pin, matchId, action: kind } });
      if (result.blue && result.red) setKeys(result);
      await qc.invalidateQueries({ queryKey: ["draft", matchId] });
      toast.success(kind === "start" ? "Tercihler açıldı" : kind === "configure" ? "Draft hazır, kaptan linklerini paylaşabilirsin" : "Draft güncellendi");
    } catch (e) { handleError(e); } finally { setBusy(false); setConfirm(null); }
  };
  const copyLink = async (token?: string) => {
    try {
      const url = new URL(`/draft/${matchId}`, window.location.origin);
      if (token) url.searchParams.set("token", token);
      await navigator.clipboard.writeText(url.href);
      toast.success("Bağlantı kopyalandı");
    } catch { toast.error("Bağlantı kopyalanamadı"); }
  };
  const status = { setup: "Hazır", preferences: "Mevki tercihleri açık", coin: "Yazı-tura", drafting: "Seçimler sürüyor", completed: "Takımlar hazır", cancelled: "İptal edildi" };
  return <section className="space-y-4 border-t border-border pt-5" aria-label="Kaptan Draftı">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="flex items-center gap-2 font-display text-2xl font-bold uppercase"><Crown className="size-5 text-primary" /> Kaptan Draftı</h2>
      {state && <span className="text-sm text-primary" role="status">{status[state.status]}</span>}
    </div>
    {isError && <p role="alert" className="text-sm text-destructive">Draft bilgisi alınamadı.</p>}
    {!active && <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void run("configure"); }}>
      <div className="grid gap-3 sm:grid-cols-2">
        {(["blue", "red"] as const).map((team) => <label key={team} className="space-y-2 text-sm">
          <span>{team === "blue" ? "Mavi kaptan" : "Kırmızı kaptan"}</span>
          <Select value={team === "blue" ? blue : red} onValueChange={team === "blue" ? setBlue : setRed} disabled={busy}>
            <SelectTrigger aria-label={team === "blue" ? "Mavi kaptan" : "Kırmızı kaptan"}><SelectValue placeholder="Kaptan seç" /></SelectTrigger>
            <SelectContent>{signups.filter(s => s.id !== (team === "blue" ? red : blue)).map(s => <SelectItem key={s.id} value={s.id}>{s.player_name}</SelectItem>)}</SelectContent>
          </Select>
        </label>)}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {POSITIONS.map(pos => <label key={pos} className="space-y-2 text-sm"><span>{POSITION_LABEL[pos]}</span><Input aria-label={`${POSITION_LABEL[pos]} sayısı`} type="number" min={pos === "GK" ? 1 : 0} max={pos === "GK" ? 1 : 8} disabled={pos === "GK" || busy} value={counts[pos]} onChange={e => setCounts(v => ({ ...v, [pos]: Number(e.target.value) }))} /></label>)}
      </div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-2"><span className="text-sm">Tercih süresi</span><div className="flex gap-2">{[120, 180].map(s => <Button key={s} type="button" variant={seconds === s ? "hero" : "outline"} size="sm" disabled={busy} onClick={() => setSeconds(s)} aria-pressed={seconds === s}>{s / 60} dk</Button>)}</div></div>
        <span className="text-sm text-muted-foreground">Takım başı {total} kişi · {signups.length} katılımcı</span>
        <Button type="submit" disabled={busy || !blue || !red || total < 2 || total > 20 || signups.length < total * 2}>{busy ? <Loader2 className="animate-spin" /> : <Crown />} Draftı hazırla</Button>
      </div>
    </form>}
    {state && <>
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline" size="sm"><Link to="/draft/$matchId" params={{ matchId }} search={{ token: "" }}><ExternalLink /> Draft odası</Link></Button>
        <Button variant="outline" size="sm" onClick={() => void copyLink()}><Copy /> İzleyici linki</Button>
        {state.status === "setup" && <Button variant="hero" size="sm" disabled={busy} onClick={() => void run("start")}><Play /> Seçimleri başlat</Button>}
        <Button variant="outline" size="sm" disabled={busy} onClick={() => setConfirm("reset")}><RotateCcw /> Draftı sıfırla</Button>
        {state.status !== "cancelled" && <Button variant="outline" size="sm" disabled={busy} onClick={() => setConfirm("cancel")}><X /> İptal et</Button>}
      </div>
      <div className="grid gap-2 sm:grid-cols-2">{(["blue", "red"] as const).map(team => <div key={team} className="flex min-w-0 items-center justify-between gap-2 border-b border-border py-2">
        <span className="truncate text-sm">{state.players.find(p => p.captain && p.team === team)?.name} · {team === "blue" ? "Mavi" : "Kırmızı"}</span>
        <Button variant="glass" size="sm" disabled={!keys[team] || busy} onClick={() => void copyLink(keys[team])}><Copy /> Özel link</Button>
      </div>)}</div>
      {!keys.blue && <Button variant="ghost" size="sm" disabled={busy} onClick={() => setConfirm("links")}><RotateCcw /> Kaptan linklerini yenile</Button>}
    </>}
    <AlertDialog open={confirm !== null} onOpenChange={open => { if (!open && !busy) setConfirm(null); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{confirm === "links" ? "Kaptan linkleri yenilensin mi?" : confirm === "reset" ? "Draft sıfırlansın mı?" : "Draft iptal edilsin mi?"}</AlertDialogTitle><AlertDialogDescription>Eski kaptan linkleri geçersiz olacak. {confirm !== "links" && "Draft seçimleri temizlenecek; maçın kaydedilmiş kadrosu değişmeyecek."}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={busy}>Vazgeç</AlertDialogCancel><AlertDialogAction disabled={busy} onClick={e => { e.preventDefault(); if (confirm) void run(confirm); }}>Onayla</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </section>;
}
