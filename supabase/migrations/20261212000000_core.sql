-- Nexuss core schema: family trees, people, relationships and records.
-- Every family table carries updated_at (set by the server) and deleted_at (soft delete)
-- so the offline app can pull changes, deletions included, since its last sync.


-- ---------- Profiles ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, nullif(split_part(coalesce(new.email, ''), '@', 1), ''))
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Trees and members ----------
create table public.trees (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  owner_id uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create type public.tree_role as enum ('owner', 'editor', 'viewer');

create table public.tree_members (
  tree_id uuid not null references public.trees (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.tree_role not null default 'viewer',
  joined_at timestamptz not null default now(),
  primary key (tree_id, user_id)
);
create index on public.tree_members (user_id);

-- The creator of a tree becomes its owner.
create or replace function public.add_tree_owner() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.tree_members (tree_id, user_id, role) values (new.id, new.owner_id, 'owner')
  on conflict do nothing;
  return new;
end $$;
create trigger trees_add_owner after insert on public.trees
  for each row execute function public.add_tree_owner();

-- Membership checks used by the policies. security definer avoids recursive policy evaluation.
create or replace function public.is_tree_member(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.tree_members where tree_id = t and user_id = auth.uid());
$$;
create or replace function public.can_edit_tree(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.tree_members where tree_id = t and user_id = auth.uid() and role in ('owner', 'editor'));
$$;
create or replace function public.is_tree_owner(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.tree_members where tree_id = t and user_id = auth.uid() and role = 'owner');
$$;

-- ---------- Family data ----------
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  -- The server decides who created a row; clients cannot set or change it.
  if tg_op = 'INSERT' then new.created_by := auth.uid(); else new.created_by := old.created_by; end if;
  return new;
end $$;

create table public.people (
  id uuid primary key,
  tree_id uuid not null references public.trees (id) on delete cascade,
  given_name text not null default '' check (char_length(given_name) <= 120),
  family_name text not null default '' check (char_length(family_name) <= 120),
  other_names text check (char_length(other_names) <= 200),
  sex text not null default 'unknown' check (sex in ('female', 'male', 'unknown')),
  birth_date text check (birth_date ~ '^\d{4}(-\d{2}(-\d{2})?)?$'),
  birth_place text,
  death_date text check (death_date ~ '^\d{4}(-\d{2}(-\d{2})?)?$'),
  death_place text,
  is_living boolean not null default true,
  bio text check (char_length(bio) <= 5000),
  linked_user_id uuid references auth.users (id) on delete set null,
  created_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (tree_id, id)
);
create index on public.people (tree_id, updated_at);

create table public.relationships (
  id uuid primary key,
  tree_id uuid not null references public.trees (id) on delete cascade,
  kind text not null check (kind in ('parent', 'spouse')),
  person_a uuid not null,
  person_b uuid not null,
  created_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (person_a <> person_b),
  -- both people must belong to the same tree as the link
  foreign key (tree_id, person_a) references public.people (tree_id, id) on delete cascade,
  foreign key (tree_id, person_b) references public.people (tree_id, id) on delete cascade
);
create index on public.relationships (tree_id, updated_at);

create table public.records (
  id uuid primary key,
  tree_id uuid not null references public.trees (id) on delete cascade,
  kind text not null check (kind in ('story', 'milestone', 'document')),
  title text not null check (char_length(title) between 1 and 200),
  body text not null default '' check (char_length(body) <= 20000),
  event_date text check (event_date ~ '^\d{4}(-\d{2}(-\d{2})?)?$'),
  place text,
  person_ids uuid[] not null default '{}',
  created_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index on public.records (tree_id, updated_at);

create trigger people_touch before insert or update on public.people for each row execute function public.touch_updated_at();
create trigger relationships_touch before insert or update on public.relationships for each row execute function public.touch_updated_at();
create trigger records_touch before insert or update on public.records for each row execute function public.touch_updated_at();

-- ---------- Row level security ----------
alter table public.profiles enable row level security;
alter table public.trees enable row level security;
alter table public.tree_members enable row level security;
alter table public.people enable row level security;
alter table public.relationships enable row level security;
alter table public.records enable row level security;

create policy "see own and co-member profiles" on public.profiles for select using (
  id = auth.uid() or exists (
    select 1 from public.tree_members a join public.tree_members b on a.tree_id = b.tree_id
    where a.user_id = auth.uid() and b.user_id = profiles.id));
create policy "edit own profile" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

create policy "members see the tree" on public.trees for select using (public.is_tree_member(id) or owner_id = auth.uid());
create policy "anyone signed in creates their own tree" on public.trees for insert with check (owner_id = auth.uid());
create policy "owner renames the tree" on public.trees for update using (public.is_tree_owner(id));

create policy "members see members" on public.tree_members for select using (public.is_tree_member(tree_id));
create policy "owner manages members" on public.tree_members for all using (public.is_tree_owner(tree_id)) with check (public.is_tree_owner(tree_id));

-- Family rows: members read, owners and editors write. Deletion is a soft delete (an update), so no delete policy.
create policy "members read people" on public.people for select using (public.is_tree_member(tree_id));
create policy "editors add people" on public.people for insert with check (public.can_edit_tree(tree_id));
create policy "editors change people" on public.people for update using (public.can_edit_tree(tree_id)) with check (public.can_edit_tree(tree_id));

create policy "members read relationships" on public.relationships for select using (public.is_tree_member(tree_id));
create policy "editors add relationships" on public.relationships for insert with check (public.can_edit_tree(tree_id));
create policy "editors change relationships" on public.relationships for update using (public.can_edit_tree(tree_id)) with check (public.can_edit_tree(tree_id));

create policy "members read records" on public.records for select using (public.is_tree_member(tree_id));
create policy "editors add records" on public.records for insert with check (public.can_edit_tree(tree_id));
create policy "editors change records" on public.records for update using (public.can_edit_tree(tree_id)) with check (public.can_edit_tree(tree_id));

-- Table privileges for signed-in users. Policies above decide which rows; these decide which operations.
-- Signed-out (anon) users get nothing.
grant usage on schema public to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update on public.trees to authenticated;
grant select, insert, update, delete on public.tree_members to authenticated;
grant select, insert, update on public.people, public.relationships, public.records to authenticated;
