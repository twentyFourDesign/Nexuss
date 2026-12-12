-- Milestone 6: organization accounts (corporate, social, NGO, government).
-- Organizations publish their own history and memorable dates. They never see family trees:
-- they are not members of any tree, and nothing here grants tree access.

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  type text not null check (type in ('corporate', 'social', 'ngo', 'government')),
  about text not null default '' check (char_length(about) <= 2000),
  city text check (char_length(city) <= 80),
  founded_year int check (founded_year between 1800 and 2100),
  website text check (char_length(website) <= 200),
  reg_number text check (char_length(reg_number) <= 40),
  official_email text check (char_length(official_email) <= 120),
  contact_role text check (char_length(contact_role) <= 80),
  proof_note text check (char_length(proof_note) <= 1000),
  proof_path text,
  verification_status text not null default 'unverified' check (verification_status in ('unverified', 'pending', 'verified', 'declined')),
  verification_note text check (char_length(verification_note) <= 1000),
  verified_by uuid references auth.users (id) on delete set null,
  verified_at timestamptz,
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create type public.org_role as enum ('owner', 'editor', 'contributor');
create table public.org_members (
  org_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.org_role not null default 'contributor',
  display_name text,
  joined_at timestamptz not null default now(),
  primary key (org_id, user_id)
);

create or replace function public.org_role_of(o uuid) returns public.org_role
language sql stable security definer set search_path = public as $$
  select role from public.org_members where org_id = o and user_id = auth.uid();
$$;
create or replace function public.is_org_member(o uuid) returns boolean language sql stable security definer set search_path = public as $$ select public.org_role_of(o) is not null $$;
create or replace function public.can_publish_org(o uuid) returns boolean language sql stable security definer set search_path = public as $$ select public.org_role_of(o) in ('owner', 'editor') $$;
create or replace function public.is_org_owner(o uuid) returns boolean language sql stable security definer set search_path = public as $$ select public.org_role_of(o) = 'owner' $$;
create or replace function public.org_is_verified(o uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.organizations where id = o and verification_status = 'verified');
$$;
grant execute on function public.is_org_member(uuid), public.can_publish_org(uuid), public.is_org_owner(uuid), public.org_is_verified(uuid) to authenticated, anon;

-- Creator becomes owner. Only admins change verification; owners can only ask for it.
create or replace function public.guard_org() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    if not public.is_admin() then new.verification_status := 'unverified'; new.verified_by := null; new.verified_at := null; new.verification_note := null; end if;
    return new;
  end if;
  if not public.is_admin() then
    new.verified_by := old.verified_by; new.verified_at := old.verified_at; new.verification_note := old.verification_note;
    -- Owners may submit (or resubmit) for verification; nothing else.
    if new.verification_status <> old.verification_status and not (new.verification_status = 'pending' and old.verification_status in ('unverified', 'declined')) then
      new.verification_status := old.verification_status;
    end if;
    -- Changing the legal details of a verified organization sends it back for checking.
    if old.verification_status = 'verified' and (new.name, new.type, new.reg_number, new.official_email) is distinct from (old.name, old.type, old.reg_number, old.official_email) then
      new.verification_status := 'pending';
    end if;
  end if;
  return new;
end $$;
create trigger organizations_guard before insert or update on public.organizations for each row execute function public.guard_org();

create or replace function public.add_org_owner() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.org_members (org_id, user_id, role, display_name)
  values (new.id, new.created_by, 'owner', (select display_name from public.profiles where id = new.created_by))
  on conflict do nothing;
  return new;
end $$;
create trigger organizations_owner after insert on public.organizations for each row execute function public.add_org_owner();

alter table public.organizations enable row level security;
create policy "verified organizations are public; members and admins see theirs" on public.organizations for select to anon, authenticated
  using (verification_status = 'verified' or created_by = auth.uid() or public.is_org_member(id) or public.is_admin());
create policy "signed-in users create organizations" on public.organizations for insert to authenticated with check (true);
create policy "owners edit; admins verify" on public.organizations for update to authenticated using (public.is_org_owner(id) or public.is_admin());
grant select on public.organizations to anon;
grant select, insert, update on public.organizations to authenticated;

alter table public.org_members enable row level security;
create policy "members see their team" on public.org_members for select using (public.is_org_member(org_id) or public.is_admin());
create policy "owners manage the team" on public.org_members for all using (public.is_org_owner(org_id)) with check (public.is_org_owner(org_id));
create policy "members leave" on public.org_members for delete using (user_id = auth.uid() and role <> 'owner');
grant select, insert, update, delete on public.org_members to authenticated;

create or replace function public.keep_an_org_owner() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.role = 'owner' and (tg_op = 'DELETE' or new.role <> 'owner')
     and exists (select 1 from public.organizations where id = old.org_id)
     and not exists (select 1 from public.org_members where org_id = old.org_id and role = 'owner' and user_id <> old.user_id) then
    raise exception 'An organization needs at least one owner.';
  end if;
  return coalesce(new, old);
end $$;
create trigger org_members_keep_owner before update or delete on public.org_members for each row execute function public.keep_an_org_owner();

-- Team invite codes, like family tree invites.
create table public.org_invites (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  code text not null unique check (code ~ '^[A-Z2-9]{8}$'),
  role public.org_role not null default 'contributor' check (role <> 'owner'),
  created_by uuid default auth.uid(),
  expires_at timestamptz not null default now() + interval '14 days',
  used_by uuid, used_at timestamptz, revoked_at timestamptz
);
alter table public.org_invites enable row level security;
create policy "owners manage team invites" on public.org_invites for all using (public.is_org_owner(org_id)) with check (public.is_org_owner(org_id));
grant select, insert, update on public.org_invites to authenticated;

