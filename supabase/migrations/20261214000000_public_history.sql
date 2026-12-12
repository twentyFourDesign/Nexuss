-- Milestone 3: public Timeline, Country history, Memorable Dates and admin review.

-- ---------- Admins ----------
create table public.app_admins (user_id uuid primary key references auth.users (id) on delete cascade, added_at timestamptz not null default now());
alter table public.app_admins enable row level security;
create policy "admins see admins" on public.app_admins for select using (user_id = auth.uid());
grant select on public.app_admins to authenticated;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.app_admins where user_id = auth.uid());
$$;
grant execute on function public.is_admin() to authenticated, anon;

-- ---------- Country history and Memorable Dates ----------
-- One table for both. Country history groups entries by category; Memorable Dates finds them by
-- subject, year and day of the year ("Today in History").
create table public.history_entries (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 3 and 200),
  body text not null default '' check (char_length(body) <= 10000),
  event_date text check (event_date ~ '^\d{4}(-\d{2}(-\d{2})?)?$'),
  year int, month smallint, day smallint,
  recurring boolean not null default false,
  place text check (char_length(place) <= 120),
  category text not null check (category in ('news', 'date', 'event', 'milestone', 'government', 'politics', 'people')),
  subjects text[] not null default '{}' check (subjects <@ array['education','politics','health','military','war','heroes','tourism','literature','culture','security','big-news','sports','economy','science']::text[] and cardinality(subjects) <= 3),
  sources jsonb not null default '[]' check (jsonb_typeof(sources) = 'array'),
  status text not null default 'pending' check (status in ('pending', 'changes', 'approved', 'declined')),
  featured boolean not null default false,
  review_note text check (char_length(review_note) <= 1000),
  submitted_by uuid references auth.users (id) on delete set null default auth.uid(),
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.history_entries (status, month, day);
create index on public.history_entries (status, year);
create index on public.history_entries (status, category);
create index on public.history_entries using gin (subjects);

-- Keeps year/month/day in step with event_date, and stops contributors from approving their own entries.
create or replace function public.guard_history_entry() returns trigger
language plpgsql security definer set search_path = public as $$
declare admin boolean := public.is_admin();
begin
  new.year := nullif(split_part(coalesce(new.event_date, ''), '-', 1), '')::int;
  new.month := nullif(split_part(coalesce(new.event_date, ''), '-', 2), '')::smallint;
  new.day := nullif(split_part(coalesce(new.event_date, ''), '-', 3), '')::smallint;
  new.updated_at := now();
  if not admin then
    if jsonb_array_length(new.sources) = 0 then raise exception 'Add at least one source.'; end if;
    if tg_op = 'UPDATE' and old.status not in ('pending', 'changes') then raise exception 'This entry has already been reviewed.'; end if;
    new.status := 'pending';
    new.featured := false;
    new.review_note := case when tg_op = 'UPDATE' then old.review_note else null end;
    new.reviewed_by := case when tg_op = 'UPDATE' then old.reviewed_by else null end;
    new.reviewed_at := case when tg_op = 'UPDATE' then old.reviewed_at else null end;
    new.published_at := null;
    new.submitted_by := case when tg_op = 'UPDATE' then old.submitted_by else auth.uid() end;
  elsif new.status = 'approved' and (tg_op = 'INSERT' or old.status <> 'approved') then
    new.published_at := now();
    new.reviewed_by := auth.uid();
    new.reviewed_at := now();
  end if;
  return new;
end $$;
create trigger history_entries_guard before insert or update on public.history_entries
  for each row execute function public.guard_history_entry();

alter table public.history_entries enable row level security;
create policy "anyone reads approved history" on public.history_entries for select to anon, authenticated
  using (status = 'approved' or submitted_by = auth.uid() or public.is_admin());
create policy "signed-in users suggest entries" on public.history_entries for insert to authenticated with check (true);
create policy "contributors edit while in review; admins edit all" on public.history_entries for update to authenticated
  using (public.is_admin() or (submitted_by = auth.uid() and status in ('pending', 'changes')));
create policy "admins delete" on public.history_entries for delete to authenticated using (public.is_admin());
grant select on public.history_entries to anon;
grant select, insert, update, delete on public.history_entries to authenticated;

