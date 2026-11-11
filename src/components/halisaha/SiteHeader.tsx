import { useRef } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { CalendarDays, Clapperboard, Goal, ShieldCheck, Star, Trophy } from "lucide-react";
import { useAdminPin } from "@/hooks/use-admin";

const TABS = [
  { to: "/", label: "Maçlar", icon: CalendarDays, exact: true },
  { to: "/gol-kralligi", label: "Gol Krallığı", icon: Trophy, exact: false },
  { to: "/puanlar", label: "Puanlar", icon: Star, exact: false },
  { to: "/medya", label: "Medya", icon: Clapperboard, exact: false },
] as const;

export function SiteHeader() {
  const { pin } = useAdminPin();
  const navigate = useNavigate();
  const taps = useRef<number[]>([]);

  // Hidden door: tap the logo 5 times quickly to reach the admin login.
  const onLogoClick = (e: React.MouseEvent) => {
    const now = Date.now();
    taps.current = [...taps.current.filter((t) => now - t < 2500), now];
    if (taps.current.length >= 5) {
      e.preventDefault();
      taps.current = [];
      navigate({ to: "/admin" });
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4">
        <Link to="/" onClick={onLogoClick} className="flex select-none items-center gap-2">
          <span className="grid size-8 place-items-center rounded-xl bg-lime-gradient text-primary-foreground shadow-glow">
            <Goal className="size-4" strokeWidth={2.5} />
          </span>
          <span className="font-display text-xl font-bold uppercase tracking-wide">
            Bazır<span className="text-primary">Saha</span>
          </span>
        </Link>
        {pin && (
          <Link
            to="/admin"
            className="flex items-center gap-1.5 rounded-full border border-primary/40 px-3 py-1.5 text-xs font-semibold text-primary"
          >
            <ShieldCheck className="size-3.5" />
            Panel
          </Link>
        )}
      </div>
      <nav className="mx-auto max-w-3xl px-2" aria-label="Bölümler">
        <ul className="scrollbar-none flex gap-1 overflow-x-auto pb-2">
          {TABS.map(({ to, label, icon: Icon, exact }) => (
            <li key={to} className="shrink-0">
              <Link
                to={to}
                activeOptions={{ exact }}
                className="flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[13px] font-semibold sm:px-3 sm:text-sm text-muted-foreground transition-colors hover:text-foreground"
                activeProps={{ className: "bg-primary/15 text-primary" }}
              >
                <Icon className="size-4" />
                {label}
                {to === "/medya" && <span className="hidden sm:inline"> / Goller</span>}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
