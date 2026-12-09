-- v065: sampai 5 nomor WhatsApp (app_secrets fonnte_token = nomor aktif, fonnte_token_2..5 = antrean berikutnya).
-- Gantian terjadwal: settings.wa_rotate = {days, at}. Fungsi ini "mengklaim" giliran secara atomik supaya
-- dua pengiriman bersamaan tidak memutar nomor dua kali. at kosong = mulai hitung dari sekarang (tidak langsung ganti).
create or replace function public.wa_rotate_due(p_days int) returns boolean
language plpgsql security definer set search_path = '' as $$
declare a timestamptz;
begin
  if coalesce(p_days, 0) <= 0 then return false; end if;
  select nullif(value->>'at', '')::timestamptz into a from public.settings where key = 'wa_rotate' for update;
  if a is null then
    update public.settings set value = coalesce(value, '{}') || jsonb_build_object('at', now()) where key = 'wa_rotate';
    return false;
  end if;
  if a > now() - make_interval(days => p_days) then return false; end if;
  update public.settings set value = value || jsonb_build_object('at', now()) where key = 'wa_rotate';
  return true;
end $$;
revoke execute on function public.wa_rotate_due(int) from public, anon, authenticated;
