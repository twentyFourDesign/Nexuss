-- Milestone 4: hints. Matches people across family trees, only where the other family has opted in,
-- and only for people who have died. Living people are never shown to other families.

alter table public.trees add column allow_discovery boolean not null default false;

create table public.hint_states (
  tree_id uuid not null references public.trees (id) on delete cascade,
  hint_key text not null check (char_length(hint_key) <= 200),
  status text not null check (status in ('saved', 'dismissed')),
  updated_by uuid references auth.users (id) on delete set null default auth.uid(),
  updated_at timestamptz not null default now(),
  primary key (tree_id, hint_key)
);
alter table public.hint_states enable row level security;
create policy "members read hint states" on public.hint_states for select using (public.is_tree_member(tree_id));
create policy "editors save or dismiss hints" on public.hint_states for insert with check (public.can_edit_tree(tree_id));
create policy "editors change hint states" on public.hint_states for update using (public.can_edit_tree(tree_id));
grant select, insert, update on public.hint_states to authenticated;

-- Possible matches for people in `tree`. Scores: same first name 40 (first three letters 20),
-- same birth year 30 (within two years 20), same birthplace 15, same death year 15. Only 60 and above.
create or replace function public.find_matches(tree uuid)
returns table (person_id uuid, match_id uuid, given_name text, family_name text, birth_year int, birth_place text,
               death_year int, other_tree text, score int)
language sql stable security definer set search_path = public as $$
  with mine as (
    select p.* from public.people p where p.tree_id = tree and p.deleted_at is null and p.family_name <> '' and public.is_tree_member(tree)
  ), cand as (
    select m.id as person_id, o.id as match_id, o.given_name, o.family_name,
      nullif(left(o.birth_date, 4), '')::int as by, o.birth_place, nullif(left(o.death_date, 4), '')::int as dy, t.name as tname,
      (case when lower(o.given_name) = lower(m.given_name) then 40
            when length(m.given_name) >= 3 and left(lower(o.given_name), 3) = left(lower(m.given_name), 3) then 20 else 0 end)
      + (case when left(o.birth_date, 4) = left(m.birth_date, 4) then 30
              when abs(nullif(left(o.birth_date, 4), '')::int - nullif(left(m.birth_date, 4), '')::int) <= 2 then 20 else 0 end)
      + (case when o.birth_place is not null and lower(o.birth_place) = lower(m.birth_place) then 15 else 0 end)
      + (case when o.death_date is not null and left(o.death_date, 4) = left(m.death_date, 4) then 15 else 0 end) as score
    from mine m
    join public.people o on lower(o.family_name) = lower(m.family_name) and o.tree_id <> m.tree_id
    join public.trees t on t.id = o.tree_id
    where t.allow_discovery and o.deleted_at is null and o.is_living = false
      and not public.is_tree_member(o.tree_id)
  )
  select person_id, match_id, given_name, family_name, by, birth_place, dy, tname, score
  from cand where score >= 60 order by score desc limit 200;
$$;
grant execute on function public.find_matches(uuid) to authenticated;

-- Asking the other family to connect. Their owner sees the message and can answer with a view-only invite.
create table public.connect_requests (
  id uuid primary key default gen_random_uuid(),
  from_tree uuid not null references public.trees (id) on delete cascade,
  from_user uuid not null references auth.users (id) on delete cascade default auth.uid(),
  from_name text check (char_length(from_name) <= 120),
  to_person uuid not null references public.people (id) on delete cascade,
  to_tree uuid,
  message text not null check (char_length(message) between 5 and 1000),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  invite_code text,
  created_at timestamptz not null default now(),
  unique (from_tree, to_person)
);

create or replace function public.guard_connect_request() returns trigger
language plpgsql security definer set search_path = public as $$
declare t uuid; discoverable boolean; living boolean;
begin
  if tg_op = 'INSERT' then
    select p.tree_id, tr.allow_discovery, p.is_living into t, discoverable, living
      from public.people p join public.trees tr on tr.id = p.tree_id where p.id = new.to_person;
    if t is null or not discoverable or living then raise exception 'This person cannot be contacted.'; end if;
    if not public.can_edit_tree(new.from_tree) then raise exception 'Only editors can ask to connect.'; end if;
    new.to_tree := t; new.from_user := auth.uid(); new.status := 'pending'; new.invite_code := null;
  end if;
  return new;
end $$;
create trigger connect_requests_guard before insert on public.connect_requests for each row execute function public.guard_connect_request();

alter table public.connect_requests enable row level security;
create policy "sender and receiving owner see requests" on public.connect_requests for select
  using (from_user = auth.uid() or public.is_tree_member(from_tree) or public.is_tree_owner(to_tree));
create policy "editors send requests" on public.connect_requests for insert with check (true);
grant select, insert on public.connect_requests to authenticated;

create or replace function public.answer_connect_request(request uuid, accept boolean)
returns text language plpgsql security definer set search_path = public as $$
declare r public.connect_requests; code text := ''; hex text := replace(gen_random_uuid()::text, '-', '');
begin
  select * into r from public.connect_requests where id = request for update;
  if not found or not public.is_tree_owner(r.to_tree) then raise exception 'Only the owner of that family tree can answer.'; end if;
  if r.status <> 'pending' then raise exception 'This request was already answered.'; end if;
  if accept then
    for i in 0..7 loop
      code := code || substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + (('x' || substr(hex, i * 2 + 1, 2))::bit(8)::int % 32), 1);
    end loop;
    insert into public.tree_invites (tree_id, code, role, note, created_by) values (r.to_tree, code, 'viewer', 'Connect request', auth.uid());
    update public.connect_requests set status = 'accepted', invite_code = code where id = request;
    return code;
  end if;
  update public.connect_requests set status = 'declined' where id = request;
  return null;
end $$;
grant execute on function public.answer_connect_request(uuid, boolean) to authenticated;
