-- Milestone 5: store, orders, Paystack payments and plans.
-- Prices live here and are computed on the server; the app never sends an amount it expects to be charged.
-- All prices below are placeholders until Nexuss sets real ones.

create table public.app_settings (key text primary key, value jsonb not null);
alter table public.app_settings enable row level security;
create policy "anyone reads settings" on public.app_settings for select using (true);
grant select on public.app_settings to authenticated, anon;
insert into public.app_settings values
  ('free_people_limit', '25'),
  ('delivery_fee', '{"NGN": {"Lagos": 300000, "other": 500000}, "USD": {"Lagos": 300, "other": 500}}');

create table public.products (
  id text primary key,
  kind text not null check (kind in ('poster', 'book', 'program', 'reunion', 'plan')),
  title text not null,
  description text not null default '',
  price_ngn int not null check (price_ngn > 0),          -- kobo
  price_usd int check (price_usd > 0),                    -- cents
  options jsonb not null default '[]',                    -- [{ "name": "Size", "values": ["A2", "A1"] }]
  physical boolean not null default true,
  plan text check (plan in ('plus', 'family')),
  plan_months int check (plan_months > 0),
  active boolean not null default true,
  sort int not null default 0
);
alter table public.products enable row level security;
create policy "anyone reads active products" on public.products for select using (active or public.is_admin());
create policy "admins manage products" on public.products for all using (public.is_admin()) with check (public.is_admin());
grant select on public.products to authenticated, anon;
grant insert, update on public.products to authenticated;

