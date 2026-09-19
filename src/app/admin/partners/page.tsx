"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";

interface Slide { id: number; title: string; image_url: string; }
interface Program { id: number; title: string; category: string; description: string; image_url: string; }
interface GalleryItem { id: number; title: string; category: string; image_url: string; }
interface Post { id: number; title: string; content: string; image_url: string; created_at: string; }
interface Report { id: number; title: string; year: string; file_url: string; created_at: string; }
interface Message { id: number; sender_name: string; email: string; subject: string; message: string; created_at: string; }
interface CompanyInfo { address: string; email: string; phone: string; hours: string; }
interface TeamMember { id: number; name: string; position: string; role_category: string; bio: string; image_url: string; display_order: number; }
interface Partner { id: number; name: string; logo_url: string; }

interface InterventionArea {
  id: number;
  kabupaten: string;
  kecamatan: string;
  desa: string;
  latitude: number;
  longitude: number;
  program_type: string;
  beneficiaries_count: number;
  status: string;
}

export default function AdminPage() {
  const [activeTab, setActiveTab] = useState<"slides" | "programs" | "gallery" | "posts" | "reports" | "messages" | "info" | "donation" | "team" | "intervention" | "partners">("slides");

  // State Hero Slideshow
  const [slides, setSlides] = useState<Slide[]>([]);
  const [slideTitle, setSlideTitle] = useState("");
  const [slideImage, setSlideImage] = useState<File | null>(null);

  // State Program
  const [programs, setPrograms] = useState<Program[]>([]);
  const [progTitle, setProgTitle] = useState("");
  const [progCategory, setProgCategory] = useState("Pendampingan Sosial");
  const [progDesc, setProgDesc] = useState("");
  const [progImage, setProgImage] = useState<File | null>(null);

  // State Galeri
  const [gallery, setGallery] = useState<GalleryItem[]>([]);
  const [galTitle, setGalTitle] = useState("");
  const [galCategory, setGalCategory] = useState("Kegiatan");
  const [galImage, setGalImage] = useState<File | null>(null);
  const [editingGalleryId, setEditingGalleryId] = useState<number | null>(null);

  // State Berita (dengan Edit)
  const [posts, setPosts] = useState<Post[]>([]);
  const [editingPostId, setEditingPostId] = useState<number | null>(null);
  const [postTitle, setPostTitle] = useState("");
  const [postContent, setPostContent] = useState("");
  const [postImage, setPostImage] = useState<File | null>(null);
  const [currentPostImageUrl, setCurrentPostImageUrl] = useState<string>("");

  // State Laporan
  const [reports, setReports] = useState<Report[]>([]);
  const [reportTitle, setReportTitle] = useState("");
  const [reportYear, setReportYear] = useState("");
  const [reportFile, setReportFile] = useState<File | null>(null);

  // State Pesan & Kontak
  const [messages, setMessages] = useState<Message[]>([]);
  const [info, setInfo] = useState<CompanyInfo>({ address: "", email: "", phone: "", hours: "" });

  // State Donasi & Rekening
  const [donation, setDonation] = useState({ bank_name: "", account_number: "", account_holder: "", qris_image_url: "" });
  const [qrisFile, setQrisFile] = useState<File | null>(null);

  // State Tim Organisasi
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [memberName, setMemberName] = useState("");
  const [memberPos, setMemberPos] = useState("");
  const [memberCat, setMemberCat] = useState("Pengurus Harian");
  const [memberBio, setMemberBio] = useState("");
  const [memberOrder, setMemberOrder] = useState(0);
  const [memberImage, setMemberImage] = useState<File | null>(null);

  // State Wilayah Intervensi (Peta)
  const [areas, setAreas] = useState<InterventionArea[]>([]);
  const [editingAreaId, setEditingAreaId] = useState<number | null>(null);
  const [kabupaten, setKabupaten] = useState("");
  const [kecamatan, setKecamatan] = useState("");
  const [desa, setDesa] = useState("");
  const [lat, setLat] = useState("");
  const [lng, setLng] = useState("");
  const [progType, setProgType] = useState("Pendampingan Sosial");
  const [beneficiaries, setBeneficiaries] = useState(0);
  const [areaStatus, setAreaStatus] = useState("Aktif");

  // State Partners (Mitra Lembaga)
  const [partners, setPartners] = useState<Partner[]>([]);
  const [editingPartnerId, setEditingPartnerId] = useState<number | null>(null);
  const [partnerName, setPartnerName] = useState("");
  const [partnerLogoUrl, setPartnerLogoUrl] = useState("");
  const [partnerLogoFile, setPartnerLogoFile] = useState<File | null>(null);
  
  // [TAMBAHAN] State untuk Hero Slides dari Supabase (sinkron dengan slides)
  const [, setHeroSlides] = useState<{ id: number; image_url: string }[]>([]);
  
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchAll();

    // [TAMBAHAN] Realtime listener untuk tabel hero_slides
    const channel = supabase
      .channel("hero_slides_changes")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "hero_slides" },
        () => {
          fetchSlides(); // auto-refresh saat ada perubahan
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  function fetchAll() {
    fetchSlides(); fetchPrograms(); fetchGallery(); fetchPosts();
    fetchReports(); fetchMessages(); fetchInfo(); fetchDonationInfo(); fetchTeam(); fetchInterventions(); fetchPartners();
  }

  async function fetchSlides() {
    const { data } = await supabase.from("hero_slides").select("*").order("id", { ascending: false });
    if (data) {
      setSlides(data);
      setHeroSlides(data); // [TAMBAHAN] update heroSlides juga
    }
  }
  async function fetchPrograms() { const { data } = await supabase.from("programs").select("*").order("id", { ascending: false }); if (data) setPrograms(data); }
  async function fetchGallery() { const { data } = await supabase.from("gallery").select("*").order("id", { ascending: false }); if (data) setGallery(data); }
  async function fetchPosts() { const { data } = await supabase.from("posts").select("*").order("created_at", { ascending: false }); if (data) setPosts(data); }
  async function fetchReports() { const { data } = await supabase.from("reports").select("*").order("created_at", { ascending: false }); if (data) setReports(data); }
  async function fetchMessages() { const { data } = await supabase.from("contact_messages").select("*").order("created_at", { ascending: false }); if (data) setMessages(data); }
  async function fetchInfo() { const { data } = await supabase.from("company_info").select("*").eq("id", 1).single(); if (data) setInfo(data); }
  async function fetchDonationInfo() { const { data } = await supabase.from("donation_info").select("*").eq("id", 1).single(); if (data) setDonation(data); }
  async function fetchTeam() { const { data } = await supabase.from("team_members").select("*").order("display_order", { ascending: true }); if (data) setTeam(data); }
  async function fetchInterventions() { const { data } = await supabase.from("intervention_areas").select("*").order("id", { ascending: false }); if (data) setAreas(data); }
  async function fetchPartners() { const { data } = await supabase.from("partners").select("*").order("id", { ascending: true }); if (data) setPartners(data); }

  const uploadMedia = async (file: File) => {
    const fileName = `${Date.now()}_${file.name.replace(/\s+/g, '_')}`;
    const { error } = await supabase.storage.from("media").upload(fileName, file);
    if (error) throw error;
    const { data } = supabase.storage.from("media").getPublicUrl(fileName);
    return data.publicUrl;
  };

  const handleAddSlide = async (e: React.FormEvent) => {
    e.preventDefault(); if (!slideImage) return alert("Pilih foto!"); setLoading(true);
    try { const image_url = await uploadMedia(slideImage); await supabase.from("hero_slides").insert([{ title: slideTitle, image_url }]); setSlideTitle(""); setSlideImage(null); fetchSlides(); } catch (err: any) { alert("Error: " + err.message); } finally { setLoading(false); }
  };

  const handleAddProgram = async (e: React.FormEvent) => {
    e.preventDefault(); setLoading(true);
    try { let image_url = ""; if (progImage) image_url = await uploadMedia(progImage); await supabase.from("programs").insert([{ title: progTitle, category: progCategory, description: progDesc, image_url }]); setProgTitle(""); setProgDesc(""); setProgImage(null); fetchPrograms(); } catch (err: any) { alert("Error: " + err.message); } finally { setLoading(false); }
  };

  const handleAddGallery = async (e: React.FormEvent) => {
    e.preventDefault(); if (!galImage) return alert("Pilih foto!"); setLoading(true);
    try { const image_url = await uploadMedia(galImage); await supabase.from("gallery").insert([{ title: galTitle, category: galCategory, image_url }]); setGalTitle(""); setGalImage(null); fetchGallery(); } catch (err: any) { alert("Error: " + err.message); } finally { setLoading(false); }
  };

  const handleStartEditGallery = (item: GalleryItem) => {
    setEditingGalleryId(item.id);
    setGalTitle(item.title || "");
    setGalCategory(item.category || "Kegiatan");
    setGalImage(null);
  };

  const handleCancelEditGallery = () => {
    setEditingGalleryId(null);
    setGalTitle("");
    setGalCategory("Kegiatan");
    setGalImage(null);
  };

  const handleSaveGallery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingGalleryId === null) return;
    setLoading(true);
    try {
      const currentItem = gallery.find((item) => item.id === editingGalleryId);
      let image_url = currentItem?.image_url || "";
      if (galImage) image_url = await uploadMedia(galImage);

      const { data, error } = await supabase
        .from("gallery")
        .update({ title: galTitle.trim(), category: galCategory, image_url })
        .eq("id", editingGalleryId)
        .select("id")
        .single();
      if (error) throw error;
      if (!data) throw new Error("Foto galeri tidak ditemukan atau tidak dapat diperbarui.");

      handleCancelEditGallery();
      fetchGallery();
      alert("Foto Galeri Berhasil Diperbarui!");
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  // FUNGSI EDIT BERITA
  const handleStartEditPost = (post: Post) => {
    setEditingPostId(post.id);
    setPostTitle(post.title);
    setPostContent(post.content);
    setCurrentPostImageUrl(post.image_url || "");
    setPostImage(null);
  };

  const handleCancelEditPost = () => {
    setEditingPostId(null);
    setPostTitle("");
    setPostContent("");
    setCurrentPostImageUrl("");
    setPostImage(null);
  };

  const handleSavePost = async (e: React.FormEvent) => {
    e.preventDefault(); setLoading(true);
    try {
      let image_url = currentPostImageUrl;
      if (postImage) {
        image_url = await uploadMedia(postImage);
      }

      const postData = {
        title: postTitle,
        content: postContent,
        image_url
      };

      if (editingPostId) {
        const { error } = await supabase.from("posts").update(postData).eq("id", editingPostId);
        if (error) throw error;
        alert("Berita Berhasil Diperbarui!");
      } else {
        const { error } = await supabase.from("posts").insert([postData]);
        if (error) throw error;
        alert("Berita Berhasil Diterbitkan!");
      }

      handleCancelEditPost();
      fetchPosts();
    } catch (err: any) { alert("Error: " + err.message); } finally { setLoading(false); }
  };

  const handleAddReport = async (e: React.FormEvent) => {
    e.preventDefault(); if (!reportFile) return alert("Pilih PDF!"); setLoading(true);
    try {
      const fileName = `${Date.now()}_${reportFile.name.replace(/\s+/g, '_')}`;
      await supabase.storage.from("reports").upload(fileName, reportFile);
      const { data } = supabase.storage.from("reports").getPublicUrl(fileName);
      await supabase.from("reports").insert([{ title: reportTitle, year: reportYear, file_url: data.publicUrl }]);
      setReportTitle(""); setReportYear(""); setReportFile(null); fetchReports();
    } catch (err: any) { alert("Error: " + err.message); } finally { setLoading(false); }
  };

  const handleUpdateInfo = async (e: React.FormEvent) => {
    e.preventDefault(); setLoading(true);
    await supabase.from("company_info").upsert({ id: 1, ...info, updated_at: new Date().toISOString() });
    setLoading(false); alert("Kontak Berhasil Diperbarui!"); fetchInfo();
  };

  const handleUpdateDonation = async (e: React.FormEvent) => {
    e.preventDefault(); setLoading(true);
    try {
      let qrisUrl = donation.qris_image_url;
      if (qrisFile) qrisUrl = await uploadMedia(qrisFile);
      await supabase.from("donation_info").upsert({ id: 1, ...donation, qris_image_url: qrisUrl, updated_at: new Date().toISOString() });
      alert("Informasi Donasi Diperbarui!"); fetchDonationInfo();
    } catch (err: any) { alert("Error: " + err.message); } finally { setLoading(false); }
  };

  const handleAddTeamMember = async (e: React.FormEvent) => {
    e.preventDefault(); setLoading(true);
    try {
      let image_url = "";
      if (memberImage) image_url = await uploadMedia(memberImage);
      await supabase.from("team_members").insert([{
        name: memberName, position: memberPos, role_category: memberCat, bio: memberBio, display_order: memberOrder, image_url
      }]);
      alert("Anggota Tim Berhasil Ditambahkan!");
      setMemberName(""); setMemberPos(""); setMemberBio(""); setMemberOrder(0); setMemberImage(null); fetchTeam();
    } catch (err: any) { alert("Error: " + err.message); } finally { setLoading(false); }
  };

  // FUNGSI EDIT & BATAL UNTUK WILAYAH INTERVENSI
  const handleStartEditArea = (area: InterventionArea) => {
    setEditingAreaId(area.id);
    setKabupaten(area.kabupaten);
    setKecamatan(area.kecamatan);
    setDesa(area.desa);
    setLat(area.latitude.toString());
    setLng(area.longitude.toString());
    setProgType(area.program_type);
    setBeneficiaries(area.beneficiaries_count);
    setAreaStatus(area.status);
  };

  const handleCancelEditArea = () => {
    setEditingAreaId(null);
    setKabupaten("");
    setKecamatan("");
    setDesa("");
    setLat("");
    setLng("");
    setProgType("Pendampingan Sosial");
    setBeneficiaries(0);
    setAreaStatus("Aktif");
  };

  const handleSaveIntervention = async (e: React.FormEvent) => {
    e.preventDefault(); setLoading(true);
    const payload = {
      kabupaten, kecamatan, desa,
      latitude: parseFloat(lat),
      longitude: parseFloat(lng),
      program_type: progType,
      beneficiaries_count: Number(beneficiaries),
      status: areaStatus
    };

    try {
      if (editingAreaId) {
        const { error } = await supabase.from("intervention_areas").update(payload).eq("id", editingAreaId);
        if (error) throw error;
        alert("Wilayah Intervensi Berhasil Diperbarui!");
      } else {
        const { error } = await supabase.from("intervention_areas").insert([payload]);
        if (error) throw error;
        alert("Wilayah Intervensi Berhasil Ditambahkan!");
      }
      handleCancelEditArea();
      fetchInterventions();
    } catch (err: any) { alert("Error: " + err.message); } finally { setLoading(false); }
  };

  // FUNGSI EDIT & SIMPAN PARTNERS
  const handleStartEditPartner = (partner: Partner) => {
    setEditingPartnerId(partner.id);
    setPartnerName(partner.name);
    setPartnerLogoUrl(partner.logo_url);
    setPartnerLogoFile(null);
  };

  const handleCancelEditPartner = () => {
    setEditingPartnerId(null);
    setPartnerName("");
    setPartnerLogoUrl("");
    setPartnerLogoFile(null);
  };

  const handleSavePartner = async (e: React.FormEvent) => {
    e.preventDefault(); setLoading(true);
    try {
      let logo_url = partnerLogoUrl;
      if (partnerLogoFile) {
        logo_url = await uploadMedia(partnerLogoFile);
      }

      const payload = { name: partnerName, logo_url };

      if (editingPartnerId) {
        const { error } = await supabase.from("partners").update(payload).eq("id", editingPartnerId);
        if (error) throw error;
        alert("Partner Berhasil Diperbarui!");
      } else {
        const { error } = await supabase.from("partners").insert([payload]);
        if (error) throw error;
        alert("Partner Berhasil Ditambahkan!");
      }

      handleCancelEditPartner();
      fetchPartners();
    } catch (err: any) { alert("Error: " + err.message); } finally { setLoading(false); }
  };

  const handleDelete = async (table: string, id: number, callback: () => void) => {
    if (!confirm("Yakin ingin menghapus item ini?")) return;
    await supabase.from(table).delete().eq("id", id); callback();
  };

  return (
    <main className="min-h-screen bg-gray-100 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-6">
        
        {/* HEADER PANEL & TABS */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200 space-y-4">
          <div>
            <h1 className="text-2xl font-black text-gray-900">PANEL KELOLA YAYASAN TIMANG</h1>
            <p className="text-xs text-gray-500">Kelola seluruh konten website dalam satu tempat.</p>
          </div>
          
          <div className="flex flex-wrap gap-2 pt-2 border-t border-gray-100">
            <button onClick={() => setActiveTab("slides")} className={`px-3 py-2 text-xs font-bold rounded-xl transition-all ${activeTab === "slides" ? "bg-[#1d4e89] text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
              Hero Slideshow ({slides.length})
            </button>
            <button onClick={() => setActiveTab("programs")} className={`px-3 py-2 text-xs font-bold rounded-xl transition-all ${activeTab === "programs" ? "bg-[#1d4e89] text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
              Program ({programs.length})
            </button>
            <button onClick={() => setActiveTab("intervention")} className={`px-3 py-2 text-xs font-bold rounded-xl transition-all ${activeTab === "intervention" ? "bg-[#1d4e89] text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
              Wilayah Intervensi ({areas.length})
            </button>
            <button onClick={() => setActiveTab("partners")} className={`px-3 py-2 text-xs font-bold rounded-xl transition-all ${activeTab === "partners" ? "bg-[#1d4e89] text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
              Mitra / Partners ({partners.length})
            </button>
            <button onClick={() => setActiveTab("gallery")} className={`px-3 py-2 text-xs font-bold rounded-xl transition-all ${activeTab === "gallery" ? "bg-[#1d4e89] text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
              Galeri ({gallery.length})
            </button>
            <button onClick={() => setActiveTab("posts")} className={`px-3 py-2 text-xs font-bold rounded-xl transition-all ${activeTab === "posts" ? "bg-[#1d4e89] text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
              Berita ({posts.length})
            </button>
            <button onClick={() => setActiveTab("reports")} className={`px-3 py-2 text-xs font-bold rounded-xl transition-all ${activeTab === "reports" ? "bg-[#1d4e89] text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
              Laporan ({reports.length})
            </button>
            <button onClick={() => setActiveTab("messages")} className={`px-3 py-2 text-xs font-bold rounded-xl transition-all ${activeTab === "messages" ? "bg-[#1d4e89] text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
              Pesan ({messages.length})
            </button>
            <button onClick={() => setActiveTab("info")} className={`px-3 py-2 text-xs font-bold rounded-xl transition-all ${activeTab === "info" ? "bg-[#1d4e89] text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
              Pengaturan Kontak
            </button>
            <button onClick={() => setActiveTab("donation")} className={`px-3 py-2 text-xs font-bold rounded-xl transition-all ${activeTab === "donation" ? "bg-[#1d4e89] text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
              Pengaturan Donasi & QRIS
            </button>
          </div>
        </div>

        {/* TAB HERO SLIDESHOW */}
        {activeTab === "slides" && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <form onSubmit={handleAddSlide} className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4 h-fit">
              <h2 className="text-sm font-bold text-gray-900 border-b pb-2">Tambah Foto Background Hero</h2>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Judul / Keterangan Foto</label>
                <input type="text" required value={slideTitle} onChange={(e) => setSlideTitle(e.target.value)} className="w-full border rounded-lg p-2 text-xs" placeholder="Contoh: Pendampingan Anak" />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">File Gambar (Rekomendasi HD Landscape)</label>
                <input type="file" required accept="image/*" onChange={(e) => setSlideImage(e.target.files?.[0] || null)} className="w-full text-xs text-gray-500" />
              </div>
              <button type="submit" disabled={loading} className="bg-[#1d4e89] text-white font-bold text-xs px-4 py-2 rounded-lg w-full hover:bg-[#153a66]">
                {loading ? "Mengunggah..." : "Upload Slide Background"}
              </button>
            </form>

            <div className="md:col-span-2 bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4">
              <h2 className="text-sm font-bold text-gray-900 border-b pb-2">Daftar Foto Background Beranda</h2>
              {slides.length === 0 ? (
                <p className="text-xs text-gray-400 py-4 text-center">Belum ada foto background kustom.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  {slides.map((item) => (
                    <div key={item.id} className="border rounded-xl p-2 space-y-2 relative bg-gray-50">
                      <img src={item.image_url} alt={item.title} className="w-full h-32 object-cover rounded-lg" />
                      <div className="flex justify-between items-center px-1">
                        <span className="text-xs font-bold text-gray-800 truncate">{item.title}</span>
                        <button onClick={() => handleDelete("hero_slides", item.id, fetchSlides)} className="text-red-600 text-xs font-bold hover:underline">Hapus</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB PROGRAM */}
        {activeTab === "programs" && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <form onSubmit={handleAddProgram} className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4 h-fit">
              <h2 className="text-sm font-bold text-gray-900 border-b pb-2">Tambah Program Baru</h2>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Nama Program</label>
                <input type="text" required value={progTitle} onChange={(e) => setProgTitle(e.target.value)} className="w-full border rounded-lg p-2 text-xs" />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Kategori</label>
                <select value={progCategory} onChange={(e) => setProgCategory(e.target.value)} className="w-full border rounded-lg p-2 text-xs">
                  <option value="Pendampingan Sosial">Pendampingan Sosial</option>
                  <option value="Edukasi & Pelatihan">Edukasi & Pelatihan</option>
                  <option value="Advokasi & Hak">Advokasi & Hak</option>
                  <option value="Aksi Kemanusiaan">Aksi Kemanusiaan</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Deskripsi Singkat</label>
                <textarea rows={4} required value={progDesc} onChange={(e) => setProgDesc(e.target.value)} className="w-full border rounded-lg p-2 text-xs" />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Foto Sampul</label>
                <input type="file" accept="image/*" onChange={(e) => setProgImage(e.target.files?.[0] || null)} className="w-full text-xs text-gray-500" />
              </div>
              <button type="submit" disabled={loading} className="bg-[#1d4e89] text-white font-bold text-xs px-4 py-2 rounded-lg w-full hover:bg-[#153a66]">
                {loading ? "Menyimpan..." : "Simpan Program"}
              </button>
            </form>

            <div className="md:col-span-2 bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4">
              <h2 className="text-sm font-bold text-gray-900 border-b pb-2">Daftar Program</h2>
              {programs.length === 0 ? (
                <p className="text-xs text-gray-400 py-4 text-center">Belum ada data program.</p>
              ) : (
                <div className="divide-y space-y-3 pt-2">
                  {programs.map((item) => (
                    <div key={item.id} className="pt-3 flex items-start justify-between gap-4">
                      <div>
                        <span className="text-[10px] bg-blue-100 text-[#1d4e89] font-bold px-2 py-0.5 rounded">{item.category}</span>
                        <h3 className="text-xs font-bold text-gray-800 mt-1">{item.title}</h3>
                        <p className="text-xs text-gray-500 line-clamp-2 mt-0.5">{item.description}</p>
                      </div>
                      <button onClick={() => handleDelete("programs", item.id, fetchPrograms)} className="text-red-600 text-xs font-bold hover:underline">Hapus</button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB WILAYAH INTERVENSI */}
        {activeTab === "intervention" && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <form onSubmit={handleSaveIntervention} className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-3 h-fit">
              <div className="flex justify-between items-center border-b pb-2">
                <h2 className="text-sm font-bold text-gray-900">
                  {editingAreaId ? "Edit Titik Lokasi Intervensi" : "Tambah Titik Lokasi Intervensi"}
                </h2>
                {editingAreaId && (
                  <button type="button" onClick={handleCancelEditArea} className="text-[10px] text-gray-500 underline font-bold">
                    Batal Edit
                  </button>
                )}
              </div>
              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1">Kabupaten / Kota</label>
                <input type="text" required value={kabupaten} onChange={(e) => setKabupaten(e.target.value)} className="w-full border rounded-lg p-2 text-xs" placeholder="Contoh: Aceh Besar" />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1">Kecamatan</label>
                <input type="text" required value={kecamatan} onChange={(e) => setKecamatan(e.target.value)} className="w-full border rounded-lg p-2 text-xs" placeholder="Contoh: Ingin Jaya" />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1">Desa / Gampong</label>
                <input type="text" required value={desa} onChange={(e) => setDesa(e.target.value)} className="w-full border rounded-lg p-2 text-xs" placeholder="Contoh: Gampong Meunasah Manyang" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Latitude</label>
                  <input type="number" step="any" required value={lat} onChange={(e) => setLat(e.target.value)} className="w-full border rounded-lg p-2 text-xs" placeholder="5.5512" />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Longitude</label>
                  <input type="number" step="any" required value={lng} onChange={(e) => setLng(e.target.value)} className="w-full border rounded-lg p-2 text-xs" placeholder="95.3211" />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1">Fokus Program</label>
                <select value={progType} onChange={(e) => setProgType(e.target.value)} className="w-full border rounded-lg p-2 text-xs">
                  <option value="Pendampingan Sosial">Pendampingan Sosial</option>
                  <option value="Edukasi & Pelatihan">Edukasi & Pelatihan</option>
                  <option value="Advokasi Hak">Advokasi Hak</option>
                  <option value="Kesehatan & Gizi">Kesehatan & Gizi</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Jumlah Penerima</label>
                  <input type="number" value={beneficiaries} onChange={(e) => setBeneficiaries(parseInt(e.target.value) || 0)} className="w-full border rounded-lg p-2 text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Status Intervensi</label>
                  <select value={areaStatus} onChange={(e) => setAreaStatus(e.target.value)} className="w-full border rounded-lg p-2 text-xs">
                    <option value="Aktif">Aktif</option>
                    <option value="Selesai">Selesai</option>
                    <option value="Rencana">Rencana</option>
                  </select>
                </div>
              </div>
              <button 
                type="submit" 
                disabled={loading} 
                className={`font-bold text-xs px-4 py-2.5 rounded-lg w-full text-white transition-colors mt-2 ${editingAreaId ? "bg-amber-600 hover:bg-amber-700" : "bg-[#1d4e89] hover:bg-[#153a66]"}`}
              >
                {loading ? "Menyimpan..." : editingAreaId ? "Update Wilayah Intervensi" : "Tambah Titik Intervensi"}
              </button>
            </form>

            <div className="md:col-span-2 bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4">
              <h2 className="text-sm font-bold text-gray-900 border-b pb-2">Daftar Wilayah Intervensi</h2>
              {areas.length === 0 ? (
                <p className="text-xs text-gray-400 py-4 text-center">Belum ada titik wilayah intervensi.</p>
              ) : (
                <div className="divide-y space-y-3 pt-2 max-h-[500px] overflow-y-auto pr-2">
                  {areas.map((a) => (
                    <div key={a.id} className="pt-3 flex items-start justify-between gap-4">
                      <div>
                        <div className="flex gap-2 items-center mb-1">
                          <span className="text-[10px] bg-blue-100 text-[#1d4e89] font-bold px-2 py-0.5 rounded">{a.kabupaten}</span>
                          <span className="text-[10px] bg-green-100 text-green-700 font-bold px-2 py-0.5 rounded">{a.status}</span>
                        </div>
                        <h3 className="text-xs font-bold text-gray-800">Desa {a.desa}, Kec. {a.kecamatan}</h3>
                        <p className="text-[11px] text-gray-500 mt-0.5">Program: {a.program_type} • {a.beneficiaries_count} Penerima Manfaat</p>
                        <p className="text-[10px] text-gray-400 font-mono">Lat: {a.latitude}, Lng: {a.longitude}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <button onClick={() => handleStartEditArea(a)} className="text-amber-600 text-xs font-bold hover:underline">
                          Edit
                        </button>
                        <button onClick={() => handleDelete("intervention_areas", a.id, fetchInterventions)} className="text-red-600 text-xs font-bold hover:underline">
                          Hapus
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB PARTNERS / MITRA */}
        {activeTab === "partners" && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <form onSubmit={handleSavePartner} className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4 h-fit">
              <div className="flex justify-between items-center border-b pb-2">
                <h2 className="text-sm font-bold text-gray-900">
                  {editingPartnerId ? "Edit Partner" : "Tambah Partner Baru"}
                </h2>
                {editingPartnerId && (
                  <button type="button" onClick={handleCancelEditPartner} className="text-[10px] text-gray-500 underline font-bold">
                    Batal Edit
                  </button>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Nama Partner / Instansi</label>
                <input type="text" required value={partnerName} onChange={(e) => setPartnerName(e.target.value)} className="w-full border rounded-lg p-2 text-xs" placeholder="Contoh: UN OCHA" />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Upload File Logo</label>
                <input type="file" accept="image/*" onChange={(e) => setPartnerLogoFile(e.target.files?.[0] || null)} className="w-full text-xs text-gray-500" />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Atau Gunakan URL Gambar</label>
                <input type="url" value={partnerLogoUrl} onChange={(e) => setPartnerLogoUrl(e.target.value)} className="w-full border rounded-lg p-2 text-xs" placeholder="https://..." />
              </div>

              {(partnerLogoUrl || partnerLogoFile) && (
                <div className="mt-2 p-2 border rounded-lg bg-gray-50 text-center">
                  <p className="text-[10px] text-gray-500 mb-1">Preview Logo:</p>
                  <img 
                    src={partnerLogoFile ? URL.createObjectURL(partnerLogoFile) : partnerLogoUrl} 
                    alt="Preview" 
                    className="h-12 object-contain mx-auto" 
                  />
                </div>
              )}

              <button 
                type="submit" 
                disabled={loading} 
                className={`font-bold text-xs px-4 py-2.5 rounded-lg w-full text-white transition-colors ${editingPartnerId ? "bg-amber-600 hover:bg-amber-700" : "bg-[#1d4e89] hover:bg-[#153a66]"}`}
              >
                {loading ? "Menyimpan..." : editingPartnerId ? "Update Partner" : "Simpan Partner"}
              </button>
            </form>

            <div className="md:col-span-2 bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4">
              <h2 className="text-sm font-bold text-gray-900 border-b pb-2">Daftar Mitra / Partners</h2>
              {partners.length === 0 ? (
                <p className="text-xs text-gray-400 py-4 text-center">Belum ada partner terdaftar.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  {partners.map((item) => (
                    <div key={item.id} className="p-3 border rounded-xl bg-gray-50 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-16 h-12 bg-white border rounded-lg p-1 flex items-center justify-center">
                          <img src={item.logo_url} alt={item.name} className="max-h-full max-w-full object-contain" />
                        </div>
                        <span className="text-xs font-bold text-gray-800">{item.name}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button onClick={() => handleStartEditPartner(item)} className="text-amber-600 text-xs font-bold hover:underline">Edit</button>
                        <button onClick={() => handleDelete("partners", item.id, fetchPartners)} className="text-red-600 text-xs font-bold hover:underline">Hapus</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB GALERI */}
        {activeTab === "gallery" && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <form onSubmit={editingGalleryId === null ? handleAddGallery : handleSaveGallery} className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4 h-fit">
              <div className="flex justify-between items-center border-b pb-2">
                <h2 className="text-sm font-bold text-gray-900">{editingGalleryId === null ? "Tambah Foto Galeri" : "Edit Foto Galeri"}</h2>
                {editingGalleryId !== null && <button type="button" onClick={handleCancelEditGallery} className="text-[10px] text-gray-500 underline font-bold">Batal Edit</button>}
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Judul / Keterangan Foto</label>
                <input type="text" required value={galTitle} onChange={(e) => setGalTitle(e.target.value)} className="w-full border rounded-lg p-2 text-xs" />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Kategori</label>
                <select value={galCategory} onChange={(e) => setGalCategory(e.target.value)} className="w-full border rounded-lg p-2 text-xs">
                  <option value="Kegiatan">Kegiatan</option>
                  <option value="Pendampingan">Pendampingan</option>
                  <option value="Edukasi">Edukasi</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">File Foto</label>
                <input type="file" required={editingGalleryId === null} accept="image/*" onChange={(e) => setGalImage(e.target.files?.[0] || null)} className="w-full text-xs text-gray-500" />
              </div>
              <button type="submit" disabled={loading} className="bg-[#1d4e89] text-white font-bold text-xs px-4 py-2 rounded-lg w-full hover:bg-[#153a66]">
                {loading ? "Menyimpan..." : editingGalleryId === null ? "Simpan Foto Galeri" : "Simpan Perubahan"}
              </button>
            </form>

            <div className="md:col-span-2 bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4">
              <h2 className="text-sm font-bold text-gray-900 border-b pb-2">Foto Galeri Ditampilkan</h2>
              {gallery.length === 0 ? (
                <p className="text-xs text-gray-400 py-4 text-center">Belum ada foto galeri.</p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-2">
                  {gallery.map((item) => (
                    <div key={item.id} className="border rounded-xl p-2 space-y-2 relative bg-gray-50">
                      <img src={item.image_url} alt={item.title} className="w-full h-24 object-cover rounded-lg" />
                      <div className="flex justify-between items-center px-1">
                        <span className="text-[10px] font-bold text-gray-800 truncate">{item.title}</span>
                        <div className="flex items-center gap-2">
                          <button type="button" onClick={() => handleStartEditGallery(item)} className="text-blue-700 text-[10px] font-bold hover:underline">Edit</button>
                          <button type="button" onClick={() => handleDelete("gallery", item.id, fetchGallery)} className="text-red-600 text-[10px] font-bold hover:underline">Hapus</button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB BERITA */}
        {activeTab === "posts" && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <form onSubmit={handleSavePost} className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4 h-fit">
              <div className="flex justify-between items-center border-b pb-2">
                <h2 className="text-sm font-bold text-gray-900">
                  {editingPostId ? "Edit Berita" : "Tambah Berita Baru"}
                </h2>
                {editingPostId && (
                  <button type="button" onClick={handleCancelEditPost} className="text-[10px] text-gray-500 underline font-bold">
                    Batal Edit
                  </button>
                )}
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Judul Berita</label>
                <input type="text" required value={postTitle} onChange={(e) => setPostTitle(e.target.value)} className="w-full border rounded-lg p-2 text-xs" />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Isi Artikel Berita</label>
                <textarea rows={6} required value={postContent} onChange={(e) => setPostContent(e.target.value)} className="w-full border rounded-lg p-2 text-xs" />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  {editingPostId ? "Ganti Foto Utama (Opsional)" : "Foto Utama"}
                </label>
                <input type="file" accept="image/*" onChange={(e) => setPostImage(e.target.files?.[0] || null)} className="w-full text-xs text-gray-500" />
              </div>

              {currentPostImageUrl && !postImage && (
                <div className="mt-2">
                  <p className="text-[10px] text-gray-500 mb-1">Foto Saat Ini:</p>
                  <img src={currentPostImageUrl} alt="Current" className="w-full h-20 object-cover rounded-lg border" />
                </div>
              )}

              <button 
                type="submit" 
                disabled={loading} 
                className={`font-bold text-xs px-4 py-2.5 rounded-lg w-full text-white transition-colors ${editingPostId ? "bg-amber-600 hover:bg-amber-700" : "bg-[#1d4e89] hover:bg-[#153a66]"}`}
              >
                {loading ? "Menyimpan..." : editingPostId ? "Update Berita" : "Terbitkan Berita"}
              </button>
            </form>

            <div className="md:col-span-2 bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4">
              <h2 className="text-sm font-bold text-gray-900 border-b pb-2">Daftar Berita Terpublikasi</h2>
              {posts.length === 0 ? (
                <p className="text-xs text-gray-400 py-4 text-center">Belum ada artikel berita.</p>
              ) : (
                <div className="divide-y space-y-3 pt-2">
                  {posts.map((item) => (
                    <div key={item.id} className="pt-3 flex items-start justify-between gap-4">
                      <div>
                        <span className="text-[10px] text-gray-400">{new Date(item.created_at).toLocaleDateString("id-ID")}</span>
                        <h3 className="text-xs font-bold text-gray-800 mt-0.5">{item.title}</h3>
                        <p className="text-xs text-gray-500 line-clamp-2 mt-0.5">{item.content}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <button onClick={() => handleStartEditPost(item)} className="text-amber-600 text-xs font-bold hover:underline">Edit</button>
                        <button onClick={() => handleDelete("posts", item.id, fetchPosts)} className="text-red-600 text-xs font-bold hover:underline">Hapus</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB LAPORAN */}
        {activeTab === "reports" && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <form onSubmit={handleAddReport} className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4 h-fit">
              <h2 className="text-sm font-bold text-gray-900 border-b pb-2">Upload Dokumen Laporan (PDF)</h2>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Judul Laporan</label>
                <input type="text" required value={reportTitle} onChange={(e) => setReportTitle(e.target.value)} className="w-full border rounded-lg p-2 text-xs" placeholder="Contoh: Laporan Tahunan 2024" />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Tahun Publikasi</label>
                <input type="text" required value={reportYear} onChange={(e) => setReportYear(e.target.value)} className="w-full border rounded-lg p-2 text-xs" placeholder="2024" />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">File Dokumen PDF</label>
                <input type="file" required accept=".pdf" onChange={(e) => setReportFile(e.target.files?.[0] || null)} className="w-full text-xs text-gray-500" />
              </div>
              <button type="submit" disabled={loading} className="bg-[#1d4e89] text-white font-bold text-xs px-4 py-2 rounded-lg w-full hover:bg-[#153a66]">
                {loading ? "Mengunggah..." : "Upload Laporan"}
              </button>
            </form>

            <div className="md:col-span-2 bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4">
              <h2 className="text-sm font-bold text-gray-900 border-b pb-2">Daftar Laporan Publikasi</h2>
              {reports.length === 0 ? (
                <p className="text-xs text-gray-400 py-4 text-center">Belum ada berkas laporan.</p>
              ) : (
                <div className="divide-y space-y-3 pt-2">
                  {reports.map((item) => (
                    <div key={item.id} className="pt-3 flex items-center justify-between gap-4">
                      <div>
                        <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded">Tahun {item.year}</span>
                        <h3 className="text-xs font-bold text-gray-800 mt-1">{item.title}</h3>
                      </div>
                      <div className="flex items-center gap-3">
                        <a href={item.file_url} target="_blank" rel="noreferrer" className="text-blue-600 text-xs font-bold hover:underline">Unduh PDF</a>
                        <button onClick={() => handleDelete("reports", item.id, fetchReports)} className="text-red-600 text-xs font-bold hover:underline">Hapus</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB PESAN */}
        {activeTab === "messages" && (
          <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4">
            <h2 className="text-sm font-bold text-gray-900 border-b pb-2">Pesan Masuk Pengunjung Website</h2>
            {messages.length === 0 ? (
              <p className="text-xs text-gray-400 py-4 text-center">Belum ada pesan masuk.</p>
            ) : (
              <div className="divide-y space-y-4">
                {messages.map((msg) => (
                  <div key={msg.id} className="pt-4 flex justify-between items-start gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h3 className="text-xs font-bold text-gray-800">{msg.sender_name}</h3>
                        <span className="text-[10px] text-gray-400">({msg.email})</span>
                      </div>
                      <p className="text-xs font-bold text-[#1d4e89]">{msg.subject}</p>
                      <p className="text-xs text-gray-600 pt-1">{msg.message}</p>
                      <p className="text-[10px] text-gray-400">{new Date(msg.created_at).toLocaleString("id-ID")}</p>
                    </div>
                    <button onClick={() => handleDelete("contact_messages", msg.id, fetchMessages)} className="text-red-600 text-xs font-bold hover:underline">Hapus</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB PENGATURAN KONTAK */}
        {activeTab === "info" && (
          <form onSubmit={handleUpdateInfo} className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4 max-w-xl mx-auto">
            <h2 className="text-sm font-bold text-gray-900 border-b pb-2">Informasi Kontak & Alamat Lembaga</h2>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Alamat Kantor Yayasan</label>
              <textarea rows={3} value={info.address} onChange={(e) => setInfo({ ...info, address: e.target.value })} className="w-full border rounded-lg p-2 text-xs" />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Email Resmi</label>
              <input type="email" value={info.email} onChange={(e) => setInfo({ ...info, email: e.target.value })} className="w-full border rounded-lg p-2 text-xs" />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Nomor Telepon / WhatsApp</label>
              <input type="text" value={info.phone} onChange={(e) => setInfo({ ...info, phone: e.target.value })} className="w-full border rounded-lg p-2 text-xs" />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Jam Operasional</label>
              <input type="text" value={info.hours} onChange={(e) => setInfo({ ...info, hours: e.target.value })} className="w-full border rounded-lg p-2 text-xs" />
            </div>
            <button type="submit" disabled={loading} className="bg-[#1d4e89] text-white font-bold text-xs px-4 py-2 rounded-lg w-full hover:bg-[#153a66]">
              {loading ? "Menyimpan..." : "Simpan Informasi Kontak"}
            </button>
          </form>
        )}

        {/* TAB PENGATURAN DONASI */}
        {activeTab === "donation" && (
          <form onSubmit={handleUpdateDonation} className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4 max-w-xl mx-auto">
            <h2 className="text-sm font-bold text-gray-900 border-b pb-2">Rekening Donasi & Gambar QRIS</h2>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Nama Bank</label>
              <input type="text" value={donation.bank_name} onChange={(e) => setDonation({ ...donation, bank_name: e.target.value })} className="w-full border rounded-lg p-2 text-xs" placeholder="Bank Syariah Indonesia (BSI)" />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Nomor Rekening</label>
              <input type="text" value={donation.account_number} onChange={(e) => setDonation({ ...donation, account_number: e.target.value })} className="w-full border rounded-lg p-2 text-xs" placeholder="777-888-999" />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Atas Nama Rekening</label>
              <input type="text" value={donation.account_holder} onChange={(e) => setDonation({ ...donation, account_holder: e.target.value })} className="w-full border rounded-lg p-2 text-xs" placeholder="Yayasan Seramoe Timang" />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Gambar QRIS (Opsional)</label>
              <input type="file" accept="image/*" onChange={(e) => setQrisFile(e.target.files?.[0] || null)} className="w-full text-xs text-gray-500" />
            </div>
            {donation.qris_image_url && (
              <div className="mt-2">
                <p className="text-[10px] text-gray-400 mb-1">Gambar QRIS Saat Ini:</p>
                <img src={donation.qris_image_url} alt="QRIS" className="w-32 h-32 object-contain border rounded-lg" />
              </div>
            )}
            <button type="submit" disabled={loading} className="bg-[#1d4e89] text-white font-bold text-xs px-4 py-2 rounded-lg w-full hover:bg-[#153a66]">
              {loading ? "Menyimpan..." : "Simpan Pengaturan Donasi"}
            </button>
          </form>
        )}

      </div>
    </main>
  );
}