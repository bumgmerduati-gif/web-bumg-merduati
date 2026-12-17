"use client";

import React from "react";
import type { TeamMember } from "@/types";

interface Props {
  team: TeamMember[];
  memberName: string;
  setMemberName: (v: string) => void;
  memberPos: string;
  setMemberPos: (v: string) => void;
  memberCat: string;
  setMemberCat: (v: string) => void;
  memberBio: string;
  setMemberBio: (v: string) => void;
  memberOrder: number;
  setMemberOrder: (v: number) => void;
  memberImage: File | null;
  setMemberImage: (f: File | null) => void;
  memberCredit: string;
  setMemberCredit: (v: string) => void;
  loading: boolean;
  handleAddTeamMember: (e: React.FormEvent) => Promise<void>;
  handleUpdateTeamMember?: (e: React.FormEvent) => Promise<void>;
  handleStartEditTeamMember?: (member: TeamMember) => void;
  handleCancelEditTeamMember?: () => void;
  editingMemberId?: number | null;
  currentMemberImageUrl?: string;
  handleDelete: (table: string, id: number, callback: () => void) => void;
  fetchTeam: () => void;
  handleToggleVisibility: (member: TeamMember) => Promise<void>;
}

export default function TeamManager({
  team,
  memberName,
  setMemberName,
  memberPos,
  setMemberPos,
  memberCat,
  setMemberCat,
  memberBio,
  setMemberBio,
  memberOrder,
  setMemberOrder,
  memberImage,
  setMemberImage,
  memberCredit,
  setMemberCredit,
  loading,
  handleAddTeamMember,
  handleUpdateTeamMember,
  handleStartEditTeamMember,
  handleCancelEditTeamMember,
  editingMemberId,
  currentMemberImageUrl,
  handleDelete,
  fetchTeam,
  handleToggleVisibility,
}: Props) {
  const isEditing = editingMemberId !== null && editingMemberId !== undefined;
  
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <form onSubmit={isEditing ? handleUpdateTeamMember : handleAddTeamMember} className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4 h-fit">
        <div className="flex justify-between border-b pb-2">
          <h2 className="text-sm font-bold text-gray-900">{isEditing ? "Edit Anggota Tim" : "Tambah Anggota Tim"}</h2>
          {isEditing && (
            <button
              type="button"
              onClick={handleCancelEditTeamMember}
              className="text-xs text-red-600 hover:text-red-800 font-bold"
            >
              Batal
            </button>
          )}
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">Nama Lengkap & Gelar</label>
          <input
            type="text"
            required
            value={memberName}
            onChange={(e) => setMemberName(e.target.value)}
            className="w-full border rounded-lg p-2 text-xs"
            placeholder="Contoh: Dr. Cut Rahmah, M.Si."
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">Jabatan</label>
          <input
            type="text"
            required
            value={memberPos}
            onChange={(e) => setMemberPos(e.target.value)}
            className="w-full border rounded-lg p-2 text-xs"
            placeholder="Contoh: Ketua Umum / Direktur Eksekutif"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">Kategori Tingkat</label>
          <select
            value={memberCat}
            onChange={(e) => setMemberCat(e.target.value)}
            className="w-full border rounded-lg p-2 text-xs"
          >
            <option value="Dewan Pembina & Pengawas">Dewan Pembina & Pengawas</option>
            <option value="Pengurus Harian">Pengurus Harian</option>
            <option value="Staf & Tim Lapangan">Staf & Tim Lapangan</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">Biografi Singkat</label>
          <textarea
            rows={3}
            value={memberBio}
            onChange={(e) => setMemberBio(e.target.value)}
            className="w-full border rounded-lg p-2 text-xs"
            placeholder="Latar belakang pengalaman / kompetensi..."
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">Urutan Tampil (0 = Paling Atas)</label>
          <input
            type="number"
            value={memberOrder}
            onChange={(e) => setMemberOrder(parseInt(e.target.value) || 0)}
            className="w-full border rounded-lg p-2 text-xs"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">Foto Profil{isEditing ? " (opsional)" : ""}</label>
          {isEditing && currentMemberImageUrl && (
            <div className="mb-2 p-2 bg-gray-50 rounded-lg">
              <img src={currentMemberImageUrl} alt="Preview" className="w-full h-24 object-cover rounded" />
            </div>
          )}
          <input
            type="file"
            accept="image/*"
            onChange={(e) => setMemberImage(e.target.files?.[0] || null)}
            className="w-full text-xs text-gray-500"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">Sumber / Kredit Gambar</label>
          <input
            type="text"
            value={memberCredit}
            onChange={(e) => setMemberCredit(e.target.value)}
            className="w-full border rounded-lg p-2 text-xs"
            placeholder="Contoh: Dokumentasi BUMG Taman Siswa Merduati"
          />
          <p className="text-[10px] text-gray-500 mt-1">Akan ditampilkan di sisi kiri gambar.</p>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="bg-[#1565C0] text-white font-bold text-xs px-4 py-2 rounded-lg w-full hover:bg-[#142D4E]"
        >
          {loading ? "Menyimpan..." : isEditing ? "Simpan Perubahan" : "Simpan Anggota Tim"}
        </button>
      </form>

      <div className="md:col-span-2 bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4">
        <h2 className="text-sm font-bold text-gray-900 border-b pb-2">Daftar Tim Organisasi</h2>

        {team.length === 0 ? (
          <p className="text-xs text-gray-500 py-4 text-center">Belum ada anggota tim terdaftar.</p>
        ) : (
          <div className="divide-y space-y-3 pt-2">
            {team.map((m) => (
              <div key={m.id} className="pt-3 flex items-start justify-between gap-4">
                <div className="flex gap-3 items-start flex-1">
                  {m.image_url ? (
                    <img
                      src={m.image_url}
                      alt={m.name}
                      className="w-10 h-10 rounded-full object-cover border flex-shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center text-xs font-bold text-gray-500 flex-shrink-0">
                      {m.name.charAt(0)}
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <span className="text-[10px] bg-[#DBEAFE] text-[#1565C0] font-bold px-2 py-0.5 rounded inline-block">
                      {m.role_category}
                    </span>
                    <h3 className="text-xs font-bold text-gray-800 mt-1">{m.name}</h3>
                    <p className="text-xs text-gray-500">{m.position}</p>
                    {m.bio && (
                      <p className="text-xs text-gray-500 mt-1 line-clamp-2">{m.bio}</p>
                    )}
                    {m.credit && (
                      <p className="text-[10px] text-gray-500 mt-0.5">📷 {m.credit}</p>
                    )}
                  </div>
                </div>
                <div className="flex gap-2 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => handleToggleVisibility(m)}
                    className={`text-xs font-bold hover:underline ${m.is_visible === false ? "text-[#1565C0]" : "text-[#1565C0]"}`}
                  >
                    {m.is_visible === false ? "Tampilkan" : "Sembunyikan"}
                  </button>
                  <button
                    onClick={() => handleStartEditTeamMember && handleStartEditTeamMember(m)}
                    className="text-[#1565C0] text-xs font-bold hover:underline"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => handleDelete("team_members", m.id, fetchTeam)}
                    className="text-red-600 text-xs font-bold hover:underline"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}