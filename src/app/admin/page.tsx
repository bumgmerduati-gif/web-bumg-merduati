"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { autoTagPost } from "@/lib/autoTag";
import { uploadMedia, uploadMediaFiles } from "@/lib/uploadMedia";
import {
  mediaFromPost,
  normalizeMediaList,
  primaryImageUrl,
  type MediaItem,
} from "@/lib/newsAutomation";
import type { DonationInfo } from "@/types";
import "./admin.css";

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
import { AdminSpinner } from "@/components/admin/AdminTable";

/**
 * Supabase mengembalikan error sebagai objek biasa (bukan `Error`), sehingga
 * `err.message` bisa `undefined` dan console menampilkan `{}`. Helper ini
 * menampilkan pesan/kode/detail yang bisa ditindaklanjuti pengurus.
 */
function describeError(err: unknown): string {
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === "string" && err.trim()) return err.trim();
  if (err && typeof err === "object") {
    const record = err as Record<string, unknown>;
    const parts = ["message", "details", "hint"]
      .map((key) => (typeof record[key] === "string" ? (record[key] as string).trim() : ""))
      .filter(Boolean);
    const code = typeof record.code === "string" && record.code.trim() ? ` (kode ${record.code.trim()})` : "";
    if (parts.length > 0) return `${parts.join(" — ")}${code}`;
  }
  return "Terjadi kesalahan yang tidak diketahui. Buka Console/Network untuk detail.";
}

/** Deteksi kolom `posts.media` belum ada (migrasi belum dijalankan). */
function isMissingMediaColumnError(err: unknown): boolean {
  const message =
    err && typeof err === "object" && typeof (err as { message?: unknown }).message === "string"
      ? (err as { message: string }).message
      : "";
  return /media/i.test(message) && /column|schema cache/i.test(message);
}
import BumgTahapOneManager from "@/components/admin/BumgTahapOneManager";
import BumgDashboard from "@/components/admin/BumgDashboard";
import BumgStageTwoManager from "@/components/admin/BumgStageTwoManager";
import BumgStageThreeManager from "@/components/admin/BumgStageThreeManager";
import BumgStageFourManager from "@/components/admin/BumgStageFourManager";
import BumgStageFiveManager from "@/components/admin/BumgStageFiveManager";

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
  media?: MediaItem[];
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
  | "dashboard"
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
  | "bumg_dashboard"
  | "bumg_profile"
  | "bumg_management"
  | "bumg_announcements"
  | "bumg_documents"
  | "bumg_audit"
  | "bumg_units"
  | "bumg_finance"
  | "bumg_assets"
  | "bumg_customers"
  | "bumg_service_requests"
  | "bumg_complaints"
  | "bumg_umkm"
  | "bumg_waste_customers"
  | "bumg_waste_officers"
  | "bumg_waste_schedules"
  | "bumg_waste_payments"
  | "bumg_waste_bank"
  | "bumg_donations"
  | "bumg_performance"
  | "rbac";

