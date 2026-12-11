import { ExternalLink, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export function MatchLocation({ fieldName, address, note }: { fieldName: string; address: string | null; note: string | null }) {
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([fieldName, address].filter(Boolean).join(" "))}`;
  return <Popover>
    <PopoverTrigger asChild>
      <Button variant="ghost" size="sm" className="mt-2 h-auto max-w-full justify-start gap-1.5 px-0 py-1 text-xs text-muted-foreground sm:text-sm" aria-label={`${fieldName} konum bilgileri`}>
        <MapPin className="size-4 shrink-0" /><span className="min-w-0 truncate">{fieldName}</span>
      </Button>
    </PopoverTrigger>
    <PopoverContent align="start" sideOffset={8} className="w-80 max-w-[calc(100vw-2rem)] space-y-4 rounded-lg border-border bg-card text-card-foreground">
      <div className="space-y-2"><h3 className="break-words font-semibold">{fieldName}</h3><p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{address || "Adres henüz eklenmedi."}</p></div>
      {note && <div className="border-t border-border pt-3"><p className="mb-1 text-xs font-semibold text-primary">Konum Yönetici Notu</p><p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{note}</p></div>}
      <Button asChild variant="outline" size="sm" className="w-full"><a href={mapsUrl} target="_blank" rel="noopener noreferrer">Google Maps’te aç <ExternalLink className="size-4" /></a></Button>
    </PopoverContent>
  </Popover>;
}