create or replace function public.accept_org_invite(invite_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare inv public.org_invites;
begin
  select * into inv from public.org_invites where code = upper(trim(invite_code)) for update;
  if not found then raise exception 'That code does not exist.'; end if;
  if inv.revoked_at is not null or inv.used_at is not null then raise exception 'This code has already been used or cancelled.'; end if;
  if inv.expires_at <= now() then raise exception 'This code has expired. Ask for a new one.'; end if;
  insert into public.org_members (org_id, user_id, role, display_name)
  values (inv.org_id, auth.uid(), inv.role, (select display_name from public.profiles where id = auth.uid()))
  on conflict (org_id, user_id) do nothing;
  update public.org_invites set used_by = auth.uid(), used_at = now() where id = inv.id;
  return inv.org_id;
end $$;
grant execute on function public.accept_org_invite(text) to authenticated;

-- ---------- Posts and followers ----------
create table public.org_posts (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  kind text not null check (kind in ('memorable_date', 'milestone', 'announcement')),
  title text not null check (char_length(title) between 2 and 200),
  body text not null default '' check (char_length(body) <= 10000),
  event_date text check (event_date ~ '^\d{4}(-\d{2}(-\d{2})?)?$'),
  subjects text[] not null default '{}',
  status text not null default 'draft' check (status in ('draft', 'published')),
  history_entry_id uuid references public.history_entries (id) on delete set null,
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.org_posts (org_id, status, event_date);

create or replace function public.guard_org_post() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if tg_op = 'INSERT' then new.created_by := auth.uid(); end if;
  if new.status = 'published' and not public.can_publish_org(new.org_id) then
    raise exception 'Contributors write drafts. An editor or owner publishes them.';
  end if;
  return new;
end $$;
create trigger org_posts_guard before insert or update on public.org_posts for each row execute function public.guard_org_post();

alter table public.org_posts enable row level security;
create policy "published posts of verified organizations are public" on public.org_posts for select to anon, authenticated
  using ((status = 'published' and public.org_is_verified(org_id)) or public.is_org_member(org_id) or public.is_admin());
create policy "team writes posts" on public.org_posts for insert to authenticated with check (public.is_org_member(org_id));
create policy "team edits posts" on public.org_posts for update to authenticated using (public.is_org_member(org_id));
create policy "editors delete posts" on public.org_posts for delete to authenticated using (public.can_publish_org(org_id));
grant select on public.org_posts to anon;
grant select, insert, update, delete on public.org_posts to authenticated;

create table public.org_follows (
  org_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  created_at timestamptz not null default now(),
  primary key (org_id, user_id)
);
alter table public.org_follows enable row level security;
create policy "see your own follows" on public.org_follows for select using (user_id = auth.uid());
create policy "follow verified organizations" on public.org_follows for insert with check (user_id = auth.uid() and public.org_is_verified(org_id));
create policy "unfollow" on public.org_follows for delete using (user_id = auth.uid());
grant select, insert, delete on public.org_follows to authenticated;

create or replace function public.org_follower_count(o uuid) returns int
language sql stable security definer set search_path = public as $$ select count(*)::int from public.org_follows where org_id = o $$;
grant execute on function public.org_follower_count(uuid) to authenticated, anon;

-- A published memorable date can be suggested to Country history; it then goes through normal admin review.
alter table public.history_entries add column org_id uuid references public.organizations (id) on delete set null;

create or replace function public.suggest_org_post(post uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare p public.org_posts; o public.organizations; eid uuid;
begin
  select * into p from public.org_posts where id = post;
  if not found or not public.can_publish_org(p.org_id) then raise exception 'Only editors can suggest posts to Memorable Dates.'; end if;
  select * into o from public.organizations where id = p.org_id;
  if o.verification_status <> 'verified' then raise exception 'Your organization must be verified first.'; end if;
  if p.history_entry_id is not null then return p.history_entry_id; end if;
  insert into public.history_entries (title, body, event_date, category, subjects, sources, org_id, submitted_by)
  values (p.title, p.body, p.event_date, 'milestone',
          (select coalesce(array_agg(s), '{}') from unnest(p.subjects) s where s = any(array['education','politics','health','military','war','heroes','tourism','literature','culture','security','big-news','sports','economy','science']) limit 3),
          jsonb_build_array(jsonb_build_object('title', o.name || ' (verified organization)')), o.id, auth.uid())
  returning id into eid;
  update public.org_posts set history_entry_id = eid where id = post;
  return eid;
end $$;
grant execute on function public.suggest_org_post(uuid) to authenticated;

-- ---------- Verification ----------
create or replace function public.verify_org(o uuid, decision text, note text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Only Nexuss admins verify organizations.'; end if;
  if decision not in ('verified', 'declined', 'unverified') then raise exception 'Unknown decision.'; end if;
  if decision <> 'verified' and coalesce(trim(note), '') = '' then raise exception 'Say what is missing.'; end if;
  update public.organizations set verification_status = decision, verification_note = note,
    verified_by = case when decision = 'verified' then auth.uid() end, verified_at = case when decision = 'verified' then now() end
  where id = o;
end $$;
grant execute on function public.verify_org(uuid, text, text) to authenticated;

-- Proof documents: private, readable by the organization's owners and by admins.
insert into storage.buckets (id, name, public, file_size_limit) values ('org-proofs', 'org-proofs', false, 10485760) on conflict (id) do nothing;
create policy "owners upload proof" on storage.objects for insert to authenticated
  with check (bucket_id = 'org-proofs' and public.is_org_owner(((storage.foldername(name))[1])::uuid));
create policy "owners and admins read proof" on storage.objects for select to authenticated
  using (bucket_id = 'org-proofs' and (public.is_org_owner(((storage.foldername(name))[1])::uuid) or public.is_admin()));