insert into public.products (id, kind, title, description, price_ngn, price_usd, options, physical, plan, plan_months, sort) values
  ('poster', 'poster', 'Family tree poster', 'Your tree printed on heavy matte paper, up to five generations.', 1250000, 1500, '[{"name":"Size","values":["A2","A1"]},{"name":"Frame","values":["No frame","Black frame","Wood frame"]}]', true, null, null, 1),
  ('book', 'book', 'Family history book', 'A hardcover book of your tree, stories and photos. 64 pages.', 3800000, 4200, '[{"name":"Copies","values":["1","2","5"]}]', true, null, null, 2),
  ('program', 'program', 'Ceremony programme', 'Printed programmes for a funeral, wedding or naming ceremony, with the family tree inside. 100 copies.', 2500000, 2800, '[{"name":"Ceremony","values":["Funeral","Wedding","Naming"]}]', true, null, null, 3),
  ('reunion', 'reunion', 'Reunion kit', 'Family tree banner, 20 shirts with the family name, and name tags.', 6000000, 6500, '[{"name":"Shirt sizes","values":["Mixed","Mostly adult","Mostly children"]}]', true, null, null, 4),
  ('plan-plus', 'plan', 'Nexuss Plus, 1 month', 'Unlimited people, all hints, and photo restoration.', 250000, 300, '[]', false, 'plus', 1, 10),
  ('plan-plus-year', 'plan', 'Nexuss Plus, 12 months', 'Unlimited people, all hints, and photo restoration. Two months free.', 2500000, 3000, '[]', false, 'plus', 12, 11),
  ('plan-family', 'plan', 'Family plan, 1 month', 'Everything in Plus for up to 6 relatives in the family circle.', 550000, 650, '[]', false, 'family', 1, 12),
  ('plan-family-year', 'plan', 'Family plan, 12 months', 'Everything in Plus for up to 6 relatives. Two months free.', 5500000, 6500, '[]', false, 'family', 12, 13);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  tree_id uuid references public.trees (id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed', 'cancelled', 'fulfilled')),
  currency text not null check (currency in ('NGN', 'USD')),
  items jsonb not null,
  subtotal int not null,
  delivery_fee int not null default 0,
  total int not null check (total > 0),
  delivery jsonb,
  reference text not null unique,
  paystack_id bigint,
  paid_at timestamptz,
  fulfilment_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.orders (user_id, created_at desc);
alter table public.orders enable row level security;
create policy "buyers see their orders; admins see all" on public.orders for select using (user_id = auth.uid() or public.is_admin());
create policy "admins update fulfilment" on public.orders for update using (public.is_admin());
grant select, update on public.orders to authenticated;

-- Creates an order with prices from the products table.
-- items: [{ "product_id": "poster", "qty": 1, "options": {"Size": "A2"} }]
-- delivery: { "name", "phone", "address", "city", "state" } for physical items (Nigeria only).
create or replace function public.create_order(items jsonb, currency text, delivery jsonb default null, tree uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare it jsonb; p public.products; q int; sub int := 0; fee int := 0; lines jsonb := '[]'; physical boolean := false; unit int; oid uuid; fees jsonb;
begin
  if auth.uid() is null then raise exception 'Sign in to buy.'; end if;
  if currency not in ('NGN', 'USD') then raise exception 'Unsupported currency.'; end if;
  if jsonb_typeof(items) <> 'array' or jsonb_array_length(items) = 0 or jsonb_array_length(items) > 20 then raise exception 'Your cart is empty.'; end if;
  if tree is not null and not public.is_tree_member(tree) then raise exception 'You are not in that family tree.'; end if;
  for it in select * from jsonb_array_elements(items) loop
    select * into p from public.products where id = it->>'product_id' and active;
    if not found then raise exception 'A product in your cart is no longer available.'; end if;
    q := coalesce((it->>'qty')::int, 1);
    if q < 1 or q > 20 then raise exception 'Quantity must be between 1 and 20.'; end if;
    if p.kind = 'plan' and tree is null then raise exception 'Choose the family tree the plan is for.'; end if;
    unit := case when currency = 'NGN' then p.price_ngn else p.price_usd end;
    if unit is null then raise exception '% is not sold in %.', p.title, currency; end if;
    sub := sub + unit * q;
    physical := physical or p.physical;
    lines := lines || jsonb_build_object('product_id', p.id, 'title', p.title, 'qty', q, 'unit_amount', unit, 'options', coalesce(it->'options', '{}'), 'plan', p.plan, 'plan_months', p.plan_months);
  end loop;
  if physical then
    if delivery is null or coalesce(trim(delivery->>'name'), '') = '' or coalesce(trim(delivery->>'phone'), '') = '' or coalesce(trim(delivery->>'address'), '') = '' or coalesce(trim(delivery->>'state'), '') = '' then
      raise exception 'Add a delivery name, phone number, address and state.';
    end if;
    select value into fees from public.app_settings where key = 'delivery_fee';
    fee := coalesce((fees->currency->>(case when delivery->>'state' = 'Lagos' then 'Lagos' else 'other' end))::int, 0);
  end if;
  insert into public.orders (user_id, tree_id, currency, items, subtotal, delivery_fee, total, delivery, reference)
  values (auth.uid(), tree, currency, lines, sub, fee, sub + fee, case when physical then delivery end, 'NX-' || upper(replace(gen_random_uuid()::text, '-', '')))
  returning id into oid;
  return oid;
end $$;
grant execute on function public.create_order(jsonb, text, jsonb, uuid) to authenticated;

create or replace function public.cancel_order(o uuid) returns void
language sql security definer set search_path = public as $$
  update public.orders set status = 'cancelled', updated_at = now() where id = o and user_id = auth.uid() and status = 'pending';
$$;
grant execute on function public.cancel_order(uuid) to authenticated;

-- ---------- Plans ----------
create table public.tree_plans (
  tree_id uuid primary key references public.trees (id) on delete cascade,
  plan text not null check (plan in ('plus', 'family')),
  expires_at timestamptz not null,
  updated_at timestamptz not null default now()
);
alter table public.tree_plans enable row level security;
create policy "members see their plan" on public.tree_plans for select using (public.is_tree_member(tree_id));
grant select on public.tree_plans to authenticated;

-- Called by the payment functions (service role) once Paystack confirms a payment. Safe to call twice.
create or replace function public.mark_order_paid(ref text, paystack_tx bigint, paid_amount int, paid_currency text)
returns text language plpgsql security definer set search_path = public as $$
declare o public.orders; line jsonb; months int;
begin
  select * into o from public.orders where reference = ref for update;
  if not found then return 'unknown-order'; end if;
  if o.status in ('paid', 'fulfilled') then return 'already-paid'; end if;
  if paid_amount <> o.total or paid_currency <> o.currency then
    update public.orders set status = 'failed', fulfilment_note = 'Amount or currency did not match', updated_at = now() where id = o.id;
    return 'amount-mismatch';
  end if;
  update public.orders set status = 'paid', paid_at = now(), paystack_id = paystack_tx, updated_at = now() where id = o.id;
  for line in select * from jsonb_array_elements(o.items) loop
    if line->>'plan' is not null then
      months := (line->>'plan_months')::int * (line->>'qty')::int;
      insert into public.tree_plans (tree_id, plan, expires_at) values (o.tree_id, line->>'plan', now() + make_interval(months => months))
      on conflict (tree_id) do update set
        plan = case when excluded.plan = 'family' or public.tree_plans.plan = 'family' then 'family' else 'plus' end,
        expires_at = greatest(public.tree_plans.expires_at, now()) + make_interval(months => months),
        updated_at = now();
    end if;
  end loop;
  return 'paid';
end $$;
revoke all on function public.mark_order_paid(text, bigint, int, text) from public, anon, authenticated;

create or replace function public.has_active_plan(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.tree_plans where tree_id = t and expires_at > now());
$$;
grant execute on function public.has_active_plan(uuid) to authenticated;

-- Free trees hold a limited number of people (app_settings.free_people_limit).
create or replace function public.enforce_people_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare lim int; n int;
begin
  if new.deleted_at is not null or public.has_active_plan(new.tree_id) then return new; end if;
  select (value #>> '{}')::int into lim from public.app_settings where key = 'free_people_limit';
  select count(*) into n from public.people where tree_id = new.tree_id and deleted_at is null and id <> new.id;
  if lim is not null and n >= lim then
    raise exception 'The free plan holds % people. Upgrade to Plus to add more.', lim using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger people_limit before insert on public.people for each row execute function public.enforce_people_limit();

-- The Paystack checkout link, kept so a buyer who comes back can finish paying (Paystack refuses a reused reference).
alter table public.orders add column checkout_url text;
