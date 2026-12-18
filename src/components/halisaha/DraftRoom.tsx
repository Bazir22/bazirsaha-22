import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Crown, Eye, Loader2, Trophy, Check, Radio } from "lucide-react";
import { toast } from "sonner";
import { draftQuery, useDraftClock } from "@/hooks/use-draft";
import { draftIdentity, preferDraft, pickDraft } from "@/lib/draft.functions";
import { draftPool, secondsLeft, type DraftPlayer, type Preference } from "@/lib/draft";
import { POSITION_LABEL, POSITIONS, buildLineup, type Signup } from "@/lib/lineup";
import { getDeviceToken } from "@/lib/device";
import { useDevice } from "@/hooks/use-device";
import { useNow } from "@/hooks/use-now";
import { PlayerAvatar } from "./PlayerAvatar";
import { PitchView } from "./PitchView";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
const PREF_LABEL = { ...POSITION_LABEL, ANY: "Fark etmez" };

export function DraftRoom({ matchId, token }: { matchId: string; token: string }) {
  const { data: state } = useSuspenseQuery(draftQuery(matchId));
  const qc = useQueryClient();
  const { mine } = useDevice();
  useDraftClock(matchId, state, token);
  const identify = useServerFn(draftIdentity);
  const prefer = useServerFn(preferDraft);
  const pick = useServerFn(pickDraft);
  const { data: team, isPending: identifying, isError: identityError } = useQuery({ queryKey: ["draft-identity", matchId, token], queryFn: () => identify({ data: { matchId, token } }), enabled: !!token, retry: false, staleTime: 0, refetchInterval: 5000 });
  const now = useNow(200);
  const [playerId, setPlayerId] = useState("");
  const [preference, setPreference] = useState<Preference>("ANY");
  const [busy, setBusy] = useState(false);
  const [candidate, setCandidate] = useState<{ player: DraftPlayer; revision: number } | null>(null);
  const [saved, setSaved] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const previous = useRef<Map<string, DOMRect>>(new Map());
  // Animate real cards between their last pool position and their team placement.
  useEffect(() => {
    const elements = root.current?.querySelectorAll<HTMLElement>("[data-draft-player]");
    const next = new Map<string, DOMRect>();
    elements?.forEach(el => {
      const id = el.dataset["draftPlayer"];
      if (!id) return;
      const rect = el.getBoundingClientRect();
      next.set(id, rect);
      const old = previous.current.get(id);
      if (old && !window.matchMedia("(prefers-reduced-motion: reduce)").matches && typeof el.animate === "function") {
        const dx = old.left - rect.left, dy = old.top - rect.top;
        if (Math.abs(dx) + Math.abs(dy) > 5) el.animate([{ transform: `translate(${dx}px, ${dy}px) scale(1.04)`, opacity: 0.6 }, { transform: "translate(0, 0) scale(1)", opacity: 1 }], { duration: 450, easing: "cubic-bezier(.2,.8,.2,1)" });
      }
    });
    previous.current = next;
  }, [state?.revision]);
  const captain = state?.players.find(p => p.captain && p.team === team);
  const ownPlayers = state?.players.filter(p => !p.captain && mine.includes(p.id)) ?? [];
  const preferredPlayer = captain ?? state?.players.find(p => p.id === playerId && !p.captain);
  const selection = captain?.id ?? playerId;
  const refresh = async () => { await qc.invalidateQueries({ queryKey: ["draft", matchId] }); };
  const submitPreference = async () => {
    if (!selection) return;
    setBusy(true);
    try {
      await prefer({ data: { matchId, playerId: selection, preference, token: captain ? token : getDeviceToken() } });
      setSaved(true); await refresh(); toast.success("Mevki tercihin kaydedildi");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Tercih kaydedilemedi"); await refresh(); } finally { setBusy(false); }
  };
  const confirmPick = async () => {
    if (!candidate || !token) return;
    setBusy(true);
    try {
      await pick({ data: { matchId, playerId: candidate.player.id, token, revision: candidate.revision } });
      await refresh();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Seçim kaydedilemedi"); await refresh(); } finally { setBusy(false); setCandidate(null); }
  };
  if (!state) return <section className="py-16 text-center"><Crown className="mx-auto mb-3 size-10 text-primary" /><h1 className="font-display text-3xl font-bold">Draft henüz hazırlanmadı</h1></section>;
  const currentPosition = POSITIONS[state.position_index] ?? "GK";
  const turnCaptain = state.players.find(p => p.captain && p.team === state.turn_team);
  const firstCaptain = state.players.find(p => p.captain && p.team === state.first_team);
  const myTurn = state.status === "drafting" && !!team && team === state.turn_team;
  const remaining = now === null ? null : secondsLeft(state.deadline, now);
  const pool = draftPool(state);
  const players: Signup[] = state.players.filter(p => p.team !== null && p.slot !== null).map(p => ({ id: p.id, player_id: p.player_id ?? null, avatar_url: p.avatar_url ?? null, match_id: matchId, player_name: p.name, team: p.team, slot: p.slot, position: state.slots[p.slot ?? 0] ?? null, is_substitute: false, created_at: "" }));
  const lineup = buildLineup(players, state.slots.length * 2, state.slots);
  return <div ref={root} className="space-y-6">
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div><div className="mb-1 flex items-center gap-2 text-xs font-bold uppercase text-primary"><Radio className="size-3" /> Canlı seçim</div><h1 className="font-display text-4xl font-bold uppercase">Kaptan Draftı</h1></div>
      <span className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm">{captain ? <Crown className="size-4 text-gold" /> : <Eye className="size-4" />}{captain ? `${captain.name} · ${team === "blue" ? "Mavi" : "Kırmızı"}` : token && identifying ? "Kaptan kontrol ediliyor…" : "İzleyici"}</span>
    </header>
    {token && ((!identifying && !team) || identityError) && <p role="alert" className="text-sm text-warning">Kaptan bağlantısı geçersiz veya yenilenmiş. Güncel bağlantıyı yöneticiden al.</p>}
    {state.status === "setup" && <div className="border-y border-border py-8 text-center"><Crown className="mx-auto mb-3 size-10 text-gold" /><h2 className="font-display text-2xl font-bold">Kaptanlar hazır</h2><p className="mt-2 text-muted-foreground">Yöneticinin seçimleri başlatması bekleniyor.</p></div>}
    {state.status === "cancelled" && <p role="status" className="border-y border-border py-8 text-center">Draft iptal edildi.</p>}
    {state.status === "preferences" && <section className="space-y-4 border-y border-border py-5">
      <div className="flex items-center justify-between gap-3"><h2 className="font-display text-2xl font-bold uppercase">Mevki tercihin</h2><span role="timer" className="font-digital text-xl text-primary">{remaining === null ? "—" : `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}`}</span></div>
      <div className="grid gap-3 sm:grid-cols-2">
        {captain ? <div className="flex items-center gap-2 text-sm"><Crown className="size-4 text-gold" /> {captain.name}</div> : <Select value={playerId} onValueChange={v => { setPlayerId(v); setSaved(false); setPreference(state.players.find(p => p.id === v)?.preference ?? "ANY"); }} disabled={busy}><SelectTrigger aria-label="Adını seç"><SelectValue placeholder="Adını seç" /></SelectTrigger><SelectContent>{ownPlayers.map(p => <SelectItem key={p.id} value={p.id}><span className="flex items-center gap-2"><PlayerAvatar name={p.name} playerId={p.player_id} url={p.avatar_url} className="size-6 text-xs" />{p.name}</span></SelectItem>)}</SelectContent></Select>}
        <Select value={preference} onValueChange={v => { if (v === "ANY" || POSITIONS.some(p => p === v)) { setPreference(v as Preference); setSaved(false); } }} disabled={busy}><SelectTrigger aria-label="Mevki tercihi"><SelectValue /></SelectTrigger><SelectContent>{([...POSITIONS.filter(p => state.slots.includes(p)), "ANY"] as Preference[]).map(p => <SelectItem key={p} value={p}>{PREF_LABEL[p]}</SelectItem>)}</SelectContent></Select>
      </div>
      {!captain && ownPlayers.length === 0 && <p role="alert" className="text-sm text-warning">Tercih vermek için bu maça bu cihazdan katılmış olmalısın.</p>}
      <div className="flex flex-wrap items-center justify-between gap-3"><span className="text-sm text-muted-foreground">{preferredPlayer ? `Kayıtlı tercih: ${PREF_LABEL[preferredPlayer.preference]}` : `${state.preference_seconds / 60} dakikalık tercih süresi`}</span><Button variant="hero" disabled={busy || !selection || remaining === 0} onClick={() => void submitPreference()}>{busy ? <Loader2 className="animate-spin" /> : saved ? <Check /> : null} Tercihimi kaydet</Button></div>
    </section>}
    {state.status === "coin" && <section className="py-6 text-center" aria-live="polite"><div className="draft-coin mx-auto mb-4 grid size-24 place-items-center rounded-full border-4 border-gold bg-gold/15 text-gold"><Crown className="size-10" /></div><h2 className="font-display text-3xl font-bold">Yazı mı, tura mı?</h2><p className="mt-2 text-muted-foreground">İlk seçim belirleniyor…</p></section>}
    {state.status === "drafting" && <>
      <section key={`${state.turn_team}-${state.position_index}-${state.deadline}`} className={cn("draft-turn flex items-center justify-between gap-3 rounded-lg border p-4", myTurn ? "border-primary bg-primary/10" : "border-border bg-muted/40")} aria-live="polite">
        <div className="min-w-0"><p className="text-xs text-muted-foreground">{POSITION_LABEL[currentPosition]} seçimi · İlk seçim: {firstCaptain?.name}</p><h2 className="mt-1 break-words font-display text-2xl font-bold">{myTurn ? `Sıra sende, ${captain?.name}: ${POSITION_LABEL[currentPosition].toLocaleLowerCase("tr-TR")} seç` : `${turnCaptain?.name ?? "Kaptan"} seçiyor…`}</h2></div>
        <div className="relative grid size-16 shrink-0 place-items-center" role="timer" aria-label={`${remaining ?? 30} saniye`}><svg viewBox="0 0 64 64" className="absolute inset-0 size-16 -rotate-90" aria-hidden="true"><circle cx="32" cy="32" r="28" fill="none" stroke="currentColor" strokeWidth="4" className="text-border" /><circle cx="32" cy="32" r="28" fill="none" stroke="currentColor" strokeWidth="4" strokeDasharray="176" strokeDashoffset={176 * (1 - Math.min(30, remaining ?? 30) / 30)} className="text-primary" /></svg><span className="font-digital text-xl">{remaining ?? "—"}</span></div>
      </section>
      {candidate && candidate.revision !== state.revision && <p role="status" className="text-sm text-warning">Sıra güncellendi; yeni seçim yap.</p>}
    </>}
    {state.status === "completed" && <section className="draft-celebration relative overflow-hidden border-y border-primary/30 py-8 text-center"><div aria-hidden="true" className="draft-confetti">{Array.from({ length: 16 }, (_, i) => <i key={i} />)}</div><Trophy className="relative mx-auto mb-3 size-12 text-gold" /><h2 className="relative font-display text-4xl font-bold uppercase text-primary">Takımlar hazır</h2><p className="relative mt-2 text-muted-foreground">Maç kadrosu kaydedildi.</p></section>}
    {!["completed", "cancelled"].includes(state.status) && <section className="space-y-3"><div className="flex items-center justify-between"><h2 className="font-display text-xl font-bold uppercase">Oyuncu havuzu</h2><span className="text-sm text-muted-foreground">{pool.length} oyuncu</span></div><div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {pool.map(p => <Button key={p.id} data-draft-player={p.id} variant="outline" disabled={!myTurn || busy || remaining === 0} onClick={() => setCandidate({ player: p, revision: state.revision })} className={cn("h-auto min-h-24 min-w-0 flex-col items-start gap-2 whitespace-normal rounded-lg p-3 text-left disabled:opacity-100", state.status === "drafting" && p.preference === currentPosition ? "border-primary/50 bg-primary/10" : state.status === "drafting" && p.preference !== "ANY" ? "opacity-50 disabled:opacity-50" : "") }><span className="flex w-full min-w-0 items-center gap-2"><PlayerAvatar name={p.name} playerId={p.player_id} url={p.avatar_url} className="size-8" /><span className="break-words font-semibold">{p.name}</span></span><span className={cn("text-xs", p.preference === currentPosition ? "text-primary" : "text-muted-foreground")}>{PREF_LABEL[p.preference]}</span></Button>)}
    </div></section>}
    <section className="space-y-3"><h2 className="font-display text-xl font-bold uppercase">Takımlar</h2><div className="grid gap-4 sm:grid-cols-2">{(["blue", "red"] as const).map(t => <div key={t} className="space-y-2"><h3 className={cn("flex items-center gap-2 font-bold", t === "blue" ? "text-team-blue" : "text-team-red")}><Crown className="size-4" /> {t === "blue" ? "Mavi" : "Kırmızı"} · {state.players.find(p => p.captain && p.team === t)?.name}</h3>{state.slots.map((pos, index) => { const p = state.players.find(p => p.team === t && p.slot === index); return <div key={index} {...(p ? { "data-draft-player": p.id } : {})} className="flex min-h-11 min-w-0 items-center justify-between gap-2 border-b border-border py-2 text-sm"><span className="shrink-0 text-muted-foreground">{POSITION_LABEL[pos]}</span><span className="flex min-w-0 items-center gap-2 text-right">{p && <PlayerAvatar name={p.name} playerId={p.player_id} url={p.avatar_url} className="size-7 text-xs" />}<span className="break-words">{p ? `${p.name}${p.captain ? " ♛" : ""}` : "—"}</span></span></div>; })}</div>)}</div><PitchView lineup={lineup} mine={new Set()} onJoin={() => {}} canJoin={false} /></section>
    {state.status === "completed" && pool.length > 0 && <section><h3 className="mb-2 font-display text-xl font-bold">Yedekler</h3><div className="flex flex-wrap gap-3">{pool.map(p => <span key={p.id} className="flex items-center gap-2 text-sm"><PlayerAvatar name={p.name} playerId={p.player_id} url={p.avatar_url} className="size-7 text-xs" />{p.name}</span>)}</div></section>}
    <AlertDialog open={!!candidate} onOpenChange={open => { if (!open && !busy) setCandidate(null); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{candidate?.player.name} seçilsin mi?</AlertDialogTitle><AlertDialogDescription>{team === "blue" ? "Mavi" : "Kırmızı"} takımına {POSITION_LABEL[currentPosition].toLocaleLowerCase("tr-TR")} olarak eklenecek.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={busy}>Vazgeç</AlertDialogCancel><AlertDialogAction disabled={busy || !myTurn || candidate?.revision !== state.revision || remaining === 0} onClick={e => { e.preventDefault(); void confirmPick(); }}>{busy && <Loader2 className="animate-spin" />} Seçimi onayla</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </div>;
}
