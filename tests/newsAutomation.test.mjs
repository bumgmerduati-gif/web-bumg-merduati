// Regresi form berita 4W+1H + webhook n8n (lib/newsAutomation.ts).
//
// Mengunci bentuk payload webhook, normalisasi respons AI yang beragam,
// validasi foto, dan penyusunan konten Mode Manual agar alur admin tidak
// diam-diam rusak saat workflow n8n diubah.

import test from "node:test";
import assert from "node:assert/strict";
import {
  buildNewsPayload,
  classifyNewsMedia,
  composeManualPostContent,
  escapeHtml,
  extractWebhookResult,
  isAllowedNewsPhoto,
  mediaFromPost,
  normalizeGeneratedContent,
  normalizeMediaList,
  plainTextToHtml,
  primaryImageUrl,
  sendNewsWebhook,
  validateNewsMediaFile,
} from "../src/lib/newsAutomation.ts";

test("isAllowedNewsPhoto menerima jpg/jpeg/png/webp dan menolak lainnya", () => {
  assert.equal(isAllowedNewsPhoto({ name: "foto.jpg", type: "image/jpeg" }), true);
  assert.equal(isAllowedNewsPhoto({ name: "foto.jpeg", type: "image/jpeg" }), true);
  assert.equal(isAllowedNewsPhoto({ name: "foto.png", type: "image/png" }), true);
  assert.equal(isAllowedNewsPhoto({ name: "foto.webp", type: "image/webp" }), true);
  assert.equal(isAllowedNewsPhoto({ name: "foto.gif", type: "image/gif" }), false);
  assert.equal(isAllowedNewsPhoto({ name: "dokumen.pdf", type: "application/pdf" }), false);
  // MIME kosong: andalkan ekstensi file.
  assert.equal(isAllowedNewsPhoto({ name: "FOTO.JPG", type: "" }), true);
  assert.equal(isAllowedNewsPhoto({ name: "skrip.php", type: "" }), false);
});

test("buildNewsPayload mode otomatis berisi 4w1h dan image_url", () => {
  const now = new Date("2026-12-17T02:00:00.000Z");
  const payload = buildNewsPayload(
    "otomatis",
    " https://bumgmerduati.id/uploads/img.png ",
    {
      fourWOneH: {
        what: " Pelatihan kompos ",
        who: "Warga",
        where: "Balai Desa",
        when: "Sabtu",
        how: "Praktik langsung",
      },
    },
    now
  );

  assert.equal(payload.mode, "otomatis");
  assert.equal(payload.image_url, "https://bumgmerduati.id/uploads/img.png");
  assert.equal(payload.source, "admin-web-bumg-merduati");
  assert.equal(payload.submitted_at, "2026-12-17T02:00:00.000Z");
  assert.deepEqual(payload["4w1h"], {
    what: "Pelatihan kompos",
    who: "Warga",
    where: "Balai Desa",
    when: "Sabtu",
    how: "Praktik langsung",
  });
  assert.equal(payload.manual, undefined);
});

test("buildNewsPayload mode manual berisi konten manual dan image_url", () => {
  const payload = buildNewsPayload("manual", "https://x.id/a.jpg", {
    manual: { title: " Judul ", summary: " Ringkasan ", content: " Isi " },
  });
  assert.equal(payload.mode, "manual");
  assert.equal(payload["4w1h"], undefined);
  assert.deepEqual(payload.manual, {
    title: "Judul",
    summary: "Ringkasan",
    content: "Isi",
  });
});

test("escapeHtml dan plainTextToHtml menetralkan HTML berbahaya", () => {
  assert.equal(escapeHtml(`<img src=x onerror="a&b">`), "&lt;img src=x onerror=&quot;a&amp;b&quot;&gt;");
  assert.equal(
    plainTextToHtml("Baris 1\nbaris 2\n\nParagraf <b>dua</b>"),
    "<p>Baris 1<br>baris 2</p>\n<p>Paragraf &lt;b&gt;dua&lt;/b&gt;</p>"
  );
  assert.equal(plainTextToHtml("   "), "");
});

