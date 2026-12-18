-- Catatan isi webhook AnterAja (untuk cek kolom POD & telusur masalah). Hanya server (service role) yang bisa baca/tulis.
create table if not exists public.anteraja_hooks (
  id bigserial primary key,
  received_at timestamptz not null default now(),
  waybill text,
  booking_id text,
  tracking_code int,
  order_id uuid,
  body jsonb
);
create index if not exists anteraja_hooks_waybill on public.anteraja_hooks (waybill);
alter table public.anteraja_hooks enable row level security;
