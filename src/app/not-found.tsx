import Link from "next/link";

/**
 * Halaman 404 global. Dibungkus root layout (Navbar + Footer ikut tampil)
 * dan juga menjadi `out/404.html` pada `output: "export"` sehingga host
 * statis bisa menyajikannya untuk URL yang tidak dikenal.
 */
export default function NotFound() {
  return (
    <main className="min-h-[70vh] flex items-center justify-center bg-gray-50 px-4 py-16">
      <div className="max-w-xl w-full text-center space-y-6">
        <p className="text-7xl font-black text-[#1d4e89]/15 select-none">404</p>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#1d4e89]">
          Halaman tidak ditemukan
        </h1>
        <p className="text-sm text-gray-600 leading-relaxed">
          Halaman yang Anda cari tidak ada atau sudah dipindahkan. Silakan
          kembali ke beranda atau pilih tautan cepat di bawah ini.
        </p>

        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link
            href="/"
            className="bg-[#1d4e89] hover:bg-[#153a66] text-white text-xs font-bold px-6 py-3 rounded-xl transition-all shadow"
          >
            Kembali ke Beranda
          </Link>
          <Link
            href="/berita/"
            className="bg-white hover:bg-gray-100 text-[#1d4e89] border border-[#1d4e89]/30 text-xs font-bold px-6 py-3 rounded-xl transition-all"
          >
            Berita Terbaru
          </Link>
          <Link
            href="/program/"
            className="bg-white hover:bg-gray-100 text-[#1d4e89] border border-[#1d4e89]/30 text-xs font-bold px-6 py-3 rounded-xl transition-all"
          >
            Program Kami
          </Link>
          <Link
            href="/kontak/"
            className="bg-white hover:bg-gray-100 text-[#1d4e89] border border-[#1d4e89]/30 text-xs font-bold px-6 py-3 rounded-xl transition-all"
          >
            Hubungi Kami
          </Link>
        </div>
      </div>
    </main>
  );
}
