import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, LogIn, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { playersQuery } from "@/lib/queries";
import { accountLogin, accountRegister, listAccountPlayers } from "@/lib/accounts.functions";
import { getDeviceToken, setLastName } from "@/lib/device";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export function LoginForm({ onDone }: { onDone?: () => void }) {
  const players = useQuery(playersQuery());
  const accounts = useQuery({ queryKey: ["account-players"], queryFn: () => listAccountPlayers(), staleTime: 30_000 });
  const [playerId, setPlayerId] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const options = (players.data ?? []).filter((p) => p.player_id && accounts.data?.includes(p.player_id));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy || !playerId || !password) return;
    setBusy(true);
    try {
      const result = await accountLogin({ data: { playerId, password, deviceToken: getDeviceToken() } });
      const { error } = await supabase.auth.setSession(result.session);
      if (error) throw new Error("Oturum açılamadı.");
      setLastName(result.player.name); // join and rating forms are pre-filled with your name
      toast.success(`Hoş geldin ${result.player.name}`);
      setPassword("");
      onDone?.();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Giriş yapılamadı.");
    } finally {
      setBusy(false);
    }
  }

  if (accounts.isPending || players.isPending) return <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground" role="status"><Loader2 className="size-4 motion-safe:animate-spin" /> Yükleniyor</div>;
  if (accounts.isError || players.isError) return <p className="py-2 text-sm text-destructive">Giriş listesi yüklenemedi, sayfayı yenileyip tekrar dene.</p>;
  if (options.length === 0) return <p className="py-2 text-sm text-muted-foreground">Henüz hesabı olan oyuncu yok. Yöneticiden hesap açmasını iste.</p>;
  return <form onSubmit={submit} className="space-y-4">
    <div className="space-y-2">
      <Label htmlFor="login-player">Oyuncu</Label>
      <Select value={playerId} onValueChange={setPlayerId}>
        <SelectTrigger id="login-player"><SelectValue placeholder="Adını seç" /></SelectTrigger>
        <SelectContent>{options.map((p) => <SelectItem key={p.player_id} value={p.player_id!}>{p.name}</SelectItem>)}</SelectContent>
      </Select>
    </div>
    <div className="space-y-2">
      <Label htmlFor="login-password">Şifre</Label>
      <Input id="login-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} maxLength={100} />
    </div>
    <Button type="submit" variant="hero" className="w-full" disabled={busy || !playerId || !password}>{busy ? <Loader2 className="animate-spin" /> : <LogIn />} Giriş yap</Button>
  </form>;
}

export function RegisterForm({ onDone }: { onDone?: () => void }) {
  const qc = useQueryClient();
  const players = useQuery(playersQuery());
  const accounts = useQuery({ queryKey: ["account-players"], queryFn: () => listAccountPlayers(), staleTime: 30_000 });
  const [playerId, setPlayerId] = useState("");
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [busy, setBusy] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const options = (players.data ?? []).filter((p) => p.player_id && !accounts.data?.includes(p.player_id));
  const mismatch = repeat.length > 0 && repeat !== password;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy || !playerId || password.length < 3 || password !== repeat) return;
    setBusy(true);
    try {
      const result = await accountRegister({ data: { playerId, password, deviceToken: getDeviceToken() } });
      await qc.invalidateQueries({ queryKey: ["account-players"] });
      if (result.status === "pending") { setWaiting(true); return; }
      const { error } = await supabase.auth.setSession(result.session);
      if (error) throw new Error("Oturum açılamadı.");
      setLastName(result.player.name);
      toast.success(`Hesabın hazır ${result.player.name}`);
      onDone?.();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Hesap açılamadı.");
    } finally {
      setBusy(false);
    }
  }

  if (waiting) return <div className="space-y-2 rounded-xl border border-primary/40 bg-primary/10 p-4 text-sm" role="status"><p className="font-semibold">Hesabın oluşturuldu.</p><p className="text-muted-foreground">Bu telefon henüz senin doğrulanmış cihazın olmadığı için yönetici onayı bekliyor. Onaylanınca seçtiğin şifreyle giriş yapabilirsin.</p></div>;
  if (accounts.isPending || players.isPending) return <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground" role="status"><Loader2 className="size-4 motion-safe:animate-spin" /> Yükleniyor</div>;
  if (accounts.isError || players.isError) return <p className="py-2 text-sm text-destructive">Liste yüklenemedi, sayfayı yenileyip tekrar dene.</p>;
  if (options.length === 0) return <p className="py-2 text-sm text-muted-foreground">Hesabı olmayan oyuncu kalmadı. Adın listede yoksa önce bir maça katıl ya da yöneticiye söyle.</p>;
  return <form onSubmit={submit} className="space-y-4">
    <div className="space-y-2">
      <Label htmlFor="register-player">Sen kimsin?</Label>
      <Select value={playerId} onValueChange={setPlayerId}>
        <SelectTrigger id="register-player"><SelectValue placeholder="Adını seç" /></SelectTrigger>
        <SelectContent>{options.map((p) => <SelectItem key={p.player_id} value={p.player_id!}>{p.name}</SelectItem>)}</SelectContent>
      </Select>
      <p className="text-xs text-muted-foreground">Bu telefon senin doğrulanmış cihazınsa hesap hemen açılır, değilse yönetici onaylar.</p>
    </div>
    <div className="space-y-2">
      <Label htmlFor="register-password">Şifre seç</Label>
      <Input id="register-password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} maxLength={64} placeholder="En az 3 karakter, istediğin gibi" />
    </div>
    <div className="space-y-2">
      <Label htmlFor="register-repeat">Şifreyi tekrar yaz</Label>
      <Input id="register-repeat" type="password" autoComplete="new-password" value={repeat} onChange={(e) => setRepeat(e.target.value)} maxLength={64} aria-invalid={mismatch} />
      {mismatch && <p className="text-xs text-destructive">Şifreler aynı değil.</p>}
    </div>
    <Button type="submit" variant="hero" className="w-full" disabled={busy || !playerId || password.length < 3 || password !== repeat}>{busy ? <Loader2 className="animate-spin" /> : <UserPlus />} Hesap aç</Button>
  </form>;
}

export function LoginDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="border-border bg-background sm:max-w-sm">
      <DialogHeader>
        <DialogTitle className="font-display text-2xl uppercase">Giriş yap</DialogTitle>
        <DialogDescription>Şifreni yöneticiden alabilirsin. Giriş yapmadan da misafir olarak kullanmaya devam edebilirsin.</DialogDescription>
      </DialogHeader>
      {open && <LoginForm onDone={() => onOpenChange(false)} />}
      <Button variant="ghost" className="w-full" onClick={() => onOpenChange(false)}>Misafir olarak devam et</Button>
    </DialogContent>
  </Dialog>;
}
