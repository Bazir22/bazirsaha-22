import { useState, type ReactNode } from "react";
import { DndContext, DragOverlay, KeyboardSensor, MouseSensor, TouchSensor, pointerWithin, rectIntersection, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { Armchair, GripVertical, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { adminBenchAll, adminPlaceSignup, adminRemoveSignup } from "@/lib/admin.functions";
import { benchAll, planRosterMove, type RosterTarget } from "@/lib/manual-roster";
import { formationLines, type Position, type Signup } from "@/lib/lineup";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

function DropZone({ id, target, children }: { id: string; target: RosterTarget; children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id, data: { target } });
  return <div ref={setNodeRef} data-roster-drop={id} className={cn("min-w-0 rounded-lg border border-border transition-colors", isOver && "border-primary bg-primary/15 ring-2 ring-primary")}>{children}</div>;
}

function Player({ row, disabled, highlight, onProfile, onRemove }: { row: Signup; disabled: boolean; highlight: boolean; onProfile: (row: Signup) => void; onRemove: (row: Signup) => void }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } = useDraggable({ id: row.id, disabled });
  return <div ref={setNodeRef} data-roster-player={row.id} className={cn("flex min-h-14 min-w-0 items-center gap-1 rounded-lg px-1 py-2", isDragging && "opacity-30", highlight && "bg-primary/15 ring-2 ring-primary")}>
    <Button ref={setActivatorNodeRef} variant="ghost" size="icon" className="size-8 shrink-0 touch-none cursor-grab active:cursor-grabbing" disabled={disabled} {...attributes} {...listeners} aria-label={`${row.player_name} sürükle`} title="Oyuncuyu sürükle"><GripVertical className="size-4" /></Button>
    <Button variant="ghost" className="h-auto min-w-0 flex-1 justify-start gap-2 px-0 py-1 text-left" disabled={disabled} onClick={() => onProfile(row)} aria-label={`${row.player_name} profilini düzenle`}>
      <span className="grid size-7 shrink-0 place-items-center overflow-hidden rounded-full bg-secondary text-xs font-bold">{row.avatar_url ? <img src={row.avatar_url} alt="" className="size-full object-cover" /> : initials(row.player_name)}</span>
      <span className="min-w-0 whitespace-normal break-words text-xs font-semibold">{row.player_name}</span>
    </Button>
    <Button variant="ghost" size="icon" className="size-7 shrink-0 text-muted-foreground" disabled={disabled} onClick={() => onRemove(row)} aria-label={`${row.player_name} listeden çıkar`} title="Listeden çıkar"><Trash2 className="size-3.5" /></Button>
  </div>;
}

