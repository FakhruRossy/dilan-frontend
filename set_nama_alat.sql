-- Beri nama alat "Dilan 1" (jalankan sekali di Supabase SQL Editor).
-- Ganti id bila alatnya lain (id = esp_owner, bukan id node_prop).
update public.esp_client
   set name = 'Dilan 1'
 where id = 'd5771398-887d-44b8-ae08-1dea8d53752c';

-- Cek hasilnya:
select id, name from public.esp_client;
