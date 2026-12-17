/** Warna konsisten per jenis program di peta intervensi + legenda + filter. */
export const PROGRAM_COLORS: Record<string, string> = {
  "Pendampingan Sosial": "#026FA8",
  "Edukasi & Pelatihan": "#10B981",
  "Advokasi Hak": "#0D3B66",
  "Kesehatan & Gizi": "#E6F2FB",
  "Pemberdayaan Ekonomi": "#026FA8",
  "Mitigasi Bencana": "#10B981",
};

export function getProgramColor(type: string): string {
  return PROGRAM_COLORS[type] || "#026FA8";
}
