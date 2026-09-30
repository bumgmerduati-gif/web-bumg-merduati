-- ============================================================================
--  SEED DATA LSM TIMANG  (hasil pemulihan dari cache browser)
--  Dibuat   : 2026-09-19T14:32:43.219Z
--  Sumber   : /home/imunandar/.config/Code/Partitions/vscode-browser/Cache/Cache_Data
--  Host baru: {{SUPABASE_URL}}
--
--  Cara pakai:
--    1. Buat project Supabase baru.
--    2. Isi .env.local (NEXT_PUBLIC_SUPABASE_URL + publishable/anon key).
--    3. Jalankan file ini di Supabase Dashboard -> SQL Editor -> Run.
--    4. Upload semua file di recovery/media-vscode/ ke bucket "media"
--       (nama file HARUS sama persis agar URL gambar tetap cocok).
--  Idempoten: aman dijalankan berulang (create if not exists + on conflict).
-- ============================================================================


begin;

-- ---------- 1. Skema tabel + RLS ----------

create table if not exists public.programs (
  category text,
  created_at timestamptz,
  credit text,
  description text,
  id bigint primary key,
  image_url text,
  is_active boolean,
  status text,
  title text,
  updated_at timestamptz
);
alter table public.programs enable row level security;
drop policy if exists "anon_all_programs" on public.programs;
create policy "anon_all_programs" on public.programs for all to anon using (true) with check (true);

create table if not exists public.tags (
  created_at timestamptz,
  id bigint primary key,
  name text
);
alter table public.tags enable row level security;
drop policy if exists "anon_all_tags" on public.tags;
create policy "anon_all_tags" on public.tags for all to anon using (true) with check (true);

create table if not exists public.posts (
  id bigint primary key,
  title text,
  content text,
  image_url text,
  credit text,
  program_id text,
  program_name text,
  category_id bigint,
  tags text[],
  created_at timestamptz
);
alter table public.posts enable row level security;
drop policy if exists "anon_all_posts" on public.posts;
create policy "anon_all_posts" on public.posts for all to anon using (true) with check (true);

-- CATATAN: post_tags tidak punya kolom id pada data cache.
create table if not exists public.post_tags (
  post_id bigint,
  tag_id bigint
);
alter table public.post_tags enable row level security;
drop policy if exists "anon_all_post_tags" on public.post_tags;
create policy "anon_all_post_tags" on public.post_tags for all to anon using (true) with check (true);

create table if not exists public.about_content (
  content_en text,
  content_id text,
  display_order bigint,
  id bigint primary key,
  is_active boolean,
  key text,
  title_en text,
  title_id text,
  updated_at timestamptz
);
alter table public.about_content enable row level security;
drop policy if exists "anon_all_about_content" on public.about_content;
create policy "anon_all_about_content" on public.about_content for all to anon using (true) with check (true);

create table if not exists public.approach_items (
  bg text,
  color text,
  created_at timestamptz,
  desc_en text,
  desc_id text,
  display_order bigint,
  icon text,
  icon_type text,
  icon_url text,
  id bigint primary key,
  title_en text,
  title_id text,
  updated_at timestamptz
);
alter table public.approach_items enable row level security;
drop policy if exists "anon_all_approach_items" on public.approach_items;
create policy "anon_all_approach_items" on public.approach_items for all to anon using (true) with check (true);

create table if not exists public.company_info (
  address text,
  contact_media_email text,
  contact_media_phone text,
  email text,
  email_media text,
  facebook text,
  fax text,
  hours text,
  id bigint primary key,
  instagram text,
  linkedin text,
  logo_url text,
  map_embed text,
  map_lat numeric,
  map_lng numeric,
  map_url text,
  membership_email text,
  membership_whatsapp text,
  office_address_full text,
  office_city text,
  office_country text,
  office_name text,
  office_province text,
  phone text,
  phone_media text,
  social_facebook text,
  social_instagram text,
  social_linkedin text,
  social_whatsapp text,
  social_youtube text,
  twitter text,
  updated_at timestamptz,
  whatsapp text,
  working_days text,
  working_hours text,
  youtube text
);
alter table public.company_info enable row level security;
drop policy if exists "anon_all_company_info" on public.company_info;
create policy "anon_all_company_info" on public.company_info for all to anon using (true) with check (true);

create table if not exists public.hero_slides (
  button_link text,
  button_text text,
  created_at timestamptz,
  credit text,
  description text,
  display_order bigint,
  id bigint primary key,
  image_url text,
  is_active boolean,
  subtitle text,
  text_alignment text,
  text_color text,
  text_size text,
  title text,
  updated_at timestamptz
);
alter table public.hero_slides enable row level security;
drop policy if exists "anon_all_hero_slides" on public.hero_slides;
create policy "anon_all_hero_slides" on public.hero_slides for all to anon using (true) with check (true);

create table if not exists public.partners (
  created_at timestamptz,
  credit text,
  id bigint primary key,
  logo_url text,
  name text
);
alter table public.partners enable row level security;
drop policy if exists "anon_all_partners" on public.partners;
create policy "anon_all_partners" on public.partners for all to anon using (true) with check (true);

create table if not exists public.site_settings (
  id bigint primary key,
  key text,
  updated_at timestamptz,
  value text
);
alter table public.site_settings enable row level security;
drop policy if exists "anon_all_site_settings" on public.site_settings;
create policy "anon_all_site_settings" on public.site_settings for all to anon using (true) with check (true);

create table if not exists public.stats (
  desa_aktif bigint,
  id bigint primary key,
  penerima_manfaat bigint,
  total_desa bigint,
  total_kelompok bigint,
  updated_at timestamptz
);
alter table public.stats enable row level security;
drop policy if exists "anon_all_stats" on public.stats;
create policy "anon_all_stats" on public.stats for all to anon using (true) with check (true);

create table if not exists public.work_area_highlights (
  icon text,
  id bigint primary key,
  title_id text,
  title_en text,
  description_id text,
  description_en text,
  display_order bigint,
  is_active boolean,
  updated_at timestamptz
);
alter table public.work_area_highlights enable row level security;
drop policy if exists "anon_all_work_area_highlights" on public.work_area_highlights;
create policy "anon_all_work_area_highlights" on public.work_area_highlights for all to anon using (true) with check (true);

create table if not exists public.team_members (
  bio text,
  created_at timestamptz,
  credit text,
  display_order bigint,
  id bigint primary key,
  image_url text,
  name text,
  position text,
  role_category text
);
alter table public.team_members enable row level security;
drop policy if exists "anon_all_team_members" on public.team_members;
create policy "anon_all_team_members" on public.team_members for all to anon using (true) with check (true);

-- ---------- 2. Storage ----------


-- ---------- Storage: bucket publik + policy anon ----------
insert into storage.buckets (id, name, public) values ('media', 'media', true)
on conflict (id) do update set public = true;

insert into storage.buckets (id, name, public) values ('reports', 'reports', true)
on conflict (id) do update set public = true;

drop policy if exists "anon_storage_read" on storage.objects;
create policy "anon_storage_read" on storage.objects
  for select to anon using (bucket_id in ('media', 'reports'));

