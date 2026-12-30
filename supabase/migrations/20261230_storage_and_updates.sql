-- ============================================================================
-- Incremental Migration: 20261230_storage_and_updates.sql
-- Safe to run on an existing project that already applied schema.sql.
--   1. Allows empty start_date on experience (avoid inventing missing dates)
--   2. Creates/configures the `portfolio-assets` Storage bucket & RLS policies
-- ============================================================================

-- 1. Relax experience.start_date so entries without dates stay empty cleanly
alter table public.experience
  alter column start_date set default '';

alter table public.experience
  drop constraint if exists experience_start_date_check;

alter table public.experience
  add constraint experience_start_date_check check (char_length(start_date) <= 40);

-- 2. Storage bucket & admin-only write policies
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'portfolio-assets',
  'portfolio-assets',
  true,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf']
)
on conflict (id) do update
set public = true,
    file_size_limit = 10485760,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf'];

drop policy if exists "portfolio_assets_public_read" on storage.objects;
create policy "portfolio_assets_public_read"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'portfolio-assets');

drop policy if exists "portfolio_assets_admin_insert" on storage.objects;
create policy "portfolio_assets_admin_insert"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'portfolio-assets' and public.is_admin());

drop policy if exists "portfolio_assets_admin_update" on storage.objects;
create policy "portfolio_assets_admin_update"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'portfolio-assets' and public.is_admin())
  with check (bucket_id = 'portfolio-assets' and public.is_admin());

drop policy if exists "portfolio_assets_admin_delete" on storage.objects;
create policy "portfolio_assets_admin_delete"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'portfolio-assets' and public.is_admin());
