import { queryOptions } from "@tanstack/react-query";
import { getMatch, listMatches, listPlayers } from "@/lib/matches.functions";

export const matchesQuery = () =>
  queryOptions({ queryKey: ["matches"], queryFn: () => listMatches(), staleTime: 10_000 });

export const matchQuery = (id: string) =>
  queryOptions({ queryKey: ["match", id], queryFn: () => getMatch({ data: { id } }), staleTime: 5_000 });

export const playersQuery = () =>
  queryOptions({ queryKey: ["players"], queryFn: () => listPlayers(), staleTime: 60_000 });
