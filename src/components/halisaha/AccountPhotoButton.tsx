import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Camera, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { accountPreparePhoto, accountSavePhoto } from "@/lib/accounts.functions";
import { preparePlayerPhoto } from "@/lib/player-photo";
import { Button } from "@/components/ui/button";

/** Lets a logged-in player replace their own profile photo. */
export function AccountPhotoButton() {
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function choose(file: File | undefined) {
    if (!file || busy) return;
    setBusy(true);
    try {
      const { data } = await supabase.auth.getSession();
      const accessToken = data.session?.access_token;
      if (!accessToken) throw new Error("Oturumun sona erdi, tekrar giriş yap.");
      const photo = await preparePlayerPhoto(file); // square 400×400 JPEG
      const slot = await accountPreparePhoto({ data: { accessToken } });
      const upload = await supabase.storage.from("media").uploadToSignedUrl(slot.path, slot.uploadToken, photo, { contentType: "image/jpeg" });
      if (upload.error) throw new Error("Fotoğraf yüklenemedi.");
      await accountSavePhoto({ data: { accessToken, path: slot.path } });
      await Promise.all(["players", "leaderboards", "match", "matches"].map((key) => qc.invalidateQueries({ queryKey: [key] })));
      toast.success("Fotoğrafın güncellendi");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Fotoğraf güncellenemedi.");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return <>
    <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label="Profil fotoğrafı seç" onChange={(e) => void choose(e.target.files?.[0])} />
    <Button type="button" variant="glass" className="w-full" disabled={busy} onClick={() => fileRef.current?.click()}>
      {busy ? <Loader2 className="animate-spin" /> : <Camera />} Fotoğrafımı değiştir
    </Button>
  </>;
}
