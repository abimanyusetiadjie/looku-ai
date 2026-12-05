/**
 * LookU UI/UX Design System, User-Centered Design (UCD), KLM-GOMS & Jakob Nielsen Heuristic Data
 * Shared across /ux, /admin (Anggota 2 Hub) and Bab 4 Report Exporter.
 */
import uxQuantitativeRaw from "../../data/ux-quantitative-audit.json";

export const UX_QUANTITATIVE_AUDIT = uxQuantitativeRaw;

export interface ColorTokenSpec {
  name: string;
  token: string;
  hex: string;
  contrastOnWhite: string;
  role: string;
  textLight?: boolean;
}

export interface BeforeAfterCase {
  area: string;
  route: string;
  beforeProblem: string;
  afterSolution: string;
  measurableGain: string;
}

export interface UserPersonaSpec {
  id: string;
  name: string;
  role: string;
  ageRange: string;
  goals: string[];
  painPoints: string[];
  lookuSolutions: Array<{ route: string; label: string; detail: string }>;
}

export interface NielsenHeuristicItem {
  id: string;
  code: string;
  principle: string;
  principleEn: string;
  evidenceInLooku: string;
  routesVerified: string[];
  defaultSeverity: 0 | 1 | 2 | 3 | 4; // Jakob Nielsen 0..4 scale (0 = No usability problem)
  status: "Lolos" | "Perbaikan Selesai" | "Pantau";
  recommendation: string;
}

export const UX_REDUCTION_METRICS = {
  redesignCommit: "c69aad6",
  linesRemoved: 1690,
  linesAdded: 932,
  netLinesReduced: 758,
  floatingFabHiddenOnPrimaryRoutes: 9,
  totalVerifiedPackshots: 1000,
  verifiedBrands: 732,
  humanModelsInCatalogPct: 0,
  primaryRouteMaxBundleKb: 113, // / 113 kB, /studio 108 kB, /lookbook 104 kB, /about 98 kB (Recharts terisolasi di /admin)
};

export const DESIGN_TOKENS: ColorTokenSpec[] = [
  {
    name: "Slate-900 Ink",
    token: "--looku-ink",
    hex: "#0F172A",
    contrastOnWhite: "17.85:1 (WCAG AAA)",
    role: "Teks utama, judul editorial, & angka KPI di Portal Publik dan Portal Eksekutif BI",
    textLight: true,
  },
  {
    name: "Calm Royal Blue",
    token: "--looku-accent",
    hex: "#2563EB",
    contrastOnWhite: "5.17:1 (WCAG AA+)",
    role: "Aksen primer terpadu: tombol CTA utama, menu aktif, & batang utama grafik BI",
    textLight: true,
  },
  {
    name: "Slate-50 Surface",
    token: "--looku-canvas",
    hex: "#F8FAFC",
    contrastOnWhite: "Surface Canvas",
    role: "Latar tenang workspace Portal Eksekutif BI & kanvas kartu sekunder",
    textLight: false,
  },
  {
    name: "Pure Packshot White",
    token: "--looku-white",
    hex: "#FFFFFF",
    contrastOnWhite: "Base Canvas",
    role: "Latar utama beranda/katalog, kartu KPI seragam, & bingkai foto packshot 0-overlay",
    textLight: false,
  },
  {
    name: "Emerald-700 Semantic",
    token: "--looku-success",
    hex: "#15803D",
    contrastOnWhite: "5.02:1 (WCAG AA+)",
    role: "Khusus status semantik: Stok Optimal, CQR terkalibrasi, & 0% Halusinasi RAG",
    textLight: true,
  },
  {
    name: "Slate-600 Secondary",
    token: "--looku-muted",
    hex: "#475569",
    contrastOnWhite: "7.58:1 (WCAG AAA)",
    role: "Teks deskriptif sekunder, sub-label sumbu grafik & metadata SKU",
    textLight: true,
  },
];

