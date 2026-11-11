import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** Refetch match data whenever anyone joins/leaves or the admin edits it. */
export function useLiveMatch(matchId: string) {
  const qc = useQueryClient();
  useEffect(() => {
    const refresh = () => {
      qc.invalidateQueries({ queryKey: ["match", matchId] });
      qc.invalidateQueries({ queryKey: ["matches"] });
    };
    const channel = supabase
      .channel(`match-${matchId}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "signups" }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "goals" }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "media" }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "matches", filter: `id=eq.${matchId}` }, refresh)
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [matchId, qc]);
}

export function useLiveMatches() {
  const qc = useQueryClient();
  useEffect(() => {
    const refresh = () => qc.invalidateQueries({ queryKey: ["matches"] });
    const channel = supabase
      .channel(`matches-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "signups" }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "matches" }, refresh)
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [qc]);
}

/** Generic live refresh for leaderboards / media pages. */
export function useLiveTables(tables: string[], queryKey: string[]) {
  const qc = useQueryClient();
  const tablesKey = tables.join(",");
  const qk = queryKey.join(",");
  useEffect(() => {
    const refresh = () => qc.invalidateQueries({ queryKey: qk.split(",") });
    let channel = supabase.channel(`live-${qk}-${Math.random().toString(36).slice(2)}`);
    for (const t of tablesKey.split(",")) {
      channel = channel.on("postgres_changes", { event: "*", schema: "public", table: t }, refresh);
    }
    channel.subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [tablesKey, qk, qc]);
}
