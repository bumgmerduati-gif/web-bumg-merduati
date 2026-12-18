# Pengumuman + Agenda — WhatsApp Business Cloud API

Modul **Pengumuman Website BUMG Gampong Merduati** kini memiliki template permanen, rendered Pengumuman + Agenda, pengiriman massal WhatsApp **opsional/terkonfigurasi**, antrean, retry, consent + unsubscribe, history + statistics. **Tidak ada perubahan DB existing destructive + tidak ada fungsi aplikasi yang dihapus.**

## Struktur

| Layer | File | Fungsi |
|---|---|---|
| Template | `src/lib/announcementTemplate.ts` | Template salam + judul + isi + hari/tanggal + waktu + lokasi + penyelenggara + info tambahan + penutup + link + unsubscribe |
| Public | `src/app/pengumuman/PengumumanClient.tsx`, `src/components/AgendaCalendar.tsx` | Pengumuman + Agenda responsive + search + filter + `.ics` + location/organizer/additional info |
| Admin | `src/components/admin/BumgTahapOneManager.tsx` | CRUD add + delete + type + schedule + content + location + organizer + excerpt + `is_pinned`,`is_active` + WhatsApp trigger |
| Admin WA | `src/components/admin/AnnouncementWhatsApp.tsx` | Kirim via WhatsApp + scope `all|dusun` + recipient count + preview + confirmation + job/delivery history + statistic |
| Consent | `src/components/admin/BumgStageThreeManager.tsx`, `customers.whatsapp_opt_in` | Existing warga + phone + dusun reused; no NIK copying + no duplicate |
| Public unsubscribe | `/unsubscribe-whatsapp?token=…` | Per-recipient token + RPC `announcement_whatsapp_unsubscribe` |
| Backend queue | `supabase/announcement_whatsapp.sql`, `announcement_whatsapp_jobs`, `announcement_whatsapp_deliveries` | Atomic enqueue + per-recipient status + attempts + retry + provider id + error + timestamps + consent + scope + dusun + message |
| Cloud worker | `supabase/functions/announcement-whatsapp-dispatch/index.ts` | RBAC verify + service-role + queue read + WhatsApp Business Cloud API + concurrency + retry + consent recheck + unsubscribe + template/text + job reconciliation |

## DB migration

**No table drop, no column drop, no data delete, no schema rename.** Tambahan:

- `announcements.location`, `organizer`, `additional_info`
- `customers.whatsapp_opt_in`, `whatsapp_opt_in_at`, `whatsapp_opt_out_at`, `whatsapp_unsubscribe_token`
- `announcement_whatsapp_jobs`, `announcement_whatsapp_deliveries`
- RPC `announcement_phone_e164`, `announcement_whatsapp_eligible_recipients`, `announcement_whatsapp_recipient_count`, `queue_announcement_whatsapp`, `announcement_whatsapp_unsubscribe`, `announcement_whatsapp_stats`, `claim_announcement_whatsapp_deliveries`
- RLS `bumg_announcements.view/create`, service-role backend; `customers` + NIK tetap diproteksi

Apply **setelah** migration existing (`rbac`, `rbac_hardening`, `tahap1`, `tahap3`, `rls_hardening_bumg`, `agenda_announcements` opsional untuk kalender agenda publik):

```sql
-- supabase/announcement_whatsapp.sql
```

Jika `agenda_announcements.sql` dijalankan, jalankan itu **dulu atau setelah `rls_hardening`**, lalu `announcement_whatsapp.sql`. Jalankan `agenda_announcements.sql` tidak diperlukan jika `RUN-ALL-BUMG` regenerasi terbaru sudah memakai policy agenda.

## Deploy backend

```bash
supabase functions deploy announcement-whatsapp-dispatch

supabase secrets set \
  WHATSAPP_ACCESS_TOKEN='...' \
  WHATSAPP_PHONE_NUMBER_ID='...' \
  WHATSAPP_TEMPLATE_NAME='...' \
  WHATSAPP_TEMPLATE_LANGUAGE='id' \
  WHATSAPP_GRAPH_API_VERSION='v23.0' \
  WHATSAPP_MAX_ATTEMPTS='4' \
  PUBLIC_SITE_URL='https://bumgmerduati.id'
```

**Jangan** memasukkan token nyata di Git, `.env.example`, commit, log, `NEXT_PUBLIC_*`. Supabase menyediakan `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`. Backend memakai **service-role** + `security definer`, sementara `queue_announcement_whatsapp` memeriksa `x-bumg-token` + `timang_request_can('bumg_announcements','create')`. Edge Function memverifikasi `admin_whoami` + `bumg_announcements.create`.

### WhatsApp Cloud API

- Endpoint `POST https://graph.facebook.com/{version}/{PHONE_NUMBER_ID}/messages`
- `messaging_product=whatsapp`, `recipient_type=individual`, `to`, `type=text`, `text.preview_url`, `text.body`.
- Phone `customers.phone` dinormalisasi `announcement_phone_e164`:
  - `08…` → `62…`
  - `8…` → `62…`
  - `+62…`, `62…` → `62…`
  - `+` + spasi + non-digit dibuang; invalid/NULL dibuang
  - nomor valid **8–15 digit**; **no international trunk `0`**
  - dedup `distinct on (phone_e164)`, no duplicate `customers`