export const BEFORE_AFTER_CASES: BeforeAfterCase[] = [
  {
    area: "Beranda & Hero Composer",
    route: "/",
    beforeProblem:
      "5 blok fitur menumpuk padat di bawah hero, banyak badge warna-warni bersaing dengan prompt AI, dan tombol FAB mengambang menutupi area baca.",
    afterSolution:
      "Hero terpusat gaya Alta × COS dengan 1 kotak prompt bersih 3-Stage Hybrid RAG, 4 chip cepat 1 baris, dan pemisahan tegas dari dashboard internal.",
    measurableGain: "-45% kepadatan blok vertikal · 947 baris dirampingkan",
  },
  {
    area: "Mix & Match Studio",
    route: "/studio",
    beforeProblem:
      "Grid 4 kartu duplikat di bawah kanvas Flat-Lay, label melayang menutupi foto pakaian, serta sisa modul Virtual Try-On 2D yang tidak presisi.",
    afterSolution:
      "1 papan Flat-Lay Indyx terpadu tanpa duplikasi kartu, nol badge di atas foto produk, ikon kunci minimalis di sudut, dan Ringkasan Set Outfit yang tenang untuk publik.",
    measurableGain: "0 duplikasi kartu · 0 overlay di atas foto baju",
  },
  {
    area: "Katalog Produk 1.000 SKU (UCSD 2023)",
    route: "/lookbook",
    beforeProblem:
      "Kartu katalog penuh pill kategori/rating/status di atas foto dan tautan simulasi internal yang membingungkan pengunjung umum.",
    afterSolution:
      "Galeri COS × SSENSE dengan tab kategori underline, 3 baris tipografi tenang (Brand → Nama → Harga USD + Rating & Ulasan), bersumber tunggal dari McAuley-Lab/Amazon-Reviews-2023.",
    measurableGain: "0 badge menutupi foto produk · 100% fokus publik",
  },
  {
    area: "Navigasi Dua Portal (Publik vs Eksekutif)",
    route: "Global",
    beforeProblem:
      "Navigasi publik dan dashboard analitik manajemen masih bercampur sehingga pengunjung umum bisa membuka analitik internal dan petinggi malah melihat grid katalog mentah.",
    afterSolution:
      "Pemisahan ketat 2 portal: Navbar & BottomNav publik hanya memuat Beranda, Katalog (dropdown 5 kategori), Studio, Shortlist; Portal Eksekutif BI (/admin) terproteksi PIN HMAC-SHA256 dengan sidebar terang 5 menu bersih & visualisasi palet Calm Royal Blue + Slate.",
    measurableGain: "0 kebocoran dashboard internal · 401 API guard",
  },
  {
    area: "Ekosistem 3 Divisi Terpadu (ML, RAG & UI/UX)",
    route: "/admin & /about",
    beforeProblem:
      "Visualisasi analitik sebelumnya hanya mengandalkan 1 grafik garis tunggal tanpa modul perbandingan permintaan vs stok barang.",
    afterSolution:
      "Pusat Komando BI Eksekutif (/admin) menyatukan grafik Recharts dengan Progressive Disclosure, modul Audit Stok CSV & Bandingkan 2 SKU sejenis (Apple-to-Apple), Benchmark 7 Arsitektur Hybrid RAG bebas oracle leakage, serta Audit 10 Heuristik Nielsen.",
    measurableGain: "5 menu bisnis bersih · Progressive Disclosure",
  },
];

