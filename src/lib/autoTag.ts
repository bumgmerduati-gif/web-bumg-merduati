// src/lib/autoTag.ts
import { supabase } from "./supabaseClient";

interface Tag {
  id: number;
  name: string;
}

interface WeightedTag {
  name: string;
  score: number;
  isExisting: boolean;
  id?: number;
}

// ===== DAFTAR STOP WORDS =====
const stopWords = new Set([
  // Bahasa Indonesia
  'yang', 'dan', 'di', 'ke', 'dari', 'dengan', 'untuk', 'pada', 'ini', 'itu', 'tersebut',
  'dapat', 'akan', 'telah', 'bisa', 'adalah', 'merupakan', 'bagi', 'kepada', 'oleh',
  'sebagai', 'dalam', 'atas', 'tanpa', 'setelah', 'sebelum', 'selama', 'ketika', 'saat',
  'karena', 'sehingga', 'agar', 'supaya', 'walaupun', 'meskipun', 'namun', 'tetapi',
  'atau', 'dan', 'serta', 'maupun', 'seperti', 'contoh', 'misalnya', 'antara',
  'pada', 'kepada', 'daripada', 'dengan', 'tanpa', 'oleh', 'untuk', 'dari', 'di',
  'ke', 'dalam', 'atas', 'bawah', 'sebelah', 'samping', 'sekitar', 'pukul', 'jam',
  'hari', 'bulan', 'tahun', 'tanggal', 'waktu', 'kemarin', 'hari ini', 'besok',
  'lusa', 'sekarang', 'nanti', 'dulu', 'kemudian', 'lagi', 'juga', 'saja', 'pun',
  'ya', 'tidak', 'bukan', 'jangan', 'belum', 'sudah', 'akan', 'ingin', 'mau',
  'boleh', 'harus', 'wajib', 'perlu', 'bisa', 'dapat', 'mampu', 'mungkin',
  // English
  'the', 'and', 'for', 'with', 'from', 'this', 'that', 'have', 'are', 'were',
  'was', 'has', 'had', 'will', 'can', 'may', 'all', 'any', 'both', 'each',
  'few', 'more', 'most', 'other', 'some', 'such', 'than', 'then', 'thence',
  'these', 'they', 'this', 'those', 'through', 'until', 'what', 'when', 'where',
  'which', 'while', 'who', 'whom', 'why', 'would', 'could', 'should', 'might',
]);

// ===== KATA TIDAK RELEVAN (Kata Kerja, Kata Sifat, Kata Keterangan) =====
const irrelevantWords = new Set([
  // Kata Kerja
  'melakukan', 'melaksanakan', 'melaksanakan', 'menjalankan', 'mengadakan',
  'mengikuti', 'menyelesaikan', 'membantu', 'memberikan', 'menerima',
  'mendapatkan', 'menghasilkan', 'membangun', 'mengembangkan', 'meningkatkan',
  'memperbaiki', 'memulihkan', 'memperkuat', 'melindungi', 'menjaga',
  'mengelola', 'menggunakan', 'menyediakan', 'menyusun', 'menentukan',
  'memutuskan', 'menyatakan', 'menulis', 'membaca', 'mempelajari',
  'mengajar', 'berlatih', 'bekerja', 'berkoordinasi', 'bekerja sama',
  'bermitra', 'berkolaborasi', 'berdiskusi', 'bermusyawarah', 'berbagi',
  'berkumpul', 'berkunjung', 'berangkat', 'pulang', 'kembali',
  'datang', 'pergi', 'tinggal', 'hidup', 'mati',
  // Kata Benda umum
  'kegiatan', 'program', 'proyek', 'kegiatan', 'aktivitas', 'pekerjaan',
  'tugas', 'fungsi', 'peran', 'posisi', 'jabatan', 'status', 'kondisi',
  'situasi', 'masalah', 'solusi', 'hasil', 'capaian', 'target', 'tujuan',
  'rencana', 'strategi', 'kebijakan', 'peraturan', 'undang-undang',
  // Kata Sifat
  'baik', 'buruk', 'besar', 'kecil', 'tinggi', 'rendah', 'cepat', 'lambat',
  'baru', 'lama', 'muda', 'tua', 'indah', 'jelek', 'bersih', 'kotor',
  'aman', 'berbahaya', 'mudah', 'sulit', 'murah', 'mahal', 'panas', 'dingin',
  // Kata Keterangan
  'sangat', 'cukup', 'agak', 'sedikit', 'banyak', 'kurang', 'lebih', 'paling',
  'terlalu', 'sama', 'seperti', 'demikian', 'begitu', 'sekali', 'sungguh',
]);