export function ManualRosterEditor({ signups, matchId, capacity, customFormation, pin, onProfile, onError }: { signups: Signup[]; matchId: string; capacity: number; customFormation?: Position[] | null; pin: string; onProfile: (row: Signup) => void; onError: (error: unknown) => void }) {
  const place = useServerFn(adminPlaceSignup);
  const all = useServerFn(adminBenchAll);
  const remove = useServerFn(adminRemoveSignup);
  const qc = useQueryClient();
  const [draft, setDraft] = useState<Signup[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [removeRow, setRemoveRow] = useState<Signup | null>(null);
  const rows = draft ?? signups;
  const active = rows.find((row) => row.id === activeId);
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }), useSensor(KeyboardSensor));
  const refresh = async () => {
    await Promise.all([qc.invalidateQueries({ queryKey: ["match", matchId] }), qc.invalidateQueries({ queryKey: ["matches"] })]);
  };
  const save = async (next: Signup[], action: () => Promise<unknown>) => {
    if (busy) return;
    setDraft(next);
    setBusy(true);
    try { await action(); await refresh(); }
    catch (error) { setDraft(null); onError(error); await refresh(); }
    finally { setDraft(null); setBusy(false); }
  };
  const endDrag = (event: DragEndEvent) => {
    setActiveId(null); setOverId(null);
    const target = event.over?.data.current?.["target"] as RosterTarget | undefined;
    if (!target || busy) return;
    try {
      const id = String(event.active.id);
      const plan = planRosterMove(rows, id, target, capacity, customFormation);
      if (plan.rows === rows) return;
      void save(plan.rows, () => place({ data: { pin, matchId, signupId: id, target, expected: plan.expected } }));
    } catch (error) { onError(error); }
  };
  const player = (row: Signup, dropId: string) => <Player row={row} disabled={busy} highlight={dropId !== "bench" && activeId !== null && activeId !== row.id && overId === dropId} onProfile={onProfile} onRemove={setRemoveRow} />;

  return <section className="space-y-3" aria-label="Elle kadro düzenleme" aria-busy={busy}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="font-display text-lg font-bold uppercase">Maç Kadrosu</h2>
      <div className="flex items-center gap-2">
        {busy && <span role="status" className="flex items-center gap-1 text-xs text-muted-foreground"><Loader2 className="size-3 animate-spin" /> Kaydediliyor</span>}
        <AlertDialog><AlertDialogTrigger asChild><Button variant="secondary" size="sm" disabled={busy || !rows.some((row) => !row.is_substitute)}><Armchair /> Herkesi yedeğe al</Button></AlertDialogTrigger>
          <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Herkes yedeğe alınsın mı?</AlertDialogTitle><AlertDialogDescription>Tüm oyuncular yedeklere geçecek. Kadroya otomatik geri dönmeyecekler.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Vazgeç</AlertDialogCancel><AlertDialogAction onClick={() => void save(benchAll(rows), () => all({ data: { pin, matchId } }))}>Yedeğe al</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
    <DndContext sensors={sensors} collisionDetection={(args) => { const hits = pointerWithin(args); return hits.length ? hits : rectIntersection(args); }} onDragStart={(event) => setActiveId(String(event.active.id))} onDragOver={(event) => setOverId(event.over ? String(event.over.id) : null)} onDragEnd={endDrag} onDragCancel={() => { setActiveId(null); setOverId(null); }}>
      <div className="grid items-start gap-3 md:grid-cols-[2fr_1fr]">
        <div className="grid min-w-0 grid-cols-2 gap-3">
          {(["blue", "red"] as const).map((team) => <section key={team} className="min-w-0 space-y-2">
            <h3 className={cn("border-b-2 py-2 text-sm font-bold", team === "blue" ? "border-team-blue text-team-blue" : "border-team-red text-team-red")}>{team === "blue" ? "Takım A" : "Takım B"} <span className="text-xs text-muted-foreground">({rows.filter((row) => !row.is_substitute && row.team === team).length}/{Math.floor(capacity / 2)})</span></h3>
            {formationLines(Math.floor(capacity / 2), customFormation).flat().map((slot) => {
              const row = rows.find((item) => !item.is_substitute && item.team === team && item.slot === slot.index);
              const id = `${team}:${slot.index}`;
              return <DropZone key={id} id={id} target={{ team, slot: slot.index }}><div className="px-2 pt-1.5 text-[11px] font-semibold text-muted-foreground">{slot.label}</div>{row ? player(row, id) : <div className="grid min-h-14 place-items-center text-xl text-muted-foreground">+</div>}</DropZone>;
            })}
          </section>)}
        </div>
        <DropZone id="bench" target={{ team: "bench", slot: null }}>
          <h3 className="flex items-center gap-2 border-b border-border px-3 py-3 text-sm font-bold"><Armchair className="size-4 text-warning" /> Yedekler <span className="text-xs text-muted-foreground">({rows.filter((row) => row.is_substitute).length})</span></h3>
          <div className="min-h-32 space-y-1 p-1">{rows.filter((row) => row.is_substitute).map((row) => <div key={row.id}>{player(row, "bench")}</div>)}</div>
        </DropZone>
      </div>
      <DragOverlay dropAnimation={null}>{active && <div className="max-w-52 rounded-lg border border-primary bg-card p-3 text-sm font-bold shadow-card">{active.player_name}</div>}</DragOverlay>
    </DndContext>
    <AlertDialog open={!!removeRow} onOpenChange={(open) => { if (!open) setRemoveRow(null); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Oyuncu listeden çıkarılsın mı?</AlertDialogTitle><AlertDialogDescription>{removeRow?.player_name} bu maçın kadrosundan çıkarılacak.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Vazgeç</AlertDialogCancel><AlertDialogAction onClick={() => { if (!removeRow) return; const row = removeRow; void save(rows.filter((item) => item.id !== row.id), async () => { await remove({ data: { pin, signupId: row.id } }); toast.success("Oyuncu çıkarıldı"); }); }}>Çıkar</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </section>;
}