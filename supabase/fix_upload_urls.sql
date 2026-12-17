-- Perbaiki URL foto yang masih menunjuk ke server upload lokal (dev).
--
-- Saat pengembangan, `NEXT_PUBLIC_UPLOAD_ENDPOINT=http://127.0.0.1:8080/api/upload.php`
-- membuat kolom gambar menyimpan URL `http://127.0.0.1:8080/uploads/...`.
-- Setelah live, URL itu tidak bisa diakses pengunjung. Jalankan sekali di
-- Supabase SQL Editor (butuh hak owner/service role).
--
-- Aplikasi tetap bisa menampilkan foto ini karena `rewriteMediaUrl` mengarahkan
-- origin lokal ke origin situs aktif; skrip ini membuat data database bersih.

update public.posts
set image_url = replace(
      replace(image_url, 'http://127.0.0.1:8080', 'https://bumgmerduati.com'),
      'http://localhost:8080', 'https://bumgmerduati.com')
where image_url like 'http://127.0.0.1:8080/%'
   or image_url like 'http://localhost:8080/%';

update public.posts
set media = replace(
      replace(media::text, 'http://127.0.0.1:8080', 'https://bumgmerduati.com'),
      'http://localhost:8080', 'https://bumgmerduati.com')::jsonb
where media::text like '%http://127.0.0.1:8080/%'
   or media::text like '%http://localhost:8080/%';

-- Verifikasi: hasil harus 0.
-- select count(*) from public.posts
-- where image_url like 'http://127.0.0.1:8080/%' or media::text like '%127.0.0.1:8080%';
