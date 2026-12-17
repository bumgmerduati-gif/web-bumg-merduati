-- BUMG Pengumuman + Agenda — WhatsApp Business Cloud API + queue + consent.
-- ADDITIVE / IDEMPOTENT. No table/data removal, no NIK exposure.
-- Apply after supabase/rbac.sql + supabase/rbac_hardening.sql + supabase/tahap1_bumg_digital.sql
-- + supabase/tahap3_bumg_digital.sql + supabase/rls_hardening_bumg.sql (+ agenda_announcements.sql).

-- ---------------------------------------------------------------------------
-- 1. Kolom tambahan pengumuman + warga
-- ---------------------------------------------------------------------------
alter table public.announcements add column if not exists location text;
alter table public.announcements add column if not exists organizer text;
alter table public.announcements add column if not exists additional_info text;

alter table public.customers add column if not exists whatsapp_opt_in boolean not null default false;
alter table public.customers add column if not exists whatsapp_opt_in_at timestamptz;
alter table public.customers add column if not exists whatsapp_opt_out_at timestamptz;
alter table public.customers add column if not exists whatsapp_unsubscribe_token uuid not null default gen_random_uuid();

create index if not exists customers_whatsapp_opt_in_dusun_idx
  on public.customers(whatsapp_opt_in, dusun)
  where whatsapp_opt_in = true and whatsapp_opt_out_at is null and status = 'Aktif';
create unique index if not exists customers_whatsapp_unsubscribe_token_uidx
  on public.customers(whatsapp_unsubscribe_token);

create or replace function public.announcement_customers_consent_tracking()
returns trigger
language plpgsql
set search_path = public, extensions
as $$
begin
  if tg_op = 'INSERT' then
    if NEW.whatsapp_opt_in then
      NEW.whatsapp_opt_in_at := coalesce(NEW.whatsapp_opt_in_at, now());
      NEW.whatsapp_opt_out_at := null;
    end if;
    return NEW;
  end if;

  if NEW.whatsapp_opt_in is distinct from OLD.whatsapp_opt_in then
    if NEW.whatsapp_opt_in then
      NEW.whatsapp_opt_in_at := coalesce(NEW.whatsapp_opt_in_at, now());
      NEW.whatsapp_opt_out_at := null;
    else
      NEW.whatsapp_opt_out_at := coalesce(NEW.whatsapp_opt_out_at, now());
    end if;
  end if;
  return NEW;
end $$;

drop trigger if exists announcement_customers_consent_tracking on public.customers;
create trigger announcement_customers_consent_tracking
before insert or update on public.customers
for each row execute function public.announcement_customers_consent_tracking();

