-- MATCHES
create table public.matches (
  id uuid primary key default gen_random_uuid(),
  title text not null default 'Halı Saha Maçı',
  field_name text not null,
  location text,
  match_date date not null,
  match_time time not null,
  capacity int not null default 14,
  is_open boolean not null default true,
  notes text,
  blue_score int,
  red_score int,
  created_at timestamptz not null default now(),
  constraint matches_capacity_chk check (capacity between 2 and 40 and capacity % 2 = 0),
  constraint matches_field_len check (char_length(field_name) between 1 and 80),
  constraint matches_score_chk check ((blue_score is null or blue_score between 0 and 99) and (red_score is null or red_score between 0 and 99))
);
grant select on public.matches to anon, authenticated;
grant all on public.matches to service_role;
alter table public.matches enable row level security;
create policy "Matches are public" on public.matches for select to anon, authenticated using (true);

-- SIGNUPS
create table public.signups (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  player_name text not null,
  team text,
  position text,
  is_substitute boolean not null default false,
  created_at timestamptz not null default now(),
  constraint signups_team_chk check (team is null or team in ('blue','red')),
  constraint signups_position_chk check (position is null or position in ('GK','DEF','MID','FWD')),
  constraint signups_main_has_team check (is_substitute or team is not null)
);
create unique index signups_match_name_uniq on public.signups (match_id, lower(player_name));
create index signups_match_idx on public.signups (match_id, created_at);
grant select on public.signups to anon, authenticated;
grant all on public.signups to service_role;
alter table public.signups enable row level security;
create policy "Signups are public" on public.signups for select to anon, authenticated using (true);

-- DEVICE TOKENS (private)
create table public.signup_tokens (
  signup_id uuid primary key references public.signups(id) on delete cascade,
  token text not null
);
grant all on public.signup_tokens to service_role;
alter table public.signup_tokens enable row level security;

-- PAYMENTS (private: only admin server functions read/write)
create table public.signup_payments (
  signup_id uuid primary key references public.signups(id) on delete cascade,
  paid boolean not null default false,
  updated_at timestamptz not null default now()
);
grant all on public.signup_payments to service_role;
alter table public.signup_payments enable row level security;

create table public.match_finance (
  match_id uuid primary key references public.matches(id) on delete cascade,
  fee_per_player int not null default 0,
  constraint match_finance_fee_chk check (fee_per_player between 0 and 100000)
);
grant all on public.match_finance to service_role;
alter table public.match_finance enable row level security;

-- PLAYER ROSTER
create table public.players (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  position text,
  created_at timestamptz not null default now(),
  constraint players_position_chk check (position is null or position in ('GK','DEF','MID','FWD'))
);
create unique index players_name_uniq on public.players (lower(name));
grant select on public.players to anon, authenticated;
grant all on public.players to service_role;
alter table public.players enable row level security;
create policy "Players are public" on public.players for select to anon, authenticated using (true);

-- GOALS (admin writes, public reads)
create table public.goals (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  player_name text not null,
  goals int not null,
  created_at timestamptz not null default now(),
  constraint goals_count_chk check (goals between 1 and 50),
  constraint goals_name_len check (char_length(player_name) between 2 and 40)
);
create unique index goals_match_name_uniq on public.goals (match_id, lower(player_name));
grant select on public.goals to anon, authenticated;
grant all on public.goals to service_role;
alter table public.goals enable row level security;
create policy "Goals are public" on public.goals for select to anon, authenticated using (true);

-- RATINGS (private: individual votes are never exposed, only averages)
create table public.ratings (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  rater_name text not null,
  ratee_name text not null,
  score int not null,
  rater_token text not null,
  created_at timestamptz not null default now(),
  constraint ratings_score_chk check (score between 1 and 10),
  constraint ratings_not_self check (lower(rater_name) <> lower(ratee_name))
);
create unique index ratings_uniq on public.ratings (match_id, lower(rater_name), lower(ratee_name));
grant all on public.ratings to service_role;
alter table public.ratings enable row level security;

