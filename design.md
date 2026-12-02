# Design System & Visual Philosophy — look.u B2B E-Commerce Fashion Intelligence

**Estetika Inti:** *Quiet Modern Luxury × B2B Merchandising Clarity* (Terinspirasi dari **Indyx × COS × Alta × Linear**)  
**Pembaruan Terakhir:** 2 Desember 2026 (Commit Redesign `c69aad6`, Migrasi Tipografi `Inter` + `JetBrains Mono` `c03a796`, & Penyelarasan Penuh B2B)

---

## 1. Filosofi Desain & 4 Aturan Rekayasa Visual

Seluruh antarmuka **look.u** mengikuti empat prinsip rekayasa visual berstandar aksesibilitas WCAG AAA:
1. **Zero-Overlay Packshot Rule:** Tidak ada teks, label promo, maupun *badge* yang menimpa foto pakaian pada `/`, `/lookbook`, maupun `/studio`. Seluruh metadata (merek, klaster K-Means, skor High-Demand ML, harga) ditampilkan bersih di bawah bingkai foto.
2. **Unified Flat-Lay Canvas (Nol Duplikasi Kartu):** Pada `/studio`, kanvas 4-slot, ringkasan *B2B Bundle Intelligence*, dan kontrol tersaji dalam satu ruang kerja berdampingan dengan *packshot picker* di sisi kanan.
3. **Zero Floating FAB Interference:** Seluruh tombol *floating chatbot* telah dieliminasi permanen sehingga 0 elemen melayang menghalangi filter, tabel ML, maupun kuesioner.
4. **High Editorial Whitespace & Tabular Precision:** Pemisahan ruang memanfaatkan garis tipis `border-black/[0.08]`, tipografi sans murni yang tegas, dan angka sejajar (`tabular-nums` + `JetBrains Mono`).

---

## 2. Master Color Palette & WCAG 2.1 Contrast Tokens

| Token Name | Kode Hex | Kontras vs Putih | Peran Semantik di look.u B2B |
| :--- | :--- | :---: | :--- |
| **Obsidian Ink** | `#141414` | **18.5:1 (WCAG AAA)** | Teks utama, tombol CTA primer, indikator aktif |
| **Warm Editorial Paper** | `#FAF9F7` | Surface Accent | Kanvas Flat-Lay, kartu KPI eksekutif, panel kontrol sekunder |
| **Pure Packshot White** | `#FFFFFF` | Base Canvas | Latar utama & bingkai foto produk 0-manusia |
| **Atelier Terracotta** | `#B85D3B` | **4.6:1 (AA Bold/Large)** | Aksen fokus analitik (Produk A, puncak tren musiman, titik brand `.u`) |
| **Botanical Sage** | `#1F5E3B` | **7.8:1 (WCAG AAA)** | Indikator pertumbuhan positif, High-Demand, status lolos evaluasi |
| **Muted Stone** | `#66635E` / `#8E8A84` | **6.0:1 / 3.4:1** | Sub-label metadata, sumber data akademik, & deskripsi sekunder |

---

## 3. Sistem Tipografi 2-Lapis Modern (`Inter` + `JetBrains Mono`)

1. **Primary Display & UI Sans (`Inter` — `--font-inter`):**
   - Judul utama (`h1`, `h2`) memakai `font-semibold tracking-[-0.025em]` hingga `-0.035em` tanpa *italic serif* ornamental.
   - Navigasi, isi teks, label formulir, dan kontrol antarmuka memakai *Inter Regular/Medium* (`12–15px`) untuk keterbacaan maksimal lintas desktop dan mobile.
2. **Tabular Monospace (`JetBrains Mono` — `--font-jetbrains-mono`):**
   - Digunakan khusus secara disiplin untuk angka presisi, harga USD/IDR, kode ASIN/SKU, skor `R²`/`AUC`/`MAPE`/`SUS`, serta tabel statistik ML dengan `tabular-nums`.

---

## 4. Hub Dokumentasi Interaktif di Aplikasi Live

Seluruh dokumentasi sistem desain, studi kasus *Before vs After* (`-758` baris), 3 persona B2B, peta arsitektur informasi, dan instrumen interaktif **10 Prinsip Heuristik Jakob Nielsen (Severity 0–4)** tersedia di rute **`/ux`** ([UxDesignSystemHub.tsx](file:///c:/Users/abima/.gemini/antigravity/scratch/AI-OOTD/src/components/UxDesignSystemHub.tsx)) oleh **Anggota 2 — Rafly Yogtavia Ramadhan (`41823010057`)**.