drop policy if exists "anon_storage_insert" on storage.objects;
create policy "anon_storage_insert" on storage.objects
  for insert to anon with check (bucket_id in ('media', 'reports'));

drop policy if exists "anon_storage_update" on storage.objects;
create policy "anon_storage_update" on storage.objects
  for update to anon using (bucket_id in ('media', 'reports'));

drop policy if exists "anon_storage_delete" on storage.objects;
create policy "anon_storage_delete" on storage.objects
  for delete to anon using (bucket_id in ('media', 'reports'));


-- ---------- 3. Data ----------

insert into public.programs (category, created_at, credit, description, id, image_url, is_active, status, title, updated_at) values
  ('Program Utama', '2026-09-01T12:32:52.319+00:00', null, 'Rehabilitasi Sumur Pasca Bencana merupakan upaya LSM Timang bersama HAkA (Hutan, Alam dan Lingkungan Aceh) untuk memulihkan akses masyarakat terhadap sumber air bersih setelah bencana. Program ini berfokus pada pembersihan, pemulihan, dan rehabilitasi sumur masyarakat yang terdampak, sehingga dapat kembali dimanfaatkan secara aman dan berkelanjutan.

Pelaksanaan kegiatan dilakukan dengan pendekatan berbasis masyarakat, dengan melibatkan warga dalam identifikasi kerusakan, proses rehabilitasi, hingga pemeliharaan sarana air. Selain memulihkan fungsi sumur, kegiatan ini juga mendorong penguatan kapasitas masyarakat dalam menjaga sumber air dan meningkatkan kesiapsiagaan menghadapi risiko bencana di masa mendatang.

Melalui kolaborasi LSM Timang dan HAkA, program ini diharapkan tidak hanya menjadi respons terhadap kebutuhan darurat, tetapi juga menjadi bagian dari upaya membangun ketahanan masyarakat dan keberlanjutan akses air bersih pascabencana.', 19, '{{SUPABASE_URL}}/storage/v1/object/public/media/1788265971082_WhatsApp_Image_2026-03-04_at_20.32.25_(2).jpeg', true, 'selesai', 'Rehabilitas Sumur Pasca Bencana', '2026-09-01T12:35:14.97+00:00')
on conflict do nothing;

insert into public.tags (created_at, id, name) values
  ('2026-08-27T17:23:39.555719+00:00', 40, 'Masyarakat Gampong'),
  ('2026-08-27T17:23:40.049572+00:00', 45, 'Masyarakat Gampong Dayah'),
  ('2026-08-26T04:57:44.276727+00:00', 8, 'masyarakat'),
  ('2026-08-27T17:23:40.113213+00:00', 46, 'Ekonomi Lokal'),
  ('2026-08-27T17:23:38.091443+00:00', 29, 'Pemulihan Pascabencana'),
  ('2026-08-26T05:51:39.95845+00:00', 17, 'pemulihan'),
  ('2026-08-27T17:23:40.174304+00:00', 47, 'Penyediaan Fasilitas'),
  ('2026-08-26T04:58:02.629371+00:00', 15, 'perempuan'),
  ('2026-08-27T17:23:37.832208+00:00', 25, 'Pemulihan Pascabanjir'),
  ('2026-08-27T17:23:39.613888+00:00', 41, 'Perempuan Puwoe'),
  ('2026-08-27T17:23:39.672754+00:00', 42, 'Ekonomi Masyarakat'),
  ('2026-08-27T17:23:39.743305+00:00', 43, 'Pemulihan Ekonomi'),
  ('2026-08-27T17:23:39.804768+00:00', 44, 'Pengelolaan Usaha'),
  ('2026-08-27T17:23:38.445116+00:00', 31, 'Bencana Bantuan'),
  ('2026-08-27T17:23:38.50353+00:00', 32, 'Penyaluran Zakat Mal'),
  ('2026-08-27T17:23:38.564934+00:00', 33, 'Lsm Timang'),
  ('2026-08-27T17:23:38.641434+00:00', 34, 'Mendukung Masyarakat'),
  ('2026-08-27T17:23:38.710946+00:00', 35, 'Terdampak Bencana'),
  ('2026-08-27T17:23:38.772098+00:00', 36, 'Proses Pemulihan'),
  ('2026-08-27T17:23:39.05799+00:00', 37, 'Lingkungan Masyarakat'),
  ('2026-08-27T17:23:39.117348+00:00', 38, 'Upaya Pemulihan'),
  ('2026-08-27T17:23:39.173781+00:00', 39, 'Keterlibatan Masyarakat')
on conflict do nothing;

insert into public.posts (id, title, content, image_url, credit, program_id, program_name, category_id, tags, created_at) values
  (16, 'LSM Timang dan Yayasan HAkA Dukung Pemulihan Pascabanjir melalui Penyediaan Fasilitas Air Minum RO di Gampong Dayah Kruet', '<p>LSM Timang bersama Yayasan HAkA telah menyelesaikan penyediaan dan pemasangan fasilitas <strong>Air Minum Reverse Osmosis (RO)</strong> di Gampong Dayah Kruet, Kecamatan Meurah Dua, Kabupaten Pidie Jaya. Program ini merupakan bagian dari upaya bersama untuk mendukung proses pemulihan masyarakat pascabanjir, khususnya melalui pemenuhan kebutuhan dasar berupa akses terhadap air minum yang sehat, bersih, dan layak konsumsi.</p><p>Penyediaan fasilitas air minum ini menjadi salah satu langkah penting dalam membantu masyarakat menghadapi dampak pascabanjir. Bencana banjir tidak hanya berdampak terhadap rumah, fasilitas umum, dan aktivitas ekonomi masyarakat, tetapi juga dapat memengaruhi ketersediaan serta kualitas sumber air yang digunakan untuk kebutuhan sehari-hari. Karena itu, kehadiran fasilitas pengolahan air minum di tingkat gampong diharapkan dapat menjadi solusi yang dapat dimanfaatkan masyarakat secara berkelanjutan.</p><p>Fasilitas <strong>Reverse Osmosis (RO)</strong> yang telah dipasang dan melalui proses pengujian kini siap dioperasikan untuk memenuhi kebutuhan air minum masyarakat Gampong Dayah Kruet. Teknologi ini diharapkan dapat membantu menyediakan air minum dengan kualitas yang lebih baik serta memberikan alternatif sumber air minum yang mudah diakses oleh masyarakat di tingkat gampong.</p><p>Selain memberikan manfaat dari sisi kesehatan dan pemenuhan kebutuhan dasar, program ini juga dirancang untuk memberikan manfaat ekonomi bagi masyarakat. Pengelolaan unit usaha air minum tersebut akan dilakukan oleh kelompok perempuan <strong>“Puwoe Seumangat”</strong> melalui unit usaha yang diberi nama <strong>“Puleh Grah”</strong>.</p><p>Keterlibatan kelompok perempuan dalam pengelolaan fasilitas ini menjadi bagian penting dari pendekatan program. Dengan adanya unit usaha yang dikelola oleh masyarakat, fasilitas air minum tidak hanya diposisikan sebagai bantuan pascabencana, tetapi juga sebagai aset produktif yang dapat terus memberikan manfaat setelah program selesai. Pengelolaan secara mandiri diharapkan dapat membuka peluang pendapatan, memperkuat peran perempuan dalam kegiatan ekonomi, serta mendukung keberlanjutan operasional fasilitas.</p><p>Melalui model tersebut, masyarakat tidak hanya menjadi penerima manfaat, tetapi juga memiliki peran langsung dalam pengelolaan dan keberlanjutan layanan. Kelompok <strong>Puwoe Seumangat</strong> diharapkan dapat mengembangkan usaha <strong>Puleh Grah</strong> secara bertahap sehingga mampu memenuhi kebutuhan air minum masyarakat sekaligus menjadi sumber penguatan ekonomi lokal.</p><p>Program ini juga menunjukkan pentingnya kolaborasi antara berbagai pihak dalam proses pemulihan pascabencana. <strong>Yayasan HAkA, Pemerintah Gampong Dayah Kruet, dan LSM Timang</strong> bekerja bersama untuk menghadirkan solusi yang tidak hanya menjawab kebutuhan mendesak masyarakat, tetapi juga mempertimbangkan keberlanjutan manfaat dalam jangka panjang.</p><p>Penyediaan fasilitas air minum RO di Gampong Dayah Kruet menjadi contoh bahwa proses pemulihan pascabencana dapat dilakukan dengan pendekatan yang menggabungkan <strong>pemenuhan layanan dasar, penguatan kapasitas masyarakat, pemberdayaan perempuan, dan pengembangan ekonomi lokal</strong>.</p><p>Ke depan, keberlanjutan fasilitas ini akan sangat bergantung pada pengelolaan yang baik, keterlibatan aktif masyarakat, serta dukungan dan koordinasi berbagai pihak. Dengan pengelolaan yang transparan dan partisipatif, <strong>Puleh Grah</strong> diharapkan dapat berkembang menjadi unit usaha masyarakat yang mampu menyediakan air minum yang aman sekaligus memberikan manfaat ekonomi bagi keluarga dan masyarakat Gampong Dayah Kruet.</p><p>Melalui semangat kolaborasi dan gotong royong, program ini diharapkan tidak hanya menjadi bagian dari pemulihan akibat banjir, tetapi juga menjadi langkah awal menuju masyarakat yang lebih <strong>sehat, mandiri, tangguh, dan berkelanjutan</strong>.</p>', '{{SUPABASE_URL}}/storage/v1/object/public/media/1787702796466_RO.jpg', 'Kamaruddin Rimba', null, null, 10, ARRAY[]::text[], '2026-08-26T00:06:37.104879+00:00'),
  (15, 'Perempuan Bangkit, Ekonomi Pulih: Puwoe Seumangat Hadirkan Harapan Baru di Gampong Dayah Kruet', '<p>Sebagai bagian dari upaya pemulihan pascabanjir, <strong>LSM Timang bersama Yayasan HAkA</strong> mengambil langkah nyata untuk memperkuat ketahanan masyarakat di Gampong Dayah Kruet, Kecamatan Meurah Dua, Kabupaten Pidie Jaya. Salah satu inisiatif yang dibangun adalah pembentukan <strong>Kelompok Perempuan “Puwoe Seumangat”</strong>, sebuah wadah bersama yang mendorong perempuan untuk terlibat aktif dalam proses pemulihan sosial dan ekonomi masyarakat.</p><p>Pembentukan kelompok ini tidak hanya berorientasi pada pemulihan ekonomi, tetapi juga menjadi ruang bagi perempuan untuk berpartisipasi dalam pengambilan keputusan dan mengembangkan potensi yang dimiliki masyarakat. Kelompok Puwoe Seumangat menerapkan pendekatan yang inklusif dengan melibatkan <strong>satu perempuan dari setiap kepala keluarga (KK), berusia 30–59 tahun</strong>, sebagai anggota kelompok.</p><p>Model keterwakilan tersebut diharapkan dapat memastikan bahwa setiap rumah tangga memiliki ruang untuk menyampaikan aspirasi, terlibat dalam proses pengambilan keputusan, serta memperoleh kesempatan yang setara untuk mendapatkan manfaat dari kegiatan ekonomi yang dikembangkan bersama. Dengan demikian, perempuan tidak hanya menjadi penerima manfaat, tetapi juga menjadi bagian penting dari proses perencanaan dan pengelolaan usaha di tingkat masyarakat.</p><h3>Membangun Usaha Bersama dari Potensi Lokal</h3><p>Melalui proses musyawarah, para anggota kelompok secara bersama-sama memilih kepengurusan dan menentukan arah pengembangan usaha. Dari proses tersebut, lahirlah unit usaha <strong>air minum isi ulang “Puleh Grah”</strong>.</p><p>Nama “Puleh Grah” sendiri mencerminkan semangat pemulihan yang menjadi bagian penting dari perjalanan masyarakat pascabanjir. Usaha ini diharapkan tidak hanya menjadi sumber pendapatan bagi kelompok, tetapi juga dapat menjawab kebutuhan masyarakat terhadap akses air minum isi ulang yang mudah dan terjangkau.</p><p>Pengelolaan usaha secara bersama juga menjadi kesempatan bagi anggota kelompok untuk belajar membangun sebuah usaha yang dikelola secara terorganisasi. Karena itu, penguatan kapasitas menjadi bagian penting dalam proses pendampingan.</p><h3>Memperkuat Kapasitas Perempuan</h3><p>Untuk mendukung keberlanjutan organisasi dan unit usaha tersebut, <strong>LSM Timang menyelenggarakan pelatihan pengelolaan organisasi, administrasi, pembukuan sederhana, serta manajemen keuangan</strong> bagi pengurus dan anggota kelompok.</p><p>Pelatihan ini dirancang untuk memberikan keterampilan dasar yang dapat langsung diterapkan dalam aktivitas organisasi maupun pengelolaan usaha. Anggota kelompok diperkenalkan pada pentingnya pencatatan administrasi, pembukuan yang tertib, pengelolaan keuangan, serta pembagian peran dan tanggung jawab dalam organisasi.</p><p>Kemampuan tersebut menjadi fondasi penting agar usaha “Puleh Grah” dapat dikelola secara <strong>profesional, transparan, dan akuntabel</strong>. Lebih dari itu, proses belajar bersama juga diharapkan dapat meningkatkan kepercayaan diri perempuan dalam menjalankan peran kepemimpinan dan pengambilan keputusan di tingkat kelompok maupun masyarakat.</p><h3>Dari Pemulihan Menuju Kemandirian</h3><p>Pembentukan Puwoe Seumangat merupakan bagian dari proses yang lebih panjang. Pemulihan pascabencana tidak hanya tentang membangun kembali apa yang telah hilang, tetapi juga menciptakan kondisi yang memungkinkan masyarakat menjadi lebih kuat dan mandiri dalam menghadapi tantangan di masa depan.</p><p>Ke depan, <strong>LSM Timang akan terus mendampingi Kelompok Perempuan Puwoe Seumangat</strong> dalam mengembangkan usaha “Puleh Grah”, sekaligus mendorong munculnya berbagai usaha ekonomi produktif lainnya yang sesuai dengan potensi dan kebutuhan lokal.</p><p>Pendampingan tersebut diharapkan dapat membuka lebih banyak ruang bagi perempuan untuk mengembangkan keterampilan, memperkuat kepemimpinan, dan berkontribusi terhadap perekonomian keluarga serta masyarakat.</p><p>Melalui semangat kebersamaan, keterwakilan, dan penguatan kapasitas, <strong>Puwoe Seumangat diharapkan menjadi salah satu penggerak pemulihan ekonomi masyarakat Gampong Dayah Kruet</strong>. Dari sebuah kelompok perempuan, tumbuh sebuah harapan bahwa pemulihan pascabanjir dapat bergerak lebih jauh—menuju <strong>ketahanan ekonomi keluarga, kemandirian masyarakat, dan kesejahteraan yang berkelanjutan</strong>.</p><p></p>', '{{SUPABASE_URL}}/storage/v1/object/public/media/1787702663632_puwoe.jpg', null, null, null, 12, ARRAY[]::text[], '2026-08-26T00:04:25.198402+00:00'),
  (12, 'Revitalisasi Sumur di Meunasah Bie, Pidie Jaya', '<p>Timang melaksanakan kegiatan pembersihan <strong>20 sumur warga di Gampong Meunasah Bie, Kecamatan Meurah Dua</strong>, sebagai bagian dari upaya pemulihan akses terhadap air bersih bagi masyarakat yang terdampak bencana banjir. Kegiatan ini mendapat dukungan dari <strong>Yayasan Leuser International (Leuser International Foundation)</strong> dalam rangka membantu masyarakat memulihkan kembali sumber air yang menjadi kebutuhan penting dalam kehidupan sehari-hari.</p><p>Banjir yang melanda wilayah tersebut tidak hanya berdampak pada rumah dan lingkungan masyarakat, tetapi juga menyebabkan sejumlah sumber air warga mengalami pencemaran dan tidak dapat digunakan secara optimal. Kondisi tersebut meningkatkan kesulitan masyarakat dalam memperoleh air bersih untuk kebutuhan rumah tangga, seperti memasak, mencuci, mandi, dan kebutuhan sehari-hari lainnya.</p><p>Melihat kondisi tersebut, Timang melakukan pembersihan terhadap 20 sumur warga dengan melibatkan masyarakat setempat dalam proses pelaksanaannya. Kegiatan dilakukan secara bertahap dengan memperhatikan kondisi masing-masing sumur agar sumber air dapat kembali dimanfaatkan secara aman dan optimal oleh masyarakat.</p><p>Seluruh proses pembersihan sumur berhasil diselesaikan dalam waktu <strong>satu minggu dan tuntas pada 7 Juni 2026</strong>. Dengan selesainya kegiatan tersebut, masyarakat Gampong Meunasah Bie dapat kembali memanfaatkan sumber air bersih yang tersedia di lingkungan mereka, sehingga kebutuhan air sehari-hari dapat terpenuhi dengan lebih baik.</p><p>Kegiatan ini menjadi salah satu bagian penting dari upaya pemulihan pascabencana, khususnya dalam memastikan masyarakat terdampak dapat kembali memperoleh akses terhadap kebutuhan dasar. Pemulihan sumber air bersih juga diharapkan dapat mendukung peningkatan kondisi kesehatan dan kebersihan lingkungan masyarakat setelah terjadinya banjir.</p><p>Melalui kegiatan ini, Timang bersama Yayasan Leuser International terus mendorong upaya pemulihan yang berorientasi pada kebutuhan masyarakat. Selain membantu mengembalikan akses terhadap air bersih, kegiatan tersebut juga memperkuat keterlibatan masyarakat dalam proses pemulihan lingkungan dan kehidupan sehari-hari setelah bencana.</p><p>Pemulihan pascabencana membutuhkan kerja sama berbagai pihak. Dukungan, partisipasi, dan keterlibatan masyarakat menjadi bagian penting agar proses pemulihan dapat berjalan secara efektif dan memberikan manfaat yang berkelanjutan bagi warga terdampak.</p>', '{{SUPABASE_URL}}/storage/v1/object/public/media/1787701327038_sumur.jpg', 'Kamaruddin Rimba', null, null, 10, ARRAY[]::text[], '2026-08-25T23:42:07.537268+00:00'),
  (11, 'Penyaluran Zakat Mal di Gampong Meunasah Raya, Pidie Jaya ', '<p>Pada tanggal <strong>18 Maret 2026</strong>, LSM Timang menyalurkan <strong>Zakat Mal</strong> yang dipercayakan oleh salah satu <strong>Rakan Timang di Jakarta</strong> kepada <strong>20 mustahiq</strong> di Gampong Meunasah Raya, Kecamatan Meurah Dua, Kabupaten Pidie Jaya, Aceh. Penyaluran ini merupakan bagian dari upaya mendukung masyarakat yang terdampak bencana serta membantu memenuhi kebutuhan dasar kelompok masyarakat yang berada dalam kondisi paling rentan.</p><p>Para penerima manfaat merupakan <strong>korban banjir bandang</strong> yang sebelumnya telah melalui proses pendataan dan seleksi ulang secara cermat oleh tim LSM Timang. Proses tersebut dilakukan untuk memastikan bantuan diberikan kepada mereka yang benar-benar membutuhkan, dengan mempertimbangkan kondisi sosial, ekonomi, serta tingkat kerentanan masing-masing keluarga.</p><p>Dalam proses penentuan penerima, perhatian khusus diberikan kepada beberapa kelompok prioritas, antara lain <strong>janda yang kehilangan sandaran ekonomi keluarga, lanjut usia (lansia) yang membutuhkan perhatian dan perawatan khusus, serta penyandang disabilitas yang menghadapi keterbatasan dalam memenuhi kebutuhan sehari-hari</strong>. Prioritas tersebut menjadi bagian dari komitmen LSM Timang untuk memastikan bantuan kemanusiaan menjangkau masyarakat yang memiliki kapasitas pemulihan paling terbatas setelah bencana.</p><p>Bantuan Zakat Mal yang disalurkan diharapkan dapat membantu meringankan beban para mustahiq dalam memenuhi kebutuhan dasar mereka selama proses pemulihan. Bagi masyarakat yang terdampak bencana, dukungan semacam ini tidak hanya memiliki nilai material, tetapi juga menjadi bentuk kepedulian dan dukungan moral bahwa mereka tidak menghadapi masa pemulihan seorang diri.</p><p>Penyaluran ini juga mencerminkan kuatnya <strong>jaringan solidaritas Rakan Timang</strong> dalam mendukung masyarakat Aceh. Dukungan dari Rakan Timang di Jakarta menjadi bagian penting dalam menghubungkan kepedulian masyarakat dan donatur dengan kebutuhan nyata masyarakat terdampak bencana di tingkat lokal.</p><p>Melalui kegiatan ini, LSM Timang terus memperkuat komitmennya dalam bidang <strong>manajemen risiko bencana</strong>, khususnya melalui dukungan terhadap pemulihan masyarakat setelah terjadi bencana. Bantuan langsung kepada kelompok rentan menjadi salah satu langkah untuk memperkuat ketahanan masyarakat sekaligus membantu mereka kembali memenuhi kebutuhan dasar dan menjalani proses pemulihan secara lebih layak.</p><p>Bagi LSM Timang, solidaritas bukan hanya tentang memberikan bantuan pada saat bencana terjadi, tetapi juga tentang <strong>hadir bersama masyarakat dalam proses pemulihan, memperkuat ketahanan mereka, dan memastikan kelompok paling rentan tetap mendapatkan perhatian</strong>. Penyaluran Zakat Mal ini menjadi salah satu wujud nyata dari semangat tersebut.</p><p></p>', '{{SUPABASE_URL}}/storage/v1/object/public/media/1787701236745_zakat.png', 'kamaruddin Rimba', null, null, 8, ARRAY[]::text[], '2026-08-25T23:40:37.821371+00:00')
on conflict do nothing;

insert into public.post_tags (post_id, tag_id) values
  (16, 40),
  (16, 45),
  (16, 8),
  (16, 46),
  (16, 29),
  (16, 17),
  (16, 47),
  (15, 15),
  (15, 25),
  (15, 40),
  (15, 41),
  (15, 42),
  (15, 43),
  (15, 44),
  (11, 31),
  (11, 8),
  (11, 32),
  (11, 33),
  (11, 34),
  (11, 35),
  (11, 36),
  (12, 37),
  (12, 29),
  (12, 8),
  (12, 38),
  (12, 17),
  (12, 39),
  (12, 36)
on conflict do nothing;

insert into public.about_content (content_en, content_id, display_order, id, is_active, key, title_en, title_id, updated_at) values
   ('LSM Timang is an Aceh-based Indonesian non-profit organization that began its community work in 2007 and formalized its legal status through registration with the Ministry of Law and Human Rights of the Republic of Indonesia in 2025.
Between 2007 and 2025, Timang operated as a locally established, community-based organization with an operational structure, implementing community-focused programs and building partnerships across Aceh prior to formalizing its legal status in 2025.
For nearly two decades, Timang has worked with communities and local institutions across Aceh on post-disaster recovery, access to clean water, community resilience, livelihoods, social inclusion, and community-based development.
Timang’s work is rooted in direct engagement with communities. We work with local people, village governments, community groups, women, persons with disabilities, and other local stakeholders to identify needs, implement practical solutions, and strengthen communities’ capacity to recover from shocks and improve their living conditions.
', 'LSM Timang adalah organisasi nirlaba Indonesia yang berbasis di Aceh. Timang memulai kegiatan pemberdayaan masyarakat pada tahun 2007 dan memformalkan status hukumnya melalui pendaftaran pada Kementerian Hukum dan Hak Asasi Manusia Republik Indonesia pada tahun 2025.

Pada periode 2007–2025, Timang beroperasi sebagai organisasi lokal berbasis masyarakat dengan struktur operasional, melaksanakan berbagai program yang berfokus pada masyarakat serta membangun kemitraan di berbagai wilayah Aceh sebelum memformalkan status hukumnya pada tahun 2025.

Selama hampir dua dekade, Timang bekerja bersama masyarakat dan lembaga lokal di Aceh dalam berbagai bidang, termasuk pemulihan pascabencana, akses air bersih, ketahanan masyarakat, penghidupan, inklusi sosial, dan pembangunan berbasis masyarakat.

Kerja Timang berakar pada keterlibatan langsung bersama masyarakat. Kami bekerja sama dengan masyarakat lokal, pemerintah desa, kelompok masyarakat, perempuan, penyandang disabilitas, serta pemangku kepentingan lokal lainnya untuk mengidentifikasi kebutuhan, menerapkan solusi praktis, dan memperkuat kapasitas masyarakat dalam menghadapi berbagai tantangan serta meningkatkan kualitas hidup mereka.', 1, 1, true, 'tentang', 'About LSM Timang', 'Tentang LSM Timang', '2026-08-24T15:22:03.365+00:00'),
   ('"Resilient and inclusive communities in Aceh that are empowered to manage disaster and climate-related risks, sustain their livelihoods, and meaningfully participate in decisions affecting their communities and natural resources."', '"Komunitas yang tangguh dan inklusif di Aceh yang diberdayakan untuk mengelola risiko bencana dan iklim terkait, memelihara penghidupan mereka, dan secara bermakna berpartisipasi dalam pengambilan keputusan yang mempengaruhi komunitas dan sumber daya alam mereka."', 2, 2, true, 'visi_misi', 'Vision & Mission', 'Visi & Misi', '2026-08-24T15:22:03.365+00:00'),
   ('<p><strong>LEGAL STATUS:</strong> Registered with the Ministry of Law and Human Rights of the Republic of Indonesia in 2025.</p><p><strong>GOVERNING BODY:</strong> Board of Directors & Advisors.</p><p><strong>OVERSIGHT MECHANISMS:</strong> Operational managers supervision and compliance protocols to ensure institutional transparency.</p>', '<p><strong>STATUS HUKUM:</strong> Terdaftar di Kementerian Hukum dan Hak Asasi Manusia Republik Indonesia pada 2025.</p><p><strong>PIHAK YANG MENGATUR:</strong> Dewan Direksi & Penasehat.</p><p><strong>Mekanisme Pengawasan:</strong> Pengawasan manajer operasional dan protokol kepatuhan untuk memastikan transparansi institusional.</p>', 3, 3, true, 'legal_status', 'Legal Status & Governance', 'Status Hukum & Tata Kelola', '2026-08-24T15:22:03.365+00:00'),
   ('<p>1. Collaboration: Building locally owned solutions with communities, governments, and partners.</p><p>2. Sustainability: Promoting solutions maintained and managed by communities beyond external support.</p><p>3. Inclusion: Ensuring women, youth, persons with disabilities, and older persons meaningfully contribute.</p><p>4. Resilience: Strengthening capacity to withstand and adapt to disasters and climate risks.</p>', '<p>1. Kolaborasi: Membangun solusi yang dimiliki secara lokal dengan masyarakat, pemerintah, dan mitra.</p><p>2. Keberlanjutan: Mendorong solusi yang dipelihara dan dikelola oleh komunitas di luar dukungan eksternal.</p><p>3. Inklusi: Memastikan perempuan, kaum muda, penyandang disabilitas, dan orang tua secara bermakna berkontribusi.</p><p>4. Ketahanan: Memperkuat kapasitas untuk menahan dan beradaptasi dengan bencana dan risiko iklim.</p>', 4, 4, true, 'nilai', 'Our Four Guiding Principles', 'Empat Prinsip Panduan Kami', '2026-08-24T15:22:03.365+00:00'),
   ('<ul><li><strong>• ACEH BESAR:</strong> Livelihood support and training activities (2007).</li><li><strong>• ACEH TAMIANG:</strong> Emergency assistance, clean water restoration, well rehabilitation, and post-flood recovery.</li><li><strong>• PIDIE JAYA:</strong> Post-flood recovery, well rehabilitation, clean water infrastructure, Cash for Work, and women enterprise development.</li><li><strong>• EAST ACEH:</strong> Construction of borehole facilities for community access to clean water.</li></ul>', '<ul><li><strong>• ACEH BESAR:</strong> Aktivitas pendukungan penghidupan dan pelatihan (2007).</li><li><strong>• ACEH TAMIANG:</strong> Bantuan darurat, pemulihan air bersih, rehabilitasi sumur, dan pemulihan pasca banjir.</li><li><strong>• PIDIE JAYA:</strong> Pemulihan pasca banjir, rehabilitasi sumur, infrastruktur air bersih, Cash for Work, dan pengembangan usaha perempuan.</li><li><strong>• ACEH TIMUR:</strong> Konstruksi fasilitas borehole untuk akses masyarakat ke air bersih.</li></ul>', 5, 5, true, 'geography', 'Geographic Areas of Work', 'Wilayah Kerja', '2026-08-24T15:22:03.365+00:00'),
   ('<table><thead><tr><th>Indicator</th><th>Total to date</th><th>Source activities</th></tr></thead><tbody><tr><td>Wells cleaned / rehabilitated</td><td>171 wells</td><td>Aceh Tamiang, Pidie Jaya Cash for Work, Meunasah Bie</td></tr><tr><td>Borehole facilities constructed</td><td>5 boreholes</td><td>Kampung Perdamaian, East Aceh, Pidie Jaya</td></tr><tr><td>Community water systems deployed</td><td>5 units</td><td>4 stationary + 1 mobile unit (Aceh Tamiang)</td></tr><tr><td>Water enterprise established</td><td>1 enterprise</td><td>Puleh Grah / RO facility (Dayah Kruet, Pidie Jaya)</td></tr></tbody></table>', '<table><thead><tr><th>Indikator</th><th>Total hingga saat ini</th><th>Aktivitas sumber</th></tr></thead><tbody><tr><td>Sumur yang dibersihkan / direhabilitasi</td><td>171 sumur</td><td>Aceh Tamiang, Cash for Work Pidie Jaya, Meunasah Bie</td></tr><tr><td>Fasilitas borehole yang dibangun</td><td>5 borehole</td><td>Kampung Perdamaian, Aceh Timur, Pidie Jaya</td></tr><tr><td>Sistem air komunitas yang diterapkan</td><td>5 unit</td><td>4 stasioner + 1 unit mudik (Aceh Tamiang)</td></tr><tr><td>Perusahaan air yang didirikan</td><td>1 perusahaan</td><td>Puleh Grah / fasilitas RO (Dayah Kruet, Pidie Jaya)</td></tr></tbody></table>', 6, 6, true, 'summary', 'Summary of Documented Field Experience', 'Ringkasan Pengalaman Lapangan Terdokumentasi', '2026-08-24T15:22:03.365+00:00'),
   ('<h3>1. Post-Flood Clean Water Recovery — Aceh Tamiang</h3><p>Supported by Kyeema Foundation. Deployed water units and rehabilitated wells.</p><h3>2. Clean Water Support — East Aceh and Pidie Jaya</h3><p>Constructed medium-depth borehole facilities in Gampong Seumanah Jaya, Beuringen, and Dayah Kruet.</p>', '<h3>1. Pemulihan Air Bersih Pasca Banjir — Aceh Tamiang</h3><p>DIDUKUNG OLEH Kyeema Foundation. Menyebarkan unit air dan merehab sumur.</p><h3>2. Dukungan Air Bersih — Aceh Timur dan Pidie Jaya</h3><p>Membangun fasilitas borehole medium-dalam di Gampong Seumanah Jaya, Beuringen, dan Dayah Kruet.</p>', 7, 7, true, 'experiences', 'Selected Experience', 'Pengalaman Terpilih', '2026-08-24T15:22:03.365+00:00'),
   ('<ul><li><span class="font-bold">KAMARUDDIN RIMBA</span> — Managing Director</li><li><span class="font-bold">TEUKU BUDI HERMAWAN</span> — Head of Landscape & Sustainable Commodities Unit</li><li><span class="font-bold">FITHRI SAIFA</span> — Head of MEARL Unit</li><li><span class="font-bold">IMAM MUNANDAR</span> — Senior Landscape, GIS & Climate Specialist</li><li><span class="font-bold">CUT YUNISNA</span> — Finance, Operations & Compliance Manager</li></ul>', '<ul><li><span class="font-bold">KAMARUDDIN RIMBA</span> — Managing Director</li><li><span class="font-bold">TEUKU BUDI HERMAWAN</span> — Head of Landscape & Sustainable Commodities Unit</li><li><span class="font-bold">FITHRI SAIFA</span> — Head of MEARL Unit</li><li><span class="font-bold">IMAM MUNANDAR</span> — Senior Landscape, GIS & Climate Specialist</li><li><span class="font-bold">CUT YUNISNA</span> — Finance, Operations & Compliance Manager</li></ul>', 8, 8, true, 'leadership', 'Organizational Leadership & Technical Capacity', 'Kepemimpinan & Kapasitas Teknis Organisasi', '2026-08-24T15:22:03.365+00:00'),
   ('<p>Collaboration with organizations such as Kyeema Foundation, Yayasan HAkA, Leuser International Foundation, and International Organization for Migration (IOM).</p>', '<p>Kerja sama dengan organisasi seperti Kyeema Foundation, Yayasan HAkA, Leuser International Foundation, dan Organisasi Migrasi Internasional (IOM).</p>', 9, 9, true, 'partnership', 'Our Local Partnerships', 'Kemitraan Lokal Kami', '2026-08-24T15:22:03.365+00:00'),
   ('<p>Connecting community resilience, WASH, and disaster recovery with sustainable land management, agroforestry, and ecosystem restoration.</p>', '<p>menghubungkan ketahanan komunitas, WASH, dan pemulihan bencana dengan pengelolaan lahan yang berkelanjutan, agroforestry, dan restorasi ekosistem.</p>', 10, 10, true, 'direction', 'Our Strategic Direction', 'Arah Strategis Kami', '2026-08-24T15:22:03.365+00:00'),
   ('<p>Practical foundation in community engagement for climate-resilient livelihoods and local natural resource protection.</p>', '<p>Dasar praktis dalam keterlibatan masyarakat untuk penghidupan yang tahan iklim dan perlindungan sumber daya alam lokal.</p>', 11, 11, true, 'relevance', 'Why Timang Is Relevant', 'Mengapa Timang Relevan', '2026-08-24T15:22:03.365+00:00'),
   ('<p><strong>CONTACT PERSON:</strong> Kamaruddin Rimba</p><p><strong>PARTNER REFERENCES:</strong> Available upon request (Kyeema Foundation, Yayasan HAkA, LIF)</p>', '<p><strong>PESONGGOKAN KONTAK:</strong> Kamaruddin Rimba</p><p><strong>REFERENSI MITRA:</strong> Tersedia permintaan (Kyeema Foundation, Yayasan HAkA, LIF)</p>', 12, 12, true, 'contact', 'Contact & References', 'Kontak & Referensi', '2026-08-24T15:22:03.365+00:00')
on conflict do nothing;


insert into public.approach_items (bg, color, created_at, desc_en, desc_id, display_order, icon, icon_type, icon_url, id, title_en, title_id, updated_at) values
  ('bg-blue-50', 'from-blue-400 to-blue-500', '2026-08-28T02:22:03.639292+00:00', 'Work with communities, governments, and various stakeholders to ensure a coordinated response and program to meet local needs.', 'Bekerja sama dengan masyarakat, pemerintah, dan berbagai pemangku kepentingan untuk memastikan adanya respons dan program yang terkoordinasi guna memenuhi kebutuhan lokal.', 1, 'hands', 'builtin', '', 1, 'Collaborative and Partnership', 'Kolaboratif dan Kemitraan', '2026-08-28T15:29:07.208+00:00'),
  ('bg-emerald-50', 'from-emerald-400 to-emerald-500', '2026-08-28T02:22:03.639292+00:00', 'Encourage long-term solutions that strengthen community and environmental resilience, by utilizing local potential and paying attention to social, ecological, and community capacities.', 'Mendorong solusi jangka panjang yang memperkuat ketahanan masyarakat dan lingkungan, dengan memanfaatkan potensi lokal serta memperhatikan aspek sosial, ekologis, dan kapasitas masyarakat.', 2, 'leaf', 'builtin', '', 2, 'Sustainability & Environmental Resilience', 'Keberlanjutan & Ketahanan Lingkungan', '2026-08-28T15:37:48.169+00:00'),
  ('bg-purple-50', 'from-purple-400 to-purple-500', '2026-08-28T02:22:03.639292+00:00', 'Ensure the involvement of vulnerable groups —including women, young people, and marginalized communities —in program planning, implementation, and benefits.', 'Memastikan keterlibatan kelompok rentan—termasuk perempuan, kaum muda, dan komunitas yang terpinggirkan—dalam perencanaan, pelaksanaan, dan manfaat program.', 3, 'users', 'builtin', '', 3, 'Participatory & Inclusive Approaches', 'Pendekatan Partisipatif & Inklusif', '2026-08-28T15:31:32.072+00:00'),
  ('bg-amber-50', 'from-amber-400 to-amber-500', '2026-08-28T02:22:03.639292+00:00', 'Develop initiatives based on data, local knowledge, community experience, and learning from the field to produce relevant and sustainable solutions.', 'Mengembangkan inisiatif berdasarkan data, pengetahuan lokal, pengalaman masyarakat, dan pembelajaran dari lapangan untuk menghasilkan solusi yang relevan dan berkelanjutan.', 4, 'book', 'builtin', '', 4, 'Evidence & Knowledge Based', 'Berbasis Bukti & Pengetahuan', '2026-08-28T15:36:26.56+00:00')
on conflict do nothing;

insert into public.company_info (address, contact_media_email, contact_media_phone, email, email_media, facebook, fax, hours, id, instagram, linkedin, logo_url, map_embed, map_lat, map_lng, map_url, membership_email, membership_whatsapp, office_address_full, office_city, office_country, office_name, office_province, phone, phone_media, social_facebook, social_instagram, social_linkedin, social_whatsapp, social_youtube, twitter, updated_at, whatsapp, working_days, working_hours, youtube) values
  ('Jalan Contoh No. 123, Banda Aceh, Aceh - Indonesia', null, null, 'info@lsmtimang.org', 'admin@timang.org', 'lsmtimang', '+62 0381 23565', 'Senin – Jumat, 08.00 – 17.00 WIB', 1, '@lsmtimang', 'lsmtimang', null, null, 5.5483, 95.3238, 'https://maps.app.goo.gl/h6USofPduHybtYRi9', null, null, null, null, null, null, null, '+62 812-3456-7890', '+6282237260200', null, null, null, null, null, '@lsmtimang', '2026-08-24T16:53:44.926328+00:00', '+6281234567890', null, null, 'lsmtimang')
on conflict do nothing;

insert into public.hero_slides (button_link, button_text, created_at, credit, description, display_order, id, image_url, is_active, subtitle, text_alignment, text_color, text_size, title, updated_at) values
  ('/about', 'Tentang Kami', '2026-09-01T12:36:15.026038+00:00', null, null, 0, 26, '{{SUPABASE_URL}}/storage/v1/object/public/media/1788266173814_e02b8830-6339-490f-943b-7cbed69315a8.jpeg', true, null, 'center', '#ffffff', 'md', 'PEMBERSIHAN SUMUR WARGA', '2026-09-01T13:19:16.13+00:00'),
  ('/about', 'Tentang Kami', '2026-09-01T12:49:26.512992+00:00', null, null, 0, 27, '{{SUPABASE_URL}}/storage/v1/object/public/media/1788266965163_proses.jpeg', true, null, 'center', '#ffffff', 'md', 'SUMUR PASCA BENCANA ', '2026-09-01T12:49:26.282+00:00'),
  ('/about', 'Tentang Kami', '2026-09-01T13:02:35.934687+00:00', null, null, 0, 31, '{{SUPABASE_URL}}/storage/v1/object/public/media/1788267754683_proses1_(2).jpeg', true, null, 'center', '#ffffff', 'md', 'PERALATAN PEMBERSIH SUMUR', '2026-09-01T13:02:35.756+00:00'),
  ('/about', 'Tentang Kami', '2026-09-01T13:11:59.98876+00:00', null, null, 0, 33, '{{SUPABASE_URL}}/storage/v1/object/public/media/1788268317437_proses1_(7).jpeg', true, null, 'center', '#ffffff', 'md', 'KEDALAMAN SUMUR', '2026-09-01T13:11:59.682+00:00'),
  ('/about', 'Tentang Kami', '2026-09-01T13:07:36.924306+00:00', null, null, 1, 32, '{{SUPABASE_URL}}/storage/v1/object/public/media/1788268056351_proses1_(3).jpeg', true, null, 'center', '#ffffff', 'md', 'PARA PEMBERSIH SUMUR', '2026-09-01T13:17:43.869+00:00')
on conflict do nothing;

insert into public.partners (created_at, credit, id, logo_url, name) values
  ('2026-08-23T22:32:39.062895+00:00', null, 4, '{{SUPABASE_URL}}/storage/v1/object/public/media/1787524358570_iom.png', 'IOM'),
  ('2026-08-23T22:32:57.384058+00:00', null, 5, '{{SUPABASE_URL}}/storage/v1/object/public/media/1787524377066_hakalo.png', 'Haka'),
  ('2026-08-23T22:33:23.443407+00:00', null, 6, '{{SUPABASE_URL}}/storage/v1/object/public/media/1787524403202_leuser.jpg', 'FKL'),
  ('2026-08-25T02:48:42.838466+00:00', null, 9, '{{SUPABASE_URL}}/storage/v1/object/public/media/1787626121882_kyeema.png', 'Kyeema Foundation ')
on conflict do nothing;

insert into public.site_settings (id, key, updated_at, value) values
  (4, 'tagline', '2026-08-24T08:28:19.652612+00:00', 'Kolaborasi - Berkelanjutan - Inklusi - Resiliensi'),
  (5, 'logo_symbol', '2026-08-24T08:32:48.908451+00:00', '/timangsimbol.png'),
  (6, 'logo_font', '2026-08-24T08:32:48.908451+00:00', '/timangfont.png')
on conflict do nothing;

insert into public.stats (desa_aktif, id, penerima_manfaat, total_desa, total_kelompok, updated_at) values
  (15, 1, 1500, 50, 242, '2026-08-24T13:33:00.222035+00:00')
on conflict do nothing;

insert into public.work_area_highlights (icon, id, title_id, title_en, description_id, description_en, display_order, is_active, updated_at) values
  ('🗺️', 1, 'Jangkauan Luas', 'Wide Coverage', 'Kami melayani berbagai desa dan komunitas di seluruh Provinsi Aceh', 'We serve various villages and communities throughout Aceh Province', 1, true, '2026-08-24T13:33:00.222035+00:00'),
  ('👥', 2, 'Komunitas Aktif', 'Active Communities', 'Ribuan keluarga dan kelompok masyarakat terlibat dalam program kami', 'Thousands of families and community groups are involved in our programs', 2, true, '2026-08-24T13:33:00.222035+00:00'),
  ('📊', 3, 'Data Real-time', 'Real-time Data', 'Peta diperbarui secara berkala dengan data terbaru dari lapangan', 'Map is regularly updated with the latest field data', 3, true, '2026-08-24T13:33:00.222035+00:00')
on conflict do nothing;

insert into public.team_members (bio, created_at, credit, display_order, id, image_url, name, position, role_category) values
  ('Memberikan kepemimpinan secara keseluruhan dan arahan strategis bagi Timang, dengan pengalaman luas dalam bidang monitoring, evaluasi, akuntabilitas dan pembelajaran (MEAL), manajemen pengetahuan, pengurangan risiko bencana, adaptasi perubahan iklim, GEDSI, kinerja program, pelaporan, serta pembangunan berbasis masyarakat.

Pengalaman profesional sebelumnya mencakup keterlibatan dalam berbagai program dan organisasi pembangunan internasional di Aceh dan Indonesia.', '2026-08-24T15:27:51.740879+00:00', null, 1, 5, '{{SUPABASE_URL}}/storage/v1/object/public/media/1787585270875_Kamaruddin_rimba.jpeg', 'Kamaruddin Rimba', 'Managing Director', 'Pengurus Harian'),
  ('Berkontribusi melalui keahlian dalam pendekatan lanskap, komoditas berkelanjutan, dan pendekatan berbasis masyarakat yang menghubungkan penghidupan masyarakat dengan pengelolaan lahan yang berkelanjutan.', '2026-08-24T15:29:28.241908+00:00', null, 2, 6, '{{SUPABASE_URL}}/storage/v1/object/public/media/1787585367897_teuku_budi.jpg', 'Teuku Budi Hermawan', 'Head of Landscape & Sustainable Commodities Unit', 'Pengurus Harian'),
  ('', '2026-08-24T15:33:14.610859+00:00', null, 4, 8, '{{SUPABASE_URL}}/storage/v1/object/public/media/1787585593230_IM.jpeg', 'Imam Munandar ', 'Senior Landscape, GIS & Climate Specialist', 'Pengurus Harian'),
  ('leads Timang''s Monitoring, Evaluation, Accountability, Research and Learning (MEARL) function, supporting program quality, evidence generation, monitoring, learning, and accountability.', '2026-08-30T04:02:37.262368+00:00', null, 4, 11, '{{SUPABASE_URL}}/storage/v1/object/public/media/1788062555781_WhatsApp_Image_2026-08-29_at_08.34.20.jpeg', 'Fithri Farahnaz Saifa', 'Head of MEARL Unit', 'Pengurus Harian'),
  ('responsible for financial management, operational systems, administration, and compliance, supporting Timang''s ability to manage grants and implement activities with appropriate financial and administrative controls', '2026-09-01T08:32:55.46389+00:00', null, 5, 13, '{{SUPABASE_URL}}/storage/v1/object/public/media/1788251573899_Untitled.jpeg', 'Cut Yunisna ', 'Finance, Operations & Compliance Manager', 'Pengurus Harian'),
  ('', '2026-09-01T08:34:06.516859+00:00', null, 6, 14, '{{SUPABASE_URL}}/storage/v1/object/public/media/1788251645728_Untitled.jpeg', 'Yardan Humam Rimba', 'Junior Community Engagement Specialist', 'Pengurus Harian')
on conflict do nothing;

-- ---------- 4. Sinkronisasi sequence id ----------

do $$ begin
  perform setval(pg_get_serial_sequence('public.programs', 'id'),
                 coalesce((select max(id) from public.programs), 1));
exception when others then null; end $$;
do $$ begin
  perform setval(pg_get_serial_sequence('public.tags', 'id'),
                 coalesce((select max(id) from public.tags), 1));
exception when others then null; end $$;
do $$ begin
  perform setval(pg_get_serial_sequence('public.posts', 'id'),
                 coalesce((select max(id) from public.posts), 1));
exception when others then null; end $$;
do $$ begin
  perform setval(pg_get_serial_sequence('public.about_content', 'id'),
                 coalesce((select max(id) from public.about_content), 1));
exception when others then null; end $$;
do $$ begin
  perform setval(pg_get_serial_sequence('public.work_area_highlights', 'id'),
                 coalesce((select max(id) from public.work_area_highlights), 1));
exception when others then null; end $$;
do $$ begin
  perform setval(pg_get_serial_sequence('public.approach_items', 'id'),
                 coalesce((select max(id) from public.approach_items), 1));
exception when others then null; end $$;
do $$ begin
  perform setval(pg_get_serial_sequence('public.company_info', 'id'),
                 coalesce((select max(id) from public.company_info), 1));
exception when others then null; end $$;
do $$ begin
  perform setval(pg_get_serial_sequence('public.hero_slides', 'id'),
                 coalesce((select max(id) from public.hero_slides), 1));
exception when others then null; end $$;
do $$ begin
  perform setval(pg_get_serial_sequence('public.partners', 'id'),
                 coalesce((select max(id) from public.partners), 1));
exception when others then null; end $$;
do $$ begin
  perform setval(pg_get_serial_sequence('public.site_settings', 'id'),
                 coalesce((select max(id) from public.site_settings), 1));
exception when others then null; end $$;
do $$ begin
  perform setval(pg_get_serial_sequence('public.stats', 'id'),
                 coalesce((select max(id) from public.stats), 1));
exception when others then null; end $$;
do $$ begin
  perform setval(pg_get_serial_sequence('public.team_members', 'id'),
                 coalesce((select max(id) from public.team_members), 1));
exception when others then null; end $$;

commit;