-- MEDIA
create table public.media (
  id uuid primary key default gen_random_uuid(),
  match_id uuid references public.matches(id) on delete set null,
  title text not null,
  url text,
  storage_path text,
  kind text not null,
  added_by text,
  created_at timestamptz not null default now(),
  constraint media_kind_chk check (kind in ('youtube','instagram','video','link')),
  constraint media_title_len check (char_length(title) between 1 and 80),
  constraint media_source_chk check (url is not null or storage_path is not null)
);
create index media_created_idx on public.media (created_at desc);
grant select on public.media to anon, authenticated;
grant all on public.media to service_role;
alter table public.media enable row level security;
create policy "Media is public" on public.media for select to anon, authenticated using (true);

-- Rebalance: demote overflow then fill free slots from bench (FIFO)
create or replace function public._rebalance(p_match_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_per int; v_team text; v_count int; v_id uuid;
begin
  select capacity / 2 into v_per from matches where id = p_match_id;
  if v_per is null then return; end if;
  foreach v_team in array array['blue','red'] loop
    loop
      select count(*) into v_count from signups where match_id = p_match_id and not is_substitute and team = v_team;
      exit when v_count <= v_per;
      select id into v_id from signups where match_id = p_match_id and not is_substitute and team = v_team
        order by created_at desc limit 1;
      update signups set is_substitute = true where id = v_id;
    end loop;
  end loop;
  foreach v_team in array array['blue','red'] loop
    loop
      select count(*) into v_count from signups where match_id = p_match_id and not is_substitute and team = v_team;
      exit when v_count >= v_per;
      v_id := null;
      select id into v_id from signups where match_id = p_match_id and is_substitute order by created_at asc limit 1;
      exit when v_id is null;
      update signups set is_substitute = false, team = v_team where id = v_id;
    end loop;
  end loop;
end $$;

create or replace function public._join(p_match_id uuid, p_name text, p_team text, p_position text, p_ignore_closed boolean)
returns public.signups language plpgsql security definer set search_path = public as $$
declare
  v_match matches%rowtype; v_name text; v_per int; v_count int; v_other int; v_row signups%rowtype;
begin
  v_name := regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g');
  if char_length(v_name) < 2 or char_length(v_name) > 40 then
    raise exception 'İsim 2-40 karakter olmalı';
  end if;
  if p_team is null or p_team not in ('blue','red') then
    raise exception 'Geçersiz takım';
  end if;
  if p_position is not null and p_position not in ('GK','DEF','MID','FWD') then
    raise exception 'Geçersiz mevki';
  end if;
  select * into v_match from matches where id = p_match_id for update;
  if not found then raise exception 'Maç bulunamadı'; end if;
  if not v_match.is_open and not p_ignore_closed then
    raise exception 'Bu maç kayıtlara kapalı';
  end if;
  if exists (select 1 from signups where match_id = p_match_id and lower(player_name) = lower(v_name)) then
    raise exception 'Bu isim zaten listede';
  end if;
  v_per := v_match.capacity / 2;
  select count(*) into v_count from signups where match_id = p_match_id and not is_substitute and team = p_team;
  select count(*) into v_other from signups where match_id = p_match_id and not is_substitute and team <> p_team;
  if v_count < v_per then
    insert into signups (match_id, player_name, team, position, is_substitute) values (p_match_id, v_name, p_team, p_position, false) returning * into v_row;
  elsif v_other < v_per then
    raise exception 'Bu takım dolu, diğer takımda yer var';
  else
    insert into signups (match_id, player_name, team, position, is_substitute) values (p_match_id, v_name, p_team, p_position, true) returning * into v_row;
  end if;
  insert into players (name, position) values (v_name, p_position)
    on conflict (lower(name)) do update set position = coalesce(excluded.position, players.position);
  return v_row;
end $$;

create or replace function public.join_match(p_match_id uuid, p_name text, p_team text, p_position text, p_token text)
returns public.signups language plpgsql security definer set search_path = public as $$
declare v_row signups%rowtype;
begin
  if p_token is null or char_length(p_token) < 16 or char_length(p_token) > 128 then
    raise exception 'Geçersiz cihaz';
  end if;
  v_row := _join(p_match_id, p_name, p_team, p_position, false);
  insert into signup_tokens (signup_id, token) values (v_row.id, p_token);
  return v_row;
end $$;

create or replace function public.leave_match(p_signup_id uuid, p_token text)
returns void language plpgsql security definer set search_path = public as $$
declare v_match_id uuid;
begin
  select s.match_id into v_match_id from signups s join signup_tokens t on t.signup_id = s.id
    where s.id = p_signup_id and t.token = p_token;
  if v_match_id is null then
    raise exception 'Bu kaydı sadece ekleyen cihaz silebilir';
  end if;
  perform 1 from matches where id = v_match_id for update;
  delete from signups where id = p_signup_id;
  perform _rebalance(v_match_id);
end $$;

-- Admin (service role only)
create or replace function public.admin_add_player(p_match_id uuid, p_name text, p_team text, p_position text)
returns public.signups language plpgsql security definer set search_path = public as $$
begin
  return _join(p_match_id, p_name, p_team, p_position, true);
end $$;

create or replace function public.admin_remove_signup(p_signup_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_match_id uuid;
begin
  select match_id into v_match_id from signups where id = p_signup_id;
  if v_match_id is null then return; end if;
  perform 1 from matches where id = v_match_id for update;
  delete from signups where id = p_signup_id;
  perform _rebalance(v_match_id);
end $$;

create or replace function public.admin_move_signup(p_signup_id uuid, p_target text)
returns void language plpgsql security definer set search_path = public as $$
declare v_s signups%rowtype; v_per int; v_count int;
begin
  select * into v_s from signups where id = p_signup_id;
  if not found then raise exception 'Oyuncu bulunamadı'; end if;
  perform 1 from matches where id = v_s.match_id for update;
  if p_target = 'bench' then
    update signups set is_substitute = true, created_at = now() where id = p_signup_id;
  elsif p_target in ('blue','red') then
    select capacity / 2 into v_per from matches where id = v_s.match_id;
    select count(*) into v_count from signups where match_id = v_s.match_id and not is_substitute and team = p_target and id <> p_signup_id;
    if v_count >= v_per then raise exception 'Bu takım dolu'; end if;
    update signups set is_substitute = false, team = p_target where id = p_signup_id;
  else
    raise exception 'Geçersiz hedef';
  end if;
  perform _rebalance(v_s.match_id);
end $$;

create or replace function public.admin_rebalance(p_match_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform 1 from matches where id = p_match_id for update;
  perform _rebalance(p_match_id);
end $$;

create or replace function public.admin_set_position(p_signup_id uuid, p_position text)
returns void language plpgsql security definer set search_path = public as $$
declare v_name text;
begin
  if p_position is not null and p_position not in ('GK','DEF','MID','FWD') then
    raise exception 'Geçersiz mevki';
  end if;
  update signups set position = p_position where id = p_signup_id returning player_name into v_name;
  if v_name is null then raise exception 'Oyuncu bulunamadı'; end if;
  update players set position = p_position where lower(name) = lower(v_name);
end $$;

-- Apply a full blue/red split for the main squad in one step
create or replace function public.admin_set_teams(p_match_id uuid, p_assignments jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare v_per int; v_item jsonb; v_blue int; v_red int;
begin
  select capacity / 2 into v_per from matches where id = p_match_id for update;
  if v_per is null then raise exception 'Maç bulunamadı'; end if;
  for v_item in select * from jsonb_array_elements(p_assignments) loop
    if (v_item->>'team') not in ('blue','red') then raise exception 'Geçersiz takım'; end if;
    update signups set team = v_item->>'team'
      where id = (v_item->>'id')::uuid and match_id = p_match_id and not is_substitute;
  end loop;
  select count(*) filter (where team = 'blue'), count(*) filter (where team = 'red')
    into v_blue, v_red from signups where match_id = p_match_id and not is_substitute;
  if v_blue > v_per or v_red > v_per then raise exception 'Takım kapasitesi aşıldı'; end if;
end $$;

revoke all on function public._rebalance(uuid) from public, anon, authenticated;
revoke all on function public._join(uuid, text, text, text, boolean) from public, anon, authenticated;
revoke all on function public.admin_add_player(uuid, text, text, text) from public, anon, authenticated;
revoke all on function public.admin_remove_signup(uuid) from public, anon, authenticated;
revoke all on function public.admin_move_signup(uuid, text) from public, anon, authenticated;
revoke all on function public.admin_rebalance(uuid) from public, anon, authenticated;
revoke all on function public.admin_set_position(uuid, text) from public, anon, authenticated;
revoke all on function public.admin_set_teams(uuid, jsonb) from public, anon, authenticated;
grant execute on function public._rebalance(uuid) to service_role;
grant execute on function public._join(uuid, text, text, text, boolean) to service_role;
grant execute on function public.admin_add_player(uuid, text, text, text) to service_role;
grant execute on function public.admin_remove_signup(uuid) to service_role;
grant execute on function public.admin_move_signup(uuid, text) to service_role;
grant execute on function public.admin_rebalance(uuid) to service_role;
grant execute on function public.admin_set_position(uuid, text) to service_role;
grant execute on function public.admin_set_teams(uuid, jsonb) to service_role;

revoke all on function public.join_match(uuid, text, text, text, text) from public;
revoke all on function public.leave_match(uuid, text) from public;
grant execute on function public.join_match(uuid, text, text, text, text) to anon, authenticated, service_role;
grant execute on function public.leave_match(uuid, text) to anon, authenticated, service_role;

-- RATINGS: submit (device-locked per rater name), read only aggregates
create or replace function public.submit_ratings(p_match_id uuid, p_rater text, p_scores jsonb, p_token text)
returns int language plpgsql security definer set search_path = public as $$
declare
  v_match matches%rowtype; v_rater text; v_key text; v_val text; v_ratee text; v_score int; v_n int := 0;
begin
  if p_token is null or char_length(p_token) < 16 or char_length(p_token) > 128 then
    raise exception 'Geçersiz cihaz';
  end if;
  select * into v_match from matches where id = p_match_id;
  if not found then raise exception 'Maç bulunamadı'; end if;
  if ((v_match.match_date + v_match.match_time) at time zone 'Europe/Istanbul') > now() then
    raise exception 'Puanlama maç başladıktan sonra açılır';
  end if;
  select player_name into v_rater from signups
    where match_id = p_match_id and not is_substitute and lower(player_name) = lower(btrim(coalesce(p_rater, '')));
  if v_rater is null then raise exception 'Sadece maçta oynayanlar puan verebilir'; end if;
  if jsonb_typeof(p_scores) <> 'object' then raise exception 'Geçersiz puanlar'; end if;
  if exists (select 1 from ratings where match_id = p_match_id and lower(rater_name) = lower(v_rater) and rater_token <> p_token) then
    raise exception 'Bu isimle başka bir cihazdan zaten puan verilmiş';
  end if;
  delete from ratings where match_id = p_match_id and lower(rater_name) = lower(v_rater);
  for v_key, v_val in select key, value from jsonb_each_text(p_scores) loop
    select player_name into v_ratee from signups
      where match_id = p_match_id and not is_substitute and lower(player_name) = lower(v_key);
    if v_ratee is null then raise exception 'Kadroda olmayan oyuncu: %', v_key; end if;
    if lower(v_ratee) = lower(v_rater) then raise exception 'Kendine puan veremezsin'; end if;
    begin
      v_score := v_val::int;
    exception when others then
      raise exception 'Puan 1 ile 10 arasında olmalı';
    end;
    if v_score < 1 or v_score > 10 then raise exception 'Puan 1 ile 10 arasında olmalı'; end if;
    insert into ratings (match_id, rater_name, ratee_name, score, rater_token)
      values (p_match_id, v_rater, v_ratee, v_score, p_token);
    v_n := v_n + 1;
  end loop;
  if v_n = 0 then raise exception 'En az bir oyuncuya puan ver'; end if;
  return v_n;
end $$;

create or replace function public.match_rating_summary(p_match_id uuid)
returns table (player_name text, avg_score numeric, votes int)
language sql stable security definer set search_path = public as $$
  select max(ratee_name), round(avg(score)::numeric, 2), count(*)::int
  from ratings where match_id = p_match_id
  group by lower(ratee_name)
  order by 2 desc, 3 desc;
$$;

create or replace function public.match_rating_voters(p_match_id uuid)
returns table (rater_name text)
language sql stable security definer set search_path = public as $$
  select distinct on (lower(rater_name)) rater_name from ratings where match_id = p_match_id order by lower(rater_name);
$$;

create or replace function public.rating_leaderboard()
returns table (player_name text, avg_score numeric, votes int, matches int, motm int)
language sql stable security definer set search_path = public as $$
  with per_match as (
    select match_id, lower(ratee_name) as k, max(ratee_name) as name, avg(score) as a, count(*) as c, sum(score) as s
    from ratings group by match_id, lower(ratee_name)
  ), ranked as (
    select *, row_number() over (partition by match_id order by a desc, c desc, k) as rn from per_match
  )
  select max(name), round((sum(s)::numeric / sum(c)), 2), sum(c)::int, count(*)::int,
         count(*) filter (where rn = 1)::int
  from ranked group by k
  order by 2 desc, 3 desc;
$$;

revoke all on function public.submit_ratings(uuid, text, jsonb, text) from public;
revoke all on function public.match_rating_summary(uuid) from public;
revoke all on function public.match_rating_voters(uuid) from public;
revoke all on function public.rating_leaderboard() from public;
grant execute on function public.submit_ratings(uuid, text, jsonb, text) to anon, authenticated, service_role;
grant execute on function public.match_rating_summary(uuid) to anon, authenticated, service_role;
grant execute on function public.match_rating_voters(uuid) to anon, authenticated, service_role;
grant execute on function public.rating_leaderboard() to anon, authenticated, service_role;

-- MEDIA: anyone in the group can add a link or an uploaded clip
create or replace function public.add_media(p_title text, p_url text, p_storage_path text, p_kind text, p_added_by text, p_match_id uuid)
returns public.media language plpgsql security definer set search_path = public as $$
declare v_row media%rowtype; v_title text; v_by text;
begin
  v_title := btrim(coalesce(p_title, ''));
  if char_length(v_title) < 1 or char_length(v_title) > 80 then raise exception 'Başlık 1-80 karakter olmalı'; end if;
  v_by := nullif(btrim(coalesce(p_added_by, '')), '');
  if v_by is not null and char_length(v_by) > 40 then raise exception 'İsim en fazla 40 karakter'; end if;
  if p_kind not in ('youtube','instagram','video','link') then raise exception 'Geçersiz tür'; end if;
  if p_storage_path is not null then
    if p_kind <> 'video' or p_storage_path !~ '^[0-9a-f-]{36}\.[a-z0-9]{2,5}$' then raise exception 'Geçersiz dosya'; end if;
  else
    if p_url is null or p_url !~ '^https://' or char_length(p_url) > 500 then raise exception 'Geçerli bir https linki gir'; end if;
  end if;
  if p_match_id is not null and not exists (select 1 from matches where id = p_match_id) then
    raise exception 'Maç bulunamadı';
  end if;
  insert into media (match_id, title, url, storage_path, kind, added_by)
    values (p_match_id, v_title, case when p_storage_path is null then p_url end, p_storage_path, p_kind, v_by)
    returning * into v_row;
  return v_row;
end $$;
revoke all on function public.add_media(text, text, text, text, text, uuid) from public;
grant execute on function public.add_media(text, text, text, text, text, uuid) to anon, authenticated, service_role;

-- Storage: anyone may upload a clip into the private "media" bucket; reads go through signed URLs
create policy "Anyone can upload match clips" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'media');

-- Realtime
alter publication supabase_realtime add table public.matches;
alter publication supabase_realtime add table public.signups;
alter publication supabase_realtime add table public.goals;
alter publication supabase_realtime add table public.media;

-- Demo data
insert into public.matches (id, title, field_name, location, match_date, match_time, capacity, is_open, notes)
values ('a1000000-0000-4000-8000-000000000001', 'Cuma Akşam Maçı', 'Yıldız Halı Saha', 'Kadıköy, İstanbul', '2026-11-13', '21:00', 14, true, 'Krampon yasak, halı ayakkabı getirin.');

insert into public.matches (id, title, field_name, location, match_date, match_time, capacity, is_open, notes, blue_score, red_score)
values ('a1000000-0000-4000-8000-000000000002', 'Örnek Maç (silinebilir)', 'Yıldız Halı Saha', 'Kadıköy, İstanbul', '2026-11-06', '21:00', 10, false, 'Özellikleri göstermek için eklenmiş örnek maç.', 6, 4);

insert into public.signups (match_id, player_name, team, position, is_substitute, created_at) values
  ('a1000000-0000-4000-8000-000000000002', 'Emre Kaya', 'blue', 'GK', false, '2026-11-05 10:00:01+03'),
  ('a1000000-0000-4000-8000-000000000002', 'Burak Demir', 'blue', 'DEF', false, '2026-11-05 10:00:02+03'),
  ('a1000000-0000-4000-8000-000000000002', 'Mert Aydın', 'blue', 'MID', false, '2026-11-05 10:00:03+03'),
  ('a1000000-0000-4000-8000-000000000002', 'Can Yıldız', 'blue', 'MID', false, '2026-11-05 10:00:04+03'),
  ('a1000000-0000-4000-8000-000000000002', 'Okan Şahin', 'blue', 'FWD', false, '2026-11-05 10:00:05+03'),
  ('a1000000-0000-4000-8000-000000000002', 'Serkan Polat', 'red', 'GK', false, '2026-11-05 10:00:06+03'),
  ('a1000000-0000-4000-8000-000000000002', 'Kerem Arslan', 'red', 'DEF', false, '2026-11-05 10:00:07+03'),
  ('a1000000-0000-4000-8000-000000000002', 'Tolga Koç', 'red', 'MID', false, '2026-11-05 10:00:08+03'),
  ('a1000000-0000-4000-8000-000000000002', 'Umut Çelik', 'red', 'MID', false, '2026-11-05 10:00:09+03'),
  ('a1000000-0000-4000-8000-000000000002', 'Barış Öztürk', 'red', 'FWD', false, '2026-11-05 10:00:10+03');

insert into public.goals (match_id, player_name, goals) values
  ('a1000000-0000-4000-8000-000000000002', 'Okan Şahin', 3),
  ('a1000000-0000-4000-8000-000000000002', 'Mert Aydın', 2),
  ('a1000000-0000-4000-8000-000000000002', 'Can Yıldız', 1),
  ('a1000000-0000-4000-8000-000000000002', 'Barış Öztürk', 3),
  ('a1000000-0000-4000-8000-000000000002', 'Tolga Koç', 1);

insert into public.ratings (match_id, rater_name, ratee_name, score, rater_token)
select a.match_id, a.player_name, b.player_name,
  least(10, greatest(1, 5 + (abs(hashtext(a.player_name || b.player_name)) % 4)
    + case b.player_name when 'Okan Şahin' then 2 when 'Barış Öztürk' then 1 else 0 end)),
  'seed-demo-token-0000'
from public.signups a join public.signups b on a.match_id = b.match_id and a.id <> b.id
where a.match_id = 'a1000000-0000-4000-8000-000000000002';