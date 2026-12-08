-- v061: WhatsApp tidak dikirim sekaligus. Tiap pesan mendapat "slot" waktu: pesan pertama langsung, berikutnya
-- dijadwalkan (parameter schedule Fonnte) berjarak jeda + acak 0-50%, supaya nomor tidak di-banned karena kirim beruntun.
create table if not exists public.wa_slot (id int primary key default 1 check (id = 1), next_at timestamptz not null default now());
alter table public.wa_slot enable row level security; -- tanpa policy: hanya fungsi server

create or replace function public.wa_take_slot(p_gap int) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare cur timestamptz;
begin
  insert into public.wa_slot (id, next_at) values (1, now()) on conflict (id) do nothing;
  select greatest(next_at, now()) into cur from public.wa_slot where id = 1 for update; -- antre: aman walau banyak kurir menekan bersamaan
  update public.wa_slot set next_at = cur + make_interval(secs => greatest(p_gap, 0) * (1 + random() * 0.5)) where id = 1;
  return cur;
end $$;
revoke execute on function public.wa_take_slot(int) from public, anon, authenticated;