test("composeManualPostContent menaruh ringkasan sebagai pembuka tebal", () => {
  const html = composeManualPostContent("Ringkasan <acara>", "Isi berita\nbaris dua");
  assert.equal(
    html,
    "<p><strong>Ringkasan &lt;acara&gt;</strong></p>\n<p>Isi berita<br>baris dua</p>"
  );
});

test("normalizeGeneratedContent mempertahankan HTML dan mengubah teks polos", () => {
  assert.equal(normalizeGeneratedContent("<p>Sudah HTML</p>"), "<p>Sudah HTML</p>");
  assert.equal(normalizeGeneratedContent("Teks polos\nbaris 2"), "<p>Teks polos<br>baris 2</p>");
  assert.equal(normalizeGeneratedContent(""), "");
});

test("extractWebhookResult membaca berbagai bentuk respons n8n", () => {
  // Bentuk standar { post: {...} }
  const standard = extractWebhookResult({
    post: { title: "Judul AI", content: "<p>Isi</p>", image_url: "https://x.id/a.png", credit: "Tim" },
  });
  assert.equal(standard.alreadySaved, false);
  assert.deepEqual(standard.post, {
    title: "Judul AI",
    content: "<p>Isi</p>",
    summary: undefined,
    image_url: "https://x.id/a.png",
    credit: "Tim",
  });

  // Array item bergaya n8n `{ json: {...} }`
  const arr = extractWebhookResult([{ json: { title: "A", content: "B" } }]);
  assert.equal(arr.post.title, "A");
  assert.equal(arr.post.content, "<p>B</p>");

  const wrapped = extractWebhookResult([
    { title: "Dari Array", content: "Teks polos" },
  ]);
  assert.equal(wrapped.post.title, "Dari Array");
  assert.equal(wrapped.post.content, "<p>Teks polos</p>");

  // Output berupa string JSON bersarang
  const nested = extractWebhookResult({
    output: JSON.stringify({ result: { judul: "Nested", isi: "Isi nested" } }),
  });
  assert.equal(nested.post.title, "Nested");
  assert.equal(nested.post.content, "<p>Isi nested</p>");

  // Output berupa teks biasa
  const plain = extractWebhookResult({ output: "Hanya teks berita" }, { title: "Fallback" });
  assert.equal(plain.post.title, "Fallback");
  assert.equal(plain.post.content, "<p>Hanya teks berita</p>");

  // n8n sudah menyimpan sendiri ke Supabase
  assert.deepEqual(extractWebhookResult({ saved: true }), { post: null, alreadySaved: true });
  assert.deepEqual(extractWebhookResult('{"already_saved":true}'), {
    post: null,
    alreadySaved: true,
  });

  // Respons kosong / tidak dikenali
  assert.deepEqual(extractWebhookResult(null), { post: null, alreadySaved: false });
  assert.deepEqual(extractWebhookResult({ status: "ok" }), { post: null, alreadySaved: false });
});

