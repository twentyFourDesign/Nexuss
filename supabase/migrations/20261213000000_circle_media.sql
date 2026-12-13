-- Milestone 2: inviting relatives, roles, claiming your own profile, and photos and media.

-- ---------- Invites ----------
-- An owner creates a short code and shares it (WhatsApp, SMS). Whoever enters it joins with the chosen role.
create table public.tree_invites (
  id uuid primary key default gen_random_uuid(),
  tree_id uuid not null references public.trees (id) on delete cascade,
  code text not null unique check (code ~ '^[A-Z2-9]{8}$'),
  role public.tree_role not null default 'editor' check (role <> 'owner'),
  note text check (char_length(note) <= 120),
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days',
  max_uses int not null default 1 check (max_uses between 1 and 50),
  uses int not null default 0,
  revoked_at timestamptz
);
create index on public.tree_invites (tree_id);

alter table public.tree_invites enable row level security;
create policy "owners see invites" on public.tree_invites for select using (public.is_tree_owner(tree_id));
create policy "owners create invites" on public.tree_invites for insert with check (public.is_tree_owner(tree_id));
create policy "owners revoke invites" on public.tree_invites for update using (public.is_tree_owner(tree_id)) with check (public.is_tree_owner(tree_id));
grant select, insert, update on public.tree_invites to authenticated;

-- What someone sees before accepting: the tree name and who invited them. Nothing else.
create or replace function public.preview_invite(invite_code text)
returns table (tree_name text, role public.tree_role, invited_by text, valid boolean)
language sql stable security definer set search_path = public as $$
  select t.name, i.role, p.display_name,
         (i.revoked_at is null and i.expires_at > now() and i.uses < i.max_uses)
  from public.tree_invites i
  join public.trees t on t.id = i.tree_id
  left join public.profiles p on p.id = i.created_by
  where i.code = upper(trim(invite_code));
$$;

-- Joins the tree. Never lowers an existing member's role.
create or replace function public.accept_invite(invite_code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare inv public.tree_invites; cur public.tree_role;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  select * into inv from public.tree_invites where code = upper(trim(invite_code)) for update;
  if not found then raise exception 'That invite code does not exist.'; end if;
  if inv.revoked_at is not null then raise exception 'This invite was cancelled.'; end if;
  if inv.expires_at <= now() then raise exception 'This invite has expired. Ask for a new one.'; end if;
  if inv.uses >= inv.max_uses then raise exception 'This invite has already been used.'; end if;
  select role into cur from public.tree_members where tree_id = inv.tree_id and user_id = auth.uid();
  if cur is null then
    insert into public.tree_members (tree_id, user_id, role) values (inv.tree_id, auth.uid(), inv.role);
  elsif cur = 'viewer' and inv.role = 'editor' then
    update public.tree_members set role = 'editor' where tree_id = inv.tree_id and user_id = auth.uid();
  end if;
  update public.tree_invites set uses = uses + 1 where id = inv.id;
  return inv.tree_id;
end $$;

grant execute on function public.preview_invite(text), public.accept_invite(text) to authenticated;

-- Members can leave a tree, but the last owner cannot.
create policy "members leave" on public.tree_members for delete using (user_id = auth.uid() and role <> 'owner');

-- An owner cannot demote or remove themselves if they are the only owner.
create or replace function public.keep_an_owner() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.role = 'owner' and (tg_op = 'DELETE' or new.role <> 'owner') then
    if not exists (select 1 from public.tree_members where tree_id = old.tree_id and role = 'owner' and user_id <> old.user_id) then
      raise exception 'A family tree needs at least one owner.';
    end if;
  end if;
  return coalesce(new, old);
end $$;
create trigger tree_members_keep_owner before update or delete on public.tree_members
  for each row execute function public.keep_an_owner();

-- Any member, viewers included, may link themselves to an unclaimed person in the tree ("This is me").
create or replace function public.claim_person(person uuid)
returns void language plpgsql security definer set search_path = public as $$
declare t uuid;
begin
  select tree_id into t from public.people where id = person and deleted_at is null and linked_user_id is null;
  if t is null then raise exception 'This person is already claimed or no longer exists.'; end if;
  if not public.is_tree_member(t) then raise exception 'You are not in this family tree.'; end if;
  if exists (select 1 from public.people where tree_id = t and linked_user_id = auth.uid() and deleted_at is null) then
    raise exception 'You are already linked to someone in this tree.';
  end if;
  update public.people set linked_user_id = auth.uid() where id = person;
end $$;
grant execute on function public.claim_person(uuid) to authenticated;

-- ---------- Media ----------
create table public.media (
  id uuid primary key,
  tree_id uuid not null references public.trees (id) on delete cascade,
  kind text not null check (kind in ('photo', 'audio', 'document')),
  storage_path text not null check (storage_path like tree_id::text || '/%'),
  mime_type text,
  width int, height int, duration_ms int, size_bytes bigint,
  caption text check (char_length(caption) <= 500),
  taken_date text check (taken_date ~ '^\d{4}(-\d{2}(-\d{2})?)?$'),
  language text,
  person_ids uuid[] not null default '{}',
  record_id uuid references public.records (id) on delete set null,
  created_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index on public.media (tree_id, updated_at);
create trigger media_touch before insert or update on public.media for each row execute function public.touch_updated_at();

alter table public.people add column photo_media_id uuid references public.media (id) on delete set null;

alter table public.media enable row level security;
create policy "members read media" on public.media for select using (public.is_tree_member(tree_id));
create policy "editors add media" on public.media for insert with check (public.can_edit_tree(tree_id));
create policy "editors change media" on public.media for update using (public.can_edit_tree(tree_id)) with check (public.can_edit_tree(tree_id));
grant select, insert, update on public.media to authenticated;

-- Files live in a private bucket under <tree_id>/<media_id>.<ext>; access follows tree membership.
insert into storage.buckets (id, name, public, file_size_limit)
values ('media', 'media', false, 52428800)
on conflict (id) do nothing;

create policy "members read tree files" on storage.objects for select to authenticated
  using (bucket_id = 'media' and public.is_tree_member(((storage.foldername(name))[1])::uuid));
create policy "editors upload tree files" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and public.can_edit_tree(((storage.foldername(name))[1])::uuid));
create policy "editors replace tree files" on storage.objects for update to authenticated
  using (bucket_id = 'media' and public.can_edit_tree(((storage.foldername(name))[1])::uuid));
