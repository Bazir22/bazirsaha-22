import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { CalendarDays, Clapperboard, Goal, ShieldCheck, Star, Trophy, UserRound, MapPin, LogIn } from "lucide-react";
import { useAdminPin } from "@/hooks/use-admin";
import { Button } from "@/components/ui/button";
import { ProfileSheet } from "./ProfileSheet";
import { NotificationBell } from "./NotificationBell";

const TABS = [
  { to: "/", label: "Maçlar", icon: CalendarDays, exact: true },
  { to: "/gol-kralligi", label: "Gol Krallığı", icon: Trophy, exact: false },
  { to: "/puanlar", label: "İstatistikler", icon: Star, exact: false },
  { to: "/medya", label: "Saha Galeri", icon: Clapperboard, exact: false },
] as const;

export function SiteHeader() {
  const { pin } = useAdminPin();
  const [profileOpen, setProfileOpen] = useState(false);
  return <>
    <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-md">
      <div className="mx-auto grid min-h-[76px] max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-4 lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:gap-x-3 lg:px-6">
        <Link to="/" className="flex min-w-0 select-none items-center gap-2.5" aria-label="BAZIRSAHA ana sayfa">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-lime-gradient text-primary-foreground shadow-glow"><Goal className="size-6" strokeWidth={2} /></span>
          <span className="min-w-0"><span className="block font-display text-xl font-extrabold leading-none sm:text-2xl">BAZIR<span className="text-primary">SAHA</span></span><span className="mt-1 block text-[9px] font-semibold text-muted-foreground">HALI SAHA</span></span>
        </Link>
        <nav className="order-last col-span-2 hidden min-w-0 justify-self-center pb-2 md:block lg:order-none lg:col-span-1 lg:pb-0" aria-label="Bölümler"><ul className="flex gap-1 lg:gap-2">{TABS.map(({ to, label, icon: Icon, exact }) => <li key={to}><Button asChild variant="ghost" className="px-2 text-xs lg:px-2 lg:text-xs"><Link to={to} activeOptions={{ exact }} className="text-muted-foreground" activeProps={{ className: "bg-primary/10 text-primary" }}><Icon className="size-4" />{label}</Link></Button></li>)}<li><Button asChild variant="ghost" className="px-2 text-xs"><Link to="/" hash="hava-konum"><MapPin className="size-4" />Hava & Konum</Link></Button></li></ul></nav>
        <div className="flex shrink-0 items-center gap-1">
          <NotificationBell />
          <Button asChild variant="glass" size="sm" className="rounded-lg"><Link to="/hesap"><LogIn /> Hesap</Link></Button>
          <Button asChild variant="glass" size="sm" className="rounded-lg"><Link to="/admin" activeProps={{ className: "border-primary/40 text-primary" }}><ShieldCheck />{pin ? "Panel" : "Yönetici"}</Link></Button>
          <Button variant="hero" size="icon" className="hidden rounded-lg md:inline-flex" aria-label="Profil" title="Profil" onClick={() => setProfileOpen(true)}><UserRound /></Button>
        </div>
      </div>
    </header>
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden" aria-label="Alt menü"><div className="grid h-[68px] grid-cols-5">
      <Button asChild variant="ghost" className="h-full min-w-0 flex-col gap-1 rounded-none px-0.5 text-[9px]"><Link to="/" activeOptions={{ exact: true }} activeProps={{ className: "text-primary" }}><CalendarDays className="size-5" />Maçlar</Link></Button>
      <Button asChild variant="ghost" className="h-full min-w-0 flex-col gap-1 rounded-none px-0.5 text-[9px]"><Link to="/puanlar" activeProps={{ className: "text-primary" }}><Star className="size-5" />Puan Tablosu</Link></Button>
      <Button asChild variant="ghost" className="h-full min-w-0 flex-col gap-1 rounded-none px-0.5 text-[9px]"><Link to="/gol-kralligi" activeProps={{ className: "text-primary" }}><Trophy className="size-5" />Gol Krallığı</Link></Button>
      <Button asChild variant="ghost" className="h-full min-w-0 flex-col gap-1 rounded-none px-0.5 text-[9px]"><Link to="/medya" activeProps={{ className: "text-primary" }}><Clapperboard className="size-5" />Medya/Galeri</Link></Button>
      <Button variant="ghost" className="h-full min-w-0 flex-col gap-1 rounded-none px-0.5 text-[9px]" onClick={() => setProfileOpen(true)}><UserRound className="size-5" />Profil</Button>
    </div></nav>
    <ProfileSheet open={profileOpen} onOpenChange={setProfileOpen} />
  </>;
}