create or replace function public.review_history_entry(entry uuid, decision text, note text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Only Nexuss admins can review entries.'; end if;
  if decision not in ('approved', 'changes', 'declined') then raise exception 'Unknown decision.'; end if;
  if decision in ('changes', 'declined') and coalesce(trim(note), '') = '' then raise exception 'Tell the contributor what to change.'; end if;
  update public.history_entries set status = decision, review_note = note where id = entry;
  if not found then raise exception 'Entry not found.'; end if;
end $$;
grant execute on function public.review_history_entry(uuid, text, text) to authenticated;

-- ---------- Public Timeline ----------
create table public.public_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  author_name text check (char_length(author_name) <= 120),
  tree_id uuid references public.trees (id) on delete set null,
  source_record_id uuid,
  title text not null check (char_length(title) between 1 and 200),
  body text not null default '' check (char_length(body) <= 20000),
  event_date text check (event_date ~ '^\d{4}(-\d{2}(-\d{2})?)?$'),
  place text,
  kind text not null default 'story' check (kind in ('story', 'milestone', 'document', 'photo')),
  history_entry_id uuid references public.history_entries (id) on delete set null,
  allow_comments boolean not null default true,
  status text not null default 'public' check (status in ('public', 'hidden', 'removed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.public_posts (status, created_at desc);
create index on public.public_posts (history_entry_id);

create or replace function public.guard_post() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if tg_op = 'INSERT' then
    new.author_id := auth.uid();
    if new.tree_id is not null and not public.is_tree_member(new.tree_id) then raise exception 'You can only share from your own family tree.'; end if;
    if new.status <> 'public' then new.status := 'public'; end if;
  else
    new.author_id := old.author_id;
    -- Only admins remove posts, and only admins bring a removed post back.
    if not public.is_admin() and (new.status = 'removed' or old.status = 'removed') then raise exception 'This post was removed by Nexuss.'; end if;
  end if;
  return new;
end $$;
create trigger public_posts_guard before insert or update on public.public_posts for each row execute function public.guard_post();

alter table public.public_posts enable row level security;
create policy "anyone reads public posts" on public.public_posts for select to anon, authenticated
  using (status = 'public' or author_id = auth.uid() or public.is_admin());
create policy "members share" on public.public_posts for insert to authenticated with check (true);
create policy "authors and admins change posts" on public.public_posts for update to authenticated
  using (author_id = auth.uid() or public.is_admin());
grant select on public.public_posts to anon;
grant select, insert, update on public.public_posts to authenticated;

create table public.post_reactions (
  post_id uuid not null references public.public_posts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
alter table public.post_reactions enable row level security;
create policy "read reactions" on public.post_reactions for select to authenticated using (true);
create policy "react as yourself" on public.post_reactions for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.public_posts p where p.id = post_id and p.status = 'public'));
create policy "remove own reaction" on public.post_reactions for delete to authenticated using (user_id = auth.uid());
grant select, insert, delete on public.post_reactions to authenticated;

create table public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.public_posts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  author_name text check (char_length(author_name) <= 120),
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index on public.post_comments (post_id, created_at);
alter table public.post_comments enable row level security;
create policy "read comments on visible posts" on public.post_comments for select to authenticated
  using (deleted_at is null and exists (select 1 from public.public_posts p where p.id = post_id and (p.status = 'public' or p.author_id = auth.uid())));
create policy "comment where allowed" on public.post_comments for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.public_posts p where p.id = post_id and p.status = 'public' and p.allow_comments));
create policy "delete own comment, or as post author or admin" on public.post_comments for update to authenticated
  using (user_id = auth.uid() or public.is_admin() or exists (select 1 from public.public_posts p where p.id = post_id and p.author_id = auth.uid()));
grant select, insert, update on public.post_comments to authenticated;

-- Counts for a page of posts, without exposing who reacted.
create or replace function public.post_stats(ids uuid[])
returns table (post_id uuid, reactions int, comments int, mine boolean)
language sql stable security definer set search_path = public as $$
  select p.id,
    (select count(*)::int from public.post_reactions r where r.post_id = p.id),
    (select count(*)::int from public.post_comments c where c.post_id = p.id and c.deleted_at is null),
    exists (select 1 from public.post_reactions r where r.post_id = p.id and r.user_id = auth.uid())
  from public.public_posts p where p.id = any(ids) and (p.status = 'public' or p.author_id = auth.uid());
$$;
grant execute on function public.post_stats(uuid[]) to authenticated;

-- ---------- Reports ----------
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('post', 'comment', 'entry')),
  target_id uuid not null,
  reason text not null check (char_length(reason) between 3 and 500),
  reporter uuid references auth.users (id) on delete set null default auth.uid(),
  status text not null default 'open' check (status in ('open', 'resolved')),
  created_at timestamptz not null default now()
);
alter table public.reports enable row level security;
create policy "report as yourself" on public.reports for insert to authenticated with check (reporter = auth.uid() and status = 'open');
create policy "see own reports; admins see all" on public.reports for select to authenticated using (reporter = auth.uid() or public.is_admin());
create policy "admins resolve" on public.reports for update to authenticated using (public.is_admin());
grant select, insert, update on public.reports to authenticated;
