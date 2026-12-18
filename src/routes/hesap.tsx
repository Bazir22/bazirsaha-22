import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { LogIn, LogOut, Sparkles, UserPlus, UserRound } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/hooks/use-account";
import { LoginForm, RegisterForm } from "@/components/halisaha/LoginDialog";
import { AccountPhotoButton } from "@/components/halisaha/AccountPhotoButton";
import { AchievementsGrid } from "@/components/halisaha/AchievementsGrid";
import { PlayerAvatar } from "@/components/halisaha/PlayerAvatar";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/hesap")({
  head: () => ({ meta: [{ title: "Hesabım — BAZIRSAHA" }, { name: "robots", content: "noindex" }] }),
  component: AccountPage,
});

function AccountPage() {
  const { account, loading } = useAccount();
  const [mode, setMode] = useState<"login" | "register">("login");
  return <main className="mx-auto max-w-md px-4 pb-24 pt-10">
    <section className="rounded-2xl border border-border bg-card p-6 shadow-xl">
      <div className="mb-6 flex items-center gap-3"><span className="grid size-12 place-items-center rounded-xl bg-primary/10 text-primary"><UserRound /></span><div><p className="text-xs font-bold uppercase tracking-widest text-primary">BAZIRSAHA</p><h1 className="font-display text-3xl font-extrabold">Hesabım</h1></div></div>
      {loading ? null : account ? <div className="space-y-4">
        <div className="flex items-center gap-4">
          <PlayerAvatar name={account.name} playerId={account.id} url={account.avatarUrl} className="size-16 text-2xl" />
          <div className="min-w-0"><h2 className="break-words font-display text-2xl font-bold">{account.name}</h2><p className="text-sm text-muted-foreground">Giriş yapıldı. Bu hesap oyuncu profiline bağlı.</p></div>
        </div>
        <AccountPhotoButton />
        <Button asChild variant="hero" className="w-full"><Link to="/wrapped/$playerId" params={{ playerId: account.id }}><Sparkles /> Wrapped'ımı gör</Link></Button>
        <Button variant="outline" className="w-full" onClick={async () => { const { error } = await supabase.auth.signOut(); if (error) toast.error("Çıkış yapılamadı."); else toast.success("Çıkış yapıldı."); }}><LogOut /> Çıkış yap</Button>
        <AchievementsGrid playerId={account.id} name={account.name} own />
      </div> : <>
        <div className="mb-5 grid grid-cols-2 gap-2">
          <Button type="button" variant={mode === "login" ? "hero" : "secondary"} onClick={() => setMode("login")}><LogIn /> Giriş yap</Button>
          <Button type="button" variant={mode === "register" ? "hero" : "secondary"} onClick={() => setMode("register")}><UserPlus /> Hesap aç</Button>
        </div>
        <p className="mb-4 text-sm text-muted-foreground">{mode === "login" ? "Giriş yapınca fotoğrafını değiştirebilir ve Wrapped'ına her cihazdan ulaşabilirsin." : "Adını seç, kendi şifreni belirle. Hesabın oyuncu profiline bağlanır."}</p>
        {mode === "login" ? <LoginForm /> : <RegisterForm onDone={() => setMode("login")} />}
      </>}
      <p className="mt-5 text-center text-xs text-muted-foreground">Misafir olarak devam etmek için <Link to="/" className="font-semibold text-primary underline">maçlara dön</Link>. Hesap açmak zorunlu değildir.</p>
    </section>
  </main>;
}
