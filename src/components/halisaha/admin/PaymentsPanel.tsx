import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Loader2, Wallet } from "lucide-react";
import { adminGetFinance, adminSetFee, adminSetPaid } from "@/lib/admin.functions";
import type { Signup } from "@/lib/lineup";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const tl = (n: number) => `${n.toLocaleString("tr-TR")} ₺`;

/** Admin-only cash box: who paid, who still owes. Never shown on public pages. */
export function PaymentsPanel({
  pin,
  matchId,
  players,
  onError,
}: {
  pin: string;
  matchId: string;
  players: Signup[];
  onError: (e: unknown) => void;
}) {
  const qc = useQueryClient();
  const getFinance = useServerFn(adminGetFinance);
  const setPaidFn = useServerFn(adminSetPaid);
  const setFeeFn = useServerFn(adminSetFee);
  const key = ["admin-finance", matchId];
  const { data, isLoading } = useQuery({
    queryKey: key,
    queryFn: () => getFinance({ data: { pin, matchId } }),
    retry: false,
  });
  const [fee, setFee] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  useEffect(() => {
    if (data) setFee(data.fee ? String(data.fee) : "");
  }, [data?.fee]); // eslint-disable-line react-hooks/exhaustive-deps

  const paid = new Set(data?.paid ?? []);
  const paidCount = players.filter((p) => paid.has(p.id)).length;
  const feeNum = data?.fee ?? 0;

  const toggle = async (s: Signup) => {
    setBusyId(s.id);
    try {
      await setPaidFn({ data: { pin, signupId: s.id, paid: !paid.has(s.id) } });
      await qc.invalidateQueries({ queryKey: key });
    } catch (e) {
      onError(e);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="rounded-3xl border border-warning/30 bg-card p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold uppercase">
          <Wallet className="size-4 text-warning" /> Kasa / Ödemeler
        </h2>
        <span className="rounded-full bg-warning/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest text-warning">Sadece yönetici</span>
      </div>

      <form
        className="mb-3 flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await setFeeFn({ data: { pin, matchId, fee: Math.max(0, Math.round(Number(fee) || 0)) } });
            await qc.invalidateQueries({ queryKey: key });
          } catch (err) {
            onError(err);
          }
        }}
      >
        <Input
          value={fee}
          onChange={(e) => setFee(e.target.value.replace(/[^0-9]/g, ""))}
          inputMode="numeric"
          placeholder="Kişi başı ücret (₺)"
          className="h-10 rounded-2xl"
        />
        <Button type="submit" variant="secondary">Kaydet</Button>
      </form>

      <div className="mb-3 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-2xl bg-muted/50 p-2">
          <p className="text-[10px] font-bold uppercase text-muted-foreground">Ödeyen</p>
          <p className="font-digital text-lg font-black text-success tabular">{paidCount}/{players.length}</p>
        </div>
        <div className="rounded-2xl bg-muted/50 p-2">
          <p className="text-[10px] font-bold uppercase text-muted-foreground">Toplanan</p>
          <p className="font-digital text-lg font-black tabular">{tl(paidCount * feeNum)}</p>
        </div>
        <div className="rounded-2xl bg-muted/50 p-2">
          <p className="text-[10px] font-bold uppercase text-muted-foreground">Kalan</p>
          <p className="font-digital text-lg font-black text-destructive tabular">{tl((players.length - paidCount) * feeNum)}</p>
        </div>
      </div>

      {isLoading ? (
        <Loader2 className="mx-auto size-5 animate-spin text-muted-foreground" />
      ) : (
        <ul className="grid gap-1.5 sm:grid-cols-2">
          {players.map((s) => {
            const ok = paid.has(s.id);
            return (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => toggle(s)}
                  disabled={busyId === s.id}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-2xl border px-3 py-2 text-left text-sm font-semibold transition-colors",
                    ok ? "border-success/40 bg-success/10" : "border-border bg-muted/40",
                  )}
                >
                  <span
                    className={cn(
                      "grid size-5 place-items-center rounded-md border",
                      ok ? "border-success bg-success text-primary-foreground" : "border-muted-foreground",
                    )}
                  >
                    {ok && <Check className="size-3.5" strokeWidth={3} />}
                  </span>
                  <span className="flex-1 truncate">{s.player_name}</span>
                  <span className={cn("text-xs font-bold", ok ? "text-success" : "text-destructive")}>
                    {busyId === s.id ? <Loader2 className="size-3.5 animate-spin" /> : ok ? "Ödendi" : "Ödemedi"}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