interface AdminToast {
  id: number;
  message: string;
  type: "success" | "error" | "info";
}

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
  const [activeTab, setActiveTab] = useState<TabKey>("dashboard");
  const [loading, setLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [toasts, setToasts] = useState<AdminToast[]>([]);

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

  function pushToast(message: string, type: AdminToast["type"] = "success") {
    const id = Date.now() + Math.random();
    setToasts((current) => [...current, { id, message, type }].slice(-5));
    window.setTimeout(() => setToasts((current) => current.filter((toast) => toast.id !== id)), 4500);
  }

  useEffect(() => {
    const originalAlert = window.alert.bind(window);
    window.alert = (message?: unknown) => {
      const text = String(message ?? "");
      if (!text) return;
      const type = /gagal|error|ditolak|tidak bisa|tidak dapat/i.test(text) ? "error" : /berhasil|sukses/i.test(text) ? "success" : "info";
      pushToast(text, type);
    };
    return () => { window.alert = originalAlert; };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        document.getElementById("admin-search")?.focus();
      }
      if (event.key === "Escape") {
        setSidebarOpen(false);
        setNotificationsOpen(false);
        setAccountMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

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
    // Alias key menu lama → modul izin & policy RLS yang benar-benar dipakai.
    const permissionModule =
      module === "dashboard" ? "bumg_dashboard" :
      module === "work_area_highlights" || module === "map_layers" ? "intervention" :
      module === "documentation" ? "gallery" :
      module === "programs_list" ? "programs" :
      module;
    return canDo(rbacCtx.roles, rbacCtx.permissions, session.role_id, permissionModule, "view");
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
  const [postMediaFiles, setPostMediaFiles] = useState<File[]>([]);
  const [existingPostMedia, setExistingPostMedia] = useState<MediaItem[]>([]);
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
      label: "Overview",
      items: [
        { key: "dashboard", label: "Dashboard", icon: "▦" },
      ],
    },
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
      label: "BUMG Digital — Tahap 1",
      items: [
        { key: "bumg_dashboard", label: "Dashboard BUMG", icon: "📊" },
        { key: "bumg_profile", label: "Profil BUMG", icon: "🏛️" },
        { key: "bumg_management", label: "Pengurus BUMG", icon: "👥" },
        { key: "bumg_announcements", label: "Pengumuman", icon: "📢" },
        { key: "bumg_documents", label: "Dokumen Kelembagaan", icon: "📄" },
        { key: "bumg_audit", label: "Audit Log", icon: "🛡️" },
      ],
    },
    {
      label: "BUMG Operasional — Tahap 2",
      items: [
        { key: "bumg_units", label: "Unit Usaha", icon: "🏪" },
        { key: "bumg_finance", label: "Keuangan & Transaksi", icon: "💳" },
        { key: "bumg_assets", label: "Aset & Inventaris", icon: "📦" },
      ],
    },
    {
      label: "BUMG Pelayanan — Tahap 3",
      items: [
        { key: "bumg_customers", label: "Pelanggan Masyarakat", icon: "👤" },
        { key: "bumg_service_requests", label: "Permohonan Layanan", icon: "📝" },
        { key: "bumg_complaints", label: "Pengaduan Masyarakat", icon: "⚠️" },
        { key: "bumg_umkm", label: "Database UMKM", icon: "🏪" },
      ],
    },
    {
      label: "BUMG Sampah — Tahap 4",
      items: [
        { key: "bumg_waste_customers", label: "Pelanggan Sampah", icon: "🏠" },
        { key: "bumg_waste_officers", label: "Petugas Pengangkut", icon: "🧑‍🔧" },
        { key: "bumg_waste_schedules", label: "Jadwal & Rute", icon: "🗓️" },
        { key: "bumg_waste_payments", label: "Iuran Sampah", icon: "💵" },
        { key: "bumg_waste_bank", label: "Bank Sampah", icon: "♻️" },
      ],
    },
    {
      label: "BUMG Dana & M&E — Tahap 5",
      items: [
        { key: "bumg_donations", label: "Donatur & Sumbangan", icon: "💝" },
        { key: "bumg_performance", label: "Monitoring & Evaluasi", icon: "📊" },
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

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const renderedMenuGroups = normalizedQuery
    ? visibleMenuGroups
        .map((group) => {
          const groupMatches = group.label.toLowerCase().includes(normalizedQuery);
          return {
            ...group,
            items: groupMatches
              ? group.items
              : group.items.filter((item) => item.label.toLowerCase().includes(normalizedQuery)),
          };
        })
        .filter((group) => group.items.length > 0 || group.label.toLowerCase().includes(normalizedQuery))
    : visibleMenuGroups;

  const activeMenuItem = menuGroups.flatMap((g) => g.items).find((i) => i.key === activeTab);
  const activeGroup = menuGroups.find((g) => g.items.some((i) => i.key === activeTab));
  const activeGroupLabel = activeGroup?.label || renderedMenuGroups[0]?.label || "Dashboard";

  useEffect(() => {
    const group = menuGroups.find((g) => g.items.some((i) => i.key === activeTab));
    if (!group) return;
    setOpenGroups((current) => ({ ...current, [group.label]: true }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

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
  // Upload memakai helper terpusat `uploadMedia` (src/lib/uploadMedia.ts):
  // kompresi di klien, kirim ke endpoint hosting (public_html/api/upload.php),
  // lalu URL hasilnya disimpan ke kolom gambar di Supabase.

  // ===== HANDLER DELETE =====
  const handleDelete = async (table: string, id: number, callback: () => void) => {
    // Foto galeri yang dihapus ikut dilepas dari slideshow agar tidak ada
    // slide dengan gambar yatim (URL foto yang sudah tidak ada).
    if (table === "gallery") {
      const { data: row } = await supabase
        .from("gallery")
        .select("image_url")
        .eq("id", id)
        .maybeSingle();
      const { error } = await supabase.from("gallery").delete().eq("id", id);
      if (error) {
        console.error(`Gagal menghapus data ${table}:`, error);
        alert("Gagal menghapus: " + error.message);
        return;
      }
      if (row?.image_url) {
        await supabase.from("hero_slides").delete().eq("image_url", row.image_url);
      }
      callback();
      await fetchSlides();
      return;
    }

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

  /** Tambah satu foto Galeri sebagai slide — tanpa unggah ulang. */
  const handleAddSlideFromGallery = async (item: GalleryItem) => {
    if (!item.image_url) return;
    if (slides.some((slide) => (slide.image_url || "").trim() === item.image_url.trim())) {
      alert("Foto ini sudah ada di slideshow.");
      return;
    }
    setLoading(true);
    try {
      const nextOrder =
        slides.reduce((max, slide) => Math.max(max, slide.display_order || 0), 0) + 1;
      const { error } = await supabase.from("hero_slides").insert([
        {
          title: item.title || "Galeri BUMG Taman Siswa Merduati",
          image_url: item.image_url,
          credit: item.credit || null,
          subtitle: item.category || null,
          button_text: "Tentang Kami",
          button_link: "/tentang/",
          text_color: "#ffffff",
          text_size: "md",
          text_alignment: "left",
          is_active: true,
          display_order: nextOrder,
          updated_at: new Date().toISOString(),
        },
      ]);
      if (error) throw error;
      await fetchSlides();
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  /** Tambah semua foto Galeri yang belum ada di slideshow. */
  const handleAddAllFromGallery = async () => {
    const used = new Set(slides.map((slide) => (slide.image_url || "").trim()));
    const pending = gallery.filter(
      (item) => item.image_url && !used.has(item.image_url.trim())
    );
    if (pending.length === 0) {
      alert("Semua foto galeri sudah ada di slideshow.");
      return;
    }
    setLoading(true);
    try {
      const baseOrder = slides.reduce(
        (max, slide) => Math.max(max, slide.display_order || 0),
        0
      );
      const rows = pending.map((item, index) => ({
        title: item.title || "Galeri BUMG Taman Siswa Merduati",
        image_url: item.image_url,
        credit: item.credit || null,
        subtitle: item.category || null,
        button_text: "Tentang Kami",
        button_link: "/tentang/",
        text_color: "#ffffff",
        text_size: "md",
        text_alignment: "left",
        is_active: true,
        display_order: baseOrder + index + 1,
        updated_at: new Date().toISOString(),
      }));
      const { error } = await supabase.from("hero_slides").insert(rows);
      if (error) throw error;
      await fetchSlides();
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  async function persistSlide(image_url: string) {
    if (editingSlideId === null) return;
    const payload = {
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
    };

    const { realClient } = await import("@/lib/clientBase");
    const { data: remoteRows, error: checkError } = await realClient
      .from("hero_slides")
      .select("id")
      .eq("id", editingSlideId)
      .limit(1);
    if (checkError) throw checkError;

    if (remoteRows && remoteRows.length > 0) {
      const { error } = await supabase
        .from("hero_slides")
        .update(payload)
        .eq("id", editingSlideId);
      if (error) throw error;
      return;
    }

    // Slide dari recovered-data (atau baris tidak ditemukan): salin/migrasi
    // sebagai baris remote baru. Jangan kirim id recovered-data karena kolom
    // `id` generated identity. Kalau image_url kosong, foto recovered-data
    // sengaja tidak ikut disalin.
    const { error } = await supabase.from("hero_slides").insert([payload]);
    if (error) throw error;
  }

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
      await persistSlide(image_url);
      alert("Slide berhasil diperbarui!");
      handleCancelSlideEdit();
      await fetchSlides();
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleClearPhoto = async () => {
    if (editingSlideId === null) return;
    setLoading(true);
    try {
      setSlideImage(null);
      await persistSlide("");   // image_url kosong; field lain dipertahankan
      handleCancelSlideEdit();
      await fetchSlides();
    } catch (err: any) {
      alert("Gagal menghapus foto: " + err.message);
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
    if (category !== "Program Utama" && !programs.some((program) => program.category === category)) {
      alert("Kategori program tidak ditemukan. Pilih kategori yang tersedia.");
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

  async function persistGallery(image_url: string) {
    if (editingGalleryId === null) return;

    const payload = {
      title: galTitle.trim() || "Galeri",
      category: galCategory || "Kegiatan",
      category_id: galCategoryId,
      program_id: galProgramId,
      image_url,
      credit: galCredit.trim() || null,
    };

    const { realClient } = await import("@/lib/clientBase");
    const { data: remoteRows, error: checkError } = await realClient
      .from("gallery")
      .select("id")
      .eq("id", editingGalleryId)
      .limit(1);
    if (checkError) throw checkError;

    const remoteExists = Boolean(remoteRows && remoteRows.length > 0);
    const legacyPayload = { title: payload.title, category: payload.category, image_url, credit: payload.credit };

    let errorMessage = "";
    if (remoteExists) {
      let { error } = await supabase
        .from("gallery")
        .update(payload)
        .eq("id", editingGalleryId)
        .select("id")
        .single();
      if (error && /category_id|program_id|schema cache/i.test(error.message)) {
        const retry = await supabase
          .from("gallery")
          .update(legacyPayload)
          .eq("id", editingGalleryId)
          .select("id")
          .single();
        error = retry.error;
      }
      if (error) errorMessage = error.message;
    } else {
      // Slide/foto recovered-data belum ada remote: salin tanpa `id`.
      let { error } = await supabase.from("gallery").insert([payload]).select("id").single();
      if (error && /category_id|program_id|schema cache/i.test(error.message)) {
        const retry = await supabase.from("gallery").insert([legacyPayload]).select("id").single();
        error = retry.error;
      }
      if (error) errorMessage = error.message;
    }

    if (errorMessage) throw new Error(errorMessage);
  }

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
      await persistGallery(image_url);
      // Sinkronkan slide yang memakai foto galeri ini (judul/kredit/foto).
      const oldUrl = currentItem?.image_url || "";
      if (oldUrl) {
        const syncPayload: Record<string, unknown> = {
          title: galTitle.trim() || currentItem?.title || "Galeri BUMG Taman Siswa Merduati",
          credit: galCredit.trim() || null,
        };
        if (image_url !== oldUrl) syncPayload.image_url = image_url;
        const { error: slideSyncError } = await supabase
          .from("hero_slides")
          .update(syncPayload)
          .eq("image_url", oldUrl);
        if (slideSyncError) {
          console.warn("Gagal menyinkronkan slideshow:", slideSyncError.message);
        }
      }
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

  const handleClearGalleryPhoto = async () => {
    if (editingGalleryId === null) return;
    setLoading(true);
    try {
      setGalImage(null);
      setGalImages([]);
      await persistGallery("");
      handleCancelEditGallery();
      await fetchGallery();
    } catch (err: unknown) {
      alert("Gagal mengosongkan foto: " + (err instanceof Error ? err.message : "kesalahan tidak diketahui"));
    } finally {
      setLoading(false);
    }
  };

  // ===== HANDLER POSTS (DIPERBAIKI DENGAN AUTO-TAG) =====
  const handleStartEditPost = (post: Post) => {
    setEditingPostId(post.id);
    setPostTitle(post.title);
    setPostContent(post.content);
    setCurrentPostCredit(post.credit || "");
    setPostCategoryId(post.category_id || null);
    setPostProgramId(post.program_id || null);
    setPostMediaFiles([]);
    setExistingPostMedia(mediaFromPost(post));
    setPostCredit(post.credit || "");
  };

  const handleCancelEditPost = () => {
    setEditingPostId(null);
    setPostTitle("");
    setPostContent("");
    setCurrentPostCredit("");
    setPostCategoryId(null);
    setPostProgramId(null);
    setPostTagIds([]);
    setPostMediaFiles([]);
    setExistingPostMedia([]);
    setPostCredit("");
  };

  /** Tambahkan tag yang dipilih admin; `autoTagPost` boleh menambah tag generated,
   *  tetapi tidak boleh menghapus pilihan manual. */
  async function mergeSelectedTags(postId: number, selectedTagIds: number[]): Promise<void> {
    const ids = [...new Set(selectedTagIds.filter((id) => Number.isFinite(id)))];
    if (ids.length === 0) return;

    // Data recovered/lokal bisa menyimpan id tag yang tidak ada di Supabase.
    // Insert id seperti itu akan gagal foreign-key dan membuat berita tampak
    // "gagal disimpan" padahal baris posts sudah masuk. Saring dulu.
    const { data: validRows, error: validError } = await supabase
      .from("tags")
      .select("id")
      .in("id", ids);
    if (validError) throw validError;

    const validIds = new Set((validRows || []).map((row) => Number((row as { id: number }).id)));
    const skipped = ids.filter((id) => !validIds.has(id));
    if (skipped.length > 0) {
      console.warn("Tag dilewati karena tidak ada di database:", skipped);
    }
    const usable = ids.filter((id) => validIds.has(id));
    if (usable.length === 0) return;

    const { data: existing, error: existingError } = await supabase
      .from("post_tags")
      .select("tag_id")
      .eq("post_id", postId);
    if (existingError) throw existingError;

    const existingIds = new Set((existing || []).map((row) => Number((row as { tag_id: number }).tag_id)));
    const missing = usable.filter((id) => !existingIds.has(id));
    if (missing.length === 0) return;

    const { error } = await supabase
      .from("post_tags")
      .insert(missing.map((tag_id) => ({ post_id: postId, tag_id })));
    if (error) throw error;
  }

  /** Kosongkan semua media berita; migrasi recovered-data bila remote belum punya id. */
  const handleClearPostPhoto = async () => {
    if (editingPostId === null) return;
    setLoading(true);
    setPostMediaFiles([]);
    try {
      const { realClient } = await import("@/lib/clientBase");
      const { data: remoteRows, error: checkError } = await realClient
        .from("posts")
        .select("id")
        .eq("id", editingPostId)
        .limit(1);
      if (checkError) throw checkError;

      let savedPostId = editingPostId;
      if (remoteRows && remoteRows.length > 0) {
        let { error } = await supabase
          .from("posts")
          .update({ image_url: null, media: [] })
          .eq("id", editingPostId);
        if (error && isMissingMediaColumnError(error)) {
          const retry = await supabase.from("posts").update({ image_url: null }).eq("id", editingPostId);
          error = retry.error;
        }
        if (error) throw error;
      } else {
        // Sumber recovered-data belum punya baris remote. Salin field berita
        // sebagai baris baru dengan media kosong; id recovered-data tidak dikirim.
        const baseInsert = {
          title: postTitle,
          content: postContent,
          image_url: null,
          credit: postCredit || null,
          category_id: postCategoryId,
          program_id: postProgramId,
        };
        let { data, error } = await supabase
          .from("posts")
          .insert([{ ...baseInsert, media: [] }])
          .select();
        if (error && isMissingMediaColumnError(error)) {
          const retry = await supabase.from("posts").insert([baseInsert]).select();
          data = retry.data;
          error = retry.error;
        }
        if (error) throw error;
        const newId = data?.[0]?.id;
        if (!newId) throw new Error("Server tidak mengembalikan ID berita baru.");
        savedPostId = newId;
        await mergeSelectedTags(savedPostId, postTagIds);
      }

      setExistingPostMedia([]);
      await fetchPosts();
    } catch (err: unknown) {
      alert("Gagal mengosongkan media: " + describeError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSavePost = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    let step = "menyiapkan data";
    try {
      let mediaItems = normalizeMediaList(existingPostMedia);
      if (postMediaFiles.length > 0) {
        step = "mengunggah media";
        const uploaded = await uploadMediaFiles(postMediaFiles);
        mediaItems = [...mediaItems, ...uploaded];
      }
      const image_url = primaryImageUrl(mediaItems) || null;
      const baseData = {
        title: postTitle,
        content: postContent,
        image_url,
        credit: postCredit || null,
        category_id: postCategoryId !== null && postCategoryId !== undefined ? postCategoryId : null,
        program_id: postProgramId !== null && postProgramId !== undefined ? postProgramId : null,
      };
      const postData = { ...baseData, media: mediaItems };

      let savedPostId: number;
      step = editingPostId ? "memperbarui berita" : "menyimpan berita";
      if (editingPostId) {
        let { error } = await supabase
          .from("posts")
          .update(postData)
          .eq("id", editingPostId);
        if (error && isMissingMediaColumnError(error)) {
          const retry = await supabase.from("posts").update(baseData).eq("id", editingPostId);
          error = retry.error;
        }
        if (error) throw error;
        savedPostId = editingPostId;
      } else {
        let { data, error } = await supabase
          .from("posts")
          .insert([postData])
          .select();
        if (error && isMissingMediaColumnError(error)) {
          const retry = await supabase.from("posts").insert([baseData]).select();
          data = retry.data;
          error = retry.error;
        }
        if (error) throw error;
        const newId = data?.[0]?.id;
        if (!newId) throw new Error("Server tidak mengembalikan ID berita baru.");
        savedPostId = newId;
      }

      // Tag tidak boleh membatalkan berita yang sudah tersimpan. Kegagalan tag
      // dilaporkan sebagai peringatan, bukan error penyimpanan.
      step = "menyimpan tag berita";
      let tagWarning = "";
      try {
        await autoTagPost(savedPostId, postTitle, postContent);
        await mergeSelectedTags(savedPostId, postTagIds);
      } catch (tagErr: unknown) {
        tagWarning = describeError(tagErr);
        console.warn("Berita tersimpan, tetapi tag gagal disimpan:", tagErr);
      }
      alert(
        (editingPostId ? "Berita Berhasil Diperbarui!" : "Berita Berhasil Diterbitkan!") +
          (tagWarning ? `\n\nCatatan: sebagian tag gagal disimpan — ${tagWarning}` : "")
      );

      handleCancelEditPost();
      fetchPosts();
    } catch (err: unknown) {
      // `err` dari Supabase berupa objek biasa; JSON.stringify membuat isinya
      // terlihat di Console (console.error objek saja kadang tampil `{}`).
      console.error(`Error saving post (${step}):`, err, JSON.stringify(err));
      alert(`Gagal ${step}: ${describeError(err)}`);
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
      let skipped = 0;
      for (const post of allPosts) {
        // `autoTagPost` tidak pernah melempar; hasilnya sudah dikembalikan.
        const generated = await autoTagPost(post.id, post.title, post.content);
        if (generated) processed++;
        else skipped++; // tidak ada tag generated; error detail dicetak `autoTagPost`
      }
      alert(`Auto-tag selesai. ${processed} berita ditambahi tag generated; ${skipped} dilewati/kosong/gagal.`);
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
    if (reportFile.type && reportFile.type !== "application/pdf") {
      return alert("Berkas laporan harus berupa PDF.");
    }
    if (reportFile.size > 20 * 1024 * 1024) {
      return alert("Ukuran PDF maksimal 20 MB.");
    }
    setLoading(true);
    let uploadedName = "";
    try {
      const fileName = `${Date.now()}_${reportFile.name.replace(/\s+/g, "_")}`;
      const { error: uploadError } = await supabase.storage
        .from("reports")
        .upload(fileName, reportFile);
      if (uploadError) throw uploadError;
      uploadedName = fileName;
      const { data } = supabase.storage.from("reports").getPublicUrl(fileName);
      const { error: insertError } = await supabase.from("reports").insert([
        {
          title: reportTitle,
          year: reportYear,
          category: reportCategory,
          file_url: data.publicUrl,
        },
      ]);
      if (insertError) throw insertError;
      setReportTitle("");
      setReportYear("");
      setReportFile(null);
      fetchReports();
    } catch (err: any) {
      // Jangan tinggalkan file yatim di storage bila insert DB gagal.
      if (uploadedName) {
        try {
          await supabase.storage.from("reports").remove([uploadedName]);
        } catch { /* abaikan */ }
      }
      alert("Error: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  // ===== HANDLER INFO =====
  const handleUpdateInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { error } = await supabase
        .from("company_info")
        .upsert({
          id: 1,
          ...info,
          updated_at: new Date().toISOString(),
        });
      if (error) throw error;
      alert("Kontak Berhasil Diperbarui!");
      fetchInfo();
    } catch (err: any) {
      alert("Gagal memperbarui kontak: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  // ===== HANDLER DONATION =====
  const handleUpdateDonation = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      let qrisUrl = donation.qris_image_url;
      if (qrisFile) {
        // QRIS tanpa kompresi: re-encoding bisa membuat sulit dipindai.
        qrisUrl = await uploadMedia(qrisFile, "media", { optimize: false });
      }
      const { error } = await supabase
        .from("donation_info")
        .upsert({
          id: 1,
          ...donation,
          qris_image_url: qrisUrl,
          updated_at: new Date().toISOString(),
        });
      if (error) throw error;
      alert("Informasi Donasi Diperbarui!");
      fetchDonationInfo();
    } catch (err: any) {
      alert("Gagal memperbarui donasi: " + err.message);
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
      const { error } = await supabase.from("team_members").insert([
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
      if (error) throw error;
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
            gallery={gallery}
            onAddFromGallery={handleAddSlideFromGallery}
            onAddAllFromGallery={handleAddAllFromGallery}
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
            handleClearPhoto={handleClearPhoto}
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
            programCategories={[
              "Program Utama",
              ...programs.map((program) => program.category || program.title).filter(Boolean),
            ]}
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
            handleClearGalleryPhoto={handleClearGalleryPhoto}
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
            postMediaFiles={postMediaFiles}
            setPostMediaFiles={setPostMediaFiles}
            existingPostMedia={existingPostMedia}
            setExistingPostMedia={setExistingPostMedia}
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
            handleClearPostPhoto={handleClearPostPhoto}
            handleDelete={handleDelete}
            fetchPosts={fetchPosts}
            onAutoTagAllPosts={handleAutoTagAllPosts}
          />
        );
      case "dashboard":
        return <BumgDashboard />;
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
      case "bumg_dashboard":
        return <BumgDashboard />;
      case "bumg_profile":
        return <BumgTahapOneManager section="profile" />;
      case "bumg_management":
        return <BumgTahapOneManager section="management" />;
      case "bumg_announcements":
        return <BumgTahapOneManager section="announcements" />;
      case "bumg_documents":
        return <BumgTahapOneManager section="documents" />;
      case "bumg_audit":
        return <BumgTahapOneManager section="audit" />;
      case "bumg_units":
        return <BumgStageTwoManager section="units" />;
      case "bumg_finance":
        return <BumgStageTwoManager section="finance" />;
      case "bumg_assets":
        return <BumgStageTwoManager section="assets" />;
      case "bumg_customers":
        return <BumgStageThreeManager section="customers" />;
      case "bumg_service_requests":
        return <BumgStageThreeManager section="service_requests" />;
      case "bumg_complaints":
        return <BumgStageThreeManager section="complaints" />;
      case "bumg_umkm":
        return <BumgStageThreeManager section="umkm" />;
      case "bumg_waste_customers":
        return <BumgStageFourManager section="waste_customers" />;
      case "bumg_waste_officers":
        return <BumgStageFourManager section="waste_officers" />;
      case "bumg_waste_schedules":
        return <BumgStageFourManager section="waste_schedules" />;
      case "bumg_waste_payments":
        return <BumgStageFourManager section="waste_payments" />;
      case "bumg_waste_bank":
        return <BumgStageFourManager section="waste_bank" />;
      case "bumg_donations":
        return <BumgStageFiveManager section="bumg_donations" />;
      case "bumg_performance":
        return <BumgStageFiveManager section="bumg_performance" />;
      case "rbac":
        return <RbacManager />;
      default:
        return <AdminSpinner label="Memuat panel admin…" />;
    }
  };

  // ===== Gerbang sesi: halaman hanya tampil bila sudah login =====
  if (!authChecked) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <p className="text-gray-500 text-sm animate-pulse">Memeriksa sesi…</p>
      </div>
    );
  }
  if (!session) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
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
            className="block w-full bg-[#1565C0] hover:bg-[#142D4E] text-white font-bold text-sm px-4 py-2.5 rounded-lg"
          >
            Ke Halaman Login
          </a>
          <p className="text-[10px] text-gray-500">
            Belum punya akun? Super Admin membuatnya lewat menu <b>Pengguna &amp; Hak Akses → Pengguna</b>.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-panel">
      <div className="admin-shell">
        <div className="admin-layout">
          <aside className={`admin-sidebar ${sidebarOpen ? "is-open" : ""} ${sidebarCollapsed ? "is-collapsed" : ""}`}>
            <div className="admin-sidebar-brand">
              <span className="admin-brand-mark" aria-hidden="true">BM</span>
              <div className="admin-brand-copy">
                <h1 className="admin-brand-title">BUMG GAMPONG MERDUATI</h1>
                <p className="admin-brand-subtitle">Panel Admin · BUMG MERDUATI DIGITAL</p>
              </div>
            </div>

            <nav className="admin-nav" aria-label="Navigasi panel admin">
              {renderedMenuGroups.map((group) => {
                const isGroupOpen =
                  Boolean(normalizedQuery) || sidebarCollapsed || (openGroups[group.label] ?? activeGroupLabel === group.label);
                return (
                  <div key={group.label} className="admin-nav-group">
                    <button
                      type="button"
                      className="admin-nav-group-title"
                      aria-expanded={isGroupOpen}
                      onClick={() => {
                        if (sidebarCollapsed) {
                          setSidebarCollapsed(false);
                          setOpenGroups((current) => ({ ...current, [group.label]: true }));
                        } else {
                          setOpenGroups((current) => ({ ...current, [group.label]: !isGroupOpen }));
                        }
                      }}
                    >
                      <span className="truncate">{group.label}</span>
                      <span aria-hidden="true">{isGroupOpen ? "−" : "+"}</span>
                    </button>
                    {isGroupOpen && (
                      <div className="admin-nav-items">
                        {group.items.map((item) => {
                          const isActive = activeTab === item.key;
                          return (
                            <button
                              key={item.key}
                              type="button"
                              onClick={() => {
                                setActiveTab(item.key);
                                setSidebarOpen(false);
                                setSearchQuery("");
                              }}
                              className={`admin-nav-item ${isActive ? "is-active" : ""}`}
                              aria-current={isActive ? "page" : undefined}
                              title={item.label}
                            >
                              <span className="admin-nav-icon" aria-hidden="true">{item.icon}</span>
                              <span className="admin-nav-label">{item.label}</span>
                              {item.count !== undefined && item.count > 0 && (
                                <span className="admin-nav-badge">{item.count}</span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
              {renderedMenuGroups.length === 0 && (
                <p className="p-3 text-xs text-white/45">Menu tidak ditemukan.</p>
              )}
            </nav>

            <div className="admin-sidebar-footer">
              <button type="button" className="admin-nav-item" onClick={handleLogout} aria-label="Keluar dari panel admin">
                <span className="admin-nav-icon" aria-hidden="true">↩</span>
                <span className="admin-nav-label">Keluar (Logout)</span>
              </button>
            </div>
          </aside>

          {sidebarOpen && (
            <button type="button" className="admin-sidebar-backdrop md:hidden" aria-label="Tutup sidebar" onClick={() => setSidebarOpen(false)} />
          )}

          <main className="admin-main">
            <header className="admin-header">
              <div className="admin-header-inner">
                <div className="admin-header-left">
                  <button
                    type="button"
                    className="admin-icon-button md:hidden"
                    onClick={() => setSidebarOpen((open) => !open)}
                    aria-label="Buka menu"
                    aria-expanded={sidebarOpen}
                  >
                    ☰
                  </button>
                  <button
                    type="button"
                    className="admin-icon-button hidden md:inline-flex"
                    onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
                    aria-label={sidebarCollapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
                    title={sidebarCollapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
                  >
                    {sidebarCollapsed ? "›" : "‹"}
                  </button>

                  <nav className="admin-breadcrumb" aria-label="Breadcrumb">
                    <ol>
                      <li><span>Admin</span><span aria-hidden="true">/</span></li>
                      <li><span>{activeGroupLabel}</span><span aria-hidden="true">/</span></li>
                      <li aria-current="page"><span>{activeMenuItem?.label || "Dashboard"}</span></li>
                    </ol>
                  </nav>
                </div>

                <div className="admin-header-actions">
                  <label className="admin-search">
                    <span aria-hidden="true">⌕</span>
                    <span className="sr-only">Cari menu</span>
                    <input id="admin-search" type="search" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Cari menu…" />
                    <kbd>Ctrl K</kbd>
                  </label>

                  <div className="admin-notifications-wrap">
                    <button
                      type="button"
                      className="admin-icon-button"
                      onClick={() => { setNotificationsOpen((open) => !open); setAccountMenuOpen(false); }}
                      aria-label="Notifikasi"
                      aria-expanded={notificationsOpen}
                    >
                      🔔
                      {messages.length > 0 && <span className="admin-notification-dot">{messages.length > 99 ? "99+" : messages.length}</span>}
                    </button>
                    {notificationsOpen && (
                      <div className="admin-dropdown" role="dialog" aria-label="Notifikasi terbaru">
                        <div className="admin-dropdown-head">
                          <strong>Notifikasi</strong>
                          <span>{messages.length ? `${messages.length} pesan masuk` : "Belum ada notifikasi"}</span>
                        </div>
                        {messages.slice(0, 5).map((msg) => (
                          <button
                            key={msg.id}
                            type="button"
                            className="admin-dropdown-item"
                            onClick={() => { if (canViewModule("messages")) setActiveTab("messages"); setNotificationsOpen(false); }}
                          >
                            <span className="admin-dropdown-icon" aria-hidden="true">✉</span>
                            <span>
                              <strong className="text-xs">{msg.sender_name || msg.email || "Pesan masuk"}</strong>
                              <small>{msg.subject || msg.message.slice(0, 90) || "Tanpa pesan"}</small>
                            </span>
                          </button>
                        ))}
                        {messages.length === 0 && <p className="p-4 text-center text-xs text-slate-500">Tidak ada notifikasi.</p>}
                        {messages.length > 0 && (
                          <>
                            <div className="admin-dropdown-sep" />
                            <button type="button" className="admin-dropdown-item" onClick={() => { if (canViewModule("messages")) setActiveTab("messages"); setNotificationsOpen(false); }}>
                              <span className="admin-dropdown-icon" aria-hidden="true">→</span>
                              <span>Lihat semua pesan</span>
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="admin-profile-wrap">
                    <button type="button" className="admin-profile-trigger" onClick={() => { setAccountMenuOpen((open) => !open); setNotificationsOpen(false); }} aria-label="Profil admin" aria-expanded={accountMenuOpen}>
                      <span className="admin-avatar" aria-hidden="true">{session.name.slice(0, 2).toUpperCase()}</span>
                      <span className="admin-profile-copy">
                        <strong>{session.name}</strong>
                        <small>{session.email}</small>
                      </span>
                    </button>
                    {accountMenuOpen && (
                      <div className="admin-dropdown" role="menu" aria-label="Akun admin">
                        <div className="admin-dropdown-head"><strong>{session.name}</strong><span>{session.email}</span></div>
                        <button type="button" className="admin-dropdown-item" onClick={() => { if (canViewModule("rbac")) setActiveTab("rbac"); setAccountMenuOpen(false); }}>
                          <span className="admin-dropdown-icon" aria-hidden="true">◉</span>
                          <span><strong className="text-xs">Pengaturan akun</strong><small>Profil, pengguna & hak akses</small></span>
                        </button>
                        <button type="button" className="admin-dropdown-item" onClick={() => { if (canViewModule("rbac")) setActiveTab("rbac"); setAccountMenuOpen(false); }}>
                          <span className="admin-dropdown-icon" aria-hidden="true">⚙</span>
                          <span><strong className="text-xs">Kelola pengguna</strong><small>RBAC & izin peran</small></span>
                        </button>
                        <div className="admin-dropdown-sep" />
                        <button type="button" className="admin-dropdown-item" onClick={handleLogout}>
                          <span className="admin-dropdown-icon" aria-hidden="true">↩</span>
                          <span><strong className="text-xs">Keluar</strong><small>Akhiri sesi admin</small></span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
              {loading && <div className="admin-loading-bar" aria-label="Sedang memproses" />}
            </header>

            <div className="admin-main-inner">
              <div className="admin-page-heading">
                <h1>{activeMenuItem?.label || "Dashboard"}</h1>
                <p>Ringkasan, pengaturan, dan pengelolaan data BUMG Taman Siswa Merduati.</p>
              </div>
              {renderContent()}
            </div>
          </main>
        </div>
      </div>

      <div className="admin-toasts" aria-live="polite" aria-label="Notifikasi sistem">
        {toasts.map((toast) => (
          <div key={toast.id} className={`admin-toast is-${toast.type}`} role={toast.type === "error" ? "alert" : "status"}>
            <span>{toast.message}</span>
            <button type="button" onClick={() => setToasts((current) => current.filter((item) => item.id !== toast.id))} aria-label="Tutup notifikasi">×</button>
          </div>
        ))}
      </div>
    </div>
  );
}