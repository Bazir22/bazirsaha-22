import { queryOptions } from "@tanstack/react-query";
import { getLeaderboards, getMatch, listMatches, listMedia, listPlayers } from "@/lib/matches.functions";

export const matchesQuery = () =>
  queryOptions({ queryKey: ["matches"], queryFn: () => listMatches(), staleTime: 10_000 });

export const matchQuery = (id: string) =>
  queryOptions({ queryKey: ["match", id], queryFn: () => getMatch({ data: { id } }), staleTime: 5_000 });

export const playersQuery = () =>
  queryOptions({ queryKey: ["players"], queryFn: () => listPlayers(), staleTime: 60_000 });

export const leaderboardsQuery = () =>
  queryOptions({ queryKey: ["leaderboards"], queryFn: () => getLeaderboards(), staleTime: 15_000 });

export const mediaQuery = () =>
  queryOptions({ queryKey: ["media"], queryFn: () => listMedia(), staleTime: 15_000 });
