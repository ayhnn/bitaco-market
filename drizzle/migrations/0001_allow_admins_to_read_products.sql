-- Allow authenticated administrators to load the complete product catalog in the admin panel.
-- Keep public storefront reads unchanged and preserve role-based authorization.
drop policy if exists "Admins can read every product" on public.products;
create policy "Admins can read every product"
on public.products
for select
to authenticated
using ((select private.has_role((select auth.uid()), 'admin')));