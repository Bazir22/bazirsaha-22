import { useEffect, useRef } from "react";
import { queryOptions, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { advanceDraft, getDraft } from "@/lib/draft.functions";
import type { DraftState } from "@/lib/draft";
import { useLiveTables } from "./use-live";

export const draftQuery = (matchId: string) => queryOptions({ queryKey: ["draft", matchId], queryFn: () => getDraft({ data: { matchId } }), staleTime: 5_000, refetchInterval: 3_000, refetchOnWindowFocus: true });

/** One wake-up per deadline, not per clock tick. All viewers can safely wake the atomic timer. */
export function useDraftClock(matchId: string, state: DraftState | null | undefined) {
  useLiveTables([`draft:${matchId}`], ["draft", matchId]);
  const qc = useQueryClient();
  const advance = useServerFn(advanceDraft);
  const advanceRef = useRef(advance);
  advanceRef.current = advance;
  const deadline = state?.deadline;
  const status = state?.status;
  useEffect(() => {
    if (!deadline || !status || !["preferences", "coin", "drafting"].includes(status)) return;
    let disposed = false;
    let timer: ReturnType<typeof setTimeout>;
    const wake = async () => {
      try {
        await advanceRef.current({ data: { matchId } });
        if (!disposed) await qc.invalidateQueries({ queryKey: ["draft", matchId] });
      } catch {
        if (!disposed) timer = setTimeout(() => void wake(), 3_000);
      }
    };
    timer = setTimeout(() => void wake(), Math.max(0, Date.parse(deadline) - Date.now()) + 120);
    const resume = () => { if (document.visibilityState === "visible") void qc.invalidateQueries({ queryKey: ["draft", matchId] }); };
    document.addEventListener("visibilitychange", resume);
    return () => { disposed = true; clearTimeout(timer); document.removeEventListener("visibilitychange", resume); };
  }, [matchId, deadline, status, qc]);
}