// ===== KATA KUNCI PRIORITAS (Dijadikan tag jika muncul) =====
const priorityKeywords = new Set([
  'pemberdayaan', 'masyarakat', 'lingkungan', 'kesehatan', 'pendidikan',
  'perubahan iklim', 'bencana', 'banjir', 'kekeringan', 'tsunami',
  'gempa', 'pasca', 'pemulihan', 'rehabilitasi', 'rekonstruksi',
  'pertanian', 'perikanan', 'peternakan', 'kehutanan', 'konservasi',
  'air bersih', 'sanitasi', 'kebersihan', 'gizi', 'stunting',
  'perempuan', 'anak', 'disabilitas', 'inklusi', 'kesetaraan',
  'advokasi', 'hak', 'keadilan', 'transparansi', 'akuntabilitas',
  'ketahanan', 'pangan', 'energi', 'ekonomi', 'usaha',
  'pelatihan', 'kapasitas', 'kompetensi', 'keterampilan', 'pendampingan',
  'pengelolaan', 'sumber daya', 'alam', 'lahan', 'hutan',
  'mangrove', 'terumbu karang', 'ekosistem', 'keberlanjutan',
  'resiliensi', 'adaptasi', 'mitigasi', 'pencegahan', 'kesiapsiagaan',
]);