export const B2B_PERSONAS: UserPersonaSpec[] = [
  {
    id: "P1",
    name: "Nadia Putri, 29 thn",
    role: "Eksekutif / Brand Owner Fashion B2B",
    ageRange: "25–34 tahun",
    goals: [
      "Memantau tren permintaan, indeks musiman 12 bulan, dan analisis pembelian/permintaan vs stok gudang sebelum menerbitkan PO.",
      "Membandingkan 2 kandidat SKU beserta dampak diskon tanpa terdistraksi tampilan katalog toko.",
    ],
    painPoints: [
      "Sulit membaca data mentah CSV penjualan; grafik garis tunggal tidak cukup untuk keputusan manajemen.",
      "Kehabisan stok (understock) saat puncak Des–Jan dan penumpukan modal (overstock) di luar musim.",
    ],
    lookuSolutions: [
      { route: "/admin", label: "Portal Eksekutif BI", detail: "12 grafik Recharts, Pembelian & Permintaan vs Stok (CSV), dan Simulator SKU A vs B" },
      { route: "/admin", label: "Portofolio K-Means (k=4)", detail: "Pemetaan 4 kuadran portofolio SKU & 9 faktor SHAP pendorong permintaan" },
    ],
  },
  {
    id: "P2",
    name: "Bagus Pratama, 34 thn",
    role: "Manajer Katalog & Merchandiser",
    ageRange: "25–44 tahun",
    goals: [
      "Mengkurasi setelan siap tampil dengan foto packshot bersih bebas model manusia.",
      "Menyusun padu padan 4-slot untuk referensi kampanye koleksi lintas brand.",
    ],
    painPoints: [
      "Foto model menyulitkan penyusunan flat-lay produk lintas brand di feed promosi.",
      "Tampilan katalog yang penuh badge membuat pemindaian visual cepat melelahkan.",
    ],
    lookuSolutions: [
      { route: "/lookbook", label: "Katalog 1.000 SKU", detail: "Filter instan 732 brand nyata (UCSD 2023), kategori, gender, & harga" },
      { route: "/studio", label: "Studio Flat-Lay 4-Slot", detail: "Kunci 1 item lalu racik 3 pelengkap serasi AI & ekspor kartu PNG" },
    ],
  },
  {
    id: "P3",
    name: "Rani Kusuma, 22 thn",
    role: "Pengunjung Publik & Pembeli Online",
    ageRange: "18–24 tahun",
    goals: [
      "Mencari inspirasi padu padan formal atau kasual yang benar-benar ada di katalog beserta total biayanya.",
      "Menjelajahi katalog dengan tampilan minimalis tanpa kebingungan oleh istilah teknis analitik.",
    ],
    painPoints: [
      "Chatbot AI umum sering mengarang produk dan tautan fiktif yang tidak bisa dibeli.",
      "Tampilan web fashion terlalu ramai pop-up & banner promosi.",
    ],
    lookuSolutions: [
      { route: "/", label: "Asisten Hybrid RAG", detail: "Rekomendasi 0% halusinasi dari 1.000 SKU nyata + kepatuhan budget 100%" },
      { route: "/studio", label: "Studio & Shortlist", detail: "Simpan inspirasi outfit favorit ke Shortlist (/profile)" },
    ],
  },
];

