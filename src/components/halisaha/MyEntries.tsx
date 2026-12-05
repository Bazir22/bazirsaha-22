import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, LogOut } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { getDeviceToken, removeMySignup } from "@/lib/device";
import { TEAM_SHORT, type Signup } from "@/lib/lineup";
import { Button } from "@/components/ui/button";
import { PlayerAvatar } from "./PlayerAvatar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export function MyEntries({ entries, matchId }: { entries: Signup[]; matchId: string }) {
  const qc = useQueryClient();
  const leave = useMutation({
    mutationFn: async (s: Signup) => {
      const { error } = await supabase.rpc("leave_match", { p_signup_id: s.id, p_token: getDeviceToken() });
      if (error) throw new Error(error.message);
      return s;
    },
    onSuccess: (s) => {
      removeMySignup(s.id);
      toast(`${s.player_name} listeden çıktı`);
      qc.invalidateQueries({ queryKey: ["match", matchId] });
      qc.invalidateQueries({ queryKey: ["matches"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (entries.length === 0) return null;

  return (
    <div className="space-y-2">
      {entries.map((s) => (
        <div
          key={s.id}
          className="flex items-center gap-3 rounded-2xl border border-primary/30 bg-primary/10 px-4 py-3"
        >
          <span
            className={
              s.is_substitute
                ? "size-3 rounded-full bg-warning"
                : s.team === "blue"
                  ? "size-3 rounded-full bg-team-blue"
                  : "size-3 rounded-full bg-team-red"
            }
          />
          <div className="min-w-0 flex-1">
            <PlayerAvatar name={s.player_name} playerId={s.player_id} url={s.avatar_url} className="float-left mr-2" />
            <p className="truncate font-semibold">{s.player_name}</p>
            <p className="text-xs text-muted-foreground">
              {s.is_substitute ? "Yedek kulübesinde" : `${TEAM_SHORT[s.team!]} takımda`} · bu cihazdan eklendi
            </p>
          </div>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive">
                {leave.isPending && leave.variables?.id === s.id ? <Loader2 className="animate-spin" /> : <LogOut />}
                Çık
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{s.player_name} maçtan çıkarılsın mı?</AlertDialogTitle>
                <AlertDialogDescription>
                  Yerin boşalır ve yedekteki ilk kişi otomatik olarak kadroya girer.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Vazgeç</AlertDialogCancel>
                <AlertDialogAction onClick={() => leave.mutate(s)}>Evet, çık</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      ))}
    </div>
  );
}
