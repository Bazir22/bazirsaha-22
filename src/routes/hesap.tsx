import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { LogIn, LogOut, UserPlus, UserRound } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { createUsernameAccount } from "@/lib/accounts.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/hesap")({
  head: () => ({ meta: [{ title: "Hesabım — BAZIRSAHA" }, { name: "robots", content: "noindex" }] }),
  component: AccountPage,
});

function AccountPage() {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [session, setSession] = useState<any>(null);
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [newDisplayName, setNewDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const createAccount = useServerFn(createUsernameAccount);

  useEffect(() => {
    let alive = true;
    supabase.auth.getSession().then(({ data }) => { if (alive) setSession(data.session); });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => { alive = false; data.subscription.unsubscribe(); };
  }, []);

  const run = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      const normalized = username.trim().toLowerCase();
      if (mode === "register") {
        const created = await createAccount({ data: { username: normalized, displayName, password } });
        const { error } = await supabase.auth.signInWithPassword({ email: created.email, password });
        if (error) throw error;
        toast.success("Hesabın oluşturuldu!");
      } else {
        const email = `${normalized}@accounts.bazirsaha.invalid`;
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw new Error("Giriş adı veya şifre hatalı.");
        toast.success("Giriş yapıldı.");
      }
    } catch (error) { toast.error(error instanceof Error ? error.message : "İşlem tamamlanamadı."); }
    finally { setBusy(false); }
  };

  const signOut = async () => { const { error } = await supabase.auth.signOut(); if (error) toast.error(error.message); else toast.success("Çıkış yapıldı."); };

  return <main className="mx-auto max-w-md px-4 pb-24 pt-10">
    <section className="rounded-2xl border border-border bg-card p-6 shadow-xl">
      <div className="mb-6 flex items-center gap-3"><span className="grid size-12 place-items-center rounded-xl bg-primary/10 text-primary"><UserRound /></span><div><p className="text-xs font-bold uppercase tracking-widest text-primary">BAZIRSAHA</p><h1 className="font-display text-3xl font-extrabold">Hesabım</h1></div></div>
      {session ? <div className="space-y-4"><p className="text-sm text-muted-foreground">Giriş adı: <strong className="text-foreground">{session.user.user_metadata?.username}</strong></p><p className="text-sm text-muted-foreground">Görünen ad: <strong className="text-foreground">{session.user.user_metadata?.display_name}</strong></p><form className="space-y-2" onSubmit={async (e) => { e.preventDefault(); const name = newDisplayName.trim(); if (name.length < 2 || name.length > 32) { toast.error("Görünen ad 2-32 karakter olmalı."); return; } const { error } = await supabase.auth.updateUser({ data: { display_name: name } }); if (error) toast.error(error.message); else { setNewDisplayName(""); toast.success("Görünen ad güncellendi."); } }}><label className="text-sm font-medium">Görünen kullanıcı adını değiştir</label><Input minLength={2} maxLength={32} value={newDisplayName} onChange={e => setNewDisplayName(e.target.value)} placeholder="Yeni görünen ad" /><Button type="submit" variant="secondary" className="w-full">Adı güncelle</Button></form><Button className="w-full" variant="destructive" onClick={signOut}><LogOut /> Çıkış yap</Button></div> : <>
        <div className="mb-5 grid grid-cols-2 gap-2"><Button type="button" variant={mode === "login" ? "hero" : "secondary"} onClick={() => setMode("login")}><LogIn /> Giriş yap</Button><Button type="button" variant={mode === "register" ? "hero" : "secondary"} onClick={() => setMode("register")}><UserPlus /> Kayıt ol</Button></div>
        <form className="space-y-4" onSubmit={run}>
          <div className="space-y-2"><Label>Giriş adı</Label><Input required minLength={3} maxLength={24} autoComplete="username" value={username} onChange={e => setUsername(e.target.value)} placeholder="Örn. berat22" /></div>
          {mode === "register" && <div className="space-y-2"><Label>Herkese görünen kullanıcı adı</Label><Input required minLength={2} maxLength={32} value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder="Örn. Berat Azır" /></div>}
          <div className="space-y-2"><Label>Şifre</Label><Input required minLength={6} maxLength={72} type="password" autoComplete={mode === "register" ? "new-password" : "current-password"} value={password} onChange={e => setPassword(e.target.value)} placeholder="En az 6 karakter" /></div>
          <Button className="w-full" variant="hero" disabled={busy}>{busy ? "İşleniyor..." : mode === "register" ? "Hesap oluştur" : "Giriş yap"}</Button>
        </form>
      </>}
      <p className="mt-5 text-center text-xs text-muted-foreground">Misafir olarak devam etmek için <Link to="/" className="font-semibold text-primary underline">maçlara dön</Link>. Hesap açmak zorunlu değildir.</p>
    </section>
  </main>;
}
