"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { autoTagPost } from "@/lib/autoTag";
import { optimizeImage } from "@/lib/optimizeImage";
import type { DonationInfo } from "@/types";

import HeroSlidesManager from "@/components/admin/HeroSlidesManager";
import ProgramsManager from "@/components/admin/ProgramsManager";
import GalleryManager from "@/components/admin/GalleryManager";
import PostsManager from "@/components/admin/PostsManager";
import ReportsManager from "@/components/admin/ReportsManager";
import StoriesManager from "@/components/admin/StoriesManager";
import DocumentationManager from "@/components/admin/DocumentationManager";
import PendekatanManager from "@/components/admin/PendekatanManager";
import MessagesManager from "@/components/admin/MessagesManager";
import InfoManager from "@/components/admin/InfoManager";
import DonationManager from "@/components/admin/DonationManager";
import TeamManager from "@/components/admin/TeamManager";
import InterventionManager from "@/components/admin/InterventionManager";
import PartnersManager from "@/components/admin/PartnersManager";
import StatsManager from "@/components/admin/StatsManager";
import CapaianManager from "@/components/admin/CapaianManager";
import AboutManager from "@/components/admin/AboutManager";
import WorkAreaHighlightsManager from "@/components/admin/WorkAreaHighlightsManager";
import MapLayersManager from "@/components/admin/MapLayersManager";
import LogoManager from "@/components/admin/LogoManager";
import ProgramManager from "@/components/admin/ProgramManager";
import InitiativesManager from "@/components/admin/InitiativesManager";
import TagManager from "@/components/admin/TagManager";
import { logout, validateSession, type AdminSession } from "@/lib/auth";
import { canDo } from "@/lib/rbac";
import { loadRbacContext, type RbacCtx } from "@/lib/rbacGuard";
import RbacManager from "@/components/admin/RbacManager";

interface Slide {
  id: number;
  title: string;
  image_url: string;
  credit?: string;
  subtitle?: string;
  description?: string;
  button_text?: string;
  button_link?: string;
  text_color?: string;
  text_size?: string;
  text_alignment?: string;
  is_active?: boolean;
  display_order?: number;
  updated_at?: string;
}
interface Program {
  id: number;
  title: string;
  category: string;
  description: string;
  image_url: string;
  credit?: string;
}
interface GalleryItem {
  id: number;
  title: string;
  category: string;
  category_id?: number | null;
  program_id?: number | null;
  program?: { id: number; title: string } | null;
  image_url: string;
  credit?: string;
}
interface GalleryCategory {
  id: number;
  name: string;
}
interface Post {
  id: number;
  title: string;
  content: string;
  image_url: string;
  created_at: string;
  credit?: string;
  category_id?: number;
  program_id?: number;
}
interface Report {
  id: number;
  title: string;
  year: string;
  file_url: string;
  created_at: string;
}
interface Message {
  id: number;
  sender_name: string;
  email: string;
  subject: string;
  message: string;
  created_at: string;
}
interface CompanyInfo {
  address: string;
  email: string;
  phone: string;
  hours: string;
  facebook?: string;
  instagram?: string;
  youtube?: string;
  linkedin?: string;
  twitter?: string;
  whatsapp?: string;
  map_lat?: number;
  map_lng?: number;
}
interface TeamMember {
  id: number;
  name: string;
  position: string;
  role_category: string;
  bio: string;
  image_url: string;
  display_order: number;
  is_visible?: boolean;
  credit?: string;
}
interface Partner {
  id: number;
  name: string;
  logo_url: string;
  is_visible?: boolean;
  credit?: string;
}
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

type TabKey =
  | "slides"
  | "programs"
  | "gallery"
  | "posts"
  | "reports"
  | "stories"
  | "documentation"
  | "pendekatan"
  | "messages"
  | "info"
  | "donation"
  | "team"
  | "struktur"
  | "profil"
  | "intervention"
  | "partners"
  | "statistik"
  | "capaian"
  | "about"
  | "work_area_highlights"
  | "map_layers"
  | "logo"
  | "programs_list"
  | "initiatives"
  | "tags"
  | "rbac";

interface MenuGroup {
  label: string;
  items: {
    key: TabKey;
    label: string;
    icon: string;
    count?: number;
  }[];
}

