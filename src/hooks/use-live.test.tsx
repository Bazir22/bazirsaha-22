import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const live = vi.hoisted(() => ({ callbacks: [] as (() => void)[], status: (_status: string) => {}, removed: vi.fn(), filters: [] as Record<string, string>[] }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  channel: () => {
    const channel = {
      on(_type: string, filter: Record<string, string>, callback: () => void) { live.filters.push(filter); live.callbacks.push(callback); return channel; },
      subscribe(callback: (status: string) => void) { live.status = callback; return channel; },
    };
    return channel;
  },
  removeChannel: live.removed,
} }));
import { useLiveMatch, useLiveMatches, useLiveTables } from "./use-live";

beforeEach(() => { live.callbacks = []; live.filters = []; live.removed.mockReset(); });
afterEach(() => vi.useRealTimers());
function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const invalidate = vi.spyOn(client, "invalidateQueries");
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return { client, invalidate, wrapper };
}
describe("live public refresh", () => {
  it("refreshes home scores, match results and leaderboards once per burst", async () => {
    const { wrapper, invalidate } = setup();
    const hook = renderHook(() => useLiveMatches(), { wrapper });
    act(() => { for (let i = 0; i < 10; i++) live.callbacks[0]?.(); });
    await waitFor(() => expect(invalidate).toHaveBeenCalledTimes(3));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["leaderboards"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["match"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["matches"] });
    hook.unmount();
    expect(live.removed).toHaveBeenCalledTimes(1);
  });
  it("refreshes rating aggregates and private admin list for a changed match", async () => {
    const { wrapper, invalidate } = setup();
    renderHook(() => useLiveMatch("match-one"), { wrapper });
    act(() => live.callbacks[0]?.());
    await waitFor(() => expect(invalidate).toHaveBeenCalledWith({ queryKey: ["admin-ratings", "match-one"] }));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["match", "match-one"] });
  });
  it("recovers missed changes on reconnect without refetching fresh initial data", async () => {
    const { wrapper, client, invalidate } = setup();
    client.setQueryData(["media"], []);
    renderHook(() => useLiveTables(["media"], ["media"]), { wrapper });
    act(() => live.status("SUBSCRIBED"));
    expect(invalidate).not.toHaveBeenCalled();
    act(() => live.status("SUBSCRIBED"));
    await waitFor(() => expect(invalidate).toHaveBeenCalledWith({ queryKey: ["media"] }));
  });
  it("cancels queued refresh when the view closes", () => {
    vi.useFakeTimers();
    const { wrapper, invalidate } = setup();
    const hook = renderHook(() => useLiveTables(["media"], ["media"]), { wrapper });
    act(() => live.callbacks[0]?.());
    hook.unmount();
    act(() => vi.runAllTimers());
    expect(invalidate).not.toHaveBeenCalled();
  });
});
