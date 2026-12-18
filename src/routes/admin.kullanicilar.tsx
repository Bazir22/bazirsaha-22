import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { KeyRound, RefreshCw, ShieldBan, ShieldCheck, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { useAdmin } from "@/components/halisaha/AdminGate";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AdminGate } from "@/components/halisaha/AdminGate";
import { adminDeleteAccount, adminSetAccountBan, adminSetAccountPassword, listAccountUsers } from "@/lib/accounts.functions";

type AccountUser = { id: string; username: string; displayName: string; createdAt: string; bannedUntil: string | null };
export const Route = createFileRoute("/admin/kullanicilar")({
  head: () => ({ meta: [{ title: "Kullanıcı Yönetimi — BAZIRSAHA" }, { name: "robots", content: "noindex" }] }),
  component: () => <AdminGate><UsersPanel /></AdminGate>,
});

function UsersPanel() {
  const { pin, handleError } = useAdmin();
  const [users, setUsers] = useState<AccountUser[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [passwords, setPasswords] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const list = useServerFn(listAccountUsers);
  const setPassword = useServerFn(adminSetAccountPassword);
  const setBan = useServerFn(adminSetAccountBan);
  const remove = useServerFn(adminDeleteAccount);

  const refresh = async () => {
    if (!pin) return;
    try { setUsers(await list({ data: { pin } }) as AccountUser[]); setLoaded(true); }
    catch (error) { handleError(error); }
  };
  const changePassword = async (id: string) => {
    if (!pin || !passwords[id] || passwords[id].length < 8) { toast.error("Yeni şifre en az 8 karakter olmalı."); return; }
    setBusy(id);
    try { await setPassword({ data: { pin, userId: id, password: passwords[id] } }); setPasswords(p => ({ ...p, [id]: "" })); toast.success("Kullanıcı şifresi değiştirildi."); }
    catch (error) { handleError(error); }
    finally { setBusy(null); }
  };
  const toggleBan = async (user: AccountUser) => {
    if (!pin) return;
    setBusy(user.id);
    try { await setBan({ data: { pin, userId: user.id, banned: !user.bannedUntil } }); toast.success(user.bannedUntil ? "Hesap yeniden etkinleştirildi." : "Hesap engellendi."); await refresh(); }
    catch (error) { handleError(error); }
    finally { setBusy(null); }
  };
  const deleteUser = async (user: AccountUser) => {
    if (!pin || !window.confirm(`${user.displayName || user.username} hesabı kalıcı olarak silinsin mi?`)) return;
    setBusy(user.id);
    try { await remove({ data: { pin, userId: user.id } }); toast.success("Hesap silindi."); await refresh(); }
    catch (error) { handleError(error); }
    finally { setBusy(null); }
  };

  return <main className="mx-auto max-w-5xl space-y-6 px-4 pb-20 pt-8">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-widest text-primary">Yönetici</p><h1 className="font-display text-4xl font-extrabold">Kullanıcılar</h1><p className="mt-1 text-sm text-muted-foreground">Şifreler güvenlik nedeniyle görüntülenmez; admin yeni şifre belirleyebilir.</p></div><Button variant="hero" onClick={refresh}><RefreshCw /> Kullanıcıları getir</Button></div>
    {!loaded ? <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground"><Users className="mx-auto mb-3 size-8" />Kullanıcı listesini görmek için butona bas.</div> : <div className="space-y-3">{users.map(user => <article key={user.id} className="rounded-xl border border-border bg-card p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-bold">{user.displayName || user.username}</h2><p className="text-sm text-muted-foreground">@{user.username} · {new Date(user.createdAt).toLocaleDateString("tr-TR")}</p><p className="mt-1 text-xs">{user.bannedUntil ? <span className="text-destructive">Engelli</span> : <span className="text-primary">Aktif</span>}</p></div><div className="flex gap-2"><Button size="sm" variant="secondary" disabled={busy === user.id} onClick={() => toggleBan(user)}>{user.bannedUntil ? <ShieldCheck /> : <ShieldBan />}{user.bannedUntil ? "Engeli kaldır" : "Engelle"}</Button><Button size="sm" variant="destructive" disabled={busy === user.id} onClick={() => deleteUser(user)}><Trash2 /> Sil</Button></div></div><div className="mt-4 flex flex-col gap-2 sm:flex-row"><Input type="password" minLength={8} placeholder="Yeni şifre (en az 8 karakter)" value={passwords[user.id] ?? ""} onChange={e => setPasswords(p => ({ ...p, [user.id]: e.target.value }))} /><Button variant="hero" disabled={busy === user.id} onClick={() => changePassword(user.id)}><KeyRound /> Şifreyi değiştir</Button></div></article>)}{users.length === 0 && <p className="text-sm text-muted-foreground">Henüz kayıtlı kullanıcı yok.</p>}</div>}
  </main>;
}
