import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** Data-free statement signals include deletions without exposing private rows. */
function useRefreshSignals(tables: string[], queryKeys: string[][]) {
  const qc = useQueryClient();
  const topics = [...new Set(tables)].sort().join(",");
  const keys = JSON.stringify(queryKeys);
  useEffect(() => {
    const targets = JSON.parse(keys) as string[][];
    let timer: ReturnType<typeof setTimeout> | undefined;
    let subscribed = false;
    let disposed = false;
    const refresh = () => {
      if (disposed || timer !== undefined) return;
      timer = setTimeout(() => {
        timer = undefined;
        for (const queryKey of targets) void qc.invalidateQueries({ queryKey });
      }, 200);
    };
    const filter = { schema: "public", table: "live_refresh_signals", filter: `topic=in.(${topics})` };
    const channel = supabase
      .channel(`refresh-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { ...filter, event: "INSERT" }, refresh)
      .on("postgres_changes", { ...filter, event: "UPDATE" }, refresh)
      .subscribe((status) => {
        if (status !== "SUBSCRIBED") return;
        if (subscribed || targets.some((queryKey) => {
          const state = qc.getQueryState(queryKey);
          return state && state.fetchStatus !== "fetching" && Date.now() - state.dataUpdatedAt > 10_000;
        })) refresh();
        subscribed = true;
      });
    return () => {
      disposed = true;
      if (timer !== undefined) clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [qc, topics, keys]);
}

export function useLiveMatch(matchId: string) {
  useRefreshSignals(["matches", "goals", "media", "ratings"], [["match", matchId], ["matches"], ["leaderboards"], ["admin-ratings", matchId]]);
}

export function useLiveMatches() {
  useRefreshSignals(["matches", "goals", "manual_goals", "ratings"], [["matches"], ["match"], ["leaderboards"]]);
}

export function useLiveTables(tables: string[], queryKey: string[]) {
  useRefreshSignals(tables, [queryKey]);
}