- Consent + phone + dusun sumber `customers`, **no NIK**.
- `recipient_scope='all'` or `'dusun'`; `dusun` match `lower(trim(...))`.
- `customers.status='Aktif'`, `whatsapp_opt_in=true`, `whatsapp_opt_out_at is null`.
- Consent di-recheck sebelum retry + dispatch. Revoked consent → `skipped`, no send.
- **Consent diperoleh penyelenggara dari warga**, bukan diasumsikan. Admin hanya mencentang kolom `whatsapp_opt_in` kalau warga sudah menyetujui. `whatsapp_opt_in_at`, `whatsapp_opt_out_at` di-trigger.
- **Unsubscribe:** pesan memuat `{{UNSUBSCRIBE_URL}}`, backend mengganti per penerima `/unsubscribe-whatsapp/?token=…`. RPC `announcement_whatsapp_unsubscribe` `whatsapp_opt_in=false`, `whatsapp_opt_out_at`. Admin bisa mencabut `whatsapp_opt_in`.

### Approved template vs text

Outside WhatsApp **24-hour customer service window**, business-initiated messages need an **approved WhatsApp template**. Set `WHATSAPP_TEMPLATE_NAME`. Template `type=template`, `name`, `language`, `components.body`. Register one approved template with **5 body variables** in order:

1. `title`
2. `summary`
3. `schedule`
4. `location`
5. `link`

Registered template body must match your Meta-approved content. `p_message` + full template rendered in admin **preview**; **if `WHATSAPP_TEMPLATE_NAME` is set, Cloud API sends approved template parameters**, not raw arbitrary `text`. Otherwise `type=text`, which only sends in an eligible conversation window. **Don't claim `type=text` replaces an approved business template.**

## Queue + retry + status

**Job** `announcement_whatsapp_jobs`: `id`, `announcement_id`, `requested_by`, `recipient_scope`, `dusun`, `message`, `status`, `total_recipients`, `sent_count`, `failed_count`, `waiting_count`, `skipped_count`, `created_at`, `started_at`, `finished_at`. Job `pending`, `processing`, `completed`, `partial`, `failed`, `cancelled`.

**Delivery** per penerima `announcement_whatsapp_deliveries`: `job_id`, `announcement_id`, `recipient_id`, `recipient_name`, `phone_e164`, `dusun`, `message`, `status`, `attempts`, `max_attempts`, `next_retry_at`, `processing_started_at`, `provider_message_id`, `error_code`, `error_message`, `sent_at`, `failed_at`, `unsubscribe_token`. Delivery `pending`, `processing`, `sent`, `failed`, `skipped`, `cancelled`. UI `Menunggu`, `Diproses`, `Terkirim`, `Gagal`, `Dilewati`, `Dibatalkan`. **Recipient phone not displayed in rendered dashboard; NIK not read.**

`sendWithRetry` exponential backoff `750ms`, `1500`, `3000`, … cap `15s`, `max_attempts=4`, retry `network`, `429`, `5xx`, **not retry permanent `4xx`**. `WHATSAPP_MAX_ATTEMPTS` max `8`. **RPC retry scheduling fields `next_retry_at`,`attempts`; atomic `claim_announcement_whatsapp_deliveries` `for update skip locked`, stale `processing`, `next_retry_at`; `sendWithRetry` itself retries.** Concurrency `5` per job. `max_attempts` per recipient. Job `waiting` + `sent` + `failed` + `skipped` recomputed after processing. History not deleted.

**Scheduling external cron:** `claim_announcement_whatsapp_deliveries` is `service_role`, recover stale `processing`. If you choose persisted async retry instead of per-message `sendWithRetry`, schedule worker `claim` + dispatch + `next_retry_at`. **Do not attach service-role key in browser.** Supabase `pg_cron` + `pg_net`, secrets via Vault, only if infrastructure requires it.

## Rendered template + public

- Opening `Assalamu’alaikum Wr. Wb. Salam sejahtera.`
- Title
- Summary + full `content`
- `starts_at`,`ends_at`, type `Pengumuman|Agenda`
- Hari `formatAnnouncementDayName`, Tanggal `formatAnnouncementDate`, Waktu `formatAnnouncementTime`
- `location`, `organizer` (default render `BUMG Gampong Merduati` in template; rendered `organizer` shown if DB set), `additional_info`
- Closing `Demikian pengumuman ini disampaikan. Kami mohon kerja sama dan kehadiran masyarakat. Wassalamu’alaikum Wr. Wb.`
- Organizer `BUMG Gampong Merduati`
- Link `/pengumuman/#agenda-ID|pengumuman-ID`
- `.ics` + `LOCATION`, `SUMMARY`, `DESCRIPTION`, `DTSTART`,`DTEND`,`DTSTAMP`,`UID` + `createIcs`,`createIcsCalendar`
- **same sanitized public rendering** + responsive `sm/md/lg`, accessibility + source app `#1565C0`,`#142D4E`,`#10B981`,`#DBEAFE`,`#F8FAFC`,`#FFFFFF`,`#1E293B`
