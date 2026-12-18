import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { playersQuery } from "@/lib/queries";

/** The logged-in player (or null for a guest). Guests keep working exactly as before. */
export function useAccount() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    void supabase.auth.getSession().then(({ data }) => { if (alive) setSession(data.session); });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => { alive = false; data.subscription.unsubscribe(); };
  }, []);
  const linked = session?.user.app_metadata?.["player_id"];
  const playerId = typeof linked === "string" ? linked : null;
  const players = useQuery({ ...playersQuery(), enabled: !!playerId });
  const player = playerId ? players.data?.find((p) => p.player_id === playerId) : undefined;
  return {
    loading: session === undefined,
    accessToken: playerId ? session?.access_token ?? null : null,
    account: playerId ? { id: playerId, name: player?.name ?? "Oyuncu", avatarUrl: player?.avatar_url ?? null } : null,
  };
}
