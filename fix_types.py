from pathlib import Path
p = Path('src/types/index.ts')
s = p.read_text()
old = '''export type RbacModule =
  | "slides" | "programs" | "gallery" | "posts"
  | "reports" | "stories" | "documentation" | "pendekatan" | "intervention"
  | "statistik" | "capaian" | "profil" | "partners"
  | "programs_list" | "initiatives" | "tags" | "about" | "logo"
  | "info" | "donation" | "messages" | "rbac"
  | "bumg_dashboard" | "bumg_profile" | "bumg_management"
  | "bumg_announcements" | "bumg_documents" | "bumg_audit"
  | "bumg_units" | "bumg_finance" | "bumg_assets"
  | "bumg_customers" | "bumg_service_requests" | "bumg_complaints" | "bumg_umkm";'''
new = '''export type RbacModule =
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
  | "bumg_umkm";'''
if old in s:
    s = s.replace(old, new)
    p.write_text(s)
    print('Rewritten successfully')
else:
    print('Old block not found')
PY
