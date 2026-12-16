-- Kunci statis untuk webhook AnterAja (header x-api-key). Dibuat acak di server; dibaca lewat Table Editor > app_secrets.
insert into public.app_secrets (key, value)
select 'anteraja_hook_key', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
where not exists (select 1 from public.app_secrets where key = 'anteraja_hook_key');
