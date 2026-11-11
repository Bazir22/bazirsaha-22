import { Link } from "@tanstack/react-router";
import { Goal, ShieldCheck } from "lucide-react";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/75 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4">
        <Link to="/" className="flex items-center gap-2">
          <span className="grid size-8 place-items-center rounded-xl bg-lime-gradient text-primary-foreground shadow-glow">
            <Goal className="size-4" strokeWidth={2.5} />
          </span>
          <span className="font-display text-xl font-bold uppercase tracking-wide">
            Halı<span className="text-primary">Saha</span>
          </span>
        </Link>
        <Link
          to="/admin"
          className="flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground"
          activeProps={{ className: "text-primary border-primary/40" }}
        >
          <ShieldCheck className="size-3.5" />
          Yönetici
        </Link>
      </div>
    </header>
  );
}
