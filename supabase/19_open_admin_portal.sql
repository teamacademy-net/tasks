-- =====================================================================
-- 19_open_admin_portal.sql
-- Turns on the OPEN admin portal: https://teamacademy-net.github.io/tasks/admin/
-- No sign-in and no code. Anyone who has or finds this address is admin
-- (sees everything, can assign, edit and delete people). Chosen on purpose
-- for the development phase. Your own admin link keeps working.
-- To switch the open portal OFF again, run:
--   delete from public.admin_keys where key_hash = encode(sha256(convert_to('TeamAcademyOpenAdminPortal', 'utf8')), 'hex');
-- (or run 18, which cancels every admin link and makes you a new one).
-- =====================================================================
insert into public.admin_keys (key_hash)
values (encode(sha256(convert_to('TeamAcademyOpenAdminPortal', 'utf8')), 'hex'))
on conflict do nothing;
select 'https://teamacademy-net.github.io/tasks/admin/' as "OPEN ADMIN PORTAL is on";
