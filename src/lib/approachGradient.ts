/** Normalisasi warna lama tersimpan di DB/recovered-data tanpa mengubah database. */
export function approachGradient(color: string | undefined): string {
  const value = (color || "").trim();
  if (!value) return "from-[#026FA8] to-[#0D3B66]";
  return value
    .replace(/from-blue-\d+/, "from-[#026FA8]")
    .replace(/to-blue-\d+/, "to-[#0D3B66]")
    .replace(/from-(emerald|green)-\d+/, "from-[#10B981]")
    .replace(/to-(emerald|green)-\d+/, "to-[#026FA8]")
    .replace(/from-(purple|indigo|violet)-\d+/, "from-[#0D3B66]")
    .replace(/to-(purple|indigo|violet)-\d+/, "to-[#026FA8]")
    .replace(/from-(amber|orange)-\d+/, "from-[#026FA8]")
    .replace(/to-(amber|orange)-\d+/, "to-[#10B981]");
}
