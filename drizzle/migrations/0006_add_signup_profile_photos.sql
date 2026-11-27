alter table public.signups add column avatar_path text;
alter table public.signups add constraint signups_avatar_path_chk check (
  avatar_path is null or avatar_path ~ '^avatars/[0-9a-f-]{36}-[0-9a-f-]{36}\.(jpg|jpeg|png|webp)$'
);

drop function public.match_signups(uuid);
create function public.match_signups(p_match_id uuid)
returns table(id uuid, match_id uuid, player_name text, team text, "position" text, slot integer, is_substitute boolean, created_at timestamptz, avatar_path text)
language sql stable security definer set search_path = public as $$
  select s.id, s.match_id, s.player_name, s.team, s.position, s.slot, s.is_substitute, s.created_at, s.avatar_path
  from public.signups s
  where s.match_id = p_match_id
  order by s.created_at;
$$;
revoke all on function public.match_signups(uuid) from public;
grant execute on function public.match_signups(uuid) to anon, authenticated, service_role;