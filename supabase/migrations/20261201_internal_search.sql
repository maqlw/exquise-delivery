-- v054: link pantau internal (tanpa login) bisa mencari pesanan di semua tanggal, sama seperti menu Lacak admin.
-- Token sama dengan internal_day; No HP disamarkan; maks 100 hasil terbaru.
create or replace function public.internal_search(p_token text, p_q text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare t text; q text := trim(replace(replace(coalesce(p_q, ''), '%', ' '), '_', ' ')); d text := ltrim(regexp_replace(q, '\D', '', 'g'), '0');
begin
  select value into t from public.app_secrets where key = 'internal_track';
  if t is null or p_token is null or p_token <> t then raise exception 'Link tidak berlaku'; end if;
  if length(q) < 3 then return '[]'; end if;
  return (select coalesce(jsonb_agg(x.j order by x.ship_date desc), '[]') from (
    select o.ship_date, to_jsonb(o) - 'sender_phone' - 'recipient_phone'
      || jsonb_build_object('sender_phone', public.mask_phone(o.sender_phone), 'recipient_phone', public.mask_phone(o.recipient_phone)) j
    from public.orders o
    where o.code ilike '%' || q || '%' or o.recipient ilike '%' || q || '%' or o.sender ilike '%' || q || '%'
       or (length(d) >= 4 and o.recipient_phone like '%' || d || '%')
    order by o.ship_date desc limit 100) x);
end $$;
revoke execute on function public.internal_search(text, text) from public;
grant execute on function public.internal_search(text, text) to anon, authenticated;
