import { useEffect, useRef } from "react";
import { queryOptions, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { advanceDraft, getDraft } from "@/lib/draft.functions";
import { adminAdvanceDraft } from "@/lib/admin.functions";
import type { DraftState } from "@/lib/draft";
import { useLiveTables } from "./use-live";

export const draftQuery = (matchId: string) => queryOptions({ queryKey: ["draft", matchId], queryFn: () => getDraft({ data: { matchId } }), staleTime: 5_000, refetchInterval: 3_000, refetchOnWindowFocus: true });

/** Captains and the PIN-checked admin may advance timers; spectators only refresh. */
export function useDraftClock(matchId: string, state: DraftState | null | undefined, token = "", pin = "") {
  useLiveTables([`draft:${matchId}`], ["draft", matchId]);
  const qc = useQueryClient();
  const advance = useServerFn(advanceDraft);
  const adminAdvance = useServerFn(adminAdvanceDraft);
  const advanceRef = useRef({ advance, adminAdvance });
  advanceRef.current = { advance, adminAdvance };
  const deadline = state?.deadline;
  const status = state?.status;
  useEffect(() => {
    if (!deadline || !status || !["preferences", "coin", "drafting"].includes(status)) return;
    let disposed = false;
    let timer: ReturnType<typeof setTimeout>;
    const refresh = async () => { if (!disposed) await qc.invalidateQueries({ queryKey: ["draft", matchId] }); };
    const wake = async () => {
      if (!token && !pin) { await refresh(); return; }
      try {
        if (pin) await advanceRef.current.adminAdvance({ data: { matchId, pin } });
        else await advanceRef.current.advance({ data: { matchId, token } });
        await refresh();
      } catch {
        if (!disposed) timer = setTimeout(() => void wake(), 3_000);
      }
    };
    timer = setTimeout(() => void wake(), Math.max(0, Date.parse(deadline) - Date.now()) + 120);
    const resume = () => { if (document.visibilityState === "visible") void refresh(); };
    document.addEventListener("visibilitychange", resume);
    return () => { disposed = true; clearTimeout(timer); document.removeEventListener("visibilitychange", resume); };
  }, [matchId, deadline, status, token, pin, qc]);
}