-- ---------------------------------------------------------------------------
-- 2. Antrean pengiriman + riwayat per penerima
-- ---------------------------------------------------------------------------
create table if not exists public.announcement_whatsapp_jobs (
  id uuid primary key default gen_random_uuid(),
  announcement_id bigint references public.announcements(id) on delete cascade,
  requested_by bigint references public.rbac_users(id) on delete set null,
  recipient_scope text not null default 'all' check (recipient_scope in ('all', 'dusun')),
  dusun text,
  message text not null check (length(trim(message)) > 0),
  status text not null default 'pending' check (status in ('pending', 'processing', 'completed', 'failed', 'partial', 'cancelled')),
  total_recipients integer not null default 0 check (total_recipients >= 0),
  sent_count integer not null default 0 check (sent_count >= 0),
  failed_count integer not null default 0 check (failed_count >= 0),
  waiting_count integer not null default 0 check (waiting_count >= 0),
  skipped_count integer not null default 0 check (skipped_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);

create table if not exists public.announcement_whatsapp_deliveries (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.announcement_whatsapp_jobs(id) on delete cascade,
  announcement_id bigint references public.announcements(id) on delete set null,
  recipient_id bigint references public.customers(id) on delete set null,
  recipient_name text,
  phone_e164 text not null check (phone_e164 ~ '^[0-9]{8,15}$'),
  dusun text,
  message text not null check (length(trim(message)) > 0),
  status text not null default 'pending' check (status in ('pending', 'processing', 'sent', 'failed', 'skipped', 'cancelled')),
  attempts integer not null default 0 check (attempts >= 0),
  max_attempts integer not null default 4 check (max_attempts > 0),
  next_retry_at timestamptz default now(),
  processing_started_at timestamptz,
  provider_message_id text,
  error_code text,
  error_message text,
  sent_at timestamptz,
  failed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unsubscribe_token uuid,
  unique(job_id, phone_e164)
);

create index if not exists announcement_whatsapp_jobs_created_idx on public.announcement_whatsapp_jobs(created_at desc);
create index if not exists announcement_whatsapp_jobs_announcement_idx on public.announcement_whatsapp_jobs(announcement_id, created_at desc);
create index if not exists announcement_whatsapp_jobs_status_idx on public.announcement_whatsapp_jobs(status, created_at);
create index if not exists announcement_whatsapp_deliveries_job_idx on public.announcement_whatsapp_deliveries(job_id, created_at);
create index if not exists announcement_whatsapp_deliveries_status_retry_idx on public.announcement_whatsapp_deliveries(status, next_retry_at);
create index if not exists announcement_whatsapp_deliveries_recipient_idx on public.announcement_whatsapp_deliveries(recipient_id, created_at desc);

alter table public.announcement_whatsapp_jobs enable row level security;
alter table public.announcement_whatsapp_deliveries enable row level security;

drop policy if exists announcement_whatsapp_jobs_read on public.announcement_whatsapp_jobs;
create policy announcement_whatsapp_jobs_read on public.announcement_whatsapp_jobs
  for select using (public.timang_request_can('bumg_announcements', 'view'));
drop policy if exists announcement_whatsapp_deliveries_read on public.announcement_whatsapp_deliveries;
create policy announcement_whatsapp_deliveries_read on public.announcement_whatsapp_deliveries
  for select using (public.timang_request_can('bumg_announcements', 'view'));
-- INSERT/UPDATE/DELETE hanya lewat RPC / backend service-role; tidak ada policy publik.
revoke all on public.announcement_whatsapp_jobs from anon;
revoke all on public.announcement_whatsapp_deliveries from anon;
grant select on public.announcement_whatsapp_jobs to authenticated;
grant select on public.announcement_whatsapp_deliveries to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Nomor telepon + recipient satu kali (tidak memakai NIK)
-- ---------------------------------------------------------------------------
create or replace function public.announcement_phone_e164(raw text)
returns text
language plpgsql
immutable
set search_path = public, extensions
as $$
declare
  digits text;
  normalized text;
begin
  digits := regexp_replace(coalesce(raw, ''), '\D', '', 'g');
  if digits = '' then return null; end if;
  if left(digits, 1) = '0' then
    normalized := '62' || substr(digits, 2);
  elsif left(digits, 1) = '8' then
    normalized := '62' || digits;
  elsif left(digits, 2) = '62' then
    normalized := digits;
  else
    return null;
  end if;
  if length(normalized) not between 8 and 15 or normalized !~ '^[0-9]+$' then return null; end if;
  return normalized;
end $$;

create or replace function public.announcement_whatsapp_eligible_recipients(
  p_scope text default 'all',
  p_dusun text default null
)
returns table (
  recipient_id bigint,
  recipient_name text,
  dusun text,
  phone_e164 text,
  unsubscribe_token uuid
)
language sql
stable
security definer
set search_path = public, extensions
as $$
  with eligible as (
    select
      c.id as recipient_id,
      c.name as recipient_name,
      nullif(trim(coalesce(c.dusun, '')), '') as dusun,
      public.announcement_phone_e164(c.phone) as phone_e164,
      c.whatsapp_unsubscribe_token as unsubscribe_token
    from public.customers c
    where c.status = 'Aktif'
      and c.whatsapp_opt_in = true
      and c.whatsapp_opt_out_at is null
      and public.announcement_phone_e164(c.phone) is not null
      and (
        coalesce(p_scope, 'all') <> 'dusun'
        or lower(trim(coalesce(c.dusun, ''))) = lower(trim(coalesce(p_dusun, '')))
      )
  ), dedup as (
    select distinct on (phone_e164) *
    from eligible
    where phone_e164 is not null
    order by phone_e164, recipient_id
  )
  select * from dedup order by recipient_id;
$$;

create or replace function public.announcement_whatsapp_recipient_count(
  p_scope text default 'all',
  p_dusun text default null
)
returns integer
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
begin
  if not public.timang_request_can('bumg_announcements', 'view') then
    raise exception 'Akses ditolak: peran Anda tidak punya izin melihat penerima WhatsApp.';
  end if;
  if p_scope not in ('all', 'dusun') then raise exception 'Pilih penerima seluruh warga atau berdasarkan dusun.'; end if;
  if p_scope = 'dusun' and trim(coalesce(p_dusun, '')) = '' then return 0; end if;
  return (select count(*)::int from public.announcement_whatsapp_eligible_recipients(p_scope, p_dusun));
end $$;

-- ---------------------------------------------------------------------------
-- 4. Enqueue atomik. `p_message` berisi template permanen dari aplikasi.
--    `{{UNSUBSCRIBE_URL}}` diganti per penerima di backend.
-- ---------------------------------------------------------------------------
create or replace function public.queue_announcement_whatsapp(
  p_announcement_id bigint,
  p_recipient_scope text default 'all',
  p_dusun text default null,
  p_message text default ''
)
returns uuid
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_job_id uuid;
  v_count integer;
  v_requested_by bigint;
begin
  if not public.timang_request_can('bumg_announcements', 'create') then
    raise exception 'Akses ditolak (RBAC): peran Anda tidak punya izin mengirim pengumuman WhatsApp.';
  end if;
  if p_announcement_id is null or not exists (select 1 from public.announcements a where a.id = p_announcement_id) then
    raise exception 'Pengumuman tidak ditemukan.';
  end if;
  if p_recipient_scope not in ('all', 'dusun') then raise exception 'Pilih penerima seluruh warga atau berdasarkan dusun.'; end if;
  if p_recipient_scope = 'dusun' and trim(coalesce(p_dusun, '')) = '' then raise exception 'Pilih dusun penerima.'; end if;
  if trim(coalesce(p_message, '')) = '' then raise exception 'Pesan pengumuman tidak boleh kosong.'; end if;

  select public.timang_request_user_id() into v_requested_by;

  insert into public.announcement_whatsapp_jobs (
    announcement_id, requested_by, recipient_scope, dusun, message,
    status, total_recipients, waiting_count, created_at, updated_at
  ) values (
    p_announcement_id, v_requested_by, p_recipient_scope,
    case when p_recipient_scope = 'dusun' then trim(p_dusun) else null end,
    p_message, 'pending', 0, 0, now(), now()
  ) returning id into v_job_id;

  insert into public.announcement_whatsapp_deliveries (
    job_id, announcement_id, recipient_id, recipient_name, phone_e164, dusun,
    message, status, attempts, max_attempts, next_retry_at, unsubscribe_token,
    created_at, updated_at
  )
  select
    v_job_id, p_announcement_id, r.recipient_id, r.recipient_name, r.phone_e164, r.dusun,
    p_message, 'pending', 0, 4, now(), r.unsubscribe_token, now(), now()
  from public.announcement_whatsapp_eligible_recipients(p_recipient_scope, p_dusun) r
  on conflict (job_id, phone_e164) do nothing;

  get diagnostics v_count = row_count;
  update public.announcement_whatsapp_jobs
    set total_recipients = v_count,
        waiting_count = v_count,
        status = case when v_count = 0 then 'completed' else 'pending' end,
        finished_at = case when v_count = 0 then now() else null end,
        updated_at = now()
    where id = v_job_id;
  return v_job_id;
end $$;

grant execute on function public.announcement_phone_e164(text) to anon, authenticated;
revoke all on function public.announcement_whatsapp_eligible_recipients(text, text) from anon, authenticated, public;
revoke all on function public.announcement_whatsapp_recipient_count(text, text) from anon;
grant execute on function public.announcement_whatsapp_recipient_count(text, text) to authenticated;
revoke all on function public.queue_announcement_whatsapp(bigint, text, text, text) from anon;
grant execute on function public.queue_announcement_whatsapp(bigint, text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Berhenti berlangganan + statistik + riwayat
-- ---------------------------------------------------------------------------
create or replace function public.announcement_whatsapp_unsubscribe(p_token uuid)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if p_token is null then return false; end if;
  update public.customers
    set whatsapp_opt_in = false,
        whatsapp_opt_out_at = coalesce(whatsapp_opt_out_at, now()),
        updated_at = now()
    where whatsapp_unsubscribe_token = p_token;
  return found;
end $$;

grant execute on function public.announcement_whatsapp_unsubscribe(uuid) to anon, authenticated;

create or replace function public.announcement_whatsapp_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
begin
  if not public.timang_request_can('bumg_announcements', 'view') then
    raise exception 'Akses ditolak: peran Anda tidak punya izin melihat statistik WhatsApp.';
  end if;
  return jsonb_build_object(
    'total_announcements', (select count(*) from public.announcements),
    'total_recipients', (select count(*) from public.announcement_whatsapp_deliveries),
    'sent_messages', (select count(*) from public.announcement_whatsapp_deliveries where status = 'sent'),
    'failed_messages', (select count(*) from public.announcement_whatsapp_deliveries where status = 'failed'),
    'waiting_messages', (select count(*) from public.announcement_whatsapp_deliveries where status in ('pending', 'processing')),
    'skipped_messages', (select count(*) from public.announcement_whatsapp_deliveries where status in ('skipped', 'cancelled')),
    'total_recipients_opted_in', (
      select count(*) from public.customers
      where status = 'Aktif' and whatsapp_opt_in = true and whatsapp_opt_out_at is null
        and public.announcement_phone_e164(phone) is not null
    )
  );
end $$;

revoke all on function public.announcement_whatsapp_stats() from anon;
grant execute on function public.announcement_whatsapp_stats() to authenticated;

-- Atomic claiming for a cron/backend worker (optional; Edge Function dispatch
-- per job uses status checks + retry; cron can call dispatch repeatedly).
create or replace function public.claim_announcement_whatsapp_deliveries(
  p_limit integer default 50,
  p_job_id uuid default null
)
returns setof public.announcement_whatsapp_deliveries
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  return query
  with picked as (
    select d.id
    from public.announcement_whatsapp_deliveries d
    where d.attempts < d.max_attempts
      and (
        (d.status = 'pending' and coalesce(d.next_retry_at, now()) <= now())
        or (d.status = 'processing' and d.processing_started_at < now() - interval '10 minutes')
      )
      and (p_job_id is null or d.job_id = p_job_id)
    order by d.created_at
    for update skip locked
    limit greatest(1, least(coalesce(p_limit, 50), 500))
  ), updated as (
    update public.announcement_whatsapp_deliveries d
      set status = 'processing', attempts = d.attempts + 1,
          processing_started_at = now(), updated_at = now()
      from picked p where d.id = p.id
      returning d.*
  ) select * from updated;
end $$;

revoke all on function public.claim_announcement_whatsapp_deliveries(integer, uuid) from anon, authenticated, public;
grant execute on function public.claim_announcement_whatsapp_deliveries(integer, uuid) to service_role;

comment on table public.announcement_whatsapp_deliveries is
  'Riwayat WhatsApp per penerima. `phone_e164` hanya backend/admin; NIK tidak pernah dibaca/disalin.';
