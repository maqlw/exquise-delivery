-- v051: /cek pakai NAMA PEMESAN + NAMA PENERIMA (dulu No HP + nama). Sebagian besar pesanan tidak punya No HP pemesan,
-- dan nomor GD hanya diketahui internal. Nama penerima jadi "kunci": tanpa itu siapa pun yang mengetik nama pemesan
-- (mis. nama bank) bisa melihat alamat semua penerimanya.
create or replace function public.name_words(p text) returns text[] language sql immutable set search_path = '' as $$
  select coalesce(array_agg(w), '{}') from unnest(regexp_split_to_array(lower(regexp_replace(coalesce(p, ''), '[^A-Za-z0-9 ]', ' ', 'g')), '\s+')) w
   where length(w) >= 3 and w not in ('bapak', 'bpk', 'pak', 'ibu', 'kak', 'mrs', 'sdr', 'sdri', 'drg', 'dra', 'mas', 'mbak', 'bank', 'toko')
$$;
revoke execute on function public.name_words(text) from public, anon, authenticated;

drop function if exists public.track_lookup(text, text);
create function public.track_lookup(p_sender text, p_recipient text)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  h json := nullif(current_setting('request.headers', true), '')::json;
  -- kunci pembatas = alamat IP pemanggil (kolom "phone" dipakai ulang sebagai kunci)
  ip text := 'ip:' || coalesce(h->>'cf-connecting-ip', nullif(trim(split_part(h->>'x-forwarded-for', ',', 1)), ''), 'tidak-diketahui');
  ws text[] := (public.name_words(p_sender))[1:3]; wr text[] := (public.name_words(p_recipient))[1:3]; -- maks 3 kata per nama: 1 permintaan = sedikit tebakan
  a public.lookup_attempts; res jsonb;
begin
  if cardinality(ws) = 0 or cardinality(wr) = 0 then return jsonb_build_object('error', 'Isi nama pemesan dan nama penerima (minimal 3 huruf, tanpa sapaan).'); end if;
  select * into a from public.lookup_attempts where phone = ip;
  if a.locked_until > now() then return jsonb_build_object('error', 'Terlalu banyak percobaan. Coba lagi dalam 15 menit.'); end if;
  -- Maks 10 pencarian per 15 menit per IP, berhasil atau tidak (cegah menebak nama satu per satu).
  insert into public.lookup_attempts (phone, fails, updated_at) values (ip, 1, now())
    on conflict (phone) do update set fails = case when lookup_attempts.updated_at < now() - interval '15 minutes' then 1 else lookup_attempts.fails + 1 end,
      updated_at = case when lookup_attempts.updated_at < now() - interval '15 minutes' then now() else lookup_attempts.updated_at end, locked_until = null
    returning * into a;
  if a.fails > 10 then
    update public.lookup_attempts set locked_until = now() + interval '15 minutes', fails = 0 where phone = ip;
    return jsonb_build_object('error', 'Terlalu banyak percobaan. Coba lagi dalam 15 menit.');
  end if;

  select jsonb_agg(x.j order by x.ship_date desc, x.recipient) into res from (
    select o.ship_date, o.recipient, jsonb_build_object(
      'token', o.token, 'ship_date', o.ship_date, 'sender', o.sender, 'recipient', o.recipient, 'recipient_phone', public.mask_phone(o.recipient_phone),
      'address', o.address, 'item', o.item, 'status', o.status, 'via', o.via, 'receiver_name', case when o.status = 'sampai' then o.receiver_name end,
      'delivered_at', o.delivered_at, 'sent_at', o.sent_at, 'fail_reason', o.fail_reason) j
    from public.orders o
   where o.via <> 'pickup' and o.ship_date >= (now() at time zone 'Asia/Jakarta')::date - 30
     and public.name_words(o.sender) && ws and public.name_words(o.recipient) && wr
   order by o.ship_date desc limit 20) x;

  if res is null then return jsonb_build_object('error', 'Data tidak ditemukan. Pastikan nama pemesan dan nama penerima sama seperti saat memesan (kiriman 30 hari terakhir).'); end if;
  return jsonb_build_object('orders', res);
end $$;
revoke execute on function public.track_lookup(text, text) from public;
grant execute on function public.track_lookup(text, text) to anon, authenticated;
