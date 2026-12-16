alter table public.products
add column original_price_iqd integer;

alter table public.products
add constraint products_original_price_iqd_check
check (original_price_iqd is null or original_price_iqd >= price_iqd);
