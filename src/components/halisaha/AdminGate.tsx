import { createContext, useContext, useState, type ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { KeyRound, Loader2, LogOut, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { useAdminPin } from "@/hooks/use-admin";
import { verifyAdminPin } from "@/lib/admin.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type AdminCtx = { pin: string; logout: () => void; handleError: (e: unknown) => void };
const Ctx = createContext<AdminCtx | null>(null);

export function useAdmin() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAdmin must be inside AdminGate");
  return v;
}

export function AdminGate({ children }: { children: ReactNode }) {
  const { pin, setPin, ready } = useAdminPin();
  const verify = useServerFn(verifyAdminPin);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);

  if (!ready) {
    return (
      <div className="grid min-h-[50vh] place-items-center">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!pin) {
    return (
      <main className="mx-auto max-w-sm px-4 py-16">
        <div className="rounded-3xl border border-border bg-card-gradient p-6 shadow-card">
          <span className="grid size-12 place-items-center rounded-2xl bg-lime-gradient text-primary-foreground shadow-glow">
            <ShieldCheck className="size-6" />
          </span>
          <h1 className="mt-4 font-display text-3xl font-extrabold uppercase">Yönetici Girişi</h1>
          <p className="mt-1 text-sm text-muted-foreground">Maç oluşturmak ve kadroyu düzenlemek için yönetici şifresini gir.</p>
          <form
            className="mt-5 space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!value) return;
              setBusy(true);
              try {
                await verify({ data: { pin: value } });
                setPin(value);
                toast.success("Hoş geldin, kaptan!");
              } catch (err) {
                toast.error(err instanceof Error ? err.message : "Giriş başarısız");
              } finally {
                setBusy(false);
              }
            }}
          >
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="password"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder="Yönetici şifresi"
                autoComplete="current-password"
                className="h-12 rounded-2xl pl-10 text-base"
              />
            </div>
            <Button type="submit" variant="hero" size="xl" className="w-full" disabled={busy || !value}>
              {busy && <Loader2 className="animate-spin" />} Giriş Yap
            </Button>
          </form>
        </div>
      </main>
    );
  }

  const logout = () => setPin(null);
  const handleError = (e: unknown) => {
    const msg = e instanceof Error ? e.message : "Bir hata oluştu";
    if (msg.includes("Hatalı yönetici şifresi")) setPin(null);
    toast.error(msg);
  };

  return <Ctx.Provider value={{ pin, logout, handleError }}>{children}</Ctx.Provider>;
}

export function AdminLogoutButton() {
  const { logout } = useAdmin();
  return (
    <Button variant="ghost" size="sm" onClick={logout} className="text-muted-foreground">
      <LogOut /> Çıkış
    </Button>
  );
}
