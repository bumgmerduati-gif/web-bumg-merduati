import Barcode from "@/components/Barcode";

/**
 * Label inventaris aset (88 mm) siap tempel: identitas singkat + barcode.
 *
 * Dipakai oleh Panel Admin → Aset & Inventaris saat mencetak label lewat
 * `window.print()`, jadi tidak perlu library PDF.
 */
export default function AssetLabel({
  asset,
  unitName,
}: {
  asset: { inventory_code: string; name: string; category?: string | null; location?: string | null };
  /** Nama unit usaha pemilik aset; "BUMG" bila milik lembaga. */
  unitName: string;
}) {
  // Bagian yang sama tidak diulang ("Kantor BUMG · BUMG" → "Kantor BUMG").
  const meta = [...new Set([asset.category, asset.location, unitName])]
    .filter((part): part is string => Boolean(part && part.trim()))
    .join(" · ");

  return (
    <div className="asset-label w-[88mm] rounded-lg border border-slate-300 bg-white px-3 py-2">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[8px] font-bold uppercase tracking-[0.12em] text-[#1565C0]">
          BUMG Taman Siswa Merduati
        </span>
        <span className="text-[8px] uppercase tracking-wide text-slate-400">Inventaris</span>
      </div>
      <p className="mt-0.5 truncate text-[12px] font-bold leading-snug text-slate-900">{asset.name}</p>
      <p className="truncate text-[8px] text-slate-500">{meta}</p>
      <div className="mt-1.5 flex justify-center">
        <Barcode value={asset.inventory_code} height={46} moduleWidth={1.4} />
      </div>
    </div>
  );
}
