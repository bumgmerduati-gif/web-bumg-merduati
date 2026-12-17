-- ============================================================================
-- Tahap 1 — BUMG MERDUATI DIGITAL
-- Idempoten: aman dijalankan berulang di Supabase SQL Editor.
-- ============================================================================

create table if not exists public.bumg_profile (
  id smallint primary key default 1 check (id = 1),
  name text not null default 'BUMG GAMPONG MERDUATI',
  tagline text not null default 'Digitalisasi Usaha, Transparansi, dan Kemandirian Ekonomi Gampong.',
  legal_name text,
  sk_number text,
  sk_date date,
  address text,
  village text default 'Gampong Merduati',
  district text,
  regency text,
  phone text,
  email text,
  vision text,
  mission text,
  description text,
  management_period text,
  established_year integer,
  logo_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.bumg_management (
  id bigint generated always as identity primary key,
  name text not null,
  position text not null,
  category text not null default 'Pengurus',
  period_start date,
  period_end date,
  phone text,
  email text,
  bio text,
  photo_url text,
  display_order integer not null default 0,
  is_active boolean not null default true,
  created_by bigint references public.rbac_users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.announcements (
  id bigint generated always as identity primary key,
  title text not null,
  excerpt text,
  content text,
  type text not null default 'Pengumuman',
  starts_at timestamptz,
  ends_at timestamptz,
  is_active boolean not null default true,
  is_pinned boolean not null default false,
  created_by bigint references public.rbac_users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.documents (
  id bigint generated always as identity primary key,
  title text not null,
  category text not null default 'Kelembagaan',
  document_number text,
  document_date date,
  file_url text,
  is_public boolean not null default true,
  description text,
  created_by bigint references public.rbac_users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id bigint generated always as identity primary key,
  user_id bigint references public.rbac_users(id) on delete set null,
  user_email text,
  action text not null,
  entity text not null,
  entity_id text,
  summary text,
  old_data jsonb,
  new_data jsonb,
  ip_address text,
  created_at timestamptz not null default now()
);

create index if not exists bumg_management_active_order_idx on public.bumg_management(is_active, display_order);
create index if not exists announcements_active_time_idx on public.announcements(is_active, starts_at, ends_at);
create index if not exists announcements_pinned_idx on public.announcements(is_pinned, created_at desc);
create index if not exists documents_category_date_idx on public.documents(category, document_date desc);
create index if not exists audit_logs_entity_created_idx on public.audit_logs(entity, created_at desc);

alter table public.bumg_profile enable row level security;
alter table public.bumg_management enable row level security;
alter table public.announcements enable row level security;
alter table public.documents enable row level security;
alter table public.audit_logs enable row level security;

drop policy if exists "bumg_profile_public_read" on public.bumg_profile;
create policy "bumg_profile_public_read" on public.bumg_profile for select using (true);
drop policy if exists "bumg_profile_admin_all" on public.bumg_profile;
create policy "bumg_profile_admin_all" on public.bumg_profile for all using (true) with check (true);

drop policy if exists "bumg_management_public_read" on public.bumg_management;
create policy "bumg_management_public_read" on public.bumg_management for select using (is_active = true);
drop policy if exists "bumg_management_admin_all" on public.bumg_management;
create policy "bumg_management_admin_all" on public.bumg_management for all using (true) with check (true);

drop policy if exists "announcements_public_read" on public.announcements;
create policy "announcements_public_read" on public.announcements for select using (
  is_active = true
  and (
    lower(type) = 'agenda'
    or (
      (starts_at is null or starts_at <= now())
      and (ends_at is null or ends_at >= now())
    )
  )
);
drop policy if exists "announcements_admin_all" on public.announcements;
create policy "announcements_admin_all" on public.announcements for all using (true) with check (true);

drop policy if exists "documents_public_read" on public.documents;
create policy "documents_public_read" on public.documents for select using (is_public = true);
drop policy if exists "documents_admin_all" on public.documents;
create policy "documents_admin_all" on public.documents for all using (true) with check (true);

drop policy if exists "audit_logs_admin_all" on public.audit_logs;
create policy "audit_logs_admin_all" on public.audit_logs for all using (true) with check (true);

insert into public.bumg_profile (id, name, tagline, village)
values (1, 'BUMG GAMPONG MERDUATI', 'Digitalisasi Usaha, Transparansi, dan Kemandirian Ekonomi Gampong.', 'Gampong Merduati')
on conflict (id) do nothing;

insert into public.rbac_roles (name, description, is_system)
values
  ('Super Admin', 'Akses penuh seluruh modul dan konfigurasi sistem.', true),
  ('Direktur BUMG', 'Mengelola dan memantau seluruh kegiatan BUMG.', false),
  ('Bendahara', 'Mengelola transaksi dan laporan keuangan.', false),
  ('Kepala Unit Usaha', 'Mengelola unit usaha masing-masing.', false),
  ('Operator', 'Melakukan input dan pembaruan data sesuai kewenangan.', false),
  ('Keuchik', 'Mengakses dashboard monitoring dan laporan BUMG.', false),
  ('Pengawas', 'Mengakses laporan dan melakukan pemeriksaan.', false),
  ('Masyarakat', 'Mengakses informasi publik dan layanan masyarakat.', false)
on conflict (name) do update set
  description = excluded.description,
  is_system = excluded.is_system;

-- Izin default Tahap 1 untuk peran operasional target.
-- Idempoten dengan on conflict pada role_id/module.
insert into public.rbac_permissions (role_id, module, can_view, can_create, can_edit, can_delete)
select r.id, m.module, true,
       m.module in ('bumg_profile','bumg_management','bumg_announcements','bumg_documents'),
       m.module in ('bumg_profile','bumg_management','bumg_announcements','bumg_documents'),
       m.module in ('bumg_profile','bumg_management','bumg_announcements','bumg_documents')
from public.rbac_roles r
cross join (values
  ('bumg_dashboard'), ('bumg_profile'), ('bumg_management'),
  ('bumg_announcements'), ('bumg_documents'), ('bumg_audit')
) as m(module)
where r.name = 'Direktur BUMG'
on conflict (role_id, module) do update set
  can_view = excluded.can_view,
  can_create = excluded.can_create,
  can_edit = excluded.can_edit,
  can_delete = excluded.can_delete;

insert into public.rbac_permissions (role_id, module, can_view, can_create, can_edit, can_delete)
select r.id, m.module, true, false, false, false
from public.rbac_roles r
cross join (values
  ('bumg_dashboard'), ('bumg_profile'), ('bumg_management'),
  ('bumg_announcements'), ('bumg_documents'), ('bumg_audit')
) as m(module)
where r.name in ('Keuchik', 'Pengawas')
on conflict (role_id, module) do update set
  can_view = true, can_create = false, can_edit = false, can_delete = false;

insert into public.rbac_permissions (role_id, module, can_view, can_create, can_edit, can_delete)
select r.id, m.module, true, false, false, false
from public.rbac_roles r
cross join (values ('bumg_dashboard'), ('bumg_profile'), ('bumg_announcements'), ('bumg_documents')) as m(module)
where r.name = 'Masyarakat'
on conflict (role_id, module) do update set
  can_view = true, can_create = false, can_edit = false, can_delete = false;

