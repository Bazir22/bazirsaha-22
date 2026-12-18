import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, KeyRound, Loader2, Shuffle, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { playersQuery } from "@/lib/queries";
import { adminApproveAccount, adminListAccounts, adminRemoveAccount, adminSetPlayerPassword } from "@/lib/accounts.functions";
import { useAdmin } from "../AdminGate";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

function randomPassword() {
  const bytes = crypto.getRandomValues(new Uint32Array(1));
  return String(100000 + ((bytes[0] ?? 0) % 900000)); // 6 digits
}

export function AccountsPanel() {
  const { pin, handleError } = useAdmin();
  const qc = useQueryClient();
  const list = useServerFn(adminListAccounts);
  const setPassword = useServerFn(adminSetPlayerPassword);
  const removeAccount = useServerFn(adminRemoveAccount);
  const approveAccount = useServerFn(adminApproveAccount);
  const players = useQuery(playersQuery());
  const accounts = useQuery({ queryKey: ["admin-accounts"], queryFn: () => list({ data: { pin } }), retry: false });
  const [filter, setFilter] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [issued, setIssued] = useState<{ name: string; password: string } | null>(null);

  const withAccount = new Map((accounts.data ?? []).map((a) => [a.playerId, a]));
  const pendingCount = (accounts.data ?? []).filter((a) => a.pending).length;
  const rows = (players.data ?? [])
    .filter((p) => p.player_id && p.name.toLocaleLowerCase("tr-TR").includes(filter.trim().toLocaleLowerCase("tr-TR")))
    .sort((a, b) => Number(withAccount.get(b.player_id!)?.pending ?? false) - Number(withAccount.get(a.player_id!)?.pending ?? false));

  async function approve(playerId: string) {
    if (busy) return;
    setBusy(true);
    try {
      await approveAccount({ data: { pin, playerId } });
      await qc.invalidateQueries({ queryKey: ["admin-accounts"] });
      toast.success("Hesap onaylandı");
    } catch (error) { handleError(error); } finally { setBusy(false); }
  }

  async function save(playerId: string, name: string) {
    if (busy || value.length < 3) return;
    setBusy(true);
    try {
      await setPassword({ data: { pin, playerId, password: value } });
      await qc.invalidateQueries({ queryKey: ["admin-accounts"] });
      await qc.invalidateQueries({ queryKey: ["account-players"] });
      setIssued({ name, password: value });
      setEditing(null);
      setValue("");
      toast.success("Şifre kaydedildi");
    } catch (error) { handleError(error); } finally { setBusy(false); }
  }

  async function remove(playerId: string) {
    if (busy) return;
    setBusy(true);
    try {
      await removeAccount({ data: { pin, playerId } });
      await qc.invalidateQueries({ queryKey: ["admin-accounts"] });
      await qc.invalidateQueries({ queryKey: ["account-players"] });
      toast.success("Hesap silindi");
    } catch (error) { handleError(error); } finally { setBusy(false); }
  }

  return <section className="space-y-4">
    <p className="text-sm text-muted-foreground">Oyuncular kendi hesabını kendisi açabilir (Hesap sayfası). Telefonu o oyuncunun doğrulanmış cihazıysa hesap hemen açılır, değilse burada "Onay bekliyor" olarak görünür. İstersen sen de şifre verip hesap açabilir ya da şifreyi değiştirebilirsin; en az 3 karakter yeter (123456 bile olur). Giriş yapmayanlar misafir olarak devam eder. Eski şifre görüntülenemez, sadece yenisini belirleyebilirsin.</p>
    {issued && <div className="rounded-xl border border-primary/40 bg-primary/10 p-3 text-sm" role="status">
      <strong>{issued.name}</strong> için yeni şifre: <span className="font-digital text-base font-bold">{issued.password}</span>
      <span className="block text-xs text-muted-foreground">Bu ekranı kapatınca tekrar göremezsin, oyuncuya şimdi ilet.</span>
    </div>}
    {pendingCount > 0 && <p className="rounded-xl border border-warning/40 bg-warning/10 p-3 text-sm font-semibold" role="status">{pendingCount} hesap onayını bekliyor.</p>}
    <Input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Oyuncu ara" aria-label="Oyuncu ara" />
    {players.isPending || accounts.isPending ? <div className="flex items-center gap-2 text-sm text-muted-foreground" role="status"><Loader2 className="size-4 motion-safe:animate-spin" /> Yükleniyor</div>
      : accounts.isError ? <p className="text-sm text-destructive">Hesaplar yüklenemedi. Yönetici şifresini kontrol edip tekrar dene.</p>
      : <ul className="space-y-2">
        {rows.map((p) => {
          const id = p.player_id!;
          const acc = withAccount.get(id);
          return <li key={id} className="rounded-xl border border-border bg-card p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0"><p className="truncate font-semibold">{p.name}</p>
                <p className="text-xs text-muted-foreground">{acc ? (acc.pending ? "Onay bekliyor" : acc.banned ? "Hesap var · engelli" : "Hesap var") : "Misafir (hesap yok)"}</p></div>
              <div className="flex shrink-0 gap-2">
                {acc?.pending && <Button size="sm" variant="hero" disabled={busy} onClick={() => void approve(id)}><Check />Onayla</Button>}
                <Button size="sm" variant="glass" onClick={() => { setEditing(editing === id ? null : id); setValue(""); }}><KeyRound />{acc ? "Şifre değiştir" : "Hesap aç"}</Button>
                {acc && <Button size="sm" variant="outline" aria-label={`${p.name} hesabını sil`} disabled={busy} onClick={() => { if (window.confirm(`${p.name} hesabı silinsin mi? Oyuncu kaydı ve puanları silinmez.`)) void remove(id); }}><Trash2 /></Button>}
              </div>
            </div>
            {editing === id && <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); void save(id, p.name); }}>
              <Input className="min-w-0 flex-1" value={value} onChange={(e) => setValue(e.target.value)} placeholder="Yeni şifre (en az 3 karakter)" maxLength={64} autoComplete="off" aria-label={`${p.name} yeni şifre`} />
              <Button type="button" variant="outline" aria-label="Rastgele şifre üret" onClick={() => setValue(randomPassword())}><Shuffle /></Button>
              <Button type="submit" variant="hero" disabled={busy || value.length < 3}>{busy ? <Loader2 className="animate-spin" /> : null}Kaydet</Button>
            </form>}
          </li>;
        })}
        {rows.length === 0 && <li className="text-sm text-muted-foreground">Oyuncu bulunamadı.</li>}
      </ul>}
  </section>;
}
