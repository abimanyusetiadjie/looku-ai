/**
 * LookU UI/UX Design System, User-Centered Design (UCD) & Jakob Nielsen Heuristic Data
 * Shared across /ux (Anggota 2 Hub) and Bab 4 Report Exporter.
 */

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
  primaryRouteMaxBundleKb: 116, // /sus 116 kB, /analytics 111 kB, / 112 kB, /studio 110 kB, /lookbook 104 kB
};

export const DESIGN_TOKENS: ColorTokenSpec[] = [
  {
    name: "Obsidian Ink",
    token: "--looku-ink",
    hex: "#141414",
    contrastOnWhite: "18.5:1 (WCAG AAA)",
    role: "Teks utama, tombol CTA primer, tab aktif bergaris bawah",
    textLight: true,
  },
  {
    name: "Warm Editorial Paper",
    token: "--looku-paper",
    hex: "#FAF9F7",
    contrastOnWhite: "Surface Accent",
    role: "Kanvas papan Flat-Lay, kartu KPI eksekutif, panel kontrol sekunder",
    textLight: false,
  },
  {
    name: "Pure Packshot White",
    token: "--looku-white",
    hex: "#FFFFFF",
    contrastOnWhite: "Base Canvas",
    role: "Latar utama beranda/katalog & bingkai foto packshot 0-manusia tanpa distorsi warna",
    textLight: false,
  },
  {
    name: "Atelier Terracotta",
    token: "--looku-accent",
    hex: "#B85D3B",
    contrastOnWhite: "4.6:1 (WCAG AA Large/Bold)",
    role: "Aksen fokus analitik (Produk A, puncak tren forecast, indikator segmen dominan)",
    textLight: true,
  },
  {
    name: "Botanical Sage",
    token: "--looku-success",
    hex: "#1F5E3B",
    contrastOnWhite: "7.8:1 (WCAG AAA)",
    role: "Indikator pertumbuhan positif, margin sehat, skor acceptable SUS (≥ 71)",
    textLight: true,
  },
  {
    name: "Muted Stone",
    token: "--looku-muted",
    hex: "#66635E",
    contrastOnWhite: "6.0:1 (WCAG AA+)",
    role: "Teks deskriptif sekunder, sub-label produk & metadata harga/brand",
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
      "Hero terpusat gaya Alta × COS dengan 1 kotak prompt bersih, 4 chip cepat 1 baris, dan hanya 2 bagian editorial tenang di bawahnya + zero floating FAB.",
    measurableGain: "-45% kepadatan blok vertikal · 947 baris dirampingkan",
  },
  {
    area: "Mix & Match Studio",
    route: "/studio",
    beforeProblem:
      "Grid 4 kartu duplikat di bawah kanvas Flat-Lay, label melayang menutupi foto pakaian, serta sisa modul Virtual Try-On 2D yang tidak presisi.",
    afterSolution:
      "1 papan Flat-Lay Indyx terpadu tanpa duplikasi kartu, nol badge di atas foto produk, ikon kunci minimalis di sudut, dan panel B2B Bundle Intelligence (K-Means + High-Demand ML).",
    measurableGain: "0 duplikasi kartu · 0 overlay di atas foto baju",
  },
  {
    area: "Katalog Produk 1.000 SKU (UCSD 2023)",
    route: "/lookbook",
    beforeProblem:
      "Kartu katalog penuh pill kategori/rating/status di atas foto dan deskripsi panjang bertumpuk sehingga menyulitkan pemindaian cepat oleh buyer B2B.",
    afterSolution:
      "Galeri COS × SSENSE dengan tab kategori underline, 3 baris tipografi tenang (Brand → Nama → Harga USD + Rating & Ulasan), bersumber tunggal dari McAuley-Lab/Amazon-Reviews-2023.",
    measurableGain: "0 badge menutupi foto produk · 1 sumber data konsisten",
  },
  {
    area: "Navigasi Desktop, Mobile & Footer",
    route: "Global",
    beforeProblem:
      "Footer berlapis newsletter bertumpuk, floating chatbot muncul di semua workspace, dan BottomNav mobile belum memberi akses langsung ke Analitik B2B.",
    afterSolution:
      "Navbar 1 baris presisi (5 menu utama), Footer editorial 2 baris + Safe Harbor disclaimer, BottomNav 5 tab inklusif Analitik B2B, & FAB disembunyikan di semua halaman kerja.",
    measurableGain: "0 floating overlap di 9 rute utama",
  },
  {
    area: "Ekosistem B2B Terintegrasi",
    route: "/analytics & /sus",
    beforeProblem:
      "Aplikasi masih berpusat pada gaya hidup B2C dan belum memiliki antarmuka analitik penjualan B2B maupun hub pengukuran kepuasan SUS yang terpadu.",
    afterSolution:
      "Menyatukan bahasa visual monokrom hangat ke dalam Dashboard Analitik Prediktif ML & Portofolio K-Means B2B (/analytics) serta Hub Evaluasi SUS Anggota 3 (/sus).",
    measurableGain: "1 Design System terpadu lintas B2C Showcase & B2B Intelligence",
  },
];

