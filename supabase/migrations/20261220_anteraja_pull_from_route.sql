-- v080: resi AnterAja masuk untuk pesanan yang sudah di-dispatch ke kurir internal -> pesanan ditarik dari rute kurir
-- dan pindah ke AnterAja (barangnya memang dibawa AnterAja).
-- Tetap tidak disentuh: pesanan yang sudah dipesankan Lalamove (llm_order_id), dan pesanan di rute yang sudah
-- ditandai sampai/gagal oleh kurir.
create or replace function public.orders_aa_via() returns trigger language plpgsql security definer set search_path = public as $$
declare k text;
begin
  if new.ext_awb is not null and new.via in ('internal', 'lalamove') and new.llm_order_id is null
     and (new.status in ('draft', 'siap', 'jalan') or not exists (select 1 from public.route_stops s where s.order_id = new.id)) then
    select c->>'key' into k from public.settings s, jsonb_array_elements(s.value) c
     where s.key = 'ext_couriers' and c->>'name' ~* 'anter\s*aja' limit 1;
    if k is not null then
      -- orders_leave_route hanya jalan kalau kolom via ada di perintah UPDATE, jadi penarikan dari rute dikerjakan di sini.
      delete from public.route_stops where order_id = new.id;
      if new.status = 'siap' then new.status := 'draft'; end if;
      new.assigned_courier := null;
      new.via := k;
    end if;
  end if;
  return new;
end $$;
