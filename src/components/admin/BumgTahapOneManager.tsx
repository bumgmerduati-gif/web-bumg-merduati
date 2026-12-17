"use client";

import React, { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { logAudit } from "@/lib/audit";
import { formatDateTime } from "@/lib/agenda";
import { AnnouncementWhatsAppDashboard, AnnouncementWhatsAppSender } from "@/components/admin/AnnouncementWhatsApp";
import { uploadMedia } from "@/lib/uploadMedia";

export type BumgStageSection = "dashboard" | "profile" | "management" | "announcements" | "documents" | "audit";

export default function BumgTahapOneManager({ section }: { section: BumgStageSection }) {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [profile, setProfile] = useState<any>({ id: 1, name: "BUMG GAMPONG MERDUATI", tagline: "Digitalisasi Usaha, Transparansi, dan Kemandirian Ekonomi Gampong." });
  const [rows, setRows] = useState<any[]>([]);
  const [counts, setCounts] = useState({ management: 0, posts: 0, announcements: 0, documents: 0, audit: 0 });
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [documentFile, setDocumentFile] = useState<File | null>(null);
  const [announcementType, setAnnouncementType] = useState<"Pengumuman" | "Agenda">("Pengumuman");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [content, setContent] = useState("");
  const [location, setLocation] = useState("");
  const [organizer, setOrganizer] = useState("BUMG Taman Siswa Merduati");
  const [additionalInfo, setAdditionalInfo] = useState("");
  const [isPinned, setIsPinned] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [documentNumber, setDocumentNumber] = useState("");
  const [documentDate, setDocumentDate] = useState("");
  const [documentDescription, setDocumentDescription] = useState("");
  /** Foto pengurus (section management) → `team_members.image_url`. */
  const [managementPhoto, setManagementPhoto] = useState<File | null>(null);

  const table = section === "management" ? "team_members" : section === "announcements" ? "announcements" : section === "documents" ? "documents" : section === "audit" ? "audit_logs" : null;

  async function fetchData() {
    setLoading(true);
    let fetchError: { message?: string } | null = null;
    if (section === "profile") {
      const { data, error } = await supabase.from("bumg_profile").select("*").eq("id", 1).maybeSingle();
      if (data) setProfile(data);
      fetchError = error;
    } else if (section === "management") {
      // Sumber tunggal nama pengurus = `team_members` (Profil Tim / Anggota),
      // agar daftar di tab ini selalu sama dengan tab tersebut.
      const { data, error } = await supabase
        .from("team_members")
        .select("*")
        .order("display_order", { ascending: true });
      if (data) setRows(data);
      fetchError = error;

      // Bersihkan sisa baris tabel lama `bumg_management` agar tidak ada dua
      // sumber data. Memerlukan izin hapus modul bumg_management; kegagalan
      // tidak menghalangi tampilan daftar pengurus.
      try {
        const { data: legacyRows } = await supabase.from("bumg_management").select("id");
        const legacyIds = Array.isArray(legacyRows)
          ? legacyRows
              .map((r) => (r as { id?: unknown }).id)
              .filter((v): v is number => typeof v === "number")
          : [];
        if (legacyIds.length > 0) {
          const { error: cleanupError } = await supabase
            .from("bumg_management")
            .delete()
            .in("id", legacyIds);
          if (cleanupError) {
            setMessage(
              `Catatan: baris lama bumg_management belum dapat dibersihkan (${cleanupError.message}). Jalankan supabase/cleanup_bumg_management.sql.`
            );
          } else {
            await logAudit({
              action: "delete",
              entity: "bumg_management",
              summary: `Bersihkan ${legacyIds.length} baris lama bumg_management (sinkron ke team_members)`,
            });
          }
        }
      } catch {
        /* abaikan: pembersihan best-effort */
      }
    } else if (table) {
      const { data, error } = await supabase.from(table).select("*").order("created_at", { ascending: false }).limit(100);
      if (data) setRows(data);
      fetchError = error;
    } else {
      const [m, p, a, d, l] = await Promise.all([
        supabase.from("team_members").select("id", { count: "exact", head: true }),
        supabase.from("posts").select("id", { count: "exact", head: true }),
        supabase.from("announcements").select("id", { count: "exact", head: true }),
        supabase.from("documents").select("id", { count: "exact", head: true }),
        supabase.from("audit_logs").select("id", { count: "exact", head: true }),
      ]);
      setCounts({ management: m.count || 0, posts: p.count || 0, announcements: a.count || 0, documents: d.count || 0, audit: l.count || 0 });
      fetchError = m.error || p.error || a.error || d.error || l.error;
    }
    if (fetchError) setMessage(`Gagal memuat data: ${fetchError.message || "kesalahan tidak diketahui"}`);
    setLoading(false);
  }

  useEffect(() => { fetchData(); }, [section]);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!profile.name?.trim()) return setMessage("Nama BUMG wajib diisi.");
    setLoading(true);
    const { error } = await supabase.from("bumg_profile").upsert({ ...profile, id: 1, updated_at: new Date().toISOString() });
    if (!error) {
      await logAudit({ action: "update", entity: "bumg_profile", entityId: 1, summary: "Perbarui profil BUMG" });
    }
    setMessage(error ? `Gagal menyimpan: ${error.message}` : "Profil BUMG berhasil disimpan.");
    setLoading(false);
  }

  async function addRow(e: React.FormEvent) {
    e.preventDefault();
    if (!table || !title.trim()) return setMessage("Judul atau nama wajib diisi.");

    let startsAtIso: string | null = null;
    let endsAtIso: string | null = null;
    if (section === "announcements") {
      if (startsAt) {
        const parsed = new Date(startsAt);
        if (Number.isNaN(parsed.getTime())) return setMessage("Waktu mulai tidak valid.");
        startsAtIso = parsed.toISOString();
      }
      if (endsAt) {
        const parsed = new Date(endsAt);
        if (Number.isNaN(parsed.getTime())) return setMessage("Waktu selesai tidak valid.");
        endsAtIso = parsed.toISOString();
      }
      if (announcementType === "Agenda" && !startsAtIso) return setMessage("Agenda membutuhkan waktu mulai.");
      if (startsAtIso && endsAtIso && new Date(endsAtIso).getTime() <= new Date(startsAtIso).getTime()) {
        return setMessage("Waktu selesai harus setelah waktu mulai.");
      }
    }

    setLoading(true);
    let payload: any;
    if (section === "management") {
      let photoUrl: string | null = null;
      if (managementPhoto) {
        try {
          photoUrl = await uploadMedia(managementPhoto);
        } catch (err) {
          setMessage(`Gagal mengunggah foto: ${err instanceof Error ? err.message : "kesalahan tidak diketahui"}`);
          setLoading(false);
          return;
        }
      }
      // Pengurus BUMG memakai `team_members` (Profil Tim / Anggota) sebagai
      // sumber data tunggal supaya nama di kedua tab admin selalu sama.
      const { error: teamError } = await supabase.from("team_members").insert({
        name: title.trim(),
        position: subtitle.trim() || null,
        role_category: "Pengurus Harian",
        bio: null,
        image_url: photoUrl,
        display_order: 0,
        is_visible: true,
        credit: null,
        created_at: new Date().toISOString(),
      });
      if (teamError) {
        setMessage(`Gagal menyimpan pengurus ke Profil Tim: ${teamError.message}`);
        setLoading(false);
        return;
      }
      await logAudit({ action: "create", entity: "team_members", summary: `Tambah pengurus: ${title.trim()}` });
      setMessage("Pengurus berhasil ditambahkan dan tersinkron dengan Profil Tim / Anggota.");
    }
    if (section === "announcements") {
      payload = {
        title: title.trim(),
        excerpt: subtitle.trim() || null,
        content: content.trim() || null,
        location: location.trim() || null,
        organizer: organizer.trim() || null,
        additional_info: additionalInfo.trim() || null,
        type: announcementType,
        starts_at: startsAtIso,
        ends_at: endsAtIso,
        is_active: isActive,
        is_pinned: isPinned,
      };
    }
    if (section === "documents") {
      try {
        let fileUrl: string | null = null;
        if (documentFile) {
          const safeName = documentFile.name.replace(/\s+/g, "_").replace(/[^a-zA-Z0-9._-]/g, "");
          const storagePath = `documents/${Date.now()}_${safeName || "dokumen"}`;
          const { error: uploadError } = await supabase.storage.from("media").upload(storagePath, documentFile);
          if (uploadError) throw uploadError;
          fileUrl = supabase.storage.from("media").getPublicUrl(storagePath).data.publicUrl;
        }
        payload = {
          title: title.trim(),
          category: subtitle || "Kelembagaan",
          document_number: documentNumber.trim() || null,
          document_date: documentDate || null,
          description: documentDescription.trim() || null,
          file_url: fileUrl,
          is_public: true,
        };
      } catch (err) {
        setMessage(`Gagal mengunggah dokumen: ${err instanceof Error ? err.message : "kesalahan tidak diketahui"}`);
        setLoading(false);
        return;
      }
    }
    if (section === "audit") payload = null;
    let saved = true;
    if (payload) {
      const { error } = await supabase.from(table).insert(payload);
      if (!error) {
        await logAudit({
          action: "create",
          entity: table,
          summary: `Tambah ${section}: ${title}`,
        });
      } else {
        saved = false;
      }
      setMessage(error ? `Gagal menyimpan: ${error.message}` : "Data berhasil ditambahkan.");
    }
    if (saved) {
      setTitle("");
      setSubtitle("");
      setContent("");
      setLocation("");
      setOrganizer("BUMG Taman Siswa Merduati");
      setAdditionalInfo("");
      setStartsAt("");
      setEndsAt("");
      setIsPinned(false);
      setIsActive(true);
      setAnnouncementType("Pengumuman");
      setDocumentFile(null);
      setDocumentNumber("");
      setDocumentDate("");
      setDocumentDescription("");
      setManagementPhoto(null);
    }
    setLoading(false);
    await fetchData();
  }

  async function removeRow(id: number) {
    if (!table || !confirm("Hapus data ini?")) return;
    // `table` untuk section management sudah menunjuk `team_members`.
    const { error } = await supabase.from(table).delete().eq("id", id);
    if (!error) {
      await logAudit({ action: "delete", entity: table, entityId: id, summary: `Hapus data ${section}` });
    }
    setMessage(error ? `Gagal menghapus: ${error.message}` : "Data berhasil dihapus.");
    await fetchData();
  }

  const notice = message ? <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">{message}</div> : null;

  if (section === "dashboard") {
    const cards = [["Pengurus", counts.management, "👥"], ["Berita", counts.posts, "📰"], ["Pengumuman", counts.announcements, "📢"], ["Dokumen", counts.documents, "📄"], ["Audit Log", counts.audit, "🛡️"]] as const;
    return <div className="space-y-5"><div className="rounded-3xl bg-gradient-to-r from-[#142D4E] via-[#1565C0] to-[#1565C0] p-6 text-white"><p className="text-xs font-bold uppercase tracking-[0.18em] text-white/70">BUMG MERDUATI DIGITAL</p><h2 className="mt-2 text-2xl font-black">Dashboard Enterprise — Tahap 1</h2><p className="mt-2 text-sm text-white/75">Ringkasan kelembagaan, pengumuman, dokumentasi, dan aktivitas administrasi.</p></div><div className="grid grid-cols-2 gap-3 lg:grid-cols-5">{cards.map(([label, value, icon]) => <div key={label} className="rounded-2xl border border-slate-200 bg-white p-4"><div className="text-xl">{icon}</div><p className="mt-3 text-2xl font-black text-[#1565C0]">{value}</p><p className="mt-1 text-xs font-bold text-slate-500">{label}</p></div>)}</div></div>;
  }


  if (section === "profile") {
    return (
      <form onSubmit={saveProfile} className="space-y-4">
        {notice}
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <h3 className="font-bold">Identitas Lembaga</h3>
            <label className="block text-xs font-bold text-slate-600">Nama BUMG<input required value={profile.name || ""} onChange={e=>setProfile({...profile,name:e.target.value})} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal" /></label>
            <label className="block text-xs font-bold text-slate-600">Tagline<input value={profile.tagline || ""} onChange={e=>setProfile({...profile,tagline:e.target.value})} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal" /></label>
            <label className="block text-xs font-bold text-slate-600">Nomor SK<input value={profile.sk_number || ""} onChange={e=>setProfile({...profile,sk_number:e.target.value})} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal" /></label>
            <label className="block text-xs font-bold text-slate-600">Masa Kepengurusan<input value={profile.management_period || ""} onChange={e=>setProfile({...profile,management_period:e.target.value})} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal" /></label>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <h3 className="font-bold">Kontak & Narasi</h3>
            <label className="block text-xs font-bold text-slate-600">Alamat<input value={profile.address || ""} onChange={e=>setProfile({...profile,address:e.target.value})} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal" /></label>
            <label className="block text-xs font-bold text-slate-600">Telepon<input value={profile.phone || ""} onChange={e=>setProfile({...profile,phone:e.target.value})} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal" /></label>
            <label className="block text-xs font-bold text-slate-600">Visi<textarea rows={3} value={profile.vision || ""} onChange={e=>setProfile({...profile,vision:e.target.value})} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal" /></label>
            <label className="block text-xs font-bold text-slate-600">Misi<textarea rows={3} value={profile.mission || ""} onChange={e=>setProfile({...profile,mission:e.target.value})} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal" /></label>
          </div>
        </div>
        <button disabled={loading} className="rounded-xl bg-[#1565C0] px-5 py-3 text-sm font-bold text-white">Simpan Profil BUMG</button>
      </form>
    );
  }

  if (section === "audit") {
    return (
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="border-b px-5 py-4 font-bold">Audit Log Aktivitas</div>
        {rows.map(row => <div key={row.id} className="border-b px-5 py-4"><p className="text-sm font-bold">{row.action} · {row.entity}</p><p className="mt-1 text-xs text-slate-500">{row.summary || row.user_email || "Sistem"}</p></div>)}
        {!rows.length && <p className="p-8 text-center text-sm text-slate-500">Belum ada audit log.</p>}
      </div>
    );
  }

  const titleLabel = section === "management" ? "Nama Pengurus" : section === "announcements" ? "Judul Pengumuman / Agenda" : "Judul Dokumen";
  const subtitleLabel = section === "management" ? "Jabatan" : section === "announcements" ? "Ringkasan" : "Kategori";

  return (
    <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
      {notice}
      <form onSubmit={addRow} className="h-fit rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
        <h3 className="font-bold">Tambah Data</h3>
        {section === "management" && (
          <p className="rounded-xl bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-600">
            Daftar pengurus mengikuti data <strong>Profil Tim / Anggota</strong> (tabel <code>team_members</code>).
            Untuk mengubah nama atau jabatan yang sudah ada, edit lewat tab Profil Tim / Anggota.
          </p>
        )}
        <label className="block text-xs font-bold text-slate-600">{titleLabel}<input required value={title} onChange={e=>setTitle(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal" /></label>
        {section === "announcements" ? (
          <>
            <label className="block text-xs font-bold text-slate-600">Jenis
              <select value={announcementType} onChange={e=>setAnnouncementType(e.target.value as "Pengumuman" | "Agenda")} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal">
                <option value="Pengumuman">Pengumuman</option>
                <option value="Agenda">Agenda</option>
              </select>
            </label>
            <label className="block text-xs font-bold text-slate-600">Ringkasan
              <textarea rows={2} value={subtitle} onChange={e=>setSubtitle(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal" placeholder="Ringkasan singkat untuk kartu publik" />
            </label>
            <label className="block text-xs font-bold text-slate-600">
              {announcementType === "Agenda" ? "Waktu mulai agenda" : "Berlaku mulai (opsional)"}
              <input type="datetime-local" required={announcementType === "Agenda"} value={startsAt} onChange={e=>setStartsAt(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal" />
            </label>
            <label className="block text-xs font-bold text-slate-600">
              {announcementType === "Agenda" ? "Waktu selesai (opsional)" : "Berlaku sampai (opsional)"}
              <input type="datetime-local" value={endsAt} min={startsAt || undefined} onChange={e=>setEndsAt(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal" />
            </label>
            <label className="block text-xs font-bold text-slate-600">Isi lengkap
              <textarea rows={4} value={content} onChange={e=>setContent(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal" placeholder="Detail, link, atau informasi penting..." />
            </label>
            <label className="block text-xs font-bold text-slate-600">Lokasi
              <input value={location} onChange={e=>setLocation(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal" placeholder="Masjid Ar-Rahman Gampong Merduati" />
            </label>
            <label className="block text-xs font-bold text-slate-600">Penyelenggara
              <input value={organizer} onChange={e=>setOrganizer(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal" placeholder="BUMG Taman Siswa Merduati" />
            </label>
            <label className="block text-xs font-bold text-slate-600">Informasi Tambahan
              <textarea rows={3} value={additionalInfo} onChange={e=>setAdditionalInfo(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal" placeholder="Kontak panitia, perlengkapan, informasi lain..." />
            </label>
            <div className="flex flex-wrap gap-4 pt-1">
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-600"><input type="checkbox" checked={isPinned} onChange={e=>setIsPinned(e.target.checked)} className="h-4 w-4 accent-[#1565C0]" /> Tampilkan sebagai penting</label>
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-600"><input type="checkbox" checked={isActive} onChange={e=>setIsActive(e.target.checked)} className="h-4 w-4 accent-[#1565C0]" /> Aktif / terbitkan</label>
            </div>
          </>
        ) : (
          <>
            <label className="block text-xs font-bold text-slate-600">{subtitleLabel}<input value={subtitle} onChange={e=>setSubtitle(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal" /></label>
            {section === "management" && (
              <label className="block text-xs font-bold text-slate-600">Foto Pengurus
                <input type="file" accept="image/*" onChange={e=>setManagementPhoto(e.target.files?.[0] ?? null)} className="mt-1 w-full text-xs" />
                <span className="mt-1 block font-normal text-slate-500">Tampil di halaman Struktur Organisasi. Kosongkan bila belum ada.</span>
              </label>
            )}
            {section === "documents" && (
              <>
                <label className="block text-xs font-bold text-slate-600">Nomor Dokumen
                  <input value={documentNumber} onChange={e=>setDocumentNumber(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal" />
                </label>
                <label className="block text-xs font-bold text-slate-600">Tanggal Dokumen
                  <input type="date" value={documentDate} onChange={e=>setDocumentDate(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal" />
                </label>
                <label className="block text-xs font-bold text-slate-600">Deskripsi
                  <textarea rows={3} value={documentDescription} onChange={e=>setDocumentDescription(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal" />
                </label>
                <label className="block text-xs font-bold text-slate-600">File Dokumen
                  <input type="file" onChange={e=>setDocumentFile(e.target.files?.[0] ?? null)} className="mt-1 w-full text-xs" />
                  <span className="mt-1 block font-normal text-slate-500">PDF, gambar, atau dokumen pendukung. Kosongkan jika hanya catatan.</span>
                </label>
              </>
            )}
          </>
        )}
        <button type="submit" disabled={loading} className="w-full rounded-xl bg-[#1565C0] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#142D4E] disabled:opacity-50">Simpan</button>
      </form>
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="border-b px-5 py-4 font-bold">{section === "management" ? "Daftar Pengurus (dari Profil Tim / Anggota)" : "Daftar Data"}</div>
        {rows.map(row => <div key={row.id} className="flex flex-col items-start justify-between gap-3 border-b px-5 py-4 sm:flex-row sm:items-center"><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className="font-bold">{row.name || row.title}</p>{section === "management" && (row.image_url || row.photo_url) && <img src={row.image_url || row.photo_url} alt="" className="h-8 w-8 rounded-full border border-slate-200 object-cover" />}{section === "announcements" && <><span className="rounded-full bg-[#DBEAFE] px-2 py-0.5 text-[10px] font-bold text-[#1565C0]">{row.type || "Pengumuman"}</span>{row.is_pinned && <span className="rounded-full bg-[#F8FAFC] px-2 py-0.5 text-[10px] font-bold">Penting</span>}<span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${row.is_active === false ? "bg-slate-100 text-slate-500" : "bg-emerald-50 text-emerald-700"}`}>{row.is_active === false ? "Disembunyikan" : "Aktif"}</span></>}</div><p className="mt-1 text-xs text-slate-500">{row.position || row.type || row.category || ""}</p>{section === "announcements" && <><p className="mt-1 line-clamp-2 text-xs text-slate-600">{row.excerpt || ""}</p>{(row.starts_at || row.ends_at) && <p className="mt-2 text-[11px] font-semibold text-slate-500">{row.starts_at ? formatDateTime(row.starts_at, "medium") : "—"} — {row.ends_at ? formatDateTime(row.ends_at, "medium") : "seterusnya"}</p>}</>}</div><div className="flex w-full flex-col items-end gap-2 sm:w-auto"><button type="button" onClick={()=>removeRow(row.id)} className="rounded-lg px-2 py-1 text-xs font-bold text-red-600 hover:bg-red-50 hover:text-red-700">Hapus</button>{section === "announcements" && <AnnouncementWhatsAppSender announcement={row} />}</div></div>)}
        {!rows.length && <p className="p-8 text-center text-sm text-slate-500">Belum ada data.</p>}
      </div>
      {section === "announcements" && <div className="lg:col-span-2"><AnnouncementWhatsAppDashboard /></div>}
    </div>
  );
}
