-- v078: resi dari webhook yang belum nyambung bisa disembunyikan admin dari daftar di Dispatch.
alter table public.anteraja_hooks add column if not exists dismissed_at timestamptz;
create index if not exists anteraja_hooks_open on public.anteraja_hooks (received_at) where order_id is null and dismissed_at is null;
