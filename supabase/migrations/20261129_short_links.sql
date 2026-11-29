-- v050: link pantau internal jadi pendek (/p/<10 karakter>, dulu /pantau/<32 karakter>). 62^10 kemungkinan: tetap tidak bisa ditebak.
-- Token lama tetap berlaku sampai admin menekan "Buat link baru".
create or replace function public.internal_link(p_action text default 'get') returns text
language plpgsql security definer set search_path = '' as $$
declare t text; b bytea := extensions.gen_random_bytes(10);
begin
  if not public.is_admin() then raise exception 'Hanya pemilik atau admin'; end if;
  if p_action = 'new' then
    select string_agg(substr('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789', 1 + get_byte(b, i) % 62, 1), '') into t from generate_series(0, 9) i;
    insert into public.app_secrets (key, value, updated_at, updated_by) values ('internal_track', t, now(), auth.uid())
      on conflict (key) do update set value = excluded.value, updated_at = now(), updated_by = auth.uid();
  elsif p_action = 'off' then
    delete from public.app_secrets where key = 'internal_track';
  end if;
  select value into t from public.app_secrets where key = 'internal_track';
  return t;
end $$;