test("sendNewsWebhook mengirim JSON + header token dan menangani error", async () => {
  let captured;
  const fakeFetch = async (url, init) => {
    captured = { url, init };
    return new Response(JSON.stringify({ post: { title: "Ok", content: "Isi" } }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };

  const payload = buildNewsPayload("manual", "https://x.id/a.jpg", {
    manual: { title: "T", summary: "S", content: "C" },
  });
  const result = await sendNewsWebhook("https://n8n.test/webhook/berita", payload, "rahasia", fakeFetch);

  assert.equal(captured.url, "https://n8n.test/webhook/berita");
  assert.equal(captured.init.method, "POST");
  assert.equal(captured.init.headers["Content-Type"], "application/json");
  assert.equal(captured.init.headers["X-Webhook-Token"], "rahasia");
  assert.equal(JSON.parse(captured.init.body).mode, "manual");
  assert.deepEqual(result, { post: { title: "Ok", content: "Isi" } });

  const errorFetch = async () =>
    new Response(JSON.stringify({ message: "Token salah" }), { status: 401 });
  await assert.rejects(
    () => sendNewsWebhook("https://n8n.test/webhook/berita", payload, "", errorFetch),
    /HTTP 401.*Token salah/
  );

  const networkFail = async () => {
    throw new TypeError("Failed to fetch");
  };
  await assert.rejects(
    () => sendNewsWebhook("https://n8n.test/webhook/berita", payload, "", networkFail),
    /Tidak dapat terhubung ke webhook n8n/
  );
});

test("media multi-file: validasi tipe, normalisasi, dan payload webhook", () => {
  assert.equal(classifyNewsMedia({ name: "a.jpg", type: "image/jpeg" }), "image");
  assert.equal(classifyNewsMedia({ name: "a.png", type: "image/png" }), "image");
  assert.equal(classifyNewsMedia({ name: "v.mp4", type: "video/mp4" }), "video");
  assert.equal(classifyNewsMedia({ name: "v.webm", type: "video/webm" }), "video");
  assert.equal(classifyNewsMedia({ name: "a.gif", type: "image/gif" }), null);
  assert.equal(classifyNewsMedia({ name: "a.pdf", type: "" }), null);

  // Video melebihi 50 MB ditolak dengan pesan ramah berisi nama file.
  const tooBig = validateNewsMediaFile({ name: "besar.mp4", type: "video/mp4", size: 51 * 1024 * 1024 });
  assert.match(tooBig, /besar\.mp4.*50 MB/);
  assert.equal(validateNewsMediaFile({ name: "kecil.mp4", type: "video/mp4", size: 1024 }), null);

  // Hanya URL absolut http/https yang diterima; duplikat dibuang.
  const normalized = normalizeMediaList([
    { type: "image", url: "https://bumg.id/uploads/a.jpg" },
    { type: "video", url: "https://bumg.id/uploads/v.mp4" },
    { type: "image", url: "/uploads/relatif.jpg" },
    { type: "image", url: "blob:http://localhost/abc" },
    { type: "image", url: "https://bumg.id/uploads/a.jpg" },
  ]);
  assert.deepEqual(normalized, [
    { type: "image", url: "https://bumg.id/uploads/a.jpg" },
    { type: "video", url: "https://bumg.id/uploads/v.mp4" },
  ]);

  assert.equal(primaryImageUrl(normalized), "https://bumg.id/uploads/a.jpg");
  assert.equal(primaryImageUrl([{ type: "video", url: "https://bumg.id/v.mp4" }]), "");

  // Payload menyertakan media + image_url utama; URL tidak absolut diabaikan.
  const payload = buildNewsPayload(
    "otomatis",
    "",
    {
      fourWOneH: { what: "A", who: "B", where: "C", when: "D", how: "E" },
      media: [
        { type: "video", url: "https://bumg.id/uploads/v.mp4" },
        { type: "image", url: "https://bumg.id/uploads/a.jpg" },
        { type: "image", url: "blob:http://x/y" },
      ],
    },
    new Date("2026-12-17T00:00:00.000Z")
  );
  assert.equal(payload.image_url, "https://bumg.id/uploads/a.jpg");
  assert.deepEqual(payload.media, [
    { type: "video", url: "https://bumg.id/uploads/v.mp4" },
    { type: "image", url: "https://bumg.id/uploads/a.jpg" },
  ]);

  // Backward compatibility: post lama tanpa media memakai image_url.
  assert.deepEqual(mediaFromPost({ image_url: "https://bumg.id/uploads/lama.jpg" }), [
    { type: "image", url: "https://bumg.id/uploads/lama.jpg" },
  ]);
  // Post baru memprioritaskan kolom media.
  assert.deepEqual(
    mediaFromPost({
      image_url: "https://bumg.id/uploads/lama.jpg",
      media: [{ type: "video", url: "https://bumg.id/uploads/v.mp4" }],
    }),
    [{ type: "video", url: "https://bumg.id/uploads/v.mp4" }]
  );

  // Respons webhook berisi media diparse.
  const parsed = extractWebhookResult({
    post: {
      title: "Judul",
      content: "Isi",
      media: [{ type: "video", url: "https://bumg.id/uploads/v.mp4" }],
    },
  });
  assert.deepEqual(parsed.post.media, [{ type: "video", url: "https://bumg.id/uploads/v.mp4" }]);
});