export const NIELSEN_HEURISTICS: NielsenHeuristicItem[] = [
  {
    id: "H1",
    code: "H1",
    principle: "Visibility of System Status",
    principleEn: "Kejelasan Status Sistem",
    evidenceInLooku:
      "Indikator 3-tahap loading Hybrid RAG di Beranda, status kunci slot di Studio, serta status Anti-Leakage & KPI langsung di Portal Eksekutif BI (/admin).",
    routesVerified: ["/", "/studio", "/admin"],
    defaultSeverity: 0,
    status: "Lolos",
    recommendation: "Pertahankan indikator progres API dan pre-hydration SSR agar transisi halaman tetap instan.",
  },
  {
    id: "H2",
    code: "H2",
    principle: "Match Between System and the Real World",
    principleEn: "Kesesuaian dengan Dunia Nyata",
    evidenceInLooku:
      "Portal Publik memakai istilah belanja yang ramah, sementara Portal Admin memakai istilah ritel & supply chain yang akurat (Flagship, Quality-Risk, Safety Stock, ROP, DOI).",
    routesVerified: ["/", "/studio", "/lookbook", "/admin"],
    defaultSeverity: 0,
    status: "Lolos",
    recommendation: "Pemisahan kosakata publik vs eksekutif menghilangkan kebingungan lintas audiens.",
  },
  {
    id: "H3",
    code: "H3",
    principle: "User Control and Freedom",
    principleEn: "Kendali & Kebebasan Pengguna",
    evidenceInLooku:
      "Reset konteks memori chat 1-klik, Buka Kunci semua slot di Studio, hapus filter 1-klik di Katalog, serta tombol Reset Skenario & Keluar Sesi di Portal Admin.",
    routesVerified: ["/", "/studio", "/lookbook", "/admin"],
    defaultSeverity: 0,
    status: "Lolos",
    recommendation: "Pengguna dapat keluar dan membatalkan skenario simulasi tanpa kehilangan stabilitas sesi.",
  },
  {
    id: "H4",
    code: "H4",
    principle: "Consistency and Standards",
    principleEn: "Konsistensi & Standar Desain",
    evidenceInLooku:
      "Menyeragamkan palet Calm Royal Blue + Slate (#FFFFFF / #F8FAFC / #0F172A / #2563EB) dan tipografi Inter + JetBrains Mono di seluruh Portal Publik dan Portal Eksekutif BI.",
    routesVerified: ["/", "/studio", "/lookbook", "/admin", "/about", "/ux"],
    defaultSeverity: 1,
    status: "Perbaikan Selesai",
    recommendation: "Seluruh halaman publik dan admin telah disatukan ke Design System yang konsisten.",
  },
  {
    id: "H5",
    code: "H5",
    principle: "Error Prevention",
    principleEn: "Pencegahan Kesalahan",
    evidenceInLooku:
      "Menghapus Virtual Try-On 2D yang rawan distorsi, memvalidasi format CSV stok sebelum audit, mengunci pilihan SKU tersinkron, & proteksi API 401 pada rute internal.",
    routesVerified: ["/studio", "/admin"],
    defaultSeverity: 0,
    status: "Lolos",
    recommendation: "Validasi sisi server + klien mencegah error input CSV dan akses tidak sah.",
  },
  {
    id: "H6",
    code: "H6",
    principle: "Recognition Rather Than Recall",
    principleEn: "Mengenali Lebih Mudah daripada Mengingat",
    evidenceInLooku:
      "Menampilkan 4 chip prompt siap klik di Beranda, pratinjau warna swatch di Studio, tooltip gelap interaktif pada 12 grafik Recharts, serta template CSV 10 SKU siap unduh.",
    routesVerified: ["/", "/studio", "/admin"],
    defaultSeverity: 0,
    status: "Lolos",
    recommendation: "Pengguna langsung memahami pola data dari grafik multi-chart tanpa menghafal rumus.",
  },
  {
    id: "H7",
    code: "H7",
    principle: "Flexibility and Efficiency of Use",
    principleEn: "Fleksibilitas & Efisiensi Penggunaan",
    evidenceInLooku:
      "Shortcut Pasang di Studio dari Katalog, pencarian instan SKU di Simulator Admin, Upload CSV batch hingga 250 SKU, dan ekspor laporan eksekutif 1-klik (.md/.csv/.json).",
    routesVerified: ["/lookbook", "/studio", "/admin"],
    defaultSeverity: 0,
    status: "Lolos",
    recommendation: "Akses 1-klik lintas modul memangkas jumlah langkah kerja manajemen.",
  },
  {
    id: "H8",
    code: "H8",
    principle: "Aesthetic and Minimalist Design",
    principleEn: "Desain Estetik & Minimalis",
    evidenceInLooku:
      "Perombakan memangkas 758 baris kompleksitas visual lama, menghapus grid duplikat Studio, memastikan 0 badge menimpa foto produk, serta meniadakan grid katalog mentah di Portal Admin.",
    routesVerified: ["/", "/studio", "/lookbook", "/admin"],
    defaultSeverity: 1,
    status: "Perbaikan Selesai",
    recommendation: "Hierarki visual antara etalase publik dan dashboard BI petinggi kini tajam dan rapi.",
  },
  {
    id: "H9",
    code: "H9",
    principle: "Help Users Recognize, Diagnose, and Recover from Errors",
    principleEn: "Pemulihan Error yang Jelas",
    evidenceInLooku:
      "Pesan error bahasa Indonesia spesifik (mis. gagal unggah CSV/foto, PIN salah, timeout API disertai tombol Coba Lagi), dilengkapi Error Boundary yang memulihkan sesi secara aman.",
    routesVerified: ["/", "/admin"],
    defaultSeverity: 0,
    status: "Lolos",
    recommendation: "Setiap kegagalan jaringan dilengkapi tombol muat ulang 1-klik.",
  },
  {
    id: "H10",
    code: "H10",
    principle: "Help and Documentation",
    principleEn: "Bantuan & Dokumentasi Terkontekstual",
    evidenceInLooku:
      "Tersedia transparansi rumus Supply Chain (SS, ROP, DOI) di modul Stok, dokumentasi 3-Stage Hybrid RAG di tab Riset, serta arsitektur 3 pilar di /about.",
    routesVerified: ["/about", "/admin", "/ux"],
    defaultSeverity: 0,
    status: "Lolos",
    recommendation: "Dokumentasi tersemat langsung di konteks kerja masing-masing divisi Capstone.",
  },
];