export default function AdminPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabKey>("about");
  const [loading, setLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // ===== Gerbang sesi (RBAC auth) =====
  const [session, setSessionState] = useState<AdminSession | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  useEffect(() => {
    let alive = true;
    validateSession().then((s) => {
      if (!alive) return;
      setSessionState(s);
      setAuthChecked(true);
    });
    return () => { alive = false; };
  }, []);
  const handleLogout = async () => {
    // Cabut token sesi di server lebih dulu (bila ada), lalu bersihkan sesi lokal.
    await logout();
    setSessionState(null);
    router.replace("/login");
  };

  // ===== Konteks RBAC: peran + izin utk filter menu & gerbang konten =====
  const [rbacCtx, setRbacCtx] = useState<RbacCtx | null>(null);
  useEffect(() => {
    let alive = true;
    loadRbacContext().then((ctx) => {
      if (alive) setRbacCtx(ctx);
    });
    return () => { alive = false; };
  }, [session?.role_id]);

  /** Boleh lihat modul? (Super Admin is_system selalu lolos — lihat canDo) */
  const canViewModule = (module: string): boolean => {
    if (!session || !rbacCtx) return false;
    return canDo(rbacCtx.roles, rbacCtx.permissions, session.role_id, module, "view");
  };

  // ===== State untuk Slides =====
  const [slides, setSlides] = useState<Slide[]>([]);
  const [slideTitle, setSlideTitle] = useState("");
  const [slideImage, setSlideImage] = useState<File | null>(null);
  const [slideCredit, setSlideCredit] = useState("");
  const [editingSlideId, setEditingSlideId] = useState<number | null>(null);
  const [slideSubtitle, setSlideSubtitle] = useState("");
  const [slideDescription, setSlideDescription] = useState("");
  const [slideButtonText, setSlideButtonText] = useState("Tentang Kami");
  const [slideButtonLink, setSlideButtonLink] = useState("/about");
  const [slideTextColor, setSlideTextColor] = useState("#ffffff");
  const [slideTextSize, setSlideTextSize] = useState("md");
  const [slideTextAlignment, setSlideTextAlignment] = useState("center");
  const [slideIsActive, setSlideIsActive] = useState(true);
  const [slideDisplayOrder, setSlideDisplayOrder] = useState(0);

  // ===== State untuk Programs =====
  const [programs, setPrograms] = useState<Program[]>([]);
  const [progTitle, setProgTitle] = useState("");
  const [progCategory, setProgCategory] = useState("");
  const [progDesc, setProgDesc] = useState("");
  const [progImage, setProgImage] = useState<File | null>(null);
  const [progCredit, setProgCredit] = useState("");
  const [editingProgramId, setEditingProgramId] = useState<number | null>(null);

  // ===== State untuk Gallery =====
  const [gallery, setGallery] = useState<GalleryItem[]>([]);
  const [galTitle, setGalTitle] = useState("");
  const [galCategory, setGalCategory] = useState("Kegiatan");
  const [galCategoryId, setGalCategoryId] = useState<number | null>(null);
  const [galProgramId, setGalProgramId] = useState<number | null>(null);
  const [galImage, setGalImage] = useState<File | null>(null);
  const [galImages, setGalImages] = useState<File[]>([]);
  const [galCredit, setGalCredit] = useState("");
  const [galleryCategories, setGalleryCategories] = useState<GalleryCategory[]>([]);
  const [editingGalleryId, setEditingGalleryId] = useState<number | null>(null);

  // ===== State untuk Posts =====
  const [posts, setPosts] = useState<Post[]>([]);
  const [editingPostId, setEditingPostId] = useState<number | null>(null);
  const [postTitle, setPostTitle] = useState("");
  const [postContent, setPostContent] = useState("");
  const [postImage, setPostImage] = useState<File | null>(null);
  const [currentPostImageUrl, setCurrentPostImageUrl] = useState("");
  const [postCredit, setPostCredit] = useState("");
  const [currentPostCredit, setCurrentPostCredit] = useState("");
  const [postCategoryId, setPostCategoryId] = useState<number | null>(null);
  const [postProgramId, setPostProgramId] = useState<number | null>(null);
  const [postTagIds, setPostTagIds] = useState<number[]>([]);

  // ===== State untuk Reports =====
  const [reports, setReports] = useState<Report[]>([]);
  const [reportTitle, setReportTitle] = useState("");
  const [reportYear, setReportYear] = useState("");
  const [reportCategory, setReportCategory] = useState("publikasi");
  const [reportFile, setReportFile] = useState<File | null>(null);

  // ===== State untuk Messages =====
  const [messages, setMessages] = useState<Message[]>([]);

  // ===== State untuk Info =====
  const [info, setInfo] = useState<CompanyInfo>({
    address: "",
    email: "",
    phone: "",
    hours: "",
    facebook: "",
    instagram: "",
    youtube: "",
    linkedin: "",
    twitter: "",
    whatsapp: "",
    map_lat: 0,
    map_lng: 0,
  });

  // ===== State untuk Donation =====
  const [donation, setDonation] = useState<DonationInfo>({
    bank_name: "",
    account_number: "",
    account_holder: "",
    qris_image_url: "",
  });
  const [qrisFile, setQrisFile] = useState<File | null>(null);

  // ===== State untuk Team =====
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [editingMemberId, setEditingMemberId] = useState<number | null>(null);
  const [memberName, setMemberName] = useState("");
  const [memberPos, setMemberPos] = useState("");
  const [memberCat, setMemberCat] = useState("Pengurus Harian");
  const [memberBio, setMemberBio] = useState("");
  const [memberOrder, setMemberOrder] = useState(0);
  const [memberImage, setMemberImage] = useState<File | null>(null);
  const [memberCredit, setMemberCredit] = useState("");
  const [currentMemberImageUrl, setCurrentMemberImageUrl] = useState("");

  // ===== State untuk Intervention =====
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

  // ===== State untuk Partners =====
  const [partners, setPartners] = useState<Partner[]>([]);
  const [editingPartnerId, setEditingPartnerId] = useState<number | null>(null);
  const [partnerName, setPartnerName] = useState("");
  const [partnerLogoUrl, setPartnerLogoUrl] = useState("");
  const [partnerLogoFile, setPartnerLogoFile] = useState<File | null>(null);
  const [partnerCredit, setPartnerCredit] = useState("");

  // ===== Menu Groups =====
  const menuGroups: MenuGroup[] = [
    {
      label: "1. Tentang Kami",
      items: [
        { key: "about", label: "Tentang Kami", icon: "ℹ️" },
        { key: "logo", label: "Logo & Branding", icon: "🎨" },
      ],
    },
    {
      label: "2. Program & Inisiatif",
      items: [
        { key: "programs_list", label: "Program", icon: "🎯", count: programs.length },
        { key: "initiatives", label: "Inisiatif", icon: "💡" },
        { key: "pendekatan", label: "Pendekatan Kami", icon: "🧭" },
        { key: "tags", label: "Tag", icon: "🏷️" },
      ],
    },
    {
      label: "3. Dampak & Publikasi",
      items: [
        { key: "work_area_highlights", label: "Highlight Wilayah Kerja", icon: "📍" },
        { key: "intervention", label: "Wilayah Intervensi", icon: "🗺️", count: areas.length },
        { key: "map_layers", label: "Layer & Batas Peta", icon: "🗺️" },
        { key: "reports", label: "Laporan & Publikasi", icon: "📄", count: reports.length },
        { key: "stories", label: "Cerita Masyarakat", icon: "💬" },
        { key: "documentation", label: "Dokumentasi", icon: "📷" },
        { key: "capaian", label: "Capaian", icon: "🏆" },
        { key: "statistik", label: "Statistik", icon: "📊" },
      ],
    },
    {
      label: "4. Berita & Galeri",
      items: [
        { key: "posts", label: "Berita", icon: "📰", count: posts.length },
        { key: "gallery", label: "Galeri", icon: "🖼️", count: gallery.length },
        { key: "slides", label: "Hero Slideshow", icon: "🖼️", count: slides.length },
      ],
    },
    {
      label: "5. Organisasi & Mitra",
      items: [
        { key: "profil", label: "Profil Tim / Anggota", icon: "👥", count: team.length },
        { key: "partners", label: "Mitra / Partners", icon: "🤝", count: partners.length },
      ],
    },
    {
      label: "6. Pengaturan Umum",
      items: [
        { key: "info", label: "Pengaturan Kontak", icon: "📞" },
        { key: "donation", label: "Pengaturan Donasi & QRIS", icon: "💰" },
        { key: "messages", label: "Pesan Masuk", icon: "✉️", count: messages.length },
        { key: "rbac", label: "Pengguna & Hak Akses", icon: "🔐" },
      ],
    },
  ];

  // ===== Filter menu per peran (RBAC): hanya modul dengan izin "view" =====
  const visibleMenuGroups: MenuGroup[] = menuGroups
    .map((group) => ({ label: group.label, items: group.items.filter((i) => canViewModule(i.key)) }))
    .filter((group) => group.items.length > 0);

  // Jika tab aktif tidak diizinkan, pindah otomatis ke tab pertama yang diizinkan.
  useEffect(() => {
    if (!rbacCtx || !session) return;
    const allowed = menuGroups.flatMap((g) => g.items).filter((i) => canViewModule(i.key));
    if (allowed.length > 0 && !allowed.some((i) => i.key === activeTab)) {
      setActiveTab(allowed[0].key);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rbacCtx, session, activeTab]);

  // ===== FETCH FUNCTIONS =====
  const fetchSlides = async () => {
    const { data, error } = await supabase
      .from("hero_slides")
      .select("*")
      .order("display_order", { ascending: true })
      .order("id", { ascending: true });
    if (error) {
      console.error("Gagal mengambil slides untuk admin:", {
        message: error.message,
        details: error.details,
        hint: error.hint,
        code: error.code,
      });
      setSlides([]);
      return;
    }
    if (data) setSlides(data);
  };
  const fetchPrograms = async () => {
    const { data } = await supabase.from("programs").select("*").order("id", { ascending: false });
    if (data) setPrograms(data);
  };
  const fetchGallery = async () => {
    let { data, error } = await supabase
      .from("gallery")
      .select("*")
      .order("id", { ascending: false });

    if (error && /category_id|program_id|schema cache/i.test(error.message)) {
      const fallback = await supabase
        .from("gallery")
        .select("id, title, image_url, category, credit")
        .order("id", { ascending: false });
      data = fallback.data;
      error = fallback.error;
    }

    if (error) {
      console.error("Gagal mengambil galeri untuk admin:", error);
      setGallery([]);
      return;
    }

    const programIds = (data || [])
      .map((item) => item.program_id)
      .filter((id): id is number => id !== null && id !== undefined);
    let programMap = new Map<number, { id: number; title: string }>();

    if (programIds.length > 0) {
      const { data: programData, error: programError } = await supabase
        .from("programs")
        .select("id, title")
        .in("id", [...new Set(programIds)]);

      if (programError) {
        console.warn("Nama program galeri tidak dapat dimuat:", programError);
      } else {
        programMap = new Map((programData || []).map((program) => [program.id, program]));
      }
    }

    setGallery(
      (data || []).map((item) => ({
        ...item,
        program: item.program_id ? programMap.get(item.program_id) || null : null,
      }))
    );
  };
  const fetchGalleryCategories = async () => {
    const { data, error } = await supabase.from("gallery_categories").select("*").order("name", { ascending: true });
    if (error) {
      console.warn("Kategori galeri belum tersedia. Jalankan supabase/gallery_program_categories.sql:", error.message);
      setGalleryCategories([]);
      return;
    }
    if (data) setGalleryCategories(data);
  };
  const fetchPosts = async () => {
    const { data } = await supabase.from("posts").select("*").order("created_at", { ascending: false });
    if (data) setPosts(data);
  };
  const fetchReports = async () => {
    const { data } = await supabase.from("reports").select("*").order("created_at", { ascending: false });
    if (data) setReports(data);
  };
  const fetchMessages = async () => {
    const { data } = await supabase.from("contact_messages").select("*").order("created_at", { ascending: false });
    if (data) setMessages(data);
  };
  const fetchInfo = async () => {
    const { data } = await supabase.from("company_info").select("*").eq("id", 1).single();
    if (data) setInfo(data);
  };
  const fetchDonationInfo = async () => {
    const { data } = await supabase.from("donation_info").select("*").eq("id", 1).single();
    if (data) setDonation(data);
  };
  const fetchTeam = async () => {
    const { data } = await supabase.from("team_members").select("*").order("display_order", { ascending: true });
    if (data) setTeam(data);
  };
  const fetchInterventions = async () => {
    const { data } = await supabase.from("intervention_areas").select("*").order("id", { ascending: false });
    if (data) setAreas(data);
  };
  const fetchPartners = async () => {
    const { data } = await supabase.from("partners").select("*").order("id", { ascending: true });
    if (data) setPartners(data);
  };

  const fetchAll = () => {
    fetchSlides();
    fetchPrograms();
    fetchGallery();
    fetchGalleryCategories();
    fetchPosts();
    fetchReports();
    fetchMessages();
    fetchInfo();
    fetchDonationInfo();
    fetchTeam();
    fetchInterventions();
    fetchPartners();
  };

  useEffect(() => {
    fetchAll();
    const channel = supabase
      .channel("admin_all_changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "hero_slides" }, fetchSlides)
      .on("postgres_changes", { event: "*", schema: "public", table: "programs" }, fetchPrograms)
      .on("postgres_changes", { event: "*", schema: "public", table: "gallery" }, fetchGallery)
      .on("postgres_changes", { event: "*", schema: "public", table: "gallery_categories" }, fetchGalleryCategories)
      .on("postgres_changes", { event: "*", schema: "public", table: "posts" }, fetchPosts)
      .on("postgres_changes", { event: "*", schema: "public", table: "reports" }, fetchReports)
      .on("postgres_changes", { event: "*", schema: "public", table: "contact_messages" }, fetchMessages)
      .on("postgres_changes", { event: "*", schema: "public", table: "company_info" }, fetchInfo)
      .on("postgres_changes", { event: "*", schema: "public", table: "donation_info" }, fetchDonationInfo)
      .on("postgres_changes", { event: "*", schema: "public", table: "team_members" }, fetchTeam)
      .on("postgres_changes", { event: "*", schema: "public", table: "intervention_areas" }, fetchInterventions)
      .on("postgres_changes", { event: "*", schema: "public", table: "partners" }, fetchPartners)
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  // ===== UPLOAD MEDIA =====
  // Kompresi/resize di klien dulu (foto lapangan bisa 500 KB–beberapa MB);
  // optimize=false dipakai untuk berkas yang tidak boleh kehilangan ketajaman.
  const uploadMedia = async (file: File, optimize: boolean = true) => {
    const uploadFile = optimize ? await optimizeImage(file) : file;
    const fileName = `${Date.now()}_${uploadFile.name.replace(/\s+/g, "_")}`;
    const { error } = await supabase.storage.from("media").upload(fileName, uploadFile);
    if (error) throw error;
    const { data } = supabase.storage.from("media").getPublicUrl(fileName);
    return data.publicUrl;
  };

  // ===== HANDLER DELETE =====
  const handleDelete = async (table: string, id: number, callback: () => void) => {
    const { error } = await supabase.from(table).delete().eq("id", id);
    if (error) {
      console.error(`Gagal menghapus data ${table}:`, error);
      alert("Gagal menghapus: " + error.message);
      return;
    }
    callback();
  };

  // ===== HANDLER SLIDES =====
  const handleAddSlide = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!slideImage) return alert("Pilih foto!");
    setLoading(true);
    try {
      const image_url = await uploadMedia(slideImage);
      const { error } = await supabase.from("hero_slides").insert([
        {
          title: slideTitle,
          image_url,
          credit: slideCredit || null,
          subtitle: slideSubtitle || null,
          description: slideDescription || null,
          button_text: slideButtonText || "Tentang Kami",
          button_link: slideButtonLink || "/about",
          text_color: slideTextColor || "#ffffff",
          text_size: slideTextSize || "md",
          text_alignment: slideTextAlignment || "center",
          is_active: slideIsActive,
          display_order: slideDisplayOrder || 0,
          updated_at: new Date().toISOString(),
        },
      ]);
      if (error) throw error;
      handleCancelSlideEdit();
      await fetchSlides();
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateSlide = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingSlideId === null) return;
    setLoading(true);
    try {
      const currentSlide = slides.find((s) => s.id === editingSlideId);
      let image_url = currentSlide?.image_url || "";
      if (slideImage) {
        image_url = await uploadMedia(slideImage);
      }
      const { error } = await supabase
        .from("hero_slides")
        .update({
          title: slideTitle,
          image_url,
          credit: slideCredit || null,
          subtitle: slideSubtitle || null,
          description: slideDescription || null,
          button_text: slideButtonText || "Tentang Kami",
          button_link: slideButtonLink || "/about",
          text_color: slideTextColor || "#ffffff",
          text_size: slideTextSize || "md",
          text_alignment: slideTextAlignment || "center",
          is_active: slideIsActive,
          display_order: slideDisplayOrder || 0,
          updated_at: new Date().toISOString(),
        })
        .eq("id", editingSlideId);
      if (error) throw error;
      alert("Slide berhasil diperbarui!");
      handleCancelSlideEdit();
      await fetchSlides();
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCancelSlideEdit = () => {
    setEditingSlideId(null);
    setSlideTitle("");
    setSlideSubtitle("");
    setSlideDescription("");
    setSlideButtonText("Tentang Kami");
    setSlideButtonLink("/about");
    setSlideTextColor("#ffffff");
    setSlideTextSize("md");
    setSlideTextAlignment("center");
    setSlideIsActive(true);
    setSlideDisplayOrder(0);
    setSlideCredit("");
    setSlideImage(null);
  };

  // ===== HANDLER PROGRAMS =====
  const getErrorMessage = (error: unknown, fallback: string) => {
    if (error instanceof Error) return error.message;
    if (typeof error === "object" && error !== null) {
      const details = error as { message?: string; details?: string; hint?: string; code?: string };
      return [details.message, details.details, details.hint, details.code ? `Kode: ${details.code}` : ""]
        .filter(Boolean)
        .join(" | ") || fallback;
    }
    return typeof error === "string" ? error : fallback;
  };

  const validateProgramCategory = (category: string) => {
    if (!programs.some((program) => program.title === category)) {
      alert("Program utama tidak ditemukan. Silakan pilih program dari daftar Program.");
      return false;
    }
    return true;
  };

  const handleAddProgram = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = progTitle.trim();
    const category = progCategory.trim();
    const description = progDesc.trim();

    if (!title || !category || !description) {
      alert("Judul, kategori, dan deskripsi wajib diisi.");
      return;
    }
    if (!validateProgramCategory(category)) return;

    setLoading(true);
    try {
      let image_url = "";
      if (progImage) {
        image_url = await uploadMedia(progImage);
      }

      const { error } = await supabase.from("programs").insert([
        {
          title,
          category,
          description,
          image_url,
          credit: progCredit.trim() || null,
        },
      ]);
      if (error) throw error;

      setProgTitle("");
      setProgCategory("");
      setProgDesc("");
      setProgCredit("");
      setProgImage(null);
      await fetchPrograms();
      alert("Program berhasil ditambahkan!");
    } catch (err: unknown) {
      const message = getErrorMessage(err, "Terjadi kesalahan saat menyimpan program.");
      console.error("Gagal menyimpan program:", err);
      alert("Error: " + message);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateProgram = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingProgramId === null) return;

    const title = progTitle.trim();
    const category = progCategory.trim();
    const description = progDesc.trim();
    if (!title || !category || !description) {
      alert("Judul, kategori, dan deskripsi wajib diisi.");
      return;
    }
    if (!validateProgramCategory(category)) return;

    setLoading(true);
    try {
      const currentProgram = programs.find((p) => p.id === editingProgramId);
      let image_url = currentProgram?.image_url || "";
      if (progImage) {
        image_url = await uploadMedia(progImage);
      }

      const { error } = await supabase
        .from("programs")
        .update({
          title,
          category,
          description,
          image_url,
          credit: progCredit.trim() || null,
        })
        .eq("id", editingProgramId);
      if (error) throw error;

      setEditingProgramId(null);
      setProgTitle("");
      setProgCategory("");
      setProgDesc("");
      setProgCredit("");
      setProgImage(null);
      await fetchPrograms();
      alert("Program berhasil diperbarui!");
    } catch (err: unknown) {
      const message = getErrorMessage(err, "Terjadi kesalahan saat memperbarui program.");
      console.error("Gagal memperbarui program:", err);
      alert("Error: " + message);
    } finally {
      setLoading(false);
    }
  };

  const handleStartEditProgram = (program: Program) => {
    setEditingProgramId(program.id);
    setProgTitle(program.title);
    setProgCategory(program.category || "");
    setProgDesc(program.description || "");
    setProgCredit(program.credit || "");
    setProgImage(null);
  };

  const handleCancelEditProgram = () => {
    setEditingProgramId(null);
    setProgTitle("");
    setProgCategory("");
    setProgDesc("");
    setProgCredit("");
    setProgImage(null);
  };

  // ===== HANDLER GALLERY =====
  const handleAddGallery = async (e: React.FormEvent) => {
    e.preventDefault();
    const files = galImages.length ? galImages : galImage ? [galImage] : [];
    if (!files.length) return alert("Pilih foto atau folder!");
    setLoading(true);
    try {
      const rows = await Promise.all(files.map(async (file) => ({
        title: galTitle.trim() || file.name.replace(/\.[^/.]+$/, ""),
        category: galCategory,
        category_id: galCategoryId,
        program_id: galProgramId,
        image_url: await uploadMedia(file),
        credit: galCredit.trim() || null,
      })));
      let { error } = await supabase.from("gallery").insert(rows);
      if (error && /category_id|program_id|schema cache/i.test(error.message)) {
        const legacyRows = rows.map(({ category_id: _categoryId, program_id: _programId, ...row }) => row);
        const retry = await supabase.from("gallery").insert(legacyRows);
        error = retry.error;
      }
      if (error) throw error;
      setGalTitle(""); setGalImage(null); setGalImages([]); setGalCredit("");
      await fetchGallery();
      alert(`${files.length} foto galeri berhasil ditambahkan!`);
    } catch (err: any) { alert("Error: " + err.message); }
    finally { setLoading(false); }
  };

  const handleStartEditGallery = (item: GalleryItem) => {
    setEditingGalleryId(item.id);
    setGalTitle(item.title);
    setGalCategory(item.category || "Kegiatan");
    setGalCategoryId(item.category_id || null);
    setGalProgramId(item.program_id || null);
    setGalCredit(item.credit || "");
    setGalImage(null);
    setGalImages([]);
  };

  const handleCancelEditGallery = () => {
    setEditingGalleryId(null);
    setGalTitle("");
    setGalCategory("Kegiatan");
    setGalCategoryId(null);
    setGalProgramId(null);
    setGalImage(null);
    setGalImages([]);
    setGalCredit("");
  };

  const handleUpdateGallery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingGalleryId === null) return;
    setLoading(true);

    try {
      const currentItem = gallery.find((item) => item.id === editingGalleryId);
      let image_url = currentItem?.image_url || "";
      if (galImage) {
        image_url = await uploadMedia(galImage);
      }

      let { data: updatedGallery, error } = await supabase
        .from("gallery")
        .update({
          title: galTitle.trim(),
          category: galCategory,
          category_id: galCategoryId,
          program_id: galProgramId,
          image_url,
          credit: galCredit.trim() || null,
        })
        .eq("id", editingGalleryId)
        .select("id")
        .single();

      if (error && /category_id|program_id|schema cache/i.test(error.message)) {
        const retry = await supabase
          .from("gallery")
          .update({ title: galTitle.trim(), category: galCategory, image_url, credit: galCredit.trim() || null })
          .eq("id", editingGalleryId)
          .select("id")
          .single();
        updatedGallery = retry.data;
        error = retry.error;
      }

      if (error) throw error;
      if (!updatedGallery) throw new Error("Foto galeri tidak ditemukan atau tidak dapat diperbarui.");

      handleCancelEditGallery();
      await fetchGallery();
      alert("Foto galeri berhasil diperbarui!");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Terjadi kesalahan";
      alert("Error: " + message);
    } finally {
      setLoading(false);
    }
  };

  // ===== HANDLER POSTS (DIPERBAIKI DENGAN AUTO-TAG) =====
  const handleStartEditPost = (post: Post) => {
    setEditingPostId(post.id);
    setPostTitle(post.title);
    setPostContent(post.content);
    setCurrentPostImageUrl(post.image_url || "");
    setCurrentPostCredit(post.credit || "");
    setPostCategoryId(post.category_id || null);
    setPostProgramId(post.program_id || null);
    setPostImage(null);
    setPostCredit(post.credit || "");
  };

  const handleCancelEditPost = () => {
    setEditingPostId(null);
    setPostTitle("");
    setPostContent("");
    setCurrentPostImageUrl("");
    setCurrentPostCredit("");
    setPostCategoryId(null);
    setPostProgramId(null);
    setPostTagIds([]);
    setPostImage(null);
    setPostCredit("");
  };

  const handleSavePost = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      let image_url = currentPostImageUrl;
      if (postImage) {
        image_url = await uploadMedia(postImage);
      }
      const postData = {
        title: postTitle,
        content: postContent,
        image_url: image_url || null,
        credit: postCredit || null,
        category_id: postCategoryId !== null && postCategoryId !== undefined ? postCategoryId : null,
        program_id: postProgramId !== null && postProgramId !== undefined ? postProgramId : null,
      };

      let savedPostId: number;
      if (editingPostId) {
        const { data, error } = await supabase
          .from("posts")
          .update(postData)
          .eq("id", editingPostId)
          .select();
        if (error) throw error;
        savedPostId = editingPostId;
        alert("Berita Berhasil Diperbarui!");
        // Auto-tag dengan algoritma baru
        await autoTagPost(savedPostId, postTitle, postContent);
      } else {
        const { data, error } = await supabase
          .from("posts")
          .insert([postData])
          .select();
        if (error) throw error;
        savedPostId = data?.[0]?.id || 0;
        alert("Berita Berhasil Diterbitkan!");
        // Auto-tag dengan algoritma baru
        await autoTagPost(savedPostId, postTitle, postContent);
      }

      if (postImage) {
        setCurrentPostImageUrl(image_url);
      }
      handleCancelEditPost();
      fetchPosts();
    } catch (err: any) {
      console.error("Error saving post:", err);
      alert("Error: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  // ===== HANDLER AUTO-TAG SEMUA BERITA =====
  const handleAutoTagAllPosts = async () => {
    if (!confirm("Proses ini akan menambahkan tag otomatis ke SEMUA berita yang sudah dipublikasikan. Lanjutkan?")) return;
    setLoading(true);
    try {
      const { data: allPosts, error } = await supabase
        .from("posts")
        .select("id, title, content");
      if (error) throw error;
      if (!allPosts || allPosts.length === 0) {
        alert("Tidak ada berita yang ditemukan.");
        setLoading(false);
        return;
      }
      let processed = 0;
      for (const post of allPosts) {
        await autoTagPost(post.id, post.title, post.content);
        processed++;
      }
      alert(`Berhasil memproses auto-tag untuk ${processed} berita.`);
      fetchPosts();
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  // ===== HANDLER REPORTS =====
  const handleAddReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportFile) return alert("Pilih PDF!");
    setLoading(true);
    try {
      const fileName = `${Date.now()}_${reportFile.name.replace(/\s+/g, "_")}`;
      await supabase.storage.from("reports").upload(fileName, reportFile);
      const { data } = supabase.storage.from("reports").getPublicUrl(fileName);
      await supabase.from("reports").insert([
        {
          title: reportTitle,
          year: reportYear,
          category: reportCategory,
          file_url: data.publicUrl,
        },
      ]);
      setReportTitle("");
      setReportYear("");
      setReportFile(null);
      fetchReports();
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  // ===== HANDLER INFO =====
  const handleUpdateInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    await supabase
      .from("company_info")
      .upsert({
        id: 1,
        ...info,
        updated_at: new Date().toISOString(),
      });
    setLoading(false);
    alert("Kontak Berhasil Diperbarui!");
    fetchInfo();
  };

  // ===== HANDLER DONATION =====
  const handleUpdateDonation = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      let qrisUrl = donation.qris_image_url;
      if (qrisFile) {
        // QRIS tanpa kompresi: re-encoding bisa membuat sulit dipindai.
        qrisUrl = await uploadMedia(qrisFile, false);
      }
      await supabase
        .from("donation_info")
        .upsert({
          id: 1,
          ...donation,
          qris_image_url: qrisUrl,
          updated_at: new Date().toISOString(),
        });
      alert("Informasi Donasi Diperbarui!");
      fetchDonationInfo();
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  // ===== HANDLER TEAM =====
  const handleAddTeamMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      let image_url = "";
      if (memberImage) {
        image_url = await uploadMedia(memberImage);
      }
      await supabase.from("team_members").insert([
        {
          name: memberName,
          position: memberPos,
          role_category: memberCat,
          bio: memberBio,
          display_order: memberOrder,
          image_url,
          credit: memberCredit || null,
        },
      ]);
      alert("Anggota Tim Berhasil Ditambahkan!");
      setMemberName("");
      setMemberPos("");
      setMemberBio("");
      setMemberOrder(0);
      setMemberImage(null);
      setMemberCredit("");
      fetchTeam();
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleStartEditTeamMember = (member: TeamMember) => {
    setEditingMemberId(member.id);
    setMemberName(member.name);
    setMemberPos(member.position);
    setMemberCat(member.role_category);
    setMemberBio(member.bio);
    setMemberOrder(member.display_order);
    setCurrentMemberImageUrl(member.image_url);
    setMemberCredit(member.credit || "");
    setMemberImage(null);
  };

  const handleCancelEditTeamMember = () => {
    setEditingMemberId(null);
    setMemberName("");
    setMemberPos("");
    setMemberCat("Pengurus Harian");
    setMemberBio("");
    setMemberOrder(0);
    setCurrentMemberImageUrl("");
    setMemberCredit("");
    setMemberImage(null);
  };

  const handleUpdateTeamMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingMemberId === null) return;
    setLoading(true);
    try {
      const currentMember = team.find((m) => m.id === editingMemberId);
      let image_url = currentMember?.image_url || "";
      if (memberImage) {
        image_url = await uploadMedia(memberImage);
      }

      const { error } = await supabase
        .from("team_members")
        .update({
          name: memberName,
          position: memberPos,
          role_category: memberCat,
          bio: memberBio,
          display_order: memberOrder,
          image_url,
          credit: memberCredit || null,
        })
        .eq("id", editingMemberId);

      if (error) throw error;

      handleCancelEditTeamMember();
      await fetchTeam();
      alert("Anggota Tim Berhasil Diperbarui!");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Terjadi kesalahan";
      alert("Error: " + message);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleTeamVisibility = async (member: TeamMember) => {
    const { error } = await supabase
      .from("team_members")
      .update({ is_visible: member.is_visible === false })
      .eq("id", member.id);
    if (error) {
      console.error("Gagal mengubah visibilitas anggota:", error);
      alert("Gagal mengubah status tampil: " + error.message);
      return;
    }
    await fetchTeam();
  };

  // ===== HANDLER INTERVENTION =====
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
    e.preventDefault();
    setLoading(true);
    const payload = {
      kabupaten,
      kecamatan,
      desa,
      latitude: parseFloat(lat),
      longitude: parseFloat(lng),
      program_type: progType,
      beneficiaries_count: Number(beneficiaries),
      status: areaStatus,
    };
    try {
      if (editingAreaId) {
        await supabase.from("intervention_areas").update(payload).eq("id", editingAreaId);
        alert("Wilayah Intervensi Berhasil Diperbarui!");
      } else {
        await supabase.from("intervention_areas").insert([payload]);
        alert("Wilayah Intervensi Berhasil Ditambahkan!");
      }
      handleCancelEditArea();
      fetchInterventions();
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  // ===== HANDLER PARTNERS =====
  const handleStartEditPartner = (partner: Partner) => {
    setEditingPartnerId(partner.id);
    setPartnerName(partner.name);
    setPartnerLogoUrl(partner.logo_url);
    setPartnerCredit(partner.credit || "");
    setPartnerLogoFile(null);
  };
  const handleCancelEditPartner = () => {
    setEditingPartnerId(null);
    setPartnerName("");
    setPartnerLogoUrl("");
    setPartnerCredit("");
    setPartnerLogoFile(null);
  };
  const handleSavePartner = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      let logo_url = partnerLogoUrl;
      if (partnerLogoFile) {
        logo_url = await uploadMedia(partnerLogoFile);
      }
      const payload = {
        name: partnerName,
        logo_url,
        credit: partnerCredit || null,
      };
      if (editingPartnerId) {
        await supabase.from("partners").update(payload).eq("id", editingPartnerId);
        alert("Partner Berhasil Diperbarui!");
      } else {
        await supabase.from("partners").insert([payload]);
        alert("Partner Berhasil Ditambahkan!");
      }
      handleCancelEditPartner();
      fetchPartners();
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleTogglePartnerVisibility = async (partner: Partner) => {
    const { error } = await supabase
      .from("partners")
      .update({ is_visible: partner.is_visible === false })
      .eq("id", partner.id);
    if (error) {
      console.error("Gagal mengubah visibilitas partner:", error);
      alert("Gagal mengubah status tampil: " + error.message);
      return;
    }
    await fetchPartners();
  };

  // ===== RENDER CONTENT =====
  const renderContent = () => {
    switch (activeTab) {
      case "slides":
        return (
          <HeroSlidesManager
            slides={slides}
            slideTitle={slideTitle}
            setSlideTitle={setSlideTitle}
            slideImage={slideImage}
            setSlideImage={setSlideImage}
            slideCredit={slideCredit}
            setSlideCredit={setSlideCredit}
            slideSubtitle={slideSubtitle}
            setSlideSubtitle={setSlideSubtitle}
            slideDescription={slideDescription}
            setSlideDescription={setSlideDescription}
            slideButtonText={slideButtonText}
            setSlideButtonText={setSlideButtonText}
            slideButtonLink={slideButtonLink}
            setSlideButtonLink={setSlideButtonLink}
            slideTextColor={slideTextColor}
            setSlideTextColor={setSlideTextColor}
            slideTextSize={slideTextSize}
            setSlideTextSize={setSlideTextSize}
            slideTextAlignment={slideTextAlignment}
            setSlideTextAlignment={setSlideTextAlignment}
            slideIsActive={slideIsActive}
            setSlideIsActive={setSlideIsActive}
            slideDisplayOrder={slideDisplayOrder}
            setSlideDisplayOrder={setSlideDisplayOrder}
            loading={loading}
            handleAddSlide={handleAddSlide}
            handleDelete={handleDelete}
            fetchSlides={fetchSlides}
            editingSlideId={editingSlideId}
            setEditingSlideId={setEditingSlideId}
            handleUpdateSlide={handleUpdateSlide}
          />
        );
      case "programs":
        return (
          <ProgramsManager
            programs={programs}
            progTitle={progTitle}
            setProgTitle={setProgTitle}
            progCategory={progCategory}
            setProgCategory={setProgCategory}
            progDesc={progDesc}
            setProgDesc={setProgDesc}
            progImage={progImage}
            setProgImage={setProgImage}
            progCredit={progCredit}
            setProgCredit={setProgCredit}
            loading={loading}
            handleAddProgram={handleAddProgram}
            handleUpdateProgram={handleUpdateProgram}
            handleStartEditProgram={handleStartEditProgram}
            handleCancelEditProgram={handleCancelEditProgram}
            handleDelete={handleDelete}
            fetchPrograms={fetchPrograms}
            editingProgramId={editingProgramId}
            programCategories={programs.map((program) => program.title)}
          />
        );
      case "gallery":
        return (
          <GalleryManager
            gallery={gallery}
            galTitle={galTitle}
            setGalTitle={setGalTitle}
            galCategory={galCategory}
            setGalCategory={setGalCategory}
            galCategoryId={galCategoryId}
            setGalCategoryId={setGalCategoryId}
            galProgramId={galProgramId}
            setGalProgramId={setGalProgramId}
            galImages={galImages}
            setGalImages={setGalImages}
            programs={programs}
            galleryCategories={galleryCategories}
            setGalleryCategories={setGalleryCategories}
            galImage={galImage}
            setGalImage={setGalImage}
            galCredit={galCredit}
            setGalCredit={setGalCredit}
            loading={loading}
            handleAddGallery={handleAddGallery}
            handleUpdateGallery={handleUpdateGallery}
            handleStartEditGallery={handleStartEditGallery}
            handleCancelEditGallery={handleCancelEditGallery}
            handleDelete={handleDelete}
            fetchGallery={fetchGallery}
            editingGalleryId={editingGalleryId}
          />
        );
      case "posts":
        return (
          <PostsManager
            posts={posts}
            editingPostId={editingPostId}
            postTitle={postTitle}
            setPostTitle={setPostTitle}
            postContent={postContent}
            setPostContent={setPostContent}
            postImage={postImage}
            setPostImage={setPostImage}
            currentPostImageUrl={currentPostImageUrl}
            postCredit={postCredit}
            setPostCredit={setPostCredit}
            currentPostCredit={currentPostCredit}
            postCategoryId={postCategoryId}
            setPostCategoryId={setPostCategoryId}
            postProgramId={postProgramId}
            setPostProgramId={setPostProgramId}
            postTagIds={postTagIds}
            setPostTagIds={setPostTagIds}
            loading={loading}
            handleStartEditPost={handleStartEditPost}
            handleCancelEditPost={handleCancelEditPost}
            handleSavePost={handleSavePost}
            handleDelete={handleDelete}
            fetchPosts={fetchPosts}
            onAutoTagAllPosts={handleAutoTagAllPosts}
          />
        );
      case "reports":
        return (
          <ReportsManager
            reports={reports}
            reportTitle={reportTitle}
            setReportTitle={setReportTitle}
            reportYear={reportYear}
            setReportYear={setReportYear}
            reportCategory={reportCategory}
            setReportCategory={setReportCategory}
            reportFile={reportFile}
            setReportFile={setReportFile}
            loading={loading}
            handleAddReport={handleAddReport}
            handleDelete={handleDelete}
            fetchReports={fetchReports}
          />
        );
      case "stories":
        return <StoriesManager />;
      case "documentation":
        return <DocumentationManager />;
      case "pendekatan":
        return <PendekatanManager />;
      case "messages":
        return (
          <MessagesManager messages={messages} handleDelete={handleDelete} fetchMessages={fetchMessages} />
        );
      case "info":
        return (
          <InfoManager
            info={info}
            setInfo={setInfo}
            loading={loading}
            handleUpdateInfo={handleUpdateInfo}
          />
        );
      case "donation":
        return (
          <DonationManager
            donation={donation}
            setDonation={setDonation}
            qrisFile={qrisFile}
            setQrisFile={setQrisFile}
            loading={loading}
            handleUpdateDonation={handleUpdateDonation}
          />
        );
      case "profil":
        return (
          <TeamManager
            team={team}
            memberName={memberName}
            setMemberName={setMemberName}
            memberPos={memberPos}
            setMemberPos={setMemberPos}
            memberCat={memberCat}
            setMemberCat={setMemberCat}
            memberBio={memberBio}
            setMemberBio={setMemberBio}
            memberOrder={memberOrder}
            setMemberOrder={setMemberOrder}
            memberImage={memberImage}
            setMemberImage={setMemberImage}
            memberCredit={memberCredit}
            setMemberCredit={setMemberCredit}
            loading={loading}
            handleAddTeamMember={handleAddTeamMember}
            handleUpdateTeamMember={handleUpdateTeamMember}
            handleStartEditTeamMember={handleStartEditTeamMember}
            handleCancelEditTeamMember={handleCancelEditTeamMember}
            editingMemberId={editingMemberId}
            currentMemberImageUrl={currentMemberImageUrl}
            handleDelete={handleDelete}
            fetchTeam={fetchTeam}
            handleToggleVisibility={handleToggleTeamVisibility}
          />
        );
      case "intervention":
        return (
          <InterventionManager
            areas={areas}
            editingAreaId={editingAreaId}
            kabupaten={kabupaten}
            setKabupaten={setKabupaten}
            kecamatan={kecamatan}
            setKecamatan={setKecamatan}
            desa={desa}
            setDesa={setDesa}
            lat={lat}
            setLat={setLat}
            lng={lng}
            setLng={setLng}
            progType={progType}
            setProgType={setProgType}
            beneficiaries={beneficiaries}
            setBeneficiaries={setBeneficiaries}
            areaStatus={areaStatus}
            setAreaStatus={setAreaStatus}
            loading={loading}
            handleStartEditArea={handleStartEditArea}
            handleCancelEditArea={handleCancelEditArea}
            handleSaveIntervention={handleSaveIntervention}
            handleDelete={handleDelete}
            fetchInterventions={fetchInterventions}
          />
        );
      case "partners":
        return (
          <PartnersManager
            partners={partners}
            editingPartnerId={editingPartnerId}
            partnerName={partnerName}
            setPartnerName={setPartnerName}
            partnerLogoUrl={partnerLogoUrl}
            setPartnerLogoUrl={setPartnerLogoUrl}
            partnerLogoFile={partnerLogoFile}
            setPartnerLogoFile={setPartnerLogoFile}
            partnerCredit={partnerCredit}
            setPartnerCredit={setPartnerCredit}
            loading={loading}
            handleStartEditPartner={handleStartEditPartner}
            handleCancelEditPartner={handleCancelEditPartner}
            handleSavePartner={handleSavePartner}
            handleDelete={handleDelete}
            fetchPartners={fetchPartners}
            handleToggleVisibility={handleTogglePartnerVisibility}
          />
        );
      case "statistik":
        return <StatsManager />;
      case "capaian":
        return <CapaianManager />;
      case "about":
        return <AboutManager />;
      case "work_area_highlights":
        return <WorkAreaHighlightsManager />;
      case "map_layers":
        return <MapLayersManager />;
      case "logo":
        return <LogoManager />;
      case "programs_list":
        return <ProgramManager />;
      case "initiatives":
        return <InitiativesManager />;
      case "tags":
        return <TagManager />;
      case "rbac":
        return <RbacManager />;
      default:
        return <div className="text-center py-12 text-gray-500">Pilih menu di samping kiri</div>;
    }
  };

  // ===== Gerbang sesi: halaman hanya tampil bila sudah login =====
  if (!authChecked) {
    return (
      <main className="min-h-screen bg-gray-100 flex items-center justify-center">
        <p className="text-gray-500 text-sm animate-pulse">Memeriksa sesi…</p>
      </main>
    );
  }
  if (!session) {
    return (
      <main className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-8 max-w-sm w-full text-center space-y-4">
          <div className="text-4xl">🔒</div>
          <div>
            <h1 className="text-lg font-black text-gray-900">Masuk diperlukan</h1>
            <p className="text-xs text-gray-500 mt-1">
              Panel admin hanya untuk pengguna terdaftar. Masuk dengan email &amp; kata sandi Anda.
            </p>
          </div>
          <a
            href="/login"
            className="block w-full bg-[#1d4e89] hover:bg-[#153a66] text-white font-bold text-sm px-4 py-2.5 rounded-lg"
          >
            Ke Halaman Login
          </a>
          <p className="text-[10px] text-gray-400">
            Belum punya akun? Super Admin membuatnya lewat menu <b>Pengguna &amp; Hak Akses → Pengguna</b>.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-100">
      <div className="flex h-screen overflow-hidden">
        <aside
          className={`bg-[#1a2940] text-white w-72 flex-shrink-0 overflow-y-auto transition-all duration-300 ${
            sidebarOpen ? "translate-x-0" : "-translate-x-72"
          } md:translate-x-0`}
        >
          <div className="p-5 border-b border-white/10">
            <h1 className="text-lg font-black text-white">LSM TIMANG</h1>
            <p className="text-[10px] text-white/60">Panel Admin</p>
            <div className="mt-3 bg-white/5 rounded-lg px-3 py-2">
              <p className="text-[11px] font-bold text-white truncate">{session.name}</p>
              <p className="text-[10px] text-white/50 truncate">{session.email}</p>
              <button
                onClick={handleLogout}
                className="mt-2 w-full text-[11px] font-bold text-white/80 hover:text-white bg-white/10 hover:bg-red-500/80 rounded-md py-1.5 transition-colors"
              >
                ⎋ Keluar (Logout)
              </button>
            </div>
          </div>

          <nav className="p-3 space-y-4">
            {visibleMenuGroups.map((group, idx) => (
              <div key={idx}>
                <div className="text-[10px] font-bold text-white/40 uppercase tracking-wider px-3 py-1">
                  {group.label}
                </div>
                {group.items.map((item) => {
                  const isActive = activeTab === item.key;
                  return (
                    <button
                      key={item.key}
                      onClick={() => setActiveTab(item.key)}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all ${
                        isActive
                          ? "bg-white/10 text-white"
                          : "text-white/70 hover:bg-white/5 hover:text-white"
                      }`}
                    >
                      <span className="text-base">{item.icon}</span>
                      <span className="flex-1 text-left font-medium">{item.label}</span>
                      {item.count !== undefined && (
                        <span className="text-[10px] bg-white/10 px-2 py-0.5 rounded-full">
                          {item.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>
        </aside>

        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="fixed bottom-4 left-4 z-50 md:hidden bg-[#1a2940] text-white p-3 rounded-full shadow-lg"
        >
          {sidebarOpen ? "◀" : "▶"}
        </button>

        <div className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8">
          <div className="max-w-6xl mx-auto">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-gray-800">
                  {menuGroups.flatMap((g) => g.items).find((i) => i.key === activeTab)?.label || "Dashboard"}
                </h2>
                <button
                  onClick={handleLogout}
                  className="inline-flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white font-bold text-sm px-4 py-2 rounded-lg shadow transition-colors"
                  aria-label="Keluar dari panel admin"
                >
                  ⎋ Keluar (Logout)
                </button>
              </div>

              {renderContent()}
          </div>
        </div>
      </div>
    </main>
  );
}