insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('token-assets','token-assets',true,5242880,array['image/png','image/jpeg','image/webp','application/json'])
on conflict (id) do update set public=true,file_size_limit=5242880,allowed_mime_types=array['image/png','image/jpeg','image/webp','application/json'];

drop policy if exists "Public can read token assets" on storage.objects;
create policy "Public can read token assets" on storage.objects for select to anon, authenticated using (bucket_id='token-assets');

drop policy if exists "Creators upload own token assets" on storage.objects;
create policy "Creators upload own token assets" on storage.objects for insert to authenticated with check (bucket_id='token-assets' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Creators update own token assets" on storage.objects;
create policy "Creators update own token assets" on storage.objects for update to authenticated using (bucket_id='token-assets' and (storage.foldername(name))[1] = (select auth.uid())::text) with check (bucket_id='token-assets' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Creators delete own token assets" on storage.objects;
create policy "Creators delete own token assets" on storage.objects for delete to authenticated using (bucket_id='token-assets' and (storage.foldername(name))[1] = (select auth.uid())::text);
