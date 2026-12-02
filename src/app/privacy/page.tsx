import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck, Camera, Database, EyeOff, Lock, RefreshCw } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { buildBreadcrumbSchema, buildPageMetadata } from "@/lib/seo-config";

export const metadata: Metadata = buildPageMetadata({
  title: "Kebijakan Privasi & Kepatuhan UU PDP",
  description:
    "Kebijakan privasi, prinsip Privacy-by-Design (UU PDP), sumber dataset publik akademik McAuley-Lab/Amazon-Reviews-2023, dan keamanan foto Vision AI pada platform B2B look.u (looku.site).",
  path: "/privacy",
});

const privacyBreadcrumb = buildBreadcrumbSchema([
  { name: "Beranda look.u", path: "/" },
  { name: "Kebijakan Privasi", path: "/privacy" },
]);

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F7] text-[#141414]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(privacyBreadcrumb) }}
      />
      <Navbar />

      <main className="flex-1 w-full max-w-4xl mx-auto px-5 sm:px-8 py-10 sm:py-14 space-y-10">
        {/* Header */}
        <div className="space-y-3 border-b border-black/[0.08] pb-8">
          <div className="inline-flex items-center gap-2 text-xs font-medium text-[#B85D3B]">
            <ShieldCheck className="w-4 h-4" />
            <span>Kebijakan Privasi &amp; Perlindungan Data (UU PDP)</span>
          </div>
          <h1 className="font-semibold tracking-[-0.025em] text-3xl sm:text-4xl text-[#141414]">
            Kebijakan Privasi &amp; Tata Kelola Data B2B
          </h1>
          <p className="text-sm text-[#66635E] leading-relaxed">
            Terakhir diperbarui: 2 Desember 2026 · Berlaku untuk seluruh layanan web dan analitik{" "}
            <strong className="text-[#141414]">look.u</strong> pada domain{" "}
            <span className="font-mono text-[#141414]">https://looku.site</span>.
          </p>
        </div>

        {/* Highlight Banner */}
        <div className="bg-white border border-black/[0.08] rounded-2xl p-6 flex flex-col sm:flex-row gap-4 items-start">
          <div className="w-11 h-11 rounded-xl bg-[#EDF5F0] text-[#1F5E3B] flex items-center justify-center shrink-0">
            <EyeOff className="w-5 h-5" />
          </div>
          <div className="space-y-1.5">
            <h2 className="font-semibold text-base text-[#141414]">
              Prinsip Privacy-by-Design: Nol Penyimpanan Foto &amp; Nol Fabrikasi Data Pribadi
            </h2>
            <p className="text-xs sm:text-sm text-[#66635E] leading-relaxed">
              Foto pakaian yang diunggah ke fitur Vision Mix &amp; Match hanya diproses sementara di
              memori inferensi untuk pencocokan katalog dan tidak pernah disimpan permanen di server
              kami. Seluruh pemodelan Machine Learning B2B mematuhi prinsip integritas data dengan
              tidak mengarang atribut pribadi (seperti usia individu pembeli) yang tidak terdapat
              pada dataset publik.
            </p>
          </div>
        </div>

        {/* Sections */}
        <div className="space-y-6 text-sm text-[#4A4844] leading-relaxed">
          <section className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-3">
            <h2 className="font-semibold text-lg text-[#141414] flex items-center gap-2.5">
              <Database className="w-4 h-4 text-[#B85D3B]" />
              <span>1. Sumber Dataset Publik Akademik &amp; Kepatuhan UU PDP</span>
            </h2>
            <p>
              Seluruh katalog aktif 1.000 SKU, pelatihan 15 model Machine Learning (8.156 SKU bersih
              dan 16.326 transaksi <em>verified purchase</em>), serta evaluasi Hybrid RAG bersumber
              tunggal dari dataset riset publik resmi{" "}
              <strong className="text-[#141414]">McAuley-Lab/Amazon-Reviews-2023</strong> kategori{" "}
              <code className="font-mono text-xs text-[#141414]">Clothing_Shoes_and_Jewelry</code>{" "}
              (Hou et al., 2024, UC San Diego).
            </p>
            <p className="text-xs text-[#66635E]">
              Sesuai Undang-Undang Pelindungan Data Pribadi (UU PDP) dan kebijakan privasi data
              global, dataset tersebut tidak memuat kolom usia atau identitas pribadi pembeli.
              Segmentasi ML pada <code>/analytics</code> murni menganalisis portofolio produk B2B,
              sedangkan demografi rentang usia responden Indonesia hanya dihimpun secara sukarela
              dan anonim melalui survei primer <code>/kuesioner</code>.
            </p>
          </section>

          <section className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-3">
            <h2 className="font-semibold text-lg text-[#141414] flex items-center gap-2.5">
              <Camera className="w-4 h-4 text-[#B85D3B]" />
              <span>2. Pemrosesan Sementara Foto Vision AI</span>
            </h2>
            <p>
              Saat pengguna mengunggah foto pakaian pada Asisten AI (<code>/</code>), gambar
              dikompresi di sisi peramban lalu dikirim terenkripsi (HTTPS) untuk mengekstrak atribut
              visual (kategori, warna dominan, dan material) guna mencocokkan pasangan dari 1.000 SKU
              katalog. Berkas gambar langsung dibuang dari memori setelah respons dihasilkan.
            </p>
          </section>

          <section className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-3">
            <h2 className="font-semibold text-lg text-[#141414] flex items-center gap-2.5">
              <Lock className="w-4 h-4 text-[#B85D3B]" />
              <span>3. Penyimpanan Lokal (LocalStorage) &amp; Survei SUS (Supabase)</span>
            </h2>
            <ul className="list-disc pl-5 space-y-1.5 text-[#66635E]">
              <li>
                <strong className="text-[#141414]">Shortlist &amp; Preferensi (`/profile`, `/studio`):</strong>{" "}
                Daftar paket bundling tersimpan, preferensi warna, dan skor audit heuristik
                disimpan secara lokal di peramban (<code>localStorage</code>) agar pengguna memiliki
                kendali penuh untuk mengekspor atau menghapusnya kapan saja.
              </li>
              <li>
                <strong className="text-[#141414]">Responden Kuesioner SUS (`/kuesioner`):</strong>{" "}
                Pengisian 10 butir SUS dan 5 tugas ISO 9241-11 bersifat sukarela, boleh menggunakan
                nama anonim, dan digunakan semata-mata untuk evaluasi akademik Capstone &amp; Tugas
                Akhir Program Studi Sistem Informasi Universitas Mercu Buana.
              </li>
            </ul>
          </section>

          <section className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-3">
            <h2 className="font-semibold text-lg text-[#141414] flex items-center gap-2.5">
              <RefreshCw className="w-4 h-4 text-[#B85D3B]" />
              <span>4. Hak Pengguna &amp; Penghapusan Data</span>
            </h2>
            <ul className="list-disc pl-5 space-y-1.5 text-[#66635E]">
              <li>Menghapus seluruh data shortlist lokal dan preferensi peramban kapan saja melalui <code>/profile</code>.</li>
              <li>Menolak atau membatalkan partisipasi pengisian kuesioner SUS sebelum tombol kirim ditekan.</li>
              <li>Menghubungi tim pengembang look.u melalui <code className="font-mono text-[#141414]">privacy@looku.site</code> untuk permintaan klarifikasi atau penghapusan data survei.</li>
            </ul>
          </section>
        </div>

        {/* Cross Link */}
        <div className="pt-6 border-t border-black/[0.08] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#66635E]">
          <div>look.u · Kebijakan Privasi &amp; Tata Kelola Data</div>
          <div className="flex items-center gap-5">
            <Link href="/terms" className="hover:text-[#141414] transition-colors underline underline-offset-4">
              Syarat &amp; Ketentuan
            </Link>
            <Link href="/about" className="hover:text-[#141414] transition-colors underline underline-offset-4">
              Ringkasan Riset
            </Link>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
