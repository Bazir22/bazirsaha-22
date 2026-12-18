import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, LogIn } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { playersQuery } from "@/lib/queries";
import { accountLogin, listAccountPlayers } from "@/lib/accounts.functions";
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
