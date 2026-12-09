-- =====================================================================
-- 07_proof_storage.sql: private storage for "proof" files attached when a
-- task is marked done (photos, PDFs, screenshots). Supabase free plan: 1 GB.
-- Files live under  <person id>/<file>. People upload only into their own
-- folder; they and the admin (and viewers) can open them.
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit)
values ('proof', 'proof', false, 10485760)   -- 10 MB per file
on conflict (id) do update set file_size_limit = excluded.file_size_limit;

drop policy if exists proof_insert on storage.objects;
drop policy if exists proof_read   on storage.objects;
drop policy if exists proof_delete on storage.objects;
create policy proof_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'proof' and (storage.foldername(name))[1] = public.current_person_id()::text);
create policy proof_read on storage.objects for select to authenticated
  using (bucket_id = 'proof' and (public.can_read_all() or (storage.foldername(name))[1] = public.current_person_id()::text));
create policy proof_delete on storage.objects for delete to authenticated
  using (bucket_id = 'proof' and (public.is_admin() or (storage.foldername(name))[1] = public.current_person_id()::text));