export const B2B_PERSONAS: UserPersonaSpec[] = [
  {
    id: "P1",
    name: "Nadia Putri, 29 thn",
    role: "Brand Owner & Merchandiser Fashion Lokal",
    ageRange: "25–34 tahun",
    goals: [
      "Mengetahui proyeksi unit terjual & omset 30–90 hari sebelum menentukan kuota produksi.",
      "Membandingkan performa 2 SKU (mis. Kemeja vs Celana Chino) saat promo Lebaran/Harbolnas.",
    ],
    painPoints: [
      "Sulit membaca data mentah CSV penjualan; bingung rentang usia mana yang membeli kategori tertentu.",
      "Diskon besar sering menggerus margin laba tanpa disadari sebelumnya.",
    ],
    lookuSolutions: [
      { route: "/analytics", label: "Simulator A vs B", detail: "Simulasi diskon & momen lengkap elastisitas harga + rekomendasi alokasi stok" },
      { route: "/analytics", label: "Portofolio K-Means (k=4)", detail: "Pemetaan 4 kuadran portofolio SKU & 5 faktor SHAP pendorong permintaan" },
    ],
  },
  {
    id: "P2",
    name: "Bagus Pratama, 34 thn",
    role: "Manajer Katalog Marketplace (Multi-Brand Reseller)",
    ageRange: "25–44 tahun",
    goals: [
      "Mengidentifikasi produk Best-Seller vs Slow-Moving untuk disusun menjadi paket bundling hemat.",
      "Mengkurasi setelan siap jual dengan foto packshot bersih bebas model manusia.",
    ],
    painPoints: [
      "Foto model menyulitkan penyusunan flat-lay produk lintas brand di feed promosi.",
      "Bingung memasangkan item slow-moving dengan kategori pelengkap yang cocok.",
    ],
    lookuSolutions: [
      { route: "/lookbook", label: "Katalog 1.000 SKU", detail: "Filter instan 732 brand nyata (UCSD 2023), kategori, klaster K-Means, gender, & harga" },
      { route: "/studio", label: "Flat-Lay + Bundle AI", detail: "Kunci 1 item lalu racik 3 pelengkap serasi + cek B2B Bundle Intelligence & export PNG" },
    ],
  },
  {
    id: "P3",
    name: "Rani Kusuma, 22 thn",
    role: "Pembeli Fashion & Mahasiswa / Evaluator Usability",
    ageRange: "18–24 tahun",
    goals: [
      "Mencari inspirasi paket bundling formal atau kasual yang benar-benar ada di katalog beserta total biayanya.",
      "Memberi umpan balik cepat terhadap kepraktisan & tampilan website.",
    ],
    painPoints: [
      "Chatbot AI umum sering mengarang produk dan harga fiktif yang tidak bisa dibeli.",
      "Tampilan web fashion terlalu ramai pop-up & banner promosi.",
    ],
    lookuSolutions: [
      { route: "/", label: "Asisten Hybrid RAG", detail: "Rekomendasi 0% halusinasi dari 1.000 SKU nyata + Vision upload foto" },
      { route: "/kuesioner", label: "Uji Tugas & SUS", detail: "5 skenario tugas jelas + pengisian SUS < 2 menit" },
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
      "Indikator 3-tahap loading Hybrid RAG di Beranda, status kunci slot di Studio, progress 5 langkah di /kuesioner, & indikator muat simulasi di /analytics.",
    routesVerified: ["/", "/studio", "/analytics", "/kuesioner"],
    defaultSeverity: 0,
    status: "Lolos",
    recommendation: "Pertahankan indikator progres API dan badge kesiapan tabel cloud di /sus.",
  },
  {
    id: "H2",
    code: "H2",
    principle: "Match Between System and the Real World",
    principleEn: "Kesesuaian dengan Dunia Nyata",
    evidenceInLooku:
      "Seluruh istilah memakai kosakata ritel B2B yang akrab (Atasan, Bawahan, Outer & Knitwear, Flagship vs Quality-Risk, Efek Diskon, Momen Puncak Belanja, dan konversi Rupiah).",
    routesVerified: ["/", "/studio", "/lookbook", "/analytics"],
    defaultSeverity: 0,
    status: "Lolos",
    recommendation: "Istilah B2B seperti AOV dan MAPE sudah disertai keterangan ringkas bahasa Indonesia.",
  },
  {
    id: "H3",
    code: "H3",
    principle: "User Control and Freedom",
    principleEn: "Kendali & Kebebasan Pengguna",
    evidenceInLooku:
      "Reset konteks memori chat 1-klik, Buka Kunci semua slot di Studio, hapus filter 1-klik di Katalog, serta navigasi Kembali di tiap langkah /kuesioner.",
    routesVerified: ["/", "/studio", "/lookbook", "/kuesioner"],
    defaultSeverity: 0,
    status: "Lolos",
    recommendation: "Tambahkan konfirmasi ringan hanya jika pengguna membersihkan data lokal /sus.",
  },
  {
    id: "H4",
    code: "H4",
    principle: "Consistency and Standards",
    principleEn: "Konsistensi & Standar Desain",
    evidenceInLooku:
      "Menyeragamkan Navbar, Footer, palet #FFFFFF / #FAF9F7 / #141414 / #B85D3B, serta underline tabs di Beranda, Katalog, Studio, Analitik, SUS, & Riset.",
    routesVerified: ["/", "/studio", "/lookbook", "/analytics", "/sus", "/about", "/ux"],
    defaultSeverity: 1,
    status: "Perbaikan Selesai",
    recommendation: "Halaman /about & /kuesioner sebelumnya memakai gaya lama dan kini sudah disatukan ke Design System.",
  },
  {
    id: "H5",
    code: "H5",
    principle: "Error Prevention",
    principleEn: "Pencegahan Kesalahan",
    evidenceInLooku:
      "Menghapus Virtual Try-On 2D yang rawan distorsi, memvalidasi 10 butir SUS sebelum submit, mengunci pilihan dropdown SKU tersinkron di simulator /analytics, & fallback gambar aman.",
    routesVerified: ["/studio", "/analytics", "/kuesioner"],
    defaultSeverity: 0,
    status: "Lolos",
    recommendation: "Validasi sisi server + klien mencegah pengiriman data kuesioner tidak lengkap.",
  },
  {
    id: "H6",
    code: "H6",
    principle: "Recognition Rather Than Recall",
    principleEn: "Mengenali Lebih Mudah daripada Mengingat",
    evidenceInLooku:
      "Menampilkan thumbnail packshot pada daftar ranking & simulator A vs B, contoh pairing cepat (Kemeja vs Chino), 4 chip prompt siap klik di Beranda, dan pratinjau warna swatch.",
    routesVerified: ["/", "/studio", "/analytics"],
    defaultSeverity: 0,
    status: "Lolos",
    recommendation: "Pengguna langsung mengenali pakaian dari foto packshot 0-manusia tanpa menghafal kode SKU.",
  },
  {
    id: "H7",
    code: "H7",
    principle: "Flexibility and Efficiency of Use",
    principleEn: "Fleksibilitas & Efisiensi Penggunaan",
    evidenceInLooku:
      "Tersedia tombol Pilih A / Pilih B langsung dari tabel 1.000 SKU di /analytics, shortcut Pasang di Studio dari Katalog, serta Mode Import CSV massal di /sus.",
    routesVerified: ["/lookbook", "/studio", "/analytics", "/sus"],
    defaultSeverity: 0,
    status: "Lolos",
    recommendation: "Akses 1-klik lintas halaman memangkas jumlah langkah kerja merchandiser B2B.",
  },
  {
    id: "H8",
    code: "H8",
    principle: "Aesthetic and Minimalist Design",
    principleEn: "Desain Estetik & Minimalis",
    evidenceInLooku:
      "Perombakan commit c69aad6 memangkas 758 baris kode antarmuka berlebih, menghapus grid duplikat Studio, dan memastikan 0 teks/badge menimpa foto pakaian.",
    routesVerified: ["/", "/studio", "/lookbook", "/analytics", "/sus"],
    defaultSeverity: 1,
    status: "Perbaikan Selesai",
    recommendation: "Menghilangkan transisi pudar pada border tab agar underline aktif berpindah seketika.",
  },
  {
    id: "H9",
    code: "H9",
    principle: "Help Users Recognize, Diagnose, and Recover from Errors",
    principleEn: "Pemulihan Error yang Jelas",
    evidenceInLooku:
      "Pesan error bahasa Indonesia spesifik (mis. gagal unggah CSV/foto, tabel Supabase PGRST205 belum dibuat disertai tombol Salin SQL), bukan kode mentah.",
    routesVerified: ["/", "/kuesioner", "/sus", "/analytics"],
    defaultSeverity: 0,
    status: "Lolos",
    recommendation: "Banner diagnostik cloud di /sus memberi langkah pemulihan 1-klik yang konkret.",
  },
  {
    id: "H10",
    code: "H10",
    principle: "Help and Documentation",
    principleEn: "Bantuan & Dokumentasi Terkontekstual",
    evidenceInLooku:
      "Tersedia 5 Skenario Tugas Uji terpandu di /kuesioner, tab Metodologi & Checklist di /sus dan /ux, serta transparansi dataset & benchmark di /about.",
    routesVerified: ["/about", "/kuesioner", "/sus", "/ux"],
    defaultSeverity: 0,
    status: "Lolos",
    recommendation: "Dokumentasi tersemat langsung di konteks kerja masing-masing divisi Capstone.",
  },
];

export const SITE_ARCHITECTURE_ROUTES = [
  { route: "/", title: "Beranda & AI Fashion Assistant", owner: "Core + Anggota 2", b2bRole: "Konsultasi Hybrid RAG 0% Halusinasi & Vision Mix-Match" },
  { route: "/lookbook", title: "Katalog 1.000 SKU (UCSD 2023)", owner: "Anggota 2", b2bRole: "Galeri 732 brand nyata dari McAuley-Lab/Amazon-Reviews-2023" },
  { route: "/studio", title: "Studio Flat-Lay 4-Slot", owner: "Anggota 2", b2bRole: "Penyusunan paket bundling 4 slot, Kunci Slot & B2B Bundle Intelligence" },
  { route: "/analytics", title: "Dashboard Analitik ML & Portofolio B2B", owner: "Anggota 1", b2bRole: "Time-Series Forecast, Simulator Produk A vs B, K-Means & Feature Importance" },
  { route: "/kuesioner", title: "Kuesioner SUS & 5 Tugas Uji", owner: "Anggota 3", b2bRole: "Pengumpulan responden ISO 9241-11 + 10 butir SUS + 4 validasi B2B" },
  { route: "/sus", title: "Hub Rekap & Analisis SUS", owner: "Anggota 3", b2bRole: "Mean/SD, Grade CGS, Cronbach's Alpha, Before–After t-test, Ekspor Bab 4" },
  { route: "/ux", title: "Hub UI/UX, Design System & Heuristik", owner: "Anggota 2", b2bRole: "UCD Persona, Studi Kasus Before–After, UI Kit & 10 Heuristik Nielsen" },
  { route: "/about", title: "Riset & Benchmark Keseluruhan", owner: "Tim 3 Orang", b2bRole: "Rangkuman empiris 3 Divisi B2B + Benchmark 4 Arsitektur Hybrid RAG" },
];

export function generateUxHeuristicBab4Markdown(
  severities: Record<string, number>,
  notes: Record<string, string>
): string {
  const scores = NIELSEN_HEURISTICS.map((h) => severities[h.id] ?? h.defaultSeverity);
  const meanSev = Number((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2));
  const zeroIssues = scores.filter((s) => s === 0).length;

  const lines = [
    "# Laporan Perancangan UI/UX & Evaluasi Heuristik Nielsen — LookU B2B E-Commerce Fashion",
    "",
    "## 1. Dampak Kuantitatif Redesign Minimalis (Commit `c69aad6` — Indyx × COS × Alta)",
    `- **Efisiensi Antarmuka:** Menghapus \`${UX_REDUCTION_METRICS.linesRemoved}\` baris kompleksitas visual lama dan menggantinya dengan \`${UX_REDUCTION_METRICS.linesAdded}\` baris struktur editorial bersih (**netto −${UX_REDUCTION_METRICS.netLinesReduced} baris**).`,
    `- **Bebas Tumpang Tindih:** \`0\` elemen floating FAB menutupi workspace pada seluruh \`${UX_REDUCTION_METRICS.floatingFabHiddenOnPrimaryRoutes}\` halaman utama (\`/\`, \`/studio\`, \`/lookbook\`, \`/analytics\`, \`/sus\`, \`/ux\`, \`/about\`, \`/kuesioner\`, \`/admin\`).`,
    `- **Standar Kontras WCAG 2.1:** Teks primer Obsidian Ink (\`#141414\`) di atas putih (\`#FFFFFF\`) mencapai rasio kontras \`18.5:1\` (memenuhi WCAG AAA).`,
    "",
    "## 2. Hasil Evaluasi 10 Prinsip Heuristik Jakob Nielsen",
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

  return lines.join("\n") + "\n";
}
