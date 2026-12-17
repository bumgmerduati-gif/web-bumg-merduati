"use client";

import React, { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import type { RbacPermission, RbacRole, RbacUser } from "@/types";
import { RBAC_MODULES, buildRbacSeed } from "@/lib/rbac";
import { getSession } from "@/lib/auth";

type SubTab = "roles" | "users" | "guide";

const GROUPS = [...new Set(RBAC_MODULES.map((m) => m.group))];

export default function RbacManager() {
  const [subTab, setSubTab] = useState<SubTab>("roles");
  const [roles, setRoles] = useState<RbacRole[]>([]);
  const [permissions, setPermissions] = useState<RbacPermission[]>([]);
  const [users, setUsers] = useState<RbacUser[]>([]);
  const [activeRoleId, setActiveRoleId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [newRoleName, setNewRoleName] = useState("");
  const [newRoleDesc, setNewRoleDesc] = useState("");

  const fetchAll = async () => {
    const [r, p, u] = await Promise.all([
      supabase.from("rbac_roles").select("*").order("id", { ascending: true }),
      supabase.from("rbac_permissions").select("*"),
      supabase.from("rbac_users").select("*").order("id", { ascending: true }),
    ]);
    if (r.data) {
      setRoles(r.data as RbacRole[]);
      setActiveRoleId((cur) => cur ?? (r.data as RbacRole[])[0]?.id ?? null);
    }
    if (p.data) setPermissions(p.data as RbacPermission[]);
    if (u.data) setUsers(u.data as RbacUser[]);
    if (r.error || p.error || u.error) {
      const firstError = r.error || p.error || u.error;
      console.error("RBAC gagal memuat data:", firstError);
      setMessage({ type: "error", text: "Gagal memuat data RBAC: " + (firstError?.message || "kesalahan tidak diketahui") });
    }
  };

  useEffect(() => {
    fetchAll();
    const ch = supabase
      .channel("rbac_changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "rbac_roles" }, fetchAll)
      .on("postgres_changes", { event: "*", schema: "public", table: "rbac_permissions" }, fetchAll)
      .on("postgres_changes", { event: "*", schema: "public", table: "rbac_users" }, fetchAll)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);

  const activeRole = useMemo(() => roles.find((r) => r.id === activeRoleId) ?? null, [roles, activeRoleId]);


  const toggleCell = async (module: string, field: "can_view" | "can_create" | "can_edit" | "can_delete") => {
    if (!activeRole || activeRole.is_system) return;
    setLoading(true);
    const existing = permissions.find((x) => x.role_id === activeRole.id && x.module === module);
    if (existing) {
      const { error } = await supabase.from("rbac_permissions").update({ [field]: !existing[field] }).eq("id", existing.id);
      if (error) setMessage({ type: "error", text: "Gagal menyimpan izin: " + error.message });
    } else {
      const { error } = await supabase.from("rbac_permissions").insert({
        role_id: activeRole.id, module, can_view: false, can_create: false, can_edit: false, can_delete: false, [field]: true,
      });
      if (error) setMessage({ type: "error", text: "Gagal menyimpan izin: " + error.message });
    }
    await fetchAll();
    setLoading(false);
  };

  const toggleAllForModule = async (module: string, grant: boolean) => {
    if (!activeRole || activeRole.is_system) return;
    setLoading(true);
    const existing = permissions.find((x) => x.role_id === activeRole.id && x.module === module);
    const patch = { can_view: grant, can_create: grant, can_edit: grant, can_delete: grant };
    if (existing) {
      const { error } = await supabase.from("rbac_permissions").update(patch).eq("id", existing.id);
      if (error) setMessage({ type: "error", text: "Gagal menyimpan izin: " + error.message });
    } else {
      const { error } = await supabase.from("rbac_permissions").insert({ role_id: activeRole.id, module, ...patch });
      if (error) setMessage({ type: "error", text: "Gagal menyimpan izin: " + error.message });
    }
    await fetchAll();
    setLoading(false);
  };

  const addRole = async () => {
    const name = newRoleName.trim();
    if (!name) { setMessage({ type: "error", text: "Nama peran tidak boleh kosong." }); return; }
    if (roles.some((r) => r.name.toLowerCase() === name.toLowerCase())) {
      setMessage({ type: "error", text: "Peran dengan nama itu sudah ada." }); return;
    }
    setLoading(true);
    const { data, error } = await supabase.from("rbac_roles").insert({ name, description: newRoleDesc.trim() || null, is_system: false }).select().single();
    if (error) {
      setMessage({ type: "error", text: "Gagal menambah peran: " + error.message });
    } else if (data) {
      setRoles((old) => [...old, data as RbacRole]);
      setActiveRoleId((data as RbacRole).id);
      setNewRoleName(""); setNewRoleDesc("");
      setMessage({ type: "success", text: "Peran " + name + " dibuat. Centang izinnya pada matriks." });
    }
    setLoading(false);
  };

  const deleteRole = async (role: RbacRole) => {
    if (role.is_system) { alert("Super Admin adalah peran sistem, tidak bisa dihapus."); return; }
    const assigned = users.filter((u) => u.role_id === role.id).length;
    if (assigned > 0 && !confirm("Peran ini dipakai " + assigned + " pengguna. Tetap hapus?")) return;
    if (assigned === 0 && !confirm("Hapus peran " + role.name + " beserta izinnya?")) return;
    const { error } = await supabase.from("rbac_roles").delete().eq("id", role.id);
    if (error) { alert("Gagal menghapus peran: " + error.message); return; }
    const { error: permissionCleanupError } = await supabase.from("rbac_permissions").delete().eq("role_id", role.id);
    if (permissionCleanupError) alert("Peran dihapus, tetapi pembersihan izin lama gagal: " + permissionCleanupError.message);
    const rest = roles.filter((r) => r.id !== role.id);
    setRoles(rest);
    if (activeRoleId === role.id) setActiveRoleId(rest[0]?.id ?? null);
    fetchAll();
  };



  const resetToDefaults = async () => {
    if (!confirm("Kembalikan peran bawaan beserta izinnya? Peran kustom tidak ikut terhapus.")) return;
    setLoading(true);
    const seed = buildRbacSeed(new Date().toISOString());
    let failed = 0;
    for (const r of seed.roles) {
      const { error } = await supabase.from("rbac_roles").upsert({ id: r.id, name: r.name, description: r.description, is_system: r.is_system });
      if (error) failed++;
    }
    // `permissions` dibaca ulang setelah peran bawaan dijamin ada; check remote
    // di server tetap menjadi sumber izin terakhir.
    const { data: currentPermissions, error: permissionsError } = await supabase
      .from("rbac_permissions")
      .select("*");
    if (permissionsError) failed++;
    const existingPermissions = ((currentPermissions as RbacPermission[] | null) || permissions);
    for (const perm of seed.permissions) {
      const ex = existingPermissions.find((x) => x.role_id === perm.role_id && x.module === perm.module);
      const patch = { can_view: perm.can_view, can_create: perm.can_create, can_edit: perm.can_edit, can_delete: perm.can_delete };
      const { error } = ex
        ? await supabase.from("rbac_permissions").update(patch).eq("id", ex.id)
        : await supabase.from("rbac_permissions").insert({ role_id: perm.role_id, module: perm.module, ...patch });
      if (error) failed++;
    }
    await fetchAll();
    setLoading(false);
    setMessage(
      failed === 0
        ? { type: "success", text: "Peran bawaan dikembalikan ke bawaan sistem." }
        : { type: "error", text: `${failed} perubahan gagal disimpan.` }
    );
  };


  // ----- Pengguna -----
  const [editingUserId, setEditingUserId] = useState<number | null>(null);
  const [userName, setUserName] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [userRoleId, setUserRoleId] = useState<number | null>(null);
  const [userActive, setUserActive] = useState(true);
  const [userPassword, setUserPassword] = useState("");
  const [showUserPassword, setShowUserPassword] = useState(false);

  const resetUserForm = () => {
    setEditingUserId(null); setUserName(""); setUserEmail(""); setUserRoleId(null); setUserActive(true); setUserPassword(""); setShowUserPassword(false);
  };

  /**
   * Semua operasi pengguna lewat RPC yang diperiksa DI SERVER memakai token sesi
   * (`supabase/rbac_hardening.sql`). Mengembalikan pesan error, atau null bila sukses.
   */
  const callRbacRpc = async (name: string, args: Record<string, unknown>): Promise<string | null> => {
    const token = getSession()?.token ?? null;
    if (!token) return "Sesi tidak ditemukan. Silakan masuk ulang lewat /login.";
    const { data, error } = await supabase.rpc(name, { p_token: token, ...args });
    if (error) {
      const message = error.message || "Gagal menjalankan operasi RBAC.";
      if (/tidak tersedia|not available/i.test(message)) {
        return `${message} Jalankan migration supabase/rbac_hardening.sql di Supabase SQL Editor.`;
      }
      return message;
    }
    return typeof data === "string" && data ? data : null;
  };

  const saveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = userName.trim();
    const email = userEmail.trim().toLowerCase();
    if (!name || !email) { setMessage({ type: "error", text: "Nama & email wajib diisi." }); return; }
    if (!/^\S+@\S+\.\S+$/.test(email)) { setMessage({ type: "error", text: "Format email tidak valid." }); return; }
    if (users.some((u) => u.email.toLowerCase() === email && u.id !== editingUserId)) {
      setMessage({ type: "error", text: "Email itu sudah dipakai pengguna lain." }); return;
    }
    if (userPassword && userPassword.length < 6) {
      setMessage({ type: "error", text: "Password minimal 6 karakter." }); return;
    }
    if (!editingUserId && !userPassword) {
      setMessage({ type: "error", text: "Password wajib diisi untuk pengguna baru (min. 6 karakter)." }); return;
    }
    setLoading(true);
    const problem = await callRbacRpc("admin_upsert_user", {
      p_user_id: editingUserId ?? null,
      p_name: name,
      p_email: email,
      p_role_id: userRoleId,
      p_is_active: userActive,
      p_password: userPassword,
    });
    setLoading(false);
    if (problem) { setMessage({ type: "error", text: "Gagal menyimpan: " + problem }); return; }
    setMessage({
      type: "success",
      text: editingUserId
        ? "Pengguna diperbarui."
        : "Pengguna ditambahkan — bisa login di /login dengan email & password tadi.",
    });
    resetUserForm();
    await fetchAll();
  };

  /** Ubah hanya peran pengguna dari dropdown di daftar — TANPA menyentuh form,
   * agar tidak menimpa nama/email/status milik pengguna lain (bug closure state). */
  const changeUserRole = async (u: RbacUser, roleId: number | null) => {
    setLoading(true);
    const problem = await callRbacRpc("admin_set_user_role", { p_user_id: u.id, p_role_id: roleId });
    setLoading(false);
    if (problem) setMessage({ type: "error", text: "Gagal mengubah peran: " + problem });
    else fetchAll();
  };

  /** Aksi cepat atur/ubah password dari daftar (tanpa lewat form edit). */
  const quickSetPassword = async (u: RbacUser) => {
    const pw = prompt("Password baru untuk " + u.email + " (min. 6 karakter):");
    if (pw === null) return;
    if (pw.trim().length < 6) { alert("Password minimal 6 karakter."); return; }
    setLoading(true);
    const problem = await callRbacRpc("admin_set_password", { p_user_id: u.id, p_new_password: pw });
    setLoading(false);
    if (problem) alert("Gagal mengatur password: " + problem);
    else { fetchAll(); setMessage({ type: "success", text: "Password " + u.email + " diperbarui." }); }
  };

  const editUser = (u: RbacUser) => {
    setEditingUserId(u.id); setUserName(u.name); setUserEmail(u.email);
    setUserRoleId(u.role_id); setUserActive(u.is_active !== false); setUserPassword("");
  };

  const deleteUser = async (u: RbacUser) => {
    if (!confirm("Hapus pengguna " + u.name + " (" + u.email + ")?")) return;
    const problem = await callRbacRpc("admin_delete_user", { p_user_id: u.id });
    if (problem) alert("Gagal menghapus: " + problem);
    else { if (editingUserId === u.id) resetUserForm(); fetchAll(); }
  };

  const toggleUserActive = async (u: RbacUser) => {
    const problem = await callRbacRpc("admin_upsert_user", {
      p_user_id: u.id,
      p_name: u.name,
      p_email: u.email,
      p_role_id: u.role_id,
      p_is_active: !(u.is_active !== false),
      p_password: "",
    });
    if (problem) alert(problem);
    else fetchAll();
  };

  const cellFor = (module: string, field: "can_view" | "can_create" | "can_edit" | "can_delete") =>
    permissions.find((x) => x.role_id === activeRoleId && x.module === module)?.[field] ?? false;

  return (
    <div className="space-y-4">
      <div className="bg-white p-4 rounded-2xl border shadow-sm flex flex-wrap items-center gap-2">
        <h2 className="text-sm font-bold mr-auto">Pengguna &amp; Hak Akses (RBAC)</h2>
        {(["roles", "users", "guide"] as SubTab[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setSubTab(t)}
            className={`text-xs font-bold px-3 py-1.5 rounded-lg ${subTab === t ? "bg-[#1565C0] text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
          >
            {t === "roles" ? "Peran & Izin" : t === "users" ? "Pengguna" : "Panduan"}
          </button>
        ))}
        <button type="button" onClick={resetToDefaults} disabled={loading} className="text-xs px-3 py-1.5 rounded-lg border text-gray-600 hover:bg-gray-50">
          Kembalikan bawaan
        </button>
      </div>

      {message && (
        <div className={`p-3 rounded-lg text-sm ${message.type === "success" ? "bg-[#DBEAFE] text-[#1565C0]" : "bg-red-100 text-red-700"}`}>
          {message.text}
        </div>
      )}
      {/*PART-ROLES*/}
      {subTab === "roles" && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-2xl border shadow-sm space-y-3 h-fit">
            <h3 className="text-xs font-bold border-b pb-2">Daftar Peran ({roles.length})</h3>
            {roles.map((r) => {
              const n = users.filter((u) => u.role_id === r.id).length;
              const active = r.id === activeRoleId;
              return (
                <div key={r.id} className={`p-2.5 rounded-xl border ${active ? "border-[#1565C0] bg-[#DBEAFE]/50" : "border-gray-100"}`}>
                  <button type="button" onClick={() => setActiveRoleId(r.id)} className="w-full text-left">
                    <p className="text-xs font-bold flex items-center gap-1">
                      {r.name}
                      {r.is_system && <span className="text-[9px] bg-[#142D4E] text-white px-1.5 py-0.5 rounded">SISTEM</span>}
                    </p>
                    {r.description && <p className="text-[10px] text-gray-500 mt-0.5">{r.description}</p>}
                    <p className="text-[10px] text-gray-500 mt-1">{n} pengguna</p>
                  </button>
                  {!r.is_system && (
                    <button type="button" onClick={() => deleteRole(r)} className="text-[10px] text-red-600 hover:underline mt-1">
                      Hapus peran
                    </button>
                  )}
                </div>
              );
            })}
            <div className="border-t pt-3 space-y-2">
              <p className="text-xs font-bold">Tambah Peran Baru</p>
              <input value={newRoleName} onChange={(e) => setNewRoleName(e.target.value)} placeholder="Cth: Koordinator Lapangan" className="w-full border rounded-lg p-2 text-xs" />
              <input value={newRoleDesc} onChange={(e) => setNewRoleDesc(e.target.value)} placeholder="Deskripsi singkat (opsional)" className="w-full border rounded-lg p-2 text-xs" />
              <button type="button" onClick={addRole} disabled={loading} className="w-full bg-[#1565C0] text-white text-xs font-bold px-3 py-2 rounded-lg">
                {loading ? "Menyimpan..." : "Tambah Peran"}
              </button>
            </div>
          </div>

          <div className="lg:col-span-3 bg-white p-4 rounded-2xl border shadow-sm space-y-3 overflow-x-auto">
            <h3 className="text-xs font-bold">
              Matriks Izin: {activeRole ? activeRole.name : "-"}
              {activeRole?.is_system && <span className="ml-2 text-[10px] font-normal text-gray-500">(peran sistem: semua penuh, terkunci)</span>}
            </h3>
            {GROUPS.map((g) => (
              <div key={g}>
                <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mt-2 mb-1">{g}</p>
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left text-[10px] text-gray-500 border-b">
                      <th className="py-1 pr-2 font-medium">Modul</th>
                      <th className="py-1 px-1 text-center font-medium">Lihat</th>
                      <th className="py-1 px-1 text-center font-medium">Tambah</th>
                      <th className="py-1 px-1 text-center font-medium">Ubah</th>
                      <th className="py-1 px-1 text-center font-medium">Hapus</th>
                      <th className="py-1 pl-1 font-medium">Semua</th>
                    </tr>
                  </thead>
                  <tbody>
                    {RBAC_MODULES.filter((m) => m.group === g).map((m) => {
                      const locked = !!activeRole?.is_system;
                      const all = cellFor(m.key, "can_view") && cellFor(m.key, "can_create") && cellFor(m.key, "can_edit") && cellFor(m.key, "can_delete");
                      return (
                        <tr key={m.key} className="border-b border-gray-50 last:border-0">
                          <td className="py-1.5 pr-2">
                            <span className="font-medium" title={m.description}>{m.label}</span>
                          </td>
                          {(["can_view", "can_create", "can_edit", "can_delete"] as const).map((f) => (
                            <td key={f} className="py-1.5 px-1 text-center">
                              <input type="checkbox" disabled={locked || loading} checked={locked ? true : cellFor(m.key, f)} onChange={() => toggleCell(m.key, f)} className="w-4 h-4 accent-[#1565C0]" />
                            </td>
                          ))}
                          <td className="py-1.5 pl-1">
                            <button type="button" disabled={locked || loading} onClick={() => toggleAllForModule(m.key, !all)} className="text-[10px] text-[#1565C0] hover:underline disabled:text-gray-300 disabled:no-underline">
                              {all ? "Cabut" : "Semua"}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ))}
            <p className="text-[10px] text-gray-500 border-t pt-2">
              Perubahan tersimpan otomatis per centang. Lihat = membuka menu. Tambah = data baru. Ubah = edit. Hapus = hapus.
            </p>
          </div>
        </div>
      )}
      {subTab === "users" && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <div className="bg-white p-4 rounded-2xl border shadow-sm space-y-3 h-fit">
            <h3 className="text-xs font-bold border-b pb-2">Tambah Pengguna</h3>
            <label className="block text-xs font-bold">Nama<input value={userName} onChange={(e) => setUserName(e.target.value)} placeholder="Nama lengkap" className="w-full border rounded-lg p-2 mt-1 text-xs font-normal" /></label>
            <label className="block text-xs font-bold">Email<input value={userEmail} onChange={(e) => setUserEmail(e.target.value)} placeholder="nama@organisasi.id" className="w-full border rounded-lg p-2 mt-1 text-xs font-normal" /></label>
            <label className="block text-xs font-bold">{editingUserId ? "Password Baru (opsional)" : "Password (min. 6 karakter)"}
              <span className="relative block mt-1">
                <input
                  type={showUserPassword ? "text" : "password"}
                  value={userPassword}
                  onChange={(e) => setUserPassword(e.target.value)}
                  autoComplete="new-password"
                  required={!editingUserId}
                  minLength={6}
                  placeholder={editingUserId ? "Kosongkan bila tidak diganti" : "Kata sandi untuk login di /login"}
                  className="w-full border rounded-lg p-2 pr-9 text-xs font-normal"
                />
                <button
                  type="button"
                  onClick={() => setShowUserPassword((v) => !v)}
                  title={showUserPassword ? "Sembunyikan password" : "Tampilkan password"}
                  aria-label={showUserPassword ? "Sembunyikan password" : "Tampilkan password"}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700 text-xs"
                >
                  {showUserPassword ? "🙈" : "👁"}
                </button>
              </span>
              <span className="block text-[10px] text-gray-500 font-normal mt-1">
                {editingUserId
                  ? "Biarkan kosong untuk mempertahankan password lama."
                  : "Dipakai untuk masuk di halaman /login. Tersimpan sebagai hash, bukan teks."}
              </span>
            </label>
            <label className="block text-xs font-bold">Aktif
              <input type="checkbox" checked={userActive} onChange={(e) => setUserActive(e.target.checked)} className="ml-2 w-4 h-4 accent-green-600 align-middle" />
              <span className="text-[10px] text-gray-500 font-normal ml-1">nonaktifkan bila ingin mencabut akses sementara</span>
            </label>
            <label className="block text-xs font-bold">Peran<select value={userRoleId ?? ""} onChange={(e) => setUserRoleId(e.target.value ? Number(e.target.value) : null)} className="w-full border rounded-lg p-2 mt-1 text-xs font-normal">
              <option value="">Pilih peran</option>
              {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select></label>
            <button type="button" onClick={(e) => saveUser(e as unknown as React.FormEvent)} disabled={loading} className="w-full bg-[#1565C0] text-white text-xs font-bold px-3 py-2 rounded-lg disabled:opacity-50">
              {loading ? "Menyimpan..." : editingUserId ? "Simpan Perubahan" : "Tambah Pengguna"}
            </button>
            {editingUserId && (
              <button type="button" onClick={resetUserForm} className="w-full text-xs text-gray-500 underline">
                Batal Edit
              </button>
            )}
            <p className="text-[10px] text-gray-500">Akun diaktifkan otomatis. Nonaktifkan lewat tombol Status bila perlu.</p>
          </div>

          <div className="lg:col-span-3 bg-white p-4 rounded-2xl border shadow-sm space-y-3 overflow-x-auto">
            <h3 className="text-xs font-bold">Daftar Pengguna ({users.length})</h3>
            {users.length === 0 ? (
              <p className="text-xs text-gray-500">Belum ada pengguna.</p>
            ) : (
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-[10px] text-gray-500 border-b">
                    <th className="py-1 pr-2 font-medium">Nama</th>
                    <th className="py-1 pr-2 font-medium">Email</th>
                    <th className="py-1 pr-2 font-medium">Peran</th>
                    <th className="py-1 pr-2 font-medium text-center">Status</th>
                    <th className="py-1 font-medium text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id} className="border-b border-gray-50 last:border-0">
                      <td className="py-2 pr-2 font-medium">{u.name}</td>
                      <td className="py-2 pr-2 text-gray-500">{u.email}</td>
                      <td className="py-2 pr-2">
                        <select value={u.role_id ?? ""} onChange={(e) => changeUserRole(u, e.target.value ? Number(e.target.value) : null)} disabled={loading} className="border rounded-lg p-1 text-xs">
                          <option value="">Tanpa peran</option>
                          {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                        </select>
                      </td>
                      <td className="py-2 pr-2 text-center">
                        <button type="button" onClick={() => toggleUserActive(u)} disabled={loading} title="Klik untuk aktif/nonaktif" className={`text-[10px] font-bold px-2 py-1 rounded-full ${u.is_active === false ? "bg-gray-100 text-gray-500" : "bg-[#DBEAFE] text-[#1565C0]"}`}>
                          {u.is_active === false ? "Nonaktif" : "Aktif"}
                        </button>
                      </td>
                      <td className="py-2 text-right whitespace-nowrap">
                        <button type="button" onClick={() => quickSetPassword(u)} disabled={loading} title="Ganti password akun ini" className="text-[#1565C0] text-[11px] hover:underline disabled:text-gray-300 mr-2">Password</button>
                        <button type="button" onClick={() => editUser(u)} disabled={loading} className="text-[#1565C0] text-[11px] hover:underline disabled:text-gray-300 mr-2">Edit</button>
                        <button type="button" onClick={() => deleteUser(u)} disabled={loading} className="text-red-600 text-[11px] hover:underline disabled:text-gray-300">Hapus</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <p className="text-[10px] text-gray-500 border-t pt-2">Mengganti peran langsung memperbarui hak akses pengguna. Tanpa peran = tidak bisa buka menu apa pun.</p>
          </div>
        </div>
      )}
      {subTab === "guide" && (
        <div className="bg-white p-6 rounded-2xl border shadow-sm space-y-4 text-xs text-gray-600 max-w-4xl">
          <h3 className="text-sm font-bold text-gray-900">Panduan Struktur Hak Akses (RBAC)</h3>
          <div>
            <p className="font-bold text-gray-800 mb-1">1. Konsep dasar</p>
            <p>Setiap <b>Pengguna</b> memegang tepat <b>1 Peran</b>. Setiap peran punya <b>matriks izin</b> per <b>modul</b> (menu admin) dengan 4 aksi: <b>Lihat</b> (membuka menu), <b>Tambah</b>, <b>Ubah</b>, <b>Hapus</b>. Tanpa centang Lihat, menu tidak bisa dibuka.</p>
          </div>
          <div>
            <p className="font-bold text-gray-800 mb-1">2. Kategori peran bawaan</p>
            <ul className="list-disc ml-5 space-y-1">
              <li><b>Super Admin</b> (sistem, terkunci) — penuh di 22 modul termasuk menu ini. Simpan untuk darurat.</li>
              <li><b>Admin Konten</b> — operasional konten penuh tanpa pengaturan sistem & tanpa menu ini.</li>
              <li><b>Editor</b> — menulis berita/cerita/dokumentasi/galeri (tambah + ubah, tanpa hapus).</li>
              <li><b>Viewer</b> — lihat semua menu tanpa bisa mengubah (monitoring/donor).</li>
            </ul>
          </div>
          <div>
            <p className="font-bold text-gray-800 mb-1">3. Alur kerja</p>
            <p>Buat peran kustom bila perlu → centang izin di tab Peran &amp; Izin (tersimpan otomatis) → tambahkan pengguna &amp; tetapkan perannya → uji dengan peran tersebut.</p>
          </div>
          <div className="bg-[#DBEAFE] border border-[#DBEAFE] rounded-xl p-3">
            <p className="font-bold text-[#1565C0] mb-1">Catatan keamanan</p>
            <p>Hanya Super Admin yang memegang modul ini secara bawaan. Saat database Supabase baru dibuat, jalankan <code className="bg-white px-1 rounded">supabase/rbac.sql</code> agar struktur &amp; seed permanen di server.</p>
          </div>
        </div>
      )}
    </div>
  );
}