// ===== FUNGSI UTAMA =====
export async function autoTagPost(postId: number, title: string, content: string): Promise<boolean> {
  try {
    // 1. Gabungkan judul dan konten, bersihkan HTML
    const fullText = `${title} ${content}`;
    const plainText = fullText.replace(/<[^>]*>/g, ' ').replace(/[^\w\s]/g, ' ');
    const lowerText = plainText.toLowerCase();

    // 2. Ekstrak kata/frasa penting
    const topics = extractTopics(plainText, lowerText);
    console.log('Topik yang diekstrak:', topics);

    if (topics.length === 0) {
      console.log('Tidak ada topik yang ditemukan.');
      return false;
    }

    // 3. Ambil semua tag yang sudah ada di database
    const { data: existingTags, error: fetchError } = await supabase
      .from('tags')
      .select('id, name');

    if (fetchError) {
      console.error('Gagal mengambil tag yang sudah ada:', fetchError);
      return false;
    }

    const existingTagMap = new Map<string, Tag>();
    existingTags?.forEach(tag => {
      const normalized = normalizeTag(tag.name);
      if (!existingTagMap.has(normalized)) {
        existingTagMap.set(normalized, tag);
      }
    });

    // 4. Hitung skor relevansi untuk setiap topik
    const scoredTopics: WeightedTag[] = topics.map(topic => {
      const normalized = normalizeTag(topic);
      const existing = existingTagMap.get(normalized);
      const score = calculateRelevance(topic, plainText, lowerText);
      return {
        name: existing ? existing.name : topic,
        score: score,
        isExisting: !!existing,
        id: existing?.id,
      };
    });

    // 5. Filter berdasarkan skor relevansi (ambang diturunkan agar lebih banyak berita dapat tag)
    const MIN_TAG_SCORE = 45;
    const filtered = scoredTopics.filter(t => t.score >= MIN_TAG_SCORE);
    console.log('Topik setelah filter skor:', filtered);

    // 6. Urutkan berdasarkan skor (tertinggi)
    filtered.sort((a, b) => b.score - a.score);

    // 7. Ambil top 7 tag
    let topTags = filtered.slice(0, 7);

    // 7b. Jaminan: setiap berita minimal mendapat 1 tag.
    //     Jika tidak ada topik yang lolos ambang skor, tetap gunakan topik ber-skor tertinggi
    //     agar semua berita (tidak hanya yang kaya kata kunci) tertandai.
    let isFallbackSingle = false;
    if (topTags.length === 0 && scoredTopics.length > 0) {
      scoredTopics.sort((a, b) => b.score - a.score);
      topTags = [scoredTopics[0]];
      isFallbackSingle = true;
      console.log('Fallback: pakai topik ber-skor tertinggi sebagai tag:', topTags[0].name);
    }

    // 8. Buat tag baru jika diperlukan (skor ≥ 45 dan belum ada, atau merupakan fallback harus-dapat-tag)
    const tagsToAdd: { id?: number; name: string; isExisting: boolean }[] = [];

    for (const tag of topTags) {
      if (tag.isExisting && tag.id) {
        tagsToAdd.push({ id: tag.id, name: tag.name, isExisting: true });
      } else if (tag.score >= 45 || isFallbackSingle) {
        // Buat tag baru
        const normalizedName = normalizeTag(tag.name);
        const finalName = capitalizeWords(normalizedName);

        // Cek apakah sudah ada di database (case insensitive)
        const existing = existingTagMap.get(normalizedName);
        if (existing) {
          tagsToAdd.push({ id: existing.id, name: existing.name, isExisting: true });
        } else {
          // Buat tag baru
          const { data: newTag, error: insertError } = await supabase
            .from('tags')
            .insert([{ name: finalName }])
            .select()
            .single();

          if (insertError) {
            console.error(`Gagal membuat tag "${finalName}":`, insertError);
            continue;
          }

          if (newTag) {
            tagsToAdd.push({ id: newTag.id, name: newTag.name, isExisting: false });
            existingTagMap.set(normalizedName, newTag);
          }
        }
      }
    }

    // 9. Pastikan tidak ada duplikasi (berdasarkan id)
    const uniqueTags = Array.from(
      new Map(tagsToAdd.map(t => [t.id, t])).values()
    );

    // 10. Jika tidak ada tag, keluar
    if (uniqueTags.length === 0) {
      console.log('Tidak ada tag yang cocok atau dapat dibuat.');
      return false;
    }

    // 11. Hapus tag lama dari post
    const { error: deleteError } = await supabase
      .from('post_tags')
      .delete()
      .eq('post_id', postId);
    if (deleteError) {
      console.error('Gagal menghapus tag lama dari post:', deleteError);
      return false;
    }

    // 12. Validasi: pastikan semua tag memiliki id yang valid (angka)
    const validTags = uniqueTags.filter(
      (t): t is { id: number; name: string; isExisting: boolean } =>
        typeof t.id === 'number' && Number.isFinite(t.id) && t.id > 0
    );

    if (validTags.length === 0) {
      console.error('Gagal menambahkan tag ke berita: tidak ada tag dengan id yang valid');
      return false;
    }

    // 12. Insert tag baru
    const tagInserts = validTags.map(tag => ({
      post_id: postId,
      tag_id: tag.id,
    }));

    const { error: insertError } = await supabase
      .from('post_tags')
      .insert(tagInserts);

    if (insertError) {
      console.error(
        'Gagal menambahkan tag ke berita:',
        typeof insertError === 'object' && insertError !== null
          ? JSON.stringify(insertError)
          : insertError
      );
      return false;
    }
    console.log(`Berhasil menambahkan ${validTags.length} tag ke berita ${postId}`);
    return true;

  } catch (error) {
    console.error('Error dalam autoTagPost:', error);
    return false;
  }
}

