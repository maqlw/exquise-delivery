-- v079: pesanan yang sudah punya resi AnterAja otomatis berlabel jasa kirim AnterAja.
-- Excel harian tidak punya kolom "kirim via", jadi pesanan AnterAja masuk sebagai Kurir internal / Lalamove.
-- Berlaku untuk semua jalur (webhook, tempel resi, upload ulang Excel). Tidak menyentuh pesanan yang sudah
-- dipesankan Lalamove (llm_order_id) atau sudah masuk rute kurir (route_stops). Untuk mengembalikan: lepas resinya dulu.
create or replace function public.orders_aa_via() returns trigger language plpgsql security definer set search_path = public as $$
declare k text;
begin
  if new.ext_awb is not null and new.via in ('internal', 'lalamove') and new.llm_order_id is null
     and not exists (select 1 from public.route_stops s where s.order_id = new.id) then
    select c->>'key' into k from public.settings s, jsonb_array_elements(s.value) c
     where s.key = 'ext_couriers' and c->>'name' ~* 'anter\s*aja' limit 1;
    if k is not null then new.via := k; end if;
  end if;
  return new;
end $$;
drop trigger if exists orders_aa_via on public.orders;
create trigger orders_aa_via before update on public.orders for each row execute function public.orders_aa_via();
-- Yang sudah terlanjur: cukup disentuh, trigger yang mengganti labelnya (status & WA tidak berubah).
update public.orders set via = via where ext_awb is not null and via in ('internal', 'lalamove');