export const SITE_ARCHITECTURE_ROUTES = [
  { route: "/", title: "Beranda & AI Stylist Hybrid RAG", owner: "Anggota 3 + 2", b2bRole: "Portal Publik · Konsultasi 3-Stage Hybrid RAG 0% Halusinasi" },
  { route: "/lookbook", title: "Katalog Publik 1.000 SKU", owner: "Anggota 2", b2bRole: "Portal Publik · Galeri 732 brand nyata packshot murni" },
  { route: "/studio", title: "Studio Flat-Lay 4-Slot", owner: "Anggota 2", b2bRole: "Portal Publik · Padu padan 4 slot, Kunci Slot & Export PNG" },
  { route: "/profile", title: "Shortlist Tersimpan", owner: "Anggota 2", b2bRole: "Portal Publik · Penyimpanan lokal outfit favorit" },
  { route: "/admin", title: "Portal Eksekutif BI (Terproteksi PIN)", owner: "Anggota 1 + 2 + 3", b2bRole: "Portal Admin · 12 Grafik Recharts, Pembelian/Permintaan vs Stok, 15 Model ML, Riset RAG & UX" },
  { route: "/about", title: "Arsitektur 3 Pilar Capstone", owner: "Tim 3 Orang", b2bRole: "Ringkasan empiris Prediksi ML, Pendalaman Hybrid RAG & UI/UX Terapan" },
];

