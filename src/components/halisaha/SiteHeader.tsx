import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { CalendarDays, Clapperboard, Goal, ShieldCheck, Star, Trophy, UserRound } from "lucide-react";
import { useAdminPin } from "@/hooks/use-admin";
import { Button } from "@/components/ui/button";
import { ProfileSheet } from "./ProfileSheet";

const TABS = [
  { to: "/", label: "Maçlar", icon: CalendarDays, exact: true },
  { to: "/gol-kralligi", label: "Gol Krallığı", icon: Trophy, exact: false },
  { to: "/puanlar", label: "Puanlar", icon: Star, exact: false },
  { to: "/medya", label: "Medya / Galeri", icon: Clapperboard, exact: false },
] as const;

export function SiteHeader() {
  const { pin } = useAdminPin();
  const [profileOpen, setProfileOpen] = useState(false);
  return <>
    <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-[76px] max-w-6xl items-center justify-between gap-4 px-4 lg:px-6">
        <Link to="/" className="flex shrink-0 select-none items-center gap-2.5" aria-label="BAZIRSAHA ana sayfa">
          <span className="grid size-10 place-items-center rounded-xl bg-lime-gradient text-primary-foreground shadow-glow"><Goal className="size-6" strokeWidth={2} /></span>
          <span><span className="block font-display text-2xl font-extrabold leading-none">BAZIR<span className="text-primary">SAHA</span></span><span className="mt-1 block text-[9px] font-semibold text-muted-foreground">HALI SAHA</span></span>
        </Link>
        <nav className="hidden md:block" aria-label="Bölümler"><ul className="flex gap-1 lg:gap-2">{TABS.map(({ to, label, icon: Icon, exact }) => <li key={to}><Button asChild variant="ghost" className="px-2 text-xs lg:px-3 lg:text-sm"><Link to={to} activeOptions={{ exact }} className="text-muted-foreground" activeProps={{ className: "bg-primary/10 text-primary" }}><Icon className="size-4" />{label}</Link></Button></li>)}</ul></nav>
        <div className="flex shrink-0 items-center gap-2">
          <Button asChild variant="glass" size="sm" className="rounded-lg"><Link to="/admin" activeProps={{ className: "border-primary/40 text-primary" }}><ShieldCheck />{pin ? "Panel" : "Yönetici"}</Link></Button>
          <Button variant="hero" size="icon" className="rounded-lg" aria-label="Profil" title="Profil" onClick={() => setProfileOpen(true)}><UserRound /></Button>
        </div>
      </div>
      <nav className="border-t border-border/60 px-4 py-2 md:hidden" aria-label="Galeri"><Button asChild variant="ghost" size="sm" className="h-7 px-0 text-muted-foreground"><Link to="/medya" activeProps={{ className: "text-primary" }}><Clapperboard /> Medya / Galeri</Link></Button></nav>
    </header>
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden" aria-label="Alt menü"><div className="grid h-[68px] grid-cols-4">
      {([TABS[0], TABS[2], TABS[1]]).map(({ to, label, icon: Icon, exact }) => <Button asChild key={to} variant="ghost" className="h-full flex-col gap-1 rounded-none px-1 text-[10px]"><Link to={to} activeOptions={{ exact }} className="text-muted-foreground" activeProps={{ className: "text-primary" }}><Icon className="size-5" />{label}</Link></Button>)}
      <Button variant="ghost" className={`h-full flex-col gap-1 rounded-none px-1 text-[10px] ${profileOpen ? "text-primary" : "text-muted-foreground"}`} onClick={() => setProfileOpen(true)}><UserRound className="size-5" />Profil</Button>
    </div></nav>
    <ProfileSheet open={profileOpen} onOpenChange={setProfileOpen} />
  </>;
}
