"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { uploadMediaFiles } from "@/lib/uploadMedia";
import { sanitizeHtml } from "@/lib/sanitizeHtml";
import { autoTagPost } from "@/lib/autoTag";
import MediaPicker from "./MediaPicker";
import {
  clearNewsDraftFiles,
  createNewsDraftId,
  draftTitle,
  formatDraftTime,
  isNewsDraftEmpty,
  loadNewsDraftFiles,
  loadNewsDrafts,
  removeNewsDraft,
  saveNewsDraftFiles,
  upsertNewsDraft,
  type NewsDraftData,
} from "@/lib/newsDraft";
import {
  buildNewsPayload,
  composeManualPostContent,
  extractWebhookResult,
  getN8nWebhookToken,
  getN8nWebhookUrl,
  normalizeMediaList,
  primaryImageUrl,
  sendNewsWebhook,
  validateNewsMediaFile,
  type MediaItem,
  type NewsFormMode,
} from "@/lib/newsAutomation";

interface Props {
  fetchPosts: () => void | Promise<void>;
}

type Stage = null | "upload" | "webhook" | "save" | "fallback";

interface Notice {
  type: "success" | "error" | "info";
  text: string;
}

function friendlyError(err: unknown): string {
  const message =
    err instanceof Error && err.message
      ? err.message
      : "Terjadi kesalahan. Silakan coba lagi.";
  if (/failed to fetch|networkerror|load failed/i.test(message)) {
    return "Tidak dapat terhubung ke server. Periksa koneksi internet lalu coba lagi.";
  }
  return message;
}

/**
 * Form input berita cepat:
 * - Mode Otomatis: 4W+1H dikirim ke layanan AI (endpoint PHP produksi atau
 *   webhook n8n bila dikonfigurasi) yang menulis judul + isi.
 * - Mode Manual: pengurus menulis langsung; tetap dikirim ke layanan AI bila
 *   URL tersedia, dan disimpan langsung ke Supabase bila endpoint gagal/kosong.
 *
 * Foto selalu diunggah lebih dulu ke endpoint hosting (NEXT_PUBLIC_UPLOAD_ENDPOINT
 * -> public_html/api/upload.php), lalu URL publiknya disertakan ke payload/DB.
 * Database Supabase tidak diubah strukturnya: hanya kolom `posts` yang sudah ada.
 */
