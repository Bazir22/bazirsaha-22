import { Copy, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

/** One tap: copy the formatted squad/score text for the WhatsApp group. */
export function WhatsAppShare({ getText, className }: { getText: () => string; className?: string }) {
  const copy = async () => {
    const text = getText();
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Kopyalandı! WhatsApp grubuna yapıştır.");
    } catch {
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
    }
  };
  return (
    <div className={className}>
      <div className="flex gap-2">
        <Button variant="whatsapp" className="flex-1" onClick={copy}>
          <Copy /> WhatsApp için kopyala
        </Button>
        <Button
          variant="glass"
          size="icon"
          aria-label="WhatsApp'ta aç"
          onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(getText())}`, "_blank", "noopener")}
        >
          <MessageCircle />
        </Button>
      </div>
    </div>
  );
}
