-- 1) Media: allow photos alongside videos and links
alter table public.media drop constraint media_kind_chk;
alter table public.media add constraint media_kind_chk check (kind in ('youtube','instagram','video','link','photo'));

-- 2) Manual goals: admin-managed scorer entries not tied to a match
create table public.manual_goals (
  id uuid primary key default gen_random_uuid(),
  player_name text not null,
  goals int not null default 0,
  created_at timestamptz not null default now(),
  constraint manual_goals_count_chk check (goals between 0 and 500),
  constraint manual_goals_name_len check (char_length(player_name) between 2 and 40)
);
create unique index manual_goals_name_uniq on public.manual_goals (lower(player_name));
grant select on public.manual_goals to anon, authenticated;
grant all on public.manual_goals to service_role;
alter table public.manual_goals enable row level security;
create policy "Manual goals are public" on public.manual_goals for select to anon, authenticated using (true);
alter publication supabase_realtime add table public.manual_goals;

-- 3) Ratings changes bump the match timestamp so open match pages refresh
--    averages and Man of the Match live, without exposing the private rows.
create or replace function public._touch_match_ratings()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.matches set roster_updated_at = now() where id = coalesce(new.match_id, old.match_id);
  return coalesce(new, old);
end;
$$;
revoke all on function public._touch_match_ratings() from public;

create trigger ratings_touch_match
  after insert or update or delete on public.ratings
  for each row execute function public._touch_match_ratings();