export default function NewsAiForm({ fetchPosts }: Props) {
  const [mode, setMode] = useState<NewsFormMode>("otomatis");

  const [what, setWhat] = useState("");
  const [who, setWho] = useState("");
  const [where, setWhere] = useState("");
  const [when, setWhen] = useState("");
  const [how, setHow] = useState("");

  const [manualTitle, setManualTitle] = useState("");
  const [manualSummary, setManualSummary] = useState("");
  const [manualContent, setManualContent] = useState("");

  const [mediaFiles, setMediaFiles] = useState<File[]>([]);
  const [uploadProgress, setUploadProgress] = useState<{ index: number; total: number; name: string } | null>(null);
  const [stage, setStage] = useState<Stage>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  // Draft lokal Mode Otomatis: daftar & teks di localStorage, file media di IndexedDB.
  const [drafts, setDrafts] = useState<NewsDraftData[]>([]);
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);
  const [draftSaving, setDraftSaving] = useState(false);
  const [draftMediaError, setDraftMediaError] = useState<string | null>(null);
  const [draftLoadingId, setDraftLoadingId] = useState<string | null>(null);
  const draftHydratedRef = useRef(false);
  const skipNextDraftSaveRef = useRef(false);

  const busy = stage !== null || draftLoadingId !== null;

  const persistCurrentDraft = useCallback(async (): Promise<string | null> => {
    if (mode !== "otomatis") return null;
    const empty = isNewsDraftEmpty({
      what,
      who,
      where,
      when,
      how,
      hasMedia: mediaFiles.length > 0,
    });

    if (empty) {
      if (activeDraftId) {
        const nextDrafts = removeNewsDraft(activeDraftId);
        setDrafts(nextDrafts);
        setActiveDraftId(null);
        setDraftSavedAt(null);
        await clearNewsDraftFiles(activeDraftId);
      }
      return null;
    }

    const now = new Date().toISOString();
    const id = activeDraftId || createNewsDraftId();
    const existing = loadNewsDrafts().find((item) => item.id === id);
    const draft: NewsDraftData = {
      version: 2,
      id,
      mode: "otomatis",
      what,
      who,
      where,
      when,
      how,
      hasMedia: mediaFiles.length > 0,
      mediaCount: mediaFiles.length,
      createdAt: existing?.createdAt ?? now,
      savedAt: now,
    };

    let nextDrafts: NewsDraftData[];
    try {
      nextDrafts = upsertNewsDraft(draft);
    } catch {
      setNotice({
        type: "error",
        text: "Draft otomatis gagal disimpan (penyimpanan browser penuh atau diblokir). Salin isian Anda sebelum menutup halaman.",
      });
      return null;
    }
    setDrafts(nextDrafts);
    if (!activeDraftId) setActiveDraftId(id);
    setDraftSavedAt(now);

    try {
      if (mediaFiles.length > 0) await saveNewsDraftFiles(id, mediaFiles);
      else await clearNewsDraftFiles(id);
      setDraftMediaError(null);
    } catch {
      setDraftMediaError(
        "File media terlalu besar atau penyimpanan browser penuh, sehingga tidak ikut tersimpan di draft. Isian teks tetap aman; pilih ulang media saat melanjutkan."
      );
    }
    return id;
  }, [mode, what, who, where, when, how, mediaFiles, activeDraftId]);

  // Muat daftar draft dari browser saat form pertama kali dibuka.
  useEffect(() => {
    const list = loadNewsDrafts();
    setDrafts(list);
    draftHydratedRef.current = true;
    if (list.length > 0) {
      setNotice({
        type: "info",
        text: `Ada ${list.length} draft tersimpan di browser ini. Klik "Edit" pada daftar draft untuk melanjutkan dan mengubahnya kapan saja.`,
      });
    }
  }, []);

  // Simpan otomatis perubahan isian/media aktif (debounce).
  useEffect(() => {
    if (!draftHydratedRef.current || mode !== "otomatis") return;
    if (skipNextDraftSaveRef.current) {
      skipNextDraftSaveRef.current = false;
      return;
    }
    const empty = isNewsDraftEmpty({
      what,
      who,
      where,
      when,
      how,
      hasMedia: mediaFiles.length > 0,
    });
    if (empty && !activeDraftId) return;

    let cancelled = false;
    setDraftSaving(true);
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      void persistCurrentDraft().finally(() => {
        if (!cancelled) setDraftSaving(false);
      });
    }, 600);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [mode, what, who, where, when, how, mediaFiles, activeDraftId, persistCurrentDraft]);

  function resetDraftStatus() {
    setDraftSavedAt(null);
    setDraftSaving(false);
    setDraftMediaError(null);
  }

  async function handleEditDraft(draft: NewsDraftData) {
    if (busy) return;
    setDraftLoadingId(draft.id);
    draftHydratedRef.current = false;
    try {
      // Simpan perubahan form yang sedang dibuka sebelum berpindah draft.
      if (mode === "otomatis") {
        const currentEmpty = isNewsDraftEmpty({
          what,
          who,
          where,
          when,
          how,
          hasMedia: mediaFiles.length > 0,
        });
        if (!currentEmpty || activeDraftId) {
          await persistCurrentDraft();
        }
      }

      let files: File[] = [];
      if (draft.hasMedia) {
        try {
          files = await loadNewsDraftFiles(draft.id);
        } catch {
          files = [];
        }
      }

      skipNextDraftSaveRef.current = true;
      setMode("otomatis");
      setActiveDraftId(draft.id);
      setWhat(draft.what);
      setWho(draft.who);
      setWhere(draft.where);
      setWhen(draft.when);
      setHow(draft.how);
      setDraftSavedAt(draft.savedAt);
      setMediaFiles(files);
      setDraftMediaError(
        draft.hasMedia && files.length === 0
          ? "File media draft ini tidak ditemukan di penyimpanan browser. Silakan pilih ulang media sebelum menerbitkan."
          : null
      );
      setNotice({
        type: "info",
        text: `Draft "${draftTitle(draft)}" dibuka untuk diedit. Perubahan tersimpan otomatis.`,
      });
    } finally {
      draftHydratedRef.current = true;
      setDraftLoadingId(null);
    }
  }

  function handleNewDraft() {
    if (busy) return;
    setMode("otomatis");
    resetForm();
    setActiveDraftId(null);
    resetDraftStatus();
    setNotice({
      type: "info",
      text: "Form dikosongkan untuk berita baru. Draft lama tetap tersimpan dan bisa diedit kapan saja.",
    });
  }

  function handleDeleteDraft(draft: NewsDraftData) {
    if (busy) return;
    if (!window.confirm(`Hapus draft "${draftTitle(draft)}"?`)) return;
    const nextDrafts = removeNewsDraft(draft.id);
    void clearNewsDraftFiles(draft.id);
    setDrafts(nextDrafts);
    if (activeDraftId === draft.id) {
      resetForm();
      setActiveDraftId(null);
      resetDraftStatus();
      setNotice({ type: "info", text: "Draft dihapus. Form sudah dikosongkan." });
    } else {
      setNotice({ type: "info", text: "Draft dihapus." });
    }
  }

  function handleDiscardDraft() {
    if (!activeDraftId) return;
    const active = drafts.find((item) => item.id === activeDraftId);
    if (active) handleDeleteDraft(active);
  }

  function validate(): string | null {
    if (mediaFiles.length === 0) {
      return "Minimal satu media wajib dipilih (gambar JPG/PNG/WebP atau video MP4/WebM).";
    }
    for (const file of mediaFiles) {
      const mediaError = validateNewsMediaFile(file);
      if (mediaError) return mediaError;
    }

    if (mode === "otomatis") {
      if (!what.trim()) return "Kolom What (apa kegiatannya) wajib diisi.";
      if (!who.trim()) return "Kolom Who (siapa yang terlibat) wajib diisi.";
      if (!where.trim()) return "Kolom Where (di mana lokasinya) wajib diisi.";
      if (!when.trim()) return "Kolom When (kapan waktunya) wajib diisi.";
      if (!how.trim()) return "Kolom How (bagaimana jalannya kegiatan) wajib diisi.";
    } else {
      if (!manualTitle.trim()) return "Judul berita wajib diisi.";
      if (!manualSummary.trim()) return "Ringkasan/Caption wajib diisi.";
      if (!manualContent.trim()) return "Isi berita wajib diisi.";
    }

    const webhookUrl = getN8nWebhookUrl();
    if (mode === "otomatis") {
      if (!webhookUrl) {
        return "Mode Otomatis membutuhkan URL layanan AI. Isian Anda tetap tersimpan sebagai draft otomatis; pastikan endpoint AI sudah dikonfigurasi lalu coba lagi, atau gunakan Mode Manual.";
      }
      if (!/^https?:\/\//i.test(webhookUrl)) {
        return "URL layanan AI tidak valid (harus diawali http:// atau https://).";
      }
    } else if (webhookUrl && !/^https?:\/\//i.test(webhookUrl)) {
      return "URL layanan AI tidak valid (harus diawali http:// atau https://).";
    }

    return null;
  }

  function resetForm() {
    setWhat("");
    setWho("");
    setWhere("");
    setWhen("");
    setHow("");
    setManualTitle("");
    setManualSummary("");
    setManualContent("");
    setMediaFiles([]);
    setUploadProgress(null);
  }

  async function insertPost(input: {
    title: string;
    content: string;
    imageUrl: string;
    media?: MediaItem[];
    credit?: string | null;
  }): Promise<void> {
    const title = input.title.trim();
    const content = sanitizeHtml(input.content).trim();
    if (!title) throw new Error("Judul berita kosong — berita tidak dapat disimpan.");
    if (!content) throw new Error("Isi berita kosong — berita tidak dapat disimpan.");

    const media = normalizeMediaList(input.media);
    const imageUrl = input.imageUrl.trim() || primaryImageUrl(media);
    const payload = {
      title,
      content,
      image_url: imageUrl || null,
      credit: input.credit?.trim() || null,
      media,
    };

    let { data, error } = await supabase.from("posts").insert([payload]).select();

    // Backward compatibility: bila kolom `media` belum dimigrasikan, simpan
    // tanpa kolom itu agar berita tetap terbit memakai image_url.
    if (error && /media/i.test(error.message || "") && /column|schema cache/i.test(error.message || "")) {
      const legacyPayload = {
        title,
        content,
        image_url: imageUrl || null,
        credit: input.credit?.trim() || null,
      };
      const retry = await supabase.from("posts").insert([legacyPayload]).select();
      data = retry.data;
      error = retry.error;
    }
    if (error) throw new Error(`Gagal menyimpan berita ke Supabase: ${error.message || JSON.stringify(error)}`);

    const newId = data?.[0]?.id;
    if (newId !== undefined && newId !== null) {
      try {
        await autoTagPost(Number(newId), title, content);
      } catch (tagError) {
        console.warn("Tag otomatis gagal dibuat (berita tetap tersimpan):", tagError);
      }
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;

    setNotice(null);
    const validationError = validate();
    if (validationError) {
      setNotice({ type: "error", text: validationError });
      return;
    }

    const selectedFiles = mediaFiles;
    if (selectedFiles.length === 0) return;
    const webhookUrl = getN8nWebhookUrl();
    const webhookToken = getN8nWebhookToken();

    try {
      // 1) Upload semua media lebih dulu ke endpoint hosting (public_html/api/upload.php).
      setStage("upload");
      setUploadProgress({ index: 0, total: selectedFiles.length, name: selectedFiles[0].name });
      const mediaItems = await uploadMediaFiles(selectedFiles, ({ index, total, file }) => {
        setUploadProgress({ index, total, name: file.name });
      });
      const imageUrl = primaryImageUrl(mediaItems);

      // 2) Susun payload sesuai mode lalu kirim ke layanan AI (termasuk `media`).
      const payload = buildNewsPayload(mode, imageUrl, {
        fourWOneH:
          mode === "otomatis" ? { what, who, where, when, how } : undefined,
        manual:
          mode === "manual"
            ? { title: manualTitle, summary: manualSummary, content: manualContent }
            : undefined,
        media: mediaItems,
      });

      let rawResponse: unknown = null;
      let webhookError: string | null = null;
      if (webhookUrl) {
        setStage("webhook");
        try {
          rawResponse = await sendNewsWebhook(webhookUrl, payload, webhookToken);
        } catch (err) {
          webhookError = friendlyError(err);
        }
      }

      let alreadySaved = false;
      let generatedPost: {
        title: string;
        content: string;
        image_url?: string;
        media?: MediaItem[];
        credit?: string | null;
      } | null = null;
      if (!webhookError && rawResponse !== null) {
        const parsed = extractWebhookResult(rawResponse, {
          title:
            mode === "manual"
              ? manualTitle.trim()
              : what.trim().slice(0, 120),
        });
        alreadySaved = parsed.alreadySaved;
        generatedPost = parsed.post;
      }

      if (alreadySaved) {
        // Layanan AI sudah menyimpan berita ke Supabase (termasuk media) — jangan insert ulang.
      } else if (generatedPost) {
        // 3) Simpan hasil AI ke tabel posts; media dari respons AI dipakai bila
        // ada, selain itu pakai hasil upload kita (URL absolut hosting).
        setStage("save");
        const finalMedia =
          generatedPost.media && generatedPost.media.length > 0 ? generatedPost.media : mediaItems;
        await insertPost({
          title: generatedPost.title,
          content: generatedPost.content,
          imageUrl: generatedPost.image_url || imageUrl,
          media: finalMedia,
          credit: generatedPost.credit ?? null,
        });
      } else if (mode === "manual") {
        // Mode Manual sebagai cadangan: simpan langsung tanpa AI bila endpoint
        // kosong/gagal/tidak mengembalikan data berita.
        setStage("fallback");
        await insertPost({
          title: manualTitle,
          content: composeManualPostContent(manualSummary, manualContent),
          imageUrl,
          media: mediaItems,
          credit: null,
        });
      } else if (webhookError) {
        throw new Error(`${webhookError} Gunakan Mode Manual untuk mempublikasikan berita tanpa AI.`);
      } else {
        throw new Error(
          "Layanan AI merespons, tetapi tidak mengembalikan judul/isi berita. Periksa respons endpoint agar mengirim JSON { post: { title, content } }, atau gunakan Mode Manual."
        );
      }

      const successText =
        mode === "manual" && !generatedPost && !alreadySaved
          ? webhookError
            ? "Berita berhasil disimpan langsung ke Supabase (Mode Manual). Layanan AI tidak tersedia saat ini, jadi AI tidak dipakai."
            : "Berita berhasil disimpan langsung ke Supabase (Mode Manual)."
          : alreadySaved
            ? "Berita berhasil diproses oleh AI dan sudah tersimpan di Supabase."
            : "Berita berhasil dibuat dan dipublikasikan ke website.";

      setNotice({ type: "success", text: successText });
      const completedDraftId = activeDraftId;
      resetForm();
      if (completedDraftId) {
        const nextDrafts = removeNewsDraft(completedDraftId);
        setDrafts(nextDrafts);
        void clearNewsDraftFiles(completedDraftId);
      }
      setActiveDraftId(null);
      resetDraftStatus();
      await fetchPosts();
    } catch (err) {
      const message = friendlyError(err);
      if (mode === "otomatis") {
        // Simpan segera tanpa menunggu debounce, supaya isian tidak hilang
        // ketika layanan AI sedang bermasalah.
        await persistCurrentDraft();
        setNotice({
          type: "error",
          text: `${message} Isian Anda tetap tersimpan sebagai draft otomatis di browser ini — perbaiki layanan AI lalu klik "Terbitkan dengan AI" lagi.`,
        });
      } else {
        setNotice({ type: "error", text: message });
      }
    } finally {
      setStage(null);
    }
  }

  const stageLabel =
    stage === "upload"
      ? uploadProgress
        ? `Mengunggah media (${uploadProgress.index + 1}/${uploadProgress.total}): ${uploadProgress.name}...`
        : "Mengunggah media ke hosting..."
      : stage === "webhook"
        ? mode === "otomatis"
          ? "AI sedang menulis berita dari 4W+1H..."
          : "Memproses konten melalui layanan AI..."
        : stage === "save"
          ? "Menyimpan berita ke Supabase..."
          : stage === "fallback"
            ? "Menyimpan berita langsung ke Supabase..."
            : "";

  const submitLabel = busy
    ? stageLabel
    : mode === "otomatis"
      ? "Terbitkan dengan AI"
      : "Terbitkan Berita (Mode Manual)";

  return (
    <section className="bg-white p-6 rounded-2xl border border-[#DBEAFE] shadow-sm space-y-5">
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b pb-4">
        <div>
          <h2 className="text-sm font-bold text-gray-900">
            Form Berita Cepat: 4W+1H + AI
          </h2>
          <p className="text-xs text-gray-500 mt-1 max-w-xl">
            Isi ringkasan 4W+1H lalu biarkan AI menulis berita, atau tulis manual
            sebagai cadangan. Unggah banyak gambar/video sekaligus ke hosting cPanel.
          </p>
        </div>
        <div className="inline-flex rounded-lg border border-gray-200 overflow-hidden self-start">
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setMode("otomatis");
              setNotice(null);
            }}
            className={`px-3 py-2 text-xs font-bold transition-colors disabled:opacity-50 ${
              mode === "otomatis"
                ? "bg-[#1565C0] text-white"
                : "bg-white text-gray-600 hover:bg-gray-50"
            }`}
          >
            Mode Otomatis (AI)
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setMode("manual");
              setNotice(null);
            }}
            className={`px-3 py-2 text-xs font-bold transition-colors disabled:opacity-50 ${
              mode === "manual"
                ? "bg-[#1565C0] text-white"
                : "bg-white text-gray-600 hover:bg-gray-50"
            }`}
          >
            Mode Manual
          </button>
        </div>
      </div>

      {mode === "otomatis" &&
        (drafts.length > 0 ||
          activeDraftId ||
          draftSaving ||
          draftSavedAt ||
          draftLoadingId ||
          draftMediaError) && (
          <div className="space-y-2">
            {(draftSaving || draftLoadingId || activeDraftId || draftSavedAt) && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] text-emerald-800">
                <span>
                  {draftLoadingId
                    ? "💾 Memuat draft ke form..."
                    : draftSaving
                      ? "💾 Menyimpan perubahan draft otomatis..."
                      : activeDraftId && draftSavedAt
                        ? `💾 Draft sedang diedit • tersimpan ${formatDraftTime(draftSavedAt)}. Perubahan bisa dilanjutkan kapan saja.`
                        : activeDraftId
                          ? "💾 Draft sedang diedit. Perubahan tersimpan otomatis."
                          : "Draft otomatis aktif."}
                </span>
                <div className="flex items-center gap-1">
                  {activeDraftId && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleNewDraft}
                      className="rounded-md border border-emerald-300 bg-white px-2 py-1 text-[10px] font-bold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
                    >
                      + Berita Baru
                    </button>
                  )}
                  {activeDraftId && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleDiscardDraft}
                      className="rounded-md border border-emerald-300 bg-white px-2 py-1 text-[10px] font-bold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
                    >
                      Hapus Draft
                    </button>
                  )}
                </div>
              </div>
            )}

            {draftMediaError && (
              <div
                role="alert"
                className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800"
              >
                {draftMediaError}
              </div>
            )}

            {drafts.length > 0 && (
              <div className="space-y-2 rounded-lg border border-[#DBEAFE] bg-[#F8FBFF] p-3">
                <p className="text-[11px] font-bold text-gray-700">
                  Draft Tersimpan ({drafts.length})
                </p>
                <ul className="space-y-1.5">
                  {drafts.map((draft) => {
                    const isActive = draft.id === activeDraftId;
                    return (
                      <li
                        key={draft.id}
                        className={`flex items-center justify-between gap-2 rounded-md border px-2 py-1.5 ${
                          isActive
                            ? "border-[#1565C0] bg-white"
                            : "border-gray-200 bg-white"
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-[11px] font-semibold text-gray-800">
                            {draftTitle(draft)}
                          </p>
                          <p className="text-[10px] text-gray-500">
                            Diperbarui {formatDraftTime(draft.savedAt)}
                            {draft.mediaCount > 0
                              ? ` • ${draft.mediaCount} media`
                              : draft.hasMedia
                                ? " • ada media"
                                : ""}
                            {isActive ? " • sedang diedit" : ""}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleEditDraft(draft)}
                            className="rounded-md bg-[#1565C0] px-2 py-1 text-[10px] font-bold text-white hover:bg-[#142D4E] disabled:opacity-50"
                          >
                            {draftLoadingId === draft.id ? "Memuat..." : "Edit"}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleDeleteDraft(draft)}
                            className="rounded-md border border-red-200 bg-white px-2 py-1 text-[10px] font-bold text-red-600 hover:bg-red-50 disabled:opacity-50"
                          >
                            Hapus
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {mode === "otomatis" ? (
          <div className="space-y-3">
            <div className="rounded-lg bg-[#E6F2FB] px-3 py-2 text-[11px] text-[#1565C0]">
              Mode Otomatis mengirim 4W+1H ke layanan AI. AI menyusun judul dan isi
              berita, lalu hasilnya disimpan ke Supabase memakai kolom yang sudah ada.
              Semua isian dan media otomatis disimpan sebagai draft di browser ini.
              Draft bisa dibuka dan diedit kapan saja dari daftar Draft Tersimpan,
              lalu diterbitkan setelah layanan AI tersedia.
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                What <span className="font-normal text-gray-500">— Apa kegiatannya?</span> *
              </label>
              <textarea
                required
                rows={2}
                value={what}
                onChange={(e) => setWhat(e.target.value)}
                disabled={busy}
                className="w-full border rounded-lg p-3 text-sm"
                placeholder="Contoh: Pelatihan pengelolaan sampah organik untuk warga"
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Who <span className="font-normal text-gray-500">— Siapa yang terlibat?</span> *
                </label>
                <textarea
                  required
                  rows={2}
                  value={who}
                  onChange={(e) => setWho(e.target.value)}
                  disabled={busy}
                  className="w-full border rounded-lg p-3 text-sm"
                  placeholder="Contoh: Pengurus BUMG, kelompok ibu-ibu PKK, 30 peserta"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Where <span className="font-normal text-gray-500">— Di mana lokasinya?</span> *
                </label>
                <textarea
                  required
                  rows={2}
                  value={where}
                  onChange={(e) => setWhere(e.target.value)}
                  disabled={busy}
                  className="w-full border rounded-lg p-3 text-sm"
                  placeholder="Contoh: Balai Gampong Merduati, Banda Aceh"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                When <span className="font-normal text-gray-500">— Kapan waktunya?</span> *
              </label>
              <textarea
                required
                rows={2}
                value={when}
                onChange={(e) => setWhen(e.target.value)}
                disabled={busy}
                className="w-full border rounded-lg p-3 text-sm"
                placeholder="Contoh: Sabtu, 20 Desember 2026 pukul 09.00 WIB"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                How <span className="font-normal text-gray-500">— Bagaimana jalannya kegiatan?</span> *
              </label>
              <textarea
                required
                rows={3}
                value={how}
                onChange={(e) => setHow(e.target.value)}
                disabled={busy}
                className="w-full border rounded-lg p-3 text-sm"
                placeholder="Contoh: Diawali sambutan, dilanjutkan praktik pembuatan kompos dan diskusi kelompok"
              />
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="rounded-lg bg-amber-50 px-3 py-2 text-[11px] text-amber-800 border border-amber-200">
              Mode Manual tidak bergantung pada AI. Konten tetap dikirim ke layanan
              AI bila tersedia; jika endpoint kosong atau bermasalah, berita langsung
              disimpan ke Supabase.
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Judul Berita *
              </label>
              <input
                type="text"
                required
                value={manualTitle}
                onChange={(e) => setManualTitle(e.target.value)}
                disabled={busy}
                className="w-full border rounded-lg p-3 text-sm"
                placeholder="Masukkan judul berita..."
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Ringkasan / Caption *
              </label>
              <textarea
                required
                rows={2}
                value={manualSummary}
                onChange={(e) => setManualSummary(e.target.value)}
                disabled={busy}
                className="w-full border rounded-lg p-3 text-sm"
                placeholder="Ringkasan singkat yang tampil sebagai paragraf pembuka berita"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Isi Berita *
              </label>
              <textarea
                required
                rows={8}
                value={manualContent}
                onChange={(e) => setManualContent(e.target.value)}
                disabled={busy}
                className="w-full border rounded-lg p-3 text-sm"
                placeholder="Tulis isi berita lengkap di sini..."
              />
            </div>
          </div>
        )}

        <MediaPicker
          files={mediaFiles}
          onFilesChange={(files) => {
            setMediaFiles(files);
            if (notice?.type === "error") setNotice(null);
          }}
          disabled={busy}
          label="Media Berita (Gambar & Video)"
        />

        {notice && (
          <div
            role={notice.type === "error" ? "alert" : "status"}
            className={`rounded-lg border px-3 py-2 text-xs ${
              notice.type === "success"
                ? "bg-green-50 border-green-200 text-green-800"
                : notice.type === "error"
                  ? "bg-red-50 border-red-200 text-red-700"
                  : "bg-blue-50 border-blue-200 text-blue-700"
            }`}
          >
            {notice.text}
          </div>
        )}

        {busy && (
          <div className="flex items-center gap-2 rounded-lg border border-[#DBEAFE] bg-[#E6F2FB] px-3 py-2 text-xs text-[#1565C0]">
            <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-[#1565C0] border-t-transparent" />
            <span>{stageLabel}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-lg bg-[#1565C0] px-6 py-3 text-sm font-bold text-white transition-colors hover:bg-[#142D4E] disabled:opacity-60"
        >
          {submitLabel}
        </button>
      </form>
    </section>
  );
}
