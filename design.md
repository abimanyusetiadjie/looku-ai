# Design System & Visual Philosophy — LookU B2B Fashion E-Commerce Intelligence

**Estetika Inti:** *Quiet Luxury Editorial × B2B Merchandising Clarity* (Terinspirasi dari **Indyx × COS × Alta × SSENSE**)  
**Pembaruan Terakhir:** 1 Desember 2026 (Commit Redesign `c69aad6`, Hub UI/UX `/ux`, Hub SUS `/sus`, Dashboard B2B `/analytics`)

---

## 1. Filosofi Desain & Transformasi Minimalis

LookU melepaskan tata letak e-commerce yang penuh *badge*, kartu bertumpuk, dan elemen melayang. Setiap antarmuka mengikuti 4 aturan rekayasa visual:
1. **Zero-Overlay Packshot Rule:** Tidak ada teks, label promo, maupun badge menimpa foto pakaian di Beranda (`/`), Katalog (`/lookbook`), maupun papan Studio (`/studio`). Seluruh metadata ditampilkan rapi di luar frame foto.
2. **Unified Flat-Lay Canvas (Nol Duplikasi Kartu):** Pada `/studio`, papan 4-slot dan kontrol tersaji dalam 1 kesatuan kerja berdampingan dengan *packshot picker* sticky di sisi kanan.
3. **Zero Floating FAB Interference:** Tombol mengambang `AI Stylist` dinonaktifkan di seluruh workspace utama (`/`, `/studio`, `/lookbook`, `/analytics`, `/sus`, `/ux`, `/about`, `/kuesioner`, `/admin`).
4. **High Editorial Whitespace & Tabular Precision:** Pemisahan blok menggunakan garis tipis `border-black/[0.08]` dan tipografi angka monospaced.

---

## 2. Master Color Palette & WCAG 2.1 Contrast Tokens

| Token Name | CSS / Hex | Kontras vs Putih | Peran Semantik di LookU B2B |
| :--- | :--- | :---: | :--- |
| **Obsidian Ink** | `#141414` | **18.5:1 (WCAG AAA)** | Teks utama, tombol CTA primer, tab aktif bergaris bawah |
| **Warm Editorial Paper** | `#FAF9F7` | Surface Accent | Kanvas Flat-Lay, kartu KPI eksekutif, blok kontrol filter |
| **Pure Packshot White** | `#FFFFFF` | Base Canvas | Latar halaman & frame foto packshot `0-human` |
| **Atelier Terracotta** | `#B85D3B` | **4.6:1 (AA Bold/Large)** | Aksen analitik (Produk A, puncak tren forecast, segmen usia dominan) |
| **Botanical Sage** | `#1F5E3B` | **7.8:1 (WCAG AAA)** | Indikator pertumbuhan positif, margin bersih sehat, status *Acceptable SUS* |
| **Muted Stone** | `#66635E` / `#8E8A84` | **6.0:1 / 3.4:1** | Sub-label metadata, catatan sumber data, & caption sekunder |

---

## 3. Sistem Tipografi 3-Lapis

1. **Editorial Serif (`Playfair Display` — `--font-playfair`):** Judul utama (`h1`, `h2`), brand wordmark `Look.u`, dan angka KPI eksekutif.
2. **UI Sans (`Plus Jakarta Sans` — `--font-jakarta`):** Salinan isi, kontrol form, tabel analitik, & butir kuesioner SUS.
3. **Tabular Monospace (`font-mono`):** Harga Rupiah, persentase margin/pertumbuhan, kode SKU, skor SUS, dan label metrik ML.

---

## 4. Hub Dokumentasi Interaktif di Aplikasi Live

Seluruh dokumentasi sistem desain, studi kasus *Before vs After*, 3 persona B2B, peta *Information Architecture*, dan lembar **Evaluasi 10 Heuristik Jakob Nielsen (Severity 0–4)** tersedia secara interaktif di route **`/ux`** (`src/components/UxDesignSystemHub.tsx`), lengkap dengan fitur ekspor otomatis laporan Markdown Bab 4.
