import { useState } from "react";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

const colors = ["bg-team-blue text-team-blue-foreground", "bg-team-red text-team-red-foreground", "bg-primary text-primary-foreground", "bg-gold text-gold-foreground"];
export function PlayerAvatar({ name, playerId, url, className }: { name: string; playerId?: string | null | undefined; url?: string | null | undefined; className?: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  const hash = [...(playerId ?? name)].reduce((value, char) => (value * 31 + char.charCodeAt(0)) >>> 0, 0);
  return <span className={cn("relative inline-grid size-9 shrink-0 place-items-center overflow-hidden rounded-full font-display text-sm font-bold", colors[hash % colors.length], className)}>
    {url && failed !== url ? <img src={url} alt={name} className="size-full object-cover" onError={() => setFailed(url)} /> : initials(name)}
  </span>;
}