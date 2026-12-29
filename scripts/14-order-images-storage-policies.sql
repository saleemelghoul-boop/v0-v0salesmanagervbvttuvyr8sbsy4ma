-- Storage policies for the shared public bucket "order-images".
-- The app authenticates users against its own users table and talks to Supabase
-- with the public anon key, so Storage requests run as role "anon".
-- Upsert overwrites need SELECT + UPDATE in addition to INSERT, and removing
-- replaced images calls storage.remove(), which needs DELETE.
-- Run once in the Supabase SQL editor (project owner / postgres).

drop policy if exists "order_images_read" on storage.objects;
create policy "order_images_read"
on storage.objects for select
to anon, authenticated
using (bucket_id = 'order-images');

drop policy if exists "order_images_insert" on storage.objects;
create policy "order_images_insert"
on storage.objects for insert
to anon, authenticated
with check (bucket_id = 'order-images');

drop policy if exists "order_images_update" on storage.objects;
create policy "order_images_update"
on storage.objects for update
to anon, authenticated
using (bucket_id = 'order-images')
with check (bucket_id = 'order-images');

drop policy if exists "order_images_delete" on storage.objects;
create policy "order_images_delete"
on storage.objects for delete
to anon, authenticated
using (bucket_id = 'order-images');
