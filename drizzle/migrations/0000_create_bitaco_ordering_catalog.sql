create type public.app_role as enum ('admin');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = _user_id and role = _role
  )
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create policy "Users can read their own admin roles"
on public.user_roles for select to authenticated
using ((select auth.uid()) = user_id);

create table public.categories (
  id text primary key,
  name text not null unique,
  description text not null default '',
  image text not null default '',
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select on public.categories to anon;
grant select, insert, update, delete on public.categories to authenticated;
grant all on public.categories to service_role;
alter table public.categories enable row level security;

create policy "Anyone can browse active categories"
on public.categories for select to anon
using (is_active = true);
create policy "Admins can read every category"
on public.categories for select to authenticated
using ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins can create categories"
on public.categories for insert to authenticated
with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins can update categories"
on public.categories for update to authenticated
using ((select public.has_role((select auth.uid()), 'admin')))
with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins can delete categories"
on public.categories for delete to authenticated
using ((select public.has_role((select auth.uid()), 'admin')));

create table public.products (
  id text primary key,
  category_id text not null references public.categories(id) on delete restrict,
  name text not null,
  unit text not null,
  price_iqd integer not null check (price_iqd >= 0),
  description text not null default '',
  image text not null default '',
  available boolean not null default true,
  stock_quantity integer check (stock_quantity is null or stock_quantity >= 0),
  featured boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select on public.products to anon;
grant select, insert, update, delete on public.products to authenticated;
grant all on public.products to service_role;
alter table public.products enable row level security;
create index products_category_id_idx on public.products (category_id);
create index products_catalog_order_idx on public.products (sort_order, name);

create policy "Anyone can browse products"
on public.products for select to anon
using (true);
create policy "Admins can create products"
on public.products for insert to authenticated
with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins can update products"
on public.products for update to authenticated
using ((select public.has_role((select auth.uid()), 'admin')))
with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins can delete products"
on public.products for delete to authenticated
using ((select public.has_role((select auth.uid()), 'admin')));

create table public.store_settings (
  id boolean primary key default true check (id = true),
  whatsapp_number text not null default '',
  delivery_fee_iqd integer check (delivery_fee_iqd is null or delivery_fee_iqd >= 0),
  delivery_zones text not null default '',
  minimum_order_iqd integer not null default 0 check (minimum_order_iqd >= 0),
  delivery_window text not null default '',
  store_phone text not null default '',
  store_address text not null default '',
  opening_hours text not null default '',
  updated_at timestamptz not null default now()
);
grant select on public.store_settings to anon;
grant select, update on public.store_settings to authenticated;
grant all on public.store_settings to service_role;
alter table public.store_settings enable row level security;

create policy "Anyone can read store ordering settings"
on public.store_settings for select to anon
using (true);
create policy "Admins can read store settings"
on public.store_settings for select to authenticated
using ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins can update store settings"
on public.store_settings for update to authenticated
using ((select public.has_role((select auth.uid()), 'admin')))
with check ((select public.has_role((select auth.uid()), 'admin')));

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
create trigger categories_set_updated_at before update on public.categories
for each row execute function public.set_updated_at();
create trigger products_set_updated_at before update on public.products
for each row execute function public.set_updated_at();
create trigger store_settings_set_updated_at before update on public.store_settings
for each row execute function public.set_updated_at();

create policy "Admins can upload product images"
on storage.objects for insert to authenticated
with check (bucket_id = 'product-images' and (select public.has_role((select auth.uid()), 'admin')));
create policy "Admins can read product images"
on storage.objects for select to authenticated
using (bucket_id = 'product-images' and (select public.has_role((select auth.uid()), 'admin')));
create policy "Admins can update product images"
on storage.objects for update to authenticated
using (bucket_id = 'product-images' and (select public.has_role((select auth.uid()), 'admin')))
with check (bucket_id = 'product-images' and (select public.has_role((select auth.uid()), 'admin')));
create policy "Admins can delete product images"
on storage.objects for delete to authenticated
using (bucket_id = 'product-images' and (select public.has_role((select auth.uid()), 'admin')));

insert into public.categories (id, name, description, image, sort_order) values
  ('fresh-produce', 'Fresh Produce', 'Daily picked seasonal fruits and vegetables', 'local:prod-pomegranates.jpg', 10),
  ('pantry-grains', 'Pantry & Grains', 'Basmati rice, olive oil, and everyday staples', 'local:prod-olive-oil.jpg', 20),
  ('dairy-bakery', 'Dairy & Bakery', 'Strained labneh and warm morning samoon', 'local:prod-samoon.jpg', 30),
  ('beverages', 'Beverages', 'Ceylon black tea and cardamom-roast coffee', 'local:prod-tea.jpg', 40),
  ('household', 'Household', 'Kitchen cleaning and daily home essentials', 'local:prod-paper-towels.jpg', 50);

insert into public.products (id, category_id, name, unit, price_iqd, description, image, featured, sort_order) values
  ('duhok-mountain-tomatoes', 'fresh-produce', 'Duhok Mountain Tomatoes', '1 kg', 1500, 'Sun-ripened vine tomatoes, firm and sweet for daily salads and stews.', 'local:prod-tomatoes.jpg', true, 10),
  ('kurdish-pomegranates', 'fresh-produce', 'Kurdish Pomegranates', '1 kg', 3500, 'Ruby-red seasonal pomegranates bursting with crisp, sweet-tart seeds.', 'local:prod-pomegranates.jpg', true, 20),
  ('crisp-green-cucumbers', 'fresh-produce', 'Crisp Green Cucumbers', '1 kg', 1250, 'Tender, thin-skinned cucumbers ideal for fresh salads and yogurt dips.', 'local:prod-cucumbers.jpg', false, 30),
  ('long-grain-basmati-rice', 'pantry-grains', 'Long-Grain Basmati Rice', '5 kg', 11500, 'Aromatic extra-long basmati grains that steam fluffy and separate every time.', 'local:prod-rice.jpg', true, 40),
  ('cold-pressed-olive-oil', 'pantry-grains', 'Cold-Pressed Olive Oil', '1 L', 14000, 'Smooth extra-virgin olive oil suited for mezze, salads, and everyday cooking.', 'local:prod-olive-oil.jpg', true, 50),
  ('red-split-lentils', 'pantry-grains', 'Red Split Lentils', '1 kg', 2750, 'Cleaned, quick-cooking red lentils for comforting traditional lentil soup.', 'local:prod-lentils.jpg', false, 60),
  ('thick-natural-labneh', 'dairy-bakery', 'Thick Natural Labneh', '500 g', 3000, 'Rich, creamy strained yogurt ready to serve with olive oil and za''atar.', 'local:prod-labneh.jpg', true, 70),
  ('fresh-samoon-bread', 'dairy-bakery', 'Fresh Samoon Bread', '6 pcs', 1000, 'Golden diamond-shaped Iraqi flatbread baked fresh each morning.', 'local:prod-samoon.jpg', false, 80),
  ('ceylon-black-tea', 'beverages', 'Ceylon Loose-Leaf Black Tea', '500 g', 6500, 'Full-bodied amber black tea leaves crafted for fragrant daily istikan pours.', 'local:prod-tea.jpg', true, 90),
  ('cardamom-arabic-coffee', 'beverages', 'Cardamom Arabic Coffee', '250 g', 5500, 'Finely ground dark-roast coffee blended with aromatic green cardamom.', 'local:prod-coffee.jpg', false, 100),
  ('lemon-dishwashing-liquid', 'household', 'Lemon Dishwashing Liquid', '1 L', 2500, 'Concentrated grease-cutting dish soap with a fresh citrus finish.', 'local:prod-dish-soap.jpg', false, 110),
  ('kitchen-paper-towels', 'household', '2-Ply Kitchen Paper Towels', '6 rolls', 4500, 'Strong, absorbent embossed rolls built for everyday kitchen cleanup.', 'local:prod-paper-towels.jpg', false, 120);

insert into public.store_settings (id) values (true);