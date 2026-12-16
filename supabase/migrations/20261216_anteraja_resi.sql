-- v069: AnterAja tahap 1. Admin menempel nomor resi; fungsi anteraja mengecek /tracking tiap 10 menit:
-- di-pickup -> Dalam perjalanan, terkirim (250) -> Sampai + nama penerima, retur selesai (255) -> Gagal.
alter table public.orders
  add column if not exists ext_awb text,            -- nomor resi pihak ketiga (AnterAja)
  add column if not exists ext_code int,            -- kode status terakhir dari AnterAja
  add column if not exists ext_msg text,            -- pesan status terakhir
  add column if not exists ext_checked_at timestamptz;
create unique index if not exists orders_ext_awb on public.orders (ext_awb) where ext_awb is not null;

select cron.unschedule('anteraja-poll') where exists (select 1 from cron.job where jobname = 'anteraja-poll');
select cron.schedule('anteraja-poll', '*/10 * * * *', $$
  select net.http_post(
    url := 'https://ddevslmrcduopydrcyun.supabase.co/functions/v1/anteraja',
    body := '{"action":"poll"}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-key', (select value from public.app_secrets where key = 'cron_key')),
    timeout_milliseconds := 120000)
  where exists (select 1 from public.orders where ext_awb is not null and status in ('draft', 'siap', 'jalan'))
$$);