// ===== EXTRACT TOPICS =====
function extractTopics(plainText: string, lowerText: string): string[] {
  const uniqueTopics = new Set<string>();

  // 1. Cek kata kunci prioritas
  for (const word of lowerText.split(/\s+/)) {
    if (priorityKeywords.has(word) && word.length > 2) {
      uniqueTopics.add(word);
    }
  }

  // 2. Ekstrak frasa (bigram & trigram)
  const tokens = lowerText.split(/\s+/).filter(w => w.length > 2);
  const bigrams: string[] = [];
  const trigrams: string[] = [];

  for (let i = 0; i < tokens.length - 1; i++) {
    const word1 = tokens[i];
    const word2 = tokens[i + 1];
    if (!stopWords.has(word1) && !stopWords.has(word2)) {
      bigrams.push(`${word1} ${word2}`);
    }
    if (i < tokens.length - 2) {
      const word3 = tokens[i + 2];
      if (!stopWords.has(word1) && !stopWords.has(word2) && !stopWords.has(word3)) {
        trigrams.push(`${word1} ${word2} ${word3}`);
      }
    }
  }

  // Tambahkan bigram & trigram yang sering muncul
  const bigramCount = countFrequency(bigrams);
  const trigramCount = countFrequency(trigrams);

  for (const [phrase, count] of bigramCount.entries()) {
    if (count >= 2 && phrase.split(' ').length === 2) {
      uniqueTopics.add(phrase);
    }
  }

  for (const [phrase, count] of trigramCount.entries()) {
    if (count >= 2 && phrase.split(' ').length === 3) {
      uniqueTopics.add(phrase);
    }
  }

  // 3. Tambahkan kata benda (bukan stop word, bukan kata tidak relevan)
  for (const word of tokens) {
    if (!stopWords.has(word) && !irrelevantWords.has(word) && word.length > 3) {
      uniqueTopics.add(word);
    }
  }

  // 4. Jika ada topik yang terlalu panjang, potong
  const result: string[] = [];
  for (const topic of uniqueTopics) {
    if (topic.length > 3 && topic.length < 60) {
      result.push(topic);
    }
  }

  return result;
}

// ===== COUNT FREQUENCY =====
function countFrequency(items: string[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const item of items) {
    map.set(item, (map.get(item) || 0) + 1);
  }
  return map;
}

// ===== NORMALIZE TAG =====
function normalizeTag(tag: string): string {
  return tag
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ') // hapus spasi berlebih
    .replace(/[^a-z0-9\s]/g, '') // hapus karakter khusus
    .trim();
}

// ===== CAPITALIZE WORDS =====
function capitalizeWords(str: string): string {
  return str
    .split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

// ===== CALCULATE RELEVANCE =====
function calculateRelevance(topic: string, plainText: string, lowerText: string): number {
  const normalizedTopic = normalizeTag(topic);
  const topicWords = normalizedTopic.split(' ');
  let score = 0;

  // 1. Frekuensi kemunculan (maks 30)
  let totalCount = 0;
  for (const word of topicWords) {
    const regex = new RegExp(`\\b${word}\\b`, 'gi');
    const matches = plainText.match(regex);
    if (matches) {
      totalCount += matches.length;
    }
  }
  // Normalisasi frekuensi ke skor 0-30 (maks 10 kali)
  score += Math.min(totalCount * 3, 30);

  // 2. Posisi (dalam judul? di awal paragraf?) (maks 20)
  const lowerTextLower = lowerText.toLowerCase();
  // Cek di judul (awal teks)
  if (lowerTextLower.startsWith(normalizedTopic)) {
    score += 15;
  } else if (lowerTextLower.substring(0, 100).includes(normalizedTopic)) {
    score += 10;
  } else if (lowerTextLower.substring(0, 200).includes(normalizedTopic)) {
    score += 5;
  }

  // 3. Panjang frasa (maks 10)
  const wordCount = topicWords.length;
  if (wordCount >= 2 && wordCount <= 4) {
    score += 10;
  } else if (wordCount === 1) {
    score += 5;
  }

  // 4. Prioritas kata kunci (maks 20)
  const firstWord = topicWords[0];
  if (priorityKeywords.has(firstWord)) {
    score += 20;
  } else if (topicWords.some(w => priorityKeywords.has(w))) {
    score += 10;
  }

  // 5. Kata tidak relevan (penalti)
  if (irrelevantWords.has(firstWord)) {
    score -= 15;
  }

  // Batasi skor antara 0-100
  return Math.max(0, Math.min(100, score));
}