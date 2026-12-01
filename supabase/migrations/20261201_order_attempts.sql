-- v058: riwayat pengiriman gagal yang dijadwalkan ulang (untuk biaya kirim ulang). Satu baris = satu percobaan kirim yang gagal.
create table if not exists public.order_attempts (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  ship_date date not null,            -- tanggal kirim percobaan yang gagal
  via text, courier_name text, address text, sent_at timestamptz, fail_reason text,
  llm_order_id text, cost int,        -- biaya kirim percobaan itu (Rp), diisi admin; default ongkir Lalamove
  new_date date not null,             -- dijadwalkan ulang ke tanggal ini
  created_by uuid default auth.uid(), created_at timestamptz not null default now()
);
create index if not exists order_attempts_order on public.order_attempts(order_id);
create index if not exists order_attempts_date on public.order_attempts(ship_date);
alter table public.order_attempts enable row level security;
drop policy if exists "admin kelola riwayat kirim" on public.order_attempts;
create policy "admin kelola riwayat kirim" on public.order_attempts for all using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists "staf boleh baca" on public.order_attempts;
create policy "staf boleh baca" on public.order_attempts for select using ((select public.is_staff()));

-- Catat percobaan gagal + lepas dari rute lama + kembalikan ke draft di tanggal baru, sekaligus (tidak setengah jalan).
create or replace function public.reschedule_order(p_order uuid, p_new_date date, p_cost int default null) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.orders; k text;
begin
  if not public.is_admin() then raise exception 'Hanya pemilik atau admin'; end if;
  select * into o from public.orders where id = p_order for update;
  if o.id is null then raise exception 'Pesanan tidak ditemukan'; end if;
  if o.status <> 'gagal' then raise exception 'Hanya pesanan gagal yang bisa dijadwalkan ulang'; end if;
  if p_new_date is null then raise exception 'Tanggal kirim baru wajib diisi'; end if;
  select c.name into k from public.route_stops s join public.routes r on r.id = s.route_id join public.couriers c on c.id = r.courier_id where s.order_id = p_order limit 1;
  insert into public.order_attempts (order_id, ship_date, via, courier_name, address, sent_at, fail_reason, llm_order_id, cost, new_date)
    values (o.id, o.ship_date, o.via, k, o.address, o.sent_at, o.fail_reason, o.llm_order_id, coalesce(p_cost, case when o.llm_status is distinct from 'CANCELED' and o.llm_price ~ '^\d+(\.\d+)?$' then round(o.llm_price::numeric)::int end), p_new_date);
  delete from public.route_stops where order_id = p_order;
  update public.orders set ship_date = p_new_date, status = 'draft', fail_reason = null, sent_at = null, delivered_at = null, receiver_name = null, receiver_relation = null,
    batch_forced = null, assigned_courier = null, llm_order_id = null, llm_stop_id = null, llm_status = null, llm_price = null, ext_link = null
   where id = p_order;
end $$;
revoke execute on function public.reschedule_order(uuid, date, int) from public, anon;
grant execute on function public.reschedule_order(uuid, date, int) to authenticated;
