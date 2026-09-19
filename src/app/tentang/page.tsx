"use client";

import { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

function TentangContent() {
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState("about");

  useEffect(() => {
    if (tabParam) {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  const menuItems = [
    { id: "about", label: "TENTANG TIMANG" },
    { id: "vision", label: "VISI DAN MISI" },
    { id: "legal", label: "STATUS HUKUM & TATA KELOLA" },
    { id: "principles", label: "EMPAT PRINSIP PANDUAN KAMI" },
    { id: "geography", label: "WILAYAH KERJA" },
    { id: "summary", label: "RINGKASAN PENGALAMAN LAPANGAN TERDOKUMENTASI" },
    { id: "experiences", label: "PENGALAMAN TERPILIH" },
    { id: "leadership", label: "KEPEMIMPINAN DAN KAPASITAS TEKNIS ORGANISASI" },
    { id: "partnership", label: "KEMITRAAN LOKAL KAMI" },
    { id: "direction", label: "ARAH STRATEGIS KAMI" },
    { id: "relevance", label: "MENGAPA TIMANG RELEVAN UNTUK AKSI LINGKUNGAN BERBASIS MASYARAKAT" },
    { id: "contact", label: "KONTAK & REFERENSI" },
  ];

  return (
    <main className="min-h-screen bg-[#f8f9fa] py-12 md:py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        <Link 
          href="/" 
          className="inline-flex items-center text-sm font-semibold text-[#1d4e89] hover:underline mb-8 uppercase tracking-wider"
        >
          &larr; KEMBALI KE BERANDA
        </Link>

        <div className="border-b border-[#1d4e89]/10 pb-6 mb-10">
          <span className="text-[#1d4e89] font-bold text-xs uppercase tracking-widest bg-[#1d4e89]/10 px-3 py-1 rounded-full">
            PROFIL RESMI ORGANISASI
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#1d4e89] mt-3 uppercase">
            PROFIL LENGKAP LSM TIMANG
          </h1>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          <div className="lg:col-span-4 bg-white p-3 rounded-2xl border border-[#1d4e89]/10 shadow-sm sticky top-24">
            <h2 className="text-xs font-bold text-[#1d4e89] uppercase tracking-wider px-3 py-2 border-b border-[#1d4e89]/10 mb-2">
              DAFTAR SUB-JUDUL PROFIL
            </h2>
            <nav className="space-y-1">
              {menuItems.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs sm:text-sm transition-all flex items-center justify-between uppercase tracking-wide ${
                      isActive
                        ? "bg-[#1d4e89] text-white shadow-sm font-extrabold"
                        : "text-[#1f2937]/80 font-bold hover:bg-[#1d4e89]/5 hover:text-[#1d4e89]"
                    }`}
                  >
                    <span>{item.label}</span>
                    {isActive && <span className="ml-2 font-bold">&rarr;</span>}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="lg:col-span-8 bg-white p-6 sm:p-10 rounded-2xl border border-[#1d4e89]/10 shadow-sm min-h-[500px]">
            
            {/* 1. TENTANG TIMANG */}
            {activeTab === "about" && (
              <div className="space-y-4">
                <h2 className="text-2xl font-bold text-[#1d4e89] border-b pb-3 uppercase">I. ABOUT TIMANG</h2>
                <p className="text-sm leading-relaxed text-[#1f2937]/80">
                  LSM Timang is an Aceh-based Indonesian non-profit organization that began its community work in 2007 and formalized its legal status through registration with the Ministry of Law and Human Rights of the Republic of Indonesia in 2025.
                </p>
                <p className="text-sm leading-relaxed text-[#1f2937]/80">
                  Between 2007 and 2025, Timang operated as a locally established, community-based organization with an operational structure, implementing community-focused programs and building partnerships across Aceh prior to formalizing its legal status in 2025.
                </p>
                <p className="text-sm leading-relaxed text-[#1f2937]/80">
                  For nearly two decades, Timang has worked with communities and local institutions across Aceh on post-disaster recovery, access to clean water, community resilience, livelihoods, social inclusion, and community-based development.
                </p>
              </div>
            )}

            {/* 2. VISI DAN MISI */}
            {activeTab === "vision" && (
              <div className="space-y-6">
                <h2 className="text-2xl font-bold text-[#1d4e89] border-b pb-3 uppercase">II. VISION AND MISSION</h2>
                <div>
                  <h3 className="text-lg font-bold text-[#1f2937] mb-2 uppercase">Vision</h3>
                  <div className="bg-[#1d4e89]/5 p-4 rounded-xl border border-[#1d4e89]/10 italic text-sm text-[#1d4e89]">
                    &ldquo;Resilient and inclusive communities in Aceh that are empowered to manage disaster and climate-related risks, sustain their livelihoods, and meaningfully participate in decisions affecting their communities and natural resources.&rdquo;
                  </div>
                </div>
                <div>
                  <h3 className="text-lg font-bold text-[#1f2937] mb-3 uppercase">Mission</h3>
                  <ul className="space-y-3 text-sm text-[#1f2937]/80">
                    <li className="flex items-start gap-2">
                      <span className="text-[#1d4e89] font-bold">&bull;</span>
                      <span>Deliver timely, community-centred recovery and WASH assistance following disasters in Aceh.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-[#1d4e89] font-bold">&bull;</span>
                      <span>Strengthen local systems and household livelihoods for future shocks.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-[#1d4e89] font-bold">&bull;</span>
                      <span>Promote meaningful participation of women, persons with disabilities, and marginalized groups.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-[#1d4e89] font-bold">&bull;</span>
                      <span>Advance practical climate adaptation, environmental protection, and sustainable natural resource management.</span>
                    </li>
                  </ul>
                </div>
              </div>
            )}

            {/* 3. STATUS HUKUM & TATA KELOLA */}
            {activeTab === "legal" && (
              <div className="space-y-4">
                <h2 className="text-2xl font-bold text-[#1d4e89] border-b pb-3 uppercase">III. LEGAL STATUS & GOVERNANCE</h2>
                <div className="space-y-3 text-sm text-[#1f2937]/80">
                  <p><strong>LEGAL STATUS:</strong> Registered with the Ministry of Law and Human Rights of the Republic of Indonesia in 2025.</p>
                  <p><strong>GOVERNING BODY:</strong> Board of Directors & Advisors.</p>
                  <p><strong>OVERSIGHT MECHANISMS:</strong> Operational managers supervision and compliance protocols to ensure institutional transparency.</p>
                </div>
              </div>
            )}

            {/* 4. EMPAT PRINSIP PANDUAN KAMI */}
            {activeTab === "principles" && (
              <div className="space-y-6">
                <h2 className="text-2xl font-bold text-[#1d4e89] border-b pb-3 uppercase">IV. OUR FOUR GUIDING PRINCIPLES</h2>
                <div className="space-y-4">
                  <div className="p-4 bg-[#f8f9fa] rounded-xl border border-[#1d4e89]/10">
                    <h3 className="font-bold text-[#1d4e89] mb-1 uppercase">1. Collaboration</h3>
                    <p className="text-xs sm:text-sm text-[#1f2937]/80">Building locally owned solutions with communities, governments, and partners.</p>
                  </div>
                  <div className="p-4 bg-[#f8f9fa] rounded-xl border border-[#1d4e89]/10">
                    <h3 className="font-bold text-[#1d4e89] mb-1 uppercase">2. Sustainability</h3>
                    <p className="text-xs sm:text-sm text-[#1f2937]/80">Promoting solutions maintained and managed by communities beyond external support.</p>
                  </div>
                  <div className="p-4 bg-[#f8f9fa] rounded-xl border border-[#1d4e89]/10">
                    <h3 className="font-bold text-[#1d4e89] mb-1 uppercase">3. Inclusion</h3>
                    <p className="text-xs sm:text-sm text-[#1f2937]/80">Ensuring women, youth, persons with disabilities, and older persons meaningfully contribute.</p>
                  </div>
                  <div className="p-4 bg-[#f8f9fa] rounded-xl border border-[#1d4e89]/10">
                    <h3 className="font-bold text-[#1d4e89] mb-1 uppercase">4. Resilience</h3>
                    <p className="text-xs sm:text-sm text-[#1f2937]/80">Strengthening capacity to withstand and adapt to disasters and climate risks.</p>
                  </div>
                </div>
              </div>
            )}

            {/* 5. WILAYAH KERJA */}
            {activeTab === "geography" && (
              <div className="space-y-4">
                <h2 className="text-2xl font-bold text-[#1d4e89] border-b pb-3 uppercase">V. GEOGRAPHIC AREAS OF WORK</h2>
                <ul className="space-y-2 text-sm text-[#1f2937]/80">
                  <li><strong>• ACEH BESAR:</strong> Livelihood support and training activities (2007).</li>
                  <li><strong>• ACEH TAMIANG:</strong> Emergency assistance, clean water restoration, well rehabilitation, and post-flood recovery.</li>
                  <li><strong>• PIDIE JAYA:</strong> Post-flood recovery, well rehabilitation, clean water infrastructure, Cash for Work, and women enterprise development.</li>
                  <li><strong>• EAST ACEH:</strong> Construction of borehole facilities for community access to clean water.</li>
                </ul>
              </div>
            )}

            {/* 6. RINGKASAN PENGALAMAN LAPANGAN TERDOKUMENTASI */}
            {activeTab === "summary" && (
              <div className="space-y-4">
                <h2 className="text-2xl font-bold text-[#1d4e89] border-b pb-3 uppercase">VI. SUMMARY OF DOCUMENTED FIELD EXPERIENCE</h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className="bg-[#1d4e89] text-white uppercase">
                        <th className="p-3">Indicator</th>
                        <th className="p-3">Total to date</th>
                        <th className="p-3">Source activities</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 bg-[#f8f9fa]">
                      <tr><td className="p-3 font-semibold">Wells cleaned / rehabilitated</td><td className="p-3 font-bold text-[#1d4e89]">171 wells</td><td className="p-3">Aceh Tamiang, Pidie Jaya Cash for Work, Meunasah Bie</td></tr>
                      <tr><td className="p-3 font-semibold">Borehole facilities constructed</td><td className="p-3 font-bold text-[#1d4e89]">5 boreholes</td><td className="p-3">Kampung Perdamaian, East Aceh, Pidie Jaya</td></tr>
                      <tr><td className="p-3 font-semibold">Community water systems deployed</td><td className="p-3 font-bold text-[#1d4e89]">5 units</td><td className="p-3">4 stationary + 1 mobile unit (Aceh Tamiang)</td></tr>
                      <tr><td className="p-3 font-semibold">Water enterprise established</td><td className="p-3 font-bold text-[#1d4e89]">1 enterprise</td><td className="p-3">Puleh Grah / RO facility (Dayah Kruet, Pidie Jaya)</td></tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* 7. PENGALAMAN TERPILIH */}
            {activeTab === "experiences" && (
              <div className="space-y-6">
                <h2 className="text-2xl font-bold text-[#1d4e89] border-b pb-3 uppercase">VII. SELECTED EXPERIENCE</h2>
                <div className="space-y-4 text-xs sm:text-sm text-[#1f2937]/80">
                  <div className="border-b pb-3">
                    <h3 className="font-bold text-[#1d4e89] uppercase">1. Post-Flood Clean Water Recovery — Aceh Tamiang</h3>
                    <p className="mt-1">Supported by Kyeema Foundation. Deployed water units and rehabilitated wells.</p>
                  </div>
                  <div className="border-b pb-3">
                    <h3 className="font-bold text-[#1d4e89] uppercase">2. Clean Water Support — East Aceh and Pidie Jaya</h3>
                    <p className="mt-1">Constructed medium-depth borehole facilities in Gampong Seumanah Jaya, Beuringen, and Dayah Kruet.</p>
                  </div>
                </div>
              </div>
            )}

            {/* 8. KEPEMIMPINAN DAN KAPASITAS TEKNIS ORGANISASI */}
            {activeTab === "leadership" && (
              <div className="space-y-4">
                <h2 className="text-2xl font-bold text-[#1d4e89] border-b pb-3 uppercase">VIII. ORGANIZATIONAL LEADERSHIP & TECHNICAL CAPACITY</h2>
                <div className="grid grid-cols-1 gap-3 text-xs sm:text-sm">
                  <div className="p-3 bg-[#f8f9fa] rounded-lg border">
                    <span className="font-bold text-[#1d4e89]">KAMARUDDIN RIMBA</span> — Managing Director
                  </div>
                  <div className="p-3 bg-[#f8f9fa] rounded-lg border">
                    <span className="font-bold text-[#1d4e89]">TEUKU BUDI HERMAWAN</span> — Head of Landscape & Sustainable Commodities Unit
                  </div>
                  <div className="p-3 bg-[#f8f9fa] rounded-lg border">
                    <span className="font-bold text-[#1d4e89]">FITHRI SAIFA</span> — Head of MEARL Unit
                  </div>
                  <div className="p-3 bg-[#f8f9fa] rounded-lg border">
                    <span className="font-bold text-[#1d4e89]">IMAM MUNANDAR</span> — Senior Landscape, GIS & Climate Specialist
                  </div>
                  <div className="p-3 bg-[#f8f9fa] rounded-lg border">
                    <span className="font-bold text-[#1d4e89]">CUT YUNISNA</span> — Finance, Operations & Compliance Manager
                  </div>
                </div>
              </div>
            )}

            {/* 9. KEMITRAAN LOKAL KAMI */}
            {activeTab === "partnership" && (
              <div className="space-y-4">
                <h2 className="text-2xl font-bold text-[#1d4e89] border-b pb-3 uppercase">IX. OUR LOCAL PARTNERSHIPS</h2>
                <p className="text-sm leading-relaxed text-[#1f2937]/80">
                  Collaboration with organizations such as <strong>Kyeema Foundation, Yayasan HAkA, Leuser International Foundation, and International Organization for Migration (IOM)</strong>.
                </p>
              </div>
            )}

            {/* 10. ARAH STRATEGIS KAMI */}
            {activeTab === "direction" && (
              <div className="space-y-4">
                <h2 className="text-2xl font-bold text-[#1d4e89] border-b pb-3 uppercase">X. OUR DIRECTION</h2>
                <p className="text-sm leading-relaxed text-[#1f2937]/80">
                  Connecting community resilience, WASH, and disaster recovery with sustainable land management, agroforestry, and ecosystem restoration.
                </p>
              </div>
            )}

            {/* 11. MENGAPA TIMANG RELEVAN UNTUK AKSI LINGKUNGAN BERBASIS MASYARAKAT */}
            {activeTab === "relevance" && (
              <div className="space-y-4">
                <h2 className="text-2xl font-bold text-[#1d4e89] border-b pb-3 uppercase">XI. WHY TIMANG IS RELEVANT TO GRASSROOTS ENVIRONMENTAL ACTION</h2>
                <p className="text-sm leading-relaxed text-[#1f2937]/80">
                  Practical foundation in community engagement for climate-resilient livelihoods and local natural resource protection.
                </p>
              </div>
            )}

            {/* 12. KONTAK & REFERENSI */}
            {activeTab === "contact" && (
              <div className="space-y-4">
                <h2 className="text-2xl font-bold text-[#1d4e89] border-b pb-3 uppercase">XII. CONTACT & REFERENCES</h2>
                <div className="space-y-2 text-sm text-[#1f2937]/80">
                  <p><strong>CONTACT PERSON:</strong> Kamaruddin Rimba</p>
                  <p><strong>PARTNER REFERENCES:</strong> Available upon request (Kyeema Foundation, Yayasan HAkA, LIF)</p>
                </div>
              </div>
            )}

          </div>

        </div>

      </div>
    </main>
  );
}

export default function TentangPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-sm font-bold">LOADING PROFIL TIMANG...</div>}>
      <TentangContent />
    </Suspense>
  );
}