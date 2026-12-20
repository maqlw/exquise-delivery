-- v081: jam tenang WhatsApp. Antrean WA (wa_take_slot) tidak memberi jadwal di luar jam p_from..p_to WIB:
-- pesan yang jatuh di luar jam itu digeser ke p_from berikutnya, lalu antre dengan jeda seperti biasa.
-- Panggilan lama (hanya p_gap) tetap jalan lewat nilai bawaan.
drop function if exists public.wa_take_slot(integer);
create function public.wa_take_slot(p_gap integer, p_from integer default null, p_to integer default null)
returns timestamptz language plpgsql security definer set search_path to '' as $$
declare cur timestamptz; loc timestamp; h int;
begin
  insert into public.wa_slot (id, next_at) values (1, now()) on conflict (id) do nothing;
  select greatest(next_at, now()) into cur from public.wa_slot where id = 1 for update;
  if p_from is not null and p_to is not null and p_to > p_from then
    loc := cur at time zone 'Asia/Jakarta'; h := extract(hour from loc);
    if h < p_from or h >= p_to then
      cur := (date_trunc('day', loc) + case when h >= p_to then interval '1 day' else interval '0' end + make_interval(hours => p_from)) at time zone 'Asia/Jakarta';
    end if;
  end if;
  update public.wa_slot set next_at = cur + make_interval(secs => greatest(p_gap, 0) * (1 + random() * 0.5)) where id = 1;
  return cur;
end $$;
revoke all on function public.wa_take_slot(integer, integer, integer) from public, anon, authenticated;
grant execute on function public.wa_take_slot(integer, integer, integer) to service_role;
