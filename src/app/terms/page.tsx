import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { FileText, Scale, BarChart3, Sparkles, AlertCircle } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { buildBreadcrumbSchema, buildPageMetadata } from "@/lib/seo-config";

export const metadata: Metadata = buildPageMetadata({
  title: "Syarat & Ketentuan Layanan",
  description:
    "Syarat dan ketentuan penggunaan platform B2B E-Commerce Fashion Intelligence, Dashboard ML, Studio Flat-Lay, dan Hybrid RAG look.u (looku.site).",
  path: "/terms",
});

const termsBreadcrumb = buildBreadcrumbSchema([
  { name: "Beranda look.u", path: "/" },
  { name: "Syarat & Ketentuan", path: "/terms" },
]);

export default function TermsPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F7] text-[#141414]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(termsBreadcrumb) }}
      />
      <Navbar />

      <main className="flex-1 w-full max-w-4xl mx-auto px-5 sm:px-8 py-10 sm:py-14 space-y-10">
        {/* Header */}
        <div className="space-y-3 border-b border-black/[0.08] pb-8">
          <div className="inline-flex items-center gap-2 text-xs font-medium text-[#B85D3B]">
            <FileText className="w-4 h-4" />
            <span>Syarat &amp; Ketentuan Penggunaan Platform</span>
          </div>
          <h1 className="font-semibold tracking-[-0.025em] text-3xl sm:text-4xl text-[#141414]">
            Syarat &amp; Ketentuan Layanan look.u
          </h1>
          <p className="text-sm text-[#66635E] leading-relaxed">
            Terakhir diperbarui: 2 Desember 2026 · Berlaku untuk seluruh pengguna bisnis, evaluator,
            dan pengunjung platform <strong className="text-[#141414]">look.u</strong> (
            <span className="font-mono text-[#141414]">https://looku.site</span>).
          </p>
        </div>

        <div className="space-y-6 text-sm text-[#4A4844] leading-relaxed">
          <section className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-3">
            <h2 className="font-semibold text-lg text-[#141414] flex items-center gap-2.5">
              <Scale className="w-4 h-4 text-[#B85D3B]" />
              <span>1. Peran Platform sebagai Intelijensi B2B &amp; Safe Harbor Aggregator</span>
            </h2>
            <p>
              <strong className="text-[#141414]">look.u</strong> adalah platform analitik prediktif
              B2B fesyen, studio kurasi bundling, dan sistem informasi riset berbasis dataset publik
              akademik <strong className="text-[#141414]">McAuley-Lab/Amazon-Reviews-2023</strong>{" "}
              (UC San Diego). Platform ini <strong>tidak menjual barang secara langsung</strong> dan
              tidak memproses pembayaran transaksi produk.
            </p>
            <p className="text-xs text-[#66635E]">
              Seluruh nama merek, foto packshot produk, serta tautan halaman produk Amazon
              merupakan hak cipta dan merek dagang masing-masing pemilik resmi dan ditampilkan
              berdasarkan prinsip <em>Safe Harbor Style Aggregator</em> serta penggunaan akademik.
            </p>
          </section>

          <section className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-3">
            <h2 className="font-semibold text-lg text-[#141414] flex items-center gap-2.5">
              <BarChart3 className="w-4 h-4 text-[#2563EB]" />
              <span>2. Batasan Interpretasi Prediksi Machine Learning</span>
            </h2>
            <p>
              Proyeksi kecepatan ulasan SKU pra-peluncuran (bebas fitur rating &amp; usia), probabilitas{" "}
              <em>High-Velocity</em>, simulasi sensitivitas harga (slope observasional cross-sectional log-linear, bukan elastisitas kausal A/B),
              peramalan deret waktu ulasan makro <em>Holt-Winters Seasonal</em>, serta klaster portofolio{" "}
              <em>K-Means</em> merupakan alat bantu pengambilan keputusan berbasis data historis
              2020–2023 dan bukan pencatatan omzet atau kasir ERP aktual.
            </p>
            <p className="text-xs text-[#66635E]">
              Keputusan pengadaan stok, penetapan harga jual, dan kebijakan promosi akhir tetap
              menjadi tanggung jawab pemilik merek atau merchandiser dengan mempertimbangkan faktor
              eksternal seperti biaya iklan, kondisi rantai pasok, dan fluktuasi kurs.
            </p>
          </section>

          <section className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-3">
            <h2 className="font-semibold text-lg text-[#141414] flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 text-[#B85D3B]" />
              <span>3. Penggunaan Hybrid RAG, Studio Bundling &amp; Konversi Estimasi Harga</span>
            </h2>
            <p>
              Seluruh rekomendasi paket pada Asisten AI (<code>/</code>) dan Studio (
              <code>/studio</code>) terjangkar pada 1.000 SKU katalog terindeks. Estimasi harga
              Rupiah dihitung menggunakan kurs acuan benchmark{" "}
              <span className="font-mono text-xs text-[#141414]">Rp 16.000 / USD</span> dan dapat
              berbeda dari harga aktual pada platform e-commerce eksternal sewaktu-waktu.
            </p>
          </section>

          <section className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-3">
            <h2 className="font-semibold text-lg text-[#141414] flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-[#B85D3B]" />
              <span>4. Batasan Tanggung Jawab</span>
            </h2>
            <ul className="list-disc pl-5 space-y-1.5 text-[#66635E]">
              <li>look.u tidak bertanggung jawab atas ketersediaan stok, perubahan harga, atau transaksi pada situs pihak ketiga yang ditautkan dari katalog.</li>
              <li>look.u tidak bertanggung jawab atas hilangnya data shortlist lokal apabila pengguna membersihkan cache peramban tanpa melakukan ekspor JSON terlebih dahulu.</li>
            </ul>
          </section>
        </div>

        {/* Cross Link */}
        <div className="pt-6 border-t border-black/[0.08] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#66635E]">
          <div>look.u · Syarat &amp; Ketentuan Layanan</div>
          <div className="flex items-center gap-5">
            <Link href="/privacy" className="hover:text-[#141414] transition-colors underline underline-offset-4">
              Kebijakan Privasi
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