export function generateUxHeuristicBab4Markdown(
  severities: Record<string, number>,
  notes: Record<string, string>
): string {
  const scores = NIELSEN_HEURISTICS.map((h) => severities[h.id] ?? h.defaultSeverity);
  const meanSev = Number((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2));
  const zeroIssues = scores.filter((s) => s === 0).length;

  const lines = [
    "# Laporan Perancangan UI/UX Terapan & Evaluasi Heuristik Nielsen — LookU B2B E-Commerce Fashion",
    "",
    "## 1. Dampak Kuantitatif Redesign Minimalis & Arsitektur Dua Portal",
    `- **Efisiensi Antarmuka:** Menghapus \`${UX_REDUCTION_METRICS.linesRemoved}\` baris kompleksitas visual lama dan menggantinya dengan \`${UX_REDUCTION_METRICS.linesAdded}\` baris struktur editorial bersih (**netto −${UX_REDUCTION_METRICS.netLinesReduced} baris**).`,
    `- **Pemisahan Ketat 2 Portal:** Portal Publik (\`/\`, \`/lookbook\`, \`/studio\`, \`/profile\`, \`/about\`) terpisah penuh dari Portal Eksekutif BI Admin (\`/admin\`, \`/analytics\`, \`/ux\`) dengan \`0\` kebocoran dashboard internal.`,
    `- **Standar Kontras WCAG 2.1 (Aktif):** Teks primer Slate-900 Ink (\`#0F172A\`) di atas putih (\`#FFFFFF\`) mencapai rasio kontras \`${UX_QUANTITATIVE_AUDIT.wcagContrastAudit.maxContrastRatio}:1\` (WCAG AAA); \`${UX_QUANTITATIVE_AUDIT.wcagContrastAudit.aaOrHigherCount}/${UX_QUANTITATIVE_AUDIT.wcagContrastAudit.pairsTested}\` pasangan warna lulus ≥ AA.`,
    "",
    "## 2. Hasil Inspeksi Internal 10 Prinsip Heuristik Jakob Nielsen (Self-Audit Tim UI/UX)",
    "> *Catatan Metodologis:* Skor di bawah merupakan hasil inspeksi heuristik internal (walkthrough tim UI/UX), bukan evaluasi panel eksternal independen.",
    `- **Rata-rata Severity Rating (Skala 0–4):** \`${meanSev}\` (\`${zeroIssues} / 10\` prinsip bebas temuan severity 0).`,
    "",
    "| Kode | Prinsip Heuristik | Severity (0–4) | Status | Bukti Implementasi & Catatan |",
    "| :---: | :--- | :---: | :---: | :--- |",
  ];

  for (const h of NIELSEN_HEURISTICS) {
    const sev = severities[h.id] ?? h.defaultSeverity;
    const note = notes[h.id]?.trim() ? notes[h.id].trim() : h.evidenceInLooku;
    lines.push(`| ${h.code} | ${h.principle} (*${h.principleEn}*) | \`${sev}\` | ${h.status} | ${note} |`);
  }

  lines.push(
    "",
    "## 3. Estimasi Analitis Efisiensi KLM-GOMS & Audit Kode Otomatis (Card, Moran & Newell, 1983)",
    "> *Catatan Metodologis:* KLM-GOMS adalah model analitis HCI prediktif (bukan pengukuran stopwatch uji pengguna langsung); rasio kontras WCAG 2.1 & pemindaian kode ARIA/isolasi portal bersifat otomatis deterministik.",
    `- **Reduksi Klik (6 Tugas Inti):** \`${UX_QUANTITATIVE_AUDIT.klmGomsAudit.totalClicksBefore}\` → \`${UX_QUANTITATIVE_AUDIT.klmGomsAudit.totalClicksAfter}\` klik (**−${UX_QUANTITATIVE_AUDIT.klmGomsAudit.avgClickReductionPct}%** rata-rata) | **Reduksi Waktu KLM:** **−${UX_QUANTITATIVE_AUDIT.klmGomsAudit.avgTimeReductionPct}%**.`,
    `- **Audit Kontras W3C WCAG 2.1:** \`${UX_QUANTITATIVE_AUDIT.wcagContrastAudit.aaOrHigherCount}/${UX_QUANTITATIVE_AUDIT.wcagContrastAudit.pairsTested}\` pasangan lulus ≥ AA (\`${UX_QUANTITATIVE_AUDIT.wcagContrastAudit.aaaCount}\` AAA, maks \`${UX_QUANTITATIVE_AUDIT.wcagContrastAudit.maxContrastRatio}:1\`).`,
    `- **Audit Kode & Isolasi 2 Portal (${UX_QUANTITATIVE_AUDIT.codebaseAudit.totalSourceFilesScanned} berkas TSX/TS):** \`${UX_QUANTITATIVE_AUDIT.codebaseAudit.ariaAttributesCount}\` atribut ARIA · \`${UX_QUANTITATIVE_AUDIT.codebaseAudit.semanticLandmarksCount}\` landmark semantik · \`${UX_QUANTITATIVE_AUDIT.codebaseAudit.publicB2bApiLeakCount}\` kebocoran API B2B di portal publik.`,
    "",
    "| ID | Portal | Tugas Inti | Klik (Pra→Pasca) | Waktu KLM (Pra→Pasca) | Reduksi Waktu |",
    "| :---: | :--- | :--- | :---: | :---: | :---: |",
    ...UX_QUANTITATIVE_AUDIT.klmGomsAudit.tasks.map(
      (t) =>
        `| ${t.id} | ${t.portal} | ${t.task} | \`${t.beforeClicks} → ${t.afterClicks}\` (−${t.clickReductionPct}%) | \`${t.beforeTimeSec}s → ${t.afterTimeSec}s\` | **−${t.timeReductionPct}%** |`
    )
  );

  return lines.join("\n") + "\n";
}
