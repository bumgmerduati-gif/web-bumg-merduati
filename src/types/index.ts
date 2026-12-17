export interface Slide {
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

export interface Program {
  id: number;
  title: string;
  category: string;
  description: string;
  image_url: string;
  credit?: string;
  status?: string;
  is_active?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface Initiative {
  id: number;
  title: string;
  description: string;
  image_url?: string;
  credit?: string;
  is_active?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface GalleryItem {
  id: number;
  title: string;
  category: string;
  category_id?: number | null;
  program_id?: number | null;
  program?: { id: number; title: string } | null;
  image_url: string;
  credit?: string;
}

export interface GalleryCategory {
  id: number;
  name: string;
}

export interface Post {
  id: number;
  title: string;
  content: string;
  image_url: string;
  created_at: string;
  credit?: string;
  category_id?: number;
  program_id?: number;
  /** Daftar media multi-file (gambar + video) hasil kolom `posts.media`. */
  media?: { type: "image" | "video"; url: string }[];
}

export interface Report {
  id: number;
  title: string;
  year: string;
  file_url: string;
  created_at: string;
  category?: string;
}

export interface Story {
  id: number;
  title: string;
  location?: string;
  author_name?: string;
  content?: string;
  image_url?: string;
  credit?: string;
  display_order?: number;
  is_active?: boolean;
  created_at?: string;
}

export interface Message {
  id: number;
  sender_name: string;
  email: string;
  subject: string;
  message: string;
  created_at: string;
}

export interface CompanyInfo {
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

export interface DonationInfo {
  bank_name: string;
  account_number: string;
  account_holder: string;
  qris_image_url?: string;
}

export interface TeamMember {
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

export interface Partner {
  id: number;
  name: string;
  logo_url: string;
  is_visible?: boolean;
  credit?: string;
}

export interface InterventionArea {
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

// ===== BARU =====
/** @deprecated Gunakan Program untuk relasi konten utama. */
export interface FocusProgram {
  id: number;
  name: string;
  status: string;
  created_at?: string;
  updated_at?: string;
}

export interface Tag {
  id: number;
  name: string;
  created_at?: string;
}

export interface PostTag {
  post_id: number;
  tag_id: number;
}

// ===== RBAC (Role-Based Access Control) =====
/** Daftar modul admin yang bisa diberi izin (1:1 dengan TabKey di admin/page.tsx). */
export type RbacModule =
  | "slides"
  | "programs"
  | "gallery"
  | "posts"
  | "reports"
  | "stories"
  | "documentation"
  | "pendekatan"
  | "intervention"
  | "statistik"
  | "capaian"
  | "profil"
  | "partners"
  | "programs_list"
  | "initiatives"
  | "tags"
  | "about"
  | "logo"
  | "info"
  | "donation"
  | "messages"
  | "rbac"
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
  | "bumg_performance";

/** Aksi CRUD per modul. */
export type RbacAction = "view" | "create" | "edit" | "delete";

export interface RbacRole {
  id: number;
  name: string;
  description?: string;
  is_system?: boolean;
  created_at?: string;
}

export interface RbacPermission {
  id: number;
  role_id: number;
  module: string;
  can_view: boolean;
  can_create: boolean;
  can_edit: boolean;
  can_delete: boolean;
}

export interface RbacUser {
  id: number;
  name: string;
  email: string;
  role_id: number | null;
  is_active?: boolean;
  created_at?: string;
  role?: RbacRole | null;
  /**
   * Hash password warisan (hash lama tanpa salt). Hanya dipakai sebagai jalur
   * kompatibilitas pada MODE LOKAL; setelah login pertama, kredensial dipindah
   * ke tabel `rbac_credentials` (bersalt) — lihat supabase/rbac_hardening.sql.
   */
  password_hash?: string | null;
}