-- DiaryLansia / DILAN - BATCH 4 (SQL)
-- Jalankan SEKALI di Supabase SQL Editor. Aman dijalankan ulang (create or replace / drop if exists).
-- Dipasang di atas batch1_supabase.sql dan batch3_supabase.sql.
--
-- Isi:
--   1. create_medicine(...)  : tambah obat + semua jadwal dalam 1 transaksi (atomik)
--   2. update_medicine(...)  : edit obat + sinkron jadwal dalam 1 transaksi
--   3. trigger               : is_taken = false otomatis saat alarm_time diubah
--
-- Kode error (kolom "details" di respons PostgREST) dipakai UI untuk pesan yang jelas:
--   medicine_limit, schedule_limit, schedule_required, invalid_time,
--   name_required, invalid_qty, device_not_found, medicine_not_found

-- ---------------------------------------------------------------------------
-- Pembantu: ubah teks jam ("8:00", "08:00", "08:00:00") jadi time[] unik & terurut.
-- ---------------------------------------------------------------------------
create or replace function public._medicine_parse_times(p_times text[])
returns time[]
language plpgsql
as $$
declare
  v_out time[] := '{}';
  v_raw text;
  v_txt text;
  v_h   integer;
  v_m   integer;
  v_t   time;
begin
  if p_times is null then
    return v_out;
  end if;

  foreach v_raw in array p_times loop
    v_txt := btrim(coalesce(v_raw, ''));
    if v_txt = '' then
      continue;
    end if;

    if v_txt !~ '^\d{1,2}:\d{2}(:\d{2}(\.\d+)?)?$' then
      raise exception 'Jam "%" tidak valid. Gunakan format JJ:MM.', v_txt
        using detail = 'invalid_time';
    end if;

    v_h := split_part(v_txt, ':', 1)::integer;
    v_m := split_part(v_txt, ':', 2)::integer;
    if v_h > 23 or v_m > 59 then
      raise exception 'Jam "%" tidak valid. Gunakan format JJ:MM.', v_txt
        using detail = 'invalid_time';
    end if;

    v_t := make_time(v_h, v_m, 0);
    if not (v_t = any (v_out)) then
      v_out := v_out || v_t;
    end if;
  end loop;

  select coalesce(array_agg(x order by x), '{}') into v_out from unnest(v_out) as x;
  return v_out;
end;
$$;

-- ---------------------------------------------------------------------------
-- 1. create_medicine
-- ---------------------------------------------------------------------------
create or replace function public.create_medicine(
  p_name        text,
  p_category    text,
  p_description text,
  p_qty         integer,
  p_esp_owner   text,
  p_times       text[]
)
returns jsonb
language plpgsql
as $$
declare
  v_name  text := btrim(coalesce(p_name, ''));
  v_times time[];
  v_count integer;
  v_id    public.medicine_prop.id%type;
begin
  if v_name = '' then
    raise exception 'Nama obat wajib diisi.' using detail = 'name_required';
  end if;
  if p_qty is null or p_qty < 1 then
    raise exception 'Jumlah (qty) harus 1 atau lebih.' using detail = 'invalid_qty';
  end if;

  v_times := public._medicine_parse_times(p_times);
  if coalesce(cardinality(v_times), 0) = 0 then
    raise exception 'Isi minimal 1 jam jadwal.' using detail = 'schedule_required';
  end if;
  if cardinality(v_times) > 4 then
    raise exception 'Satu obat maksimal 4 jadwal.' using detail = 'schedule_limit';
  end if;

  -- Serialisasi per alat supaya dua "tambah" bersamaan tidak sama-sama lolos batas 8.
  perform pg_advisory_xact_lock(hashtext('medicine_owner:' || coalesce(p_esp_owner, '')));

  perform 1 from public.esp_client e where e.id::text = p_esp_owner;
  if not found then
    raise exception 'Alat tidak ditemukan.' using detail = 'device_not_found';
  end if;

  select count(*) into v_count
  from public.medicine_prop m
  where m.esp_owner::text = p_esp_owner;
  if v_count >= 8 then
    raise exception 'Batas 8 obat per alat sudah tercapai. Hapus salah satu obat dulu.'
      using detail = 'medicine_limit';
  end if;

  insert into public.medicine_prop (name, category, description, qty, esp_owner)
  select v_name,
         coalesce(nullif(btrim(p_category), ''), 'tablet'),
         coalesce(p_description, ''),
         p_qty,
         e.id
  from public.esp_client e
  where e.id::text = p_esp_owner
  returning id into v_id;

  insert into public.medicine_status (medicine_id, alarm_time, is_taken)
  select v_id, t::timetz, false
  from unnest(v_times) as t;

  return jsonb_build_object('id', v_id, 'schedules', cardinality(v_times));
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. update_medicine
--    Jadwal yang jamnya tetap DIPERTAHANKAN (termasuk status is_taken-nya),
--    jam yang dihapus dibuang, jam baru ditambah dengan is_taken = false.
-- ---------------------------------------------------------------------------
create or replace function public.update_medicine(
  p_id          text,
  p_name        text,
  p_category    text,
  p_description text,
  p_qty         integer,
  p_times       text[]
)
returns jsonb
language plpgsql
as $$
declare
  v_name  text := btrim(coalesce(p_name, ''));
  v_times time[];
  v_id    public.medicine_prop.id%type;
begin
  if v_name = '' then
    raise exception 'Nama obat wajib diisi.' using detail = 'name_required';
  end if;
  if p_qty is null or p_qty < 1 then
    raise exception 'Jumlah (qty) harus 1 atau lebih.' using detail = 'invalid_qty';
  end if;

  v_times := public._medicine_parse_times(p_times);
  if coalesce(cardinality(v_times), 0) = 0 then
    raise exception 'Isi minimal 1 jam jadwal.' using detail = 'schedule_required';
  end if;
  if cardinality(v_times) > 4 then
    raise exception 'Satu obat maksimal 4 jadwal.' using detail = 'schedule_limit';
  end if;

  perform pg_advisory_xact_lock(hashtext('medicine_id:' || coalesce(p_id, '')));

  -- updated_at SELALU dinaikkan (juga bila hanya jadwal yang berubah),
  -- supaya UI menampilkan "Belum sinkron" sampai alat mengambil data baru.
  update public.medicine_prop m
     set name        = v_name,
         category    = coalesce(nullif(btrim(p_category), ''), 'tablet'),
         description = coalesce(p_description, ''),
         qty         = p_qty,
         updated_at  = now()
   where m.id::text = p_id
  returning m.id into v_id;

  if v_id is null then
    raise exception 'Obat tidak ditemukan (mungkin sudah dihapus).'
      using detail = 'medicine_not_found';
  end if;

  -- Buang dulu (supaya batas 4 jadwal dari trigger batch 1 tidak salah hitung).
  delete from public.medicine_status s
   where s.medicine_id = v_id
     and not ((s.alarm_time::time) = any (v_times));

  insert into public.medicine_status (medicine_id, alarm_time, is_taken)
  select v_id, t::timetz, false
  from unnest(v_times) as t
  where not exists (
    select 1 from public.medicine_status s
     where s.medicine_id = v_id
       and (s.alarm_time::time) = t
  );

  return jsonb_build_object('id', v_id, 'schedules', cardinality(v_times));
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Trigger: alarm_time berubah -> is_taken kembali false
--    (PATCH dari alat yang hanya mengubah is_taken TIDAK terpengaruh.)
-- ---------------------------------------------------------------------------
create or replace function public.medicine_status_reset_taken_on_time_change()
returns trigger
language plpgsql
as $$
begin
  if new.alarm_time is distinct from old.alarm_time then
    new.is_taken := false;   -- updated_at sudah diurus trigger set_updated_at
  end if;
  return new;
end;
$$;

drop trigger if exists trg_medicine_status_reset_taken on public.medicine_status;
create trigger trg_medicine_status_reset_taken
  before update of alarm_time on public.medicine_status
  for each row
  execute function public.medicine_status_reset_taken_on_time_change();

-- ---------------------------------------------------------------------------
-- Izin & muat ulang skema API
-- ---------------------------------------------------------------------------
grant execute on function public.create_medicine(text, text, text, integer, text, text[]) to anon, authenticated;
grant execute on function public.update_medicine(text, text, text, text, integer, text[]) to anon, authenticated;

notify pgrst, 'reload schema';

-- ROLLBACK (bila perlu):
--   drop trigger if exists trg_medicine_status_reset_taken on public.medicine_status;
--   drop function if exists public.medicine_status_reset_taken_on_time_change();
--   drop function if exists public.update_medicine(text, text, text, text, integer, text[]);
--   drop function if exists public.create_medicine(text, text, text, integer, text, text[]);
--   drop function if exists public._medicine_parse_times(text[]);
