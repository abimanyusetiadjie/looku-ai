# Panduan Demo Sidang Capstone Project — look.u (`https://looku.site`)
**Platform E-Commerce Fashion Intelligence · Program Studi Sistem Informasi, Fakultas Ilmu Komputer, Universitas Mercu Buana (2026)**

- **Dosen Pembimbing:** Dr. Ruci Meiyanti, S.Kom, M.Kom (`NIDN: 0304056803`)
- **Dosen Pengampu Kelas:** Nur Ani, ST, MMSI (`NIDN: 0310117801`)

---

## 1. Struktur Resmi 3 Pilar Fokus Tim (Bebas SUS & Zero PII)

| Anggota | NIM | Pilar Utama | Bukti Live & Angka Kunci Sidang |
| :--- | :---: | :--- | :--- |
| **Abimanyu Setiadjie** | `41823010115` | **Prediksi ML, Pembeli (`user_id`), Apriori & Stok Enterprise** | 15 model ML *zero-leakage* (`Stacking Test R² 0,5456`, `AUC 0,7821`, `Holt-Winters MAPE 6,76%`, SHAP), **Segmentasi Pembeli RFE-Tenure (`2.738` `user_id`, `Sil 0,3445`, `13%` Power Buyers = `52,2%` transaksi)**, **Market Basket Apriori (`Lift 3,66×`)**, **Elastisitas 5 Kategori (`5/5` sig. 95%)**, **Split Conformal CQR (`79,78%` vs target 80%)**, & **ABC–XYZ + EOQ + SL `90–99%` + Upload CSV** |
| **Rafly Yogtavia Ramadhan** | `41823010057` | **UI/UX Terapan Dua Portal, KLM-GOMS & W3C WCAG 2.1** | Pemisahan ketat **Portal Publik** (`/`, `/lookbook`, `/studio`, `0` kebocoran API internal) vs **Portal Eksekutif BI Admin** (`/admin`, 7 modul multi-chart Recharts, `0` grid katalog mentah), **KLM-GOMS (`−68,7%` klik `43→13`, `−64,8%` waktu)**, **W3C WCAG 2.1 (`8/8` lulus, maks `18,42:1` AAA)**, `38` ARIA / `70` HTML5 landmarks, & **10 Heuristik Nielsen (`0,20/4,00`)** |
| **Fauzan Nur Hidayat** | `41823010032` | **Pendalaman 3-Stage Hybrid RAG RRF (`k=60`) & Black-Box QA** | **Ablation 6 Arsitektur** dengan **`36/36` live 256-d vektor**: **RRF (`k=60`) + Knapsack** meraih **`NDCG@5 0,8440`** (`+43,1%` vs BM25; `+46,3%` vs Pure Dense), **`MRR 0,8415`**, **`Precision@5 99,69%`**, **`0,0%` halusinasi** (vs `100%` Vanilla Gemini), **`100%` budget fit (`1,49 ms`)**, *Alpha Sweep* puncak `α = 0,6`, **`100%` End-to-End LLM Faithfulness**, & **Black-Box `10/10 PASS`** |

---

## 2. Alur Demo Live 8 Menit (Terstruktur & Tanpa Celah)

> **Persiapan H-15 menit:** Pastikan browser di `https://looku.site` dalam kondisi **logged out**, siapkan 1 file CSV stok custom (unduh via tombol *Template 10 SKU* di `/admin` → ubah 1–2 angka stok), dan siapkan kredensial `ADMIN_PIN` dari konfigurasi `.env.local` tim.

### Bagian A — Portal Publik (`2 Menit` · Rafly & Fauzan)
1. **Beranda AI Stylist (`/`):** Tunjukkan navbar publik bersih (`Beranda`, `Katalog`, `Studio`, `Tentang` — **0 tautan dashboard internal & 0 SUS**). Ketik prompt *"Outfit kerja pria rapi warna navy budget 1,5 juta"* → tunjukkan output 100% SKU nyata Amazon 2023, total ≤ Rp 1,5 jt, dan tautan resmi terverifikasi (`0%` halusinasi).
2. **Katalog (`/lookbook`) & Studio (`/studio`):** Tunjukkan `1.000` SKU packshot murni bebas *overlay* (`732` brand), filter cepat, kunci 1 slot di Studio 4-Slot → klik **Acak Serasi AI** → simpan Shortlist.
3. **Arsitektur 3 Pilar (`/about`):** Tunjukkan tabel ringkas **Benchmark 6 Arsitektur Hybrid RAG** (`NDCG@5 0,8440`) & profil 3 divisi Capstone.

### Bagian B — Keamanan Gerbang & Portal Eksekutif BI Admin (`6 Menit` · Abimanyu, Fauzan, Rafly)
4. **Proteksi 2 Portal (`/admin`):** Klik **Portal Admin** → layar terkunci sesi PIN HMAC-SHA256 `HttpOnly` (seluruh `/api/b2b/*` mengembalikan `401 Unauthorized` tanpa sesi). Masuk dengan PIN Admin tim.
5. **Ringkasan Eksekutif (Abimanyu):** Tunjukkan 4 KPI C-Level & 6 grafik multi-chart Recharts (*Area Tren 38 Bln + Forecast 95% CI*, *Donut K-Means*, *Musiman 12 Bln*, *SHAP*, *Price Band*, *Top Brand*) — **0 grid katalog eceran mentah**.
6. **Pembelian & Permintaan vs Stok (Abimanyu):**
   - Jelaskan **3 Lapisan Non-Sintetis** (*Pembelian Historis `16.326` tx* · *Permintaan ML + CQR P10–P90* · *Stok Gudang Aktual / CSV*).
   - Ubah **Service Level (`90% → 95% → 99%`)** → perlihatkan perubahan *Safety Stock*, *ROP*, **EOQ**, serta **Heatmap Matriks ABC–XYZ (`AX = 57,1%` omzet)**.
   - Demo unggah **Upload CSV Stok** → hasil audit langsung berubah *real-time* + ekspor CSV 1-klik.
7. **Pembeli RFM & Basket (Abimanyu — Menjawab "Barang Terlaris Dibeli Siapa"):**
   - Tunjukkan **4 Segmen Pembeli RFE-Tenure (`2.738` `user_id`, `Sil 0,3445`)**: `13,0%` *Power Buyers* menyumbang **`52,2%` transaksi** (`71,1%` *repeat buyers*).
   - Tunjukkan grafik **38 Bulan Repeat vs New Buyer**, tabel **Apriori Co-Purchase Lift** (`Men Accessories → Men Shoes 1,91×`, `Carhartt → Levi's 3,66×`), **Elastisitas Harga 5 Kategori** (`Bawahan -0,77` vs `Atasan -0,27`), dan **Kalibrasi Split CQR (`71,69% → 79,78%`)**.
8. **Riset Hybrid RAG & UI/UX (Fauzan & Rafly):**
   - **Sub-tab Hybrid RAG (Fauzan):** Tunjukkan badge **`36/36 Live 256-d Vektor Aktif · RRF k=60`**, grafik **5 Arsitektur IR (`NDCG@5 0,8440`, `MRR 0,8415`)**, kurva **Alpha Sensitivity Sweep (`α = 0,6`)**, kartu **`100%` End-to-End LLM Faithfulness** vs `100%` halusinasi Vanilla Gemini, dan tabel **Black-Box `10/10 PASS`**.
   - **Sub-tab UI/UX Terapan (Rafly):** Klik tab **`KLM-GOMS & Audit WCAG 2.1`** → tunjukkan reduksi klik **`−68,7%`** (`43 → 13`), waktu **`−64,8%`**, verifikasi **W3C WCAG `8/8` (`18,42:1` AAA)**, serta **10 Heuristik Nielsen (`0,20/4,00`)**.
9. **Pusat Laporan & Logout:** Tunjukkan *Model Card SHA-256* (`.joblib`), unduh **Laporan BI (`.md`)** 1-klik, lalu klik **Keluar Sesi Admin**.

---

## 3. Antisipasi 6 Pertanyaan Penguji Kritis & Skrip Jawaban Cepat

1. **"Kenapa tidak pakai Pure RAG saja, harus ada Hybrid RAG?"**
   - *Jawaban:* Pada *e-commerce* fesyen multi-slot, **Pure Dense RAG** (*Vector 256-d Only*) terbukti gagal pada 4 aspek dalam *ablation study* kami (`n = 36`): (1) **Budget Compliance = `0,0%`** karena vektor semantik tidak bisa menjumlahkan harga multi-slot; (2) lemah mencocokkan merek/bahan eksak (BM25 menutup celah ini); (3) rawan bocor gender tanpa *Stage 1 Hard Filter*; dan (4) `NDCG@5` hanya `0,5769` (`Color Harmony 55,6%`). **LookU 3-Stage Hybrid RAG (RRF `k=60` + Budget Knapsack + Harmony)** melonjakkan `NDCG@5` ke **`0,8440` (`+46,3%`)**, `MRR` ke **`0,8415` (`+87,0%`)**, `Budget Compliance` ke **`100%`**, dan `Color Harmony` ke **`88,9%`** dalam **`1,49 ms`**.
2. **"Barang terlaris dibeli oleh siapa? Mana umur/no rekening/no telp?"**
   - *Jawaban:* Dataset publik internasional UCSD Amazon 2023 secara ketat melindungi privasi (**zero PII** — tanpa umur/rekening/telepon), sehingga kami **tidak mengarang data demografis**. Sebagai gantinya, kami memodelkan variabel **`user_id` nyata (`2.738` pembeli terverifikasi)** dengan **K-Means RFE-Tenure (`Silhouette 0,3445`)** dan **Apriori Market Basket** — terbukti `13,0%` *Power Buyers* menguasai **`52,2%` total pembelian**, lengkap dengan aturan *co-purchase* merek & kategori (*Lift* hingga `3,66×`).
3. **"Pembelian vs stok & permintaan vs stok dari mana datanya? Apakah sintetis?"**
   - *Jawaban:* **Tidak sintetis sama sekali.** Kami memisahkan 3 lapisan jujur: (1) pembelian aktual dari `16.326` transaksi *verified purchase*, (2) proyeksi permintaan ML + ketidakpastian per-SKU **Split Conformal CQR (`79,78%` coverage)** + elastisitas per kategori, dan (3) **stok gudang diinput / diunggah CSV langsung oleh mitra** untuk menghitung *ABC–XYZ*, *EOQ*, *Safety Stock* dinamis (`90–99%`), *ROP*, dan *DOI* — plus kami sudah menyiapkan skema migrasi **PostgreSQL + `pgvector` + Live ERP** untuk skala industri.
4. **"Buktikan Dense Vector 256-d benar-benar meningkatkan RAG, bukan cuma BM25!"**
   - *Jawaban:* Pada kurva **Alpha Sensitivity Sweep** dengan **`36/36` live 256-d query embeddings**, gabungan Dense + BM25 (`α = 0,6`: `NDCG@5 60,81%`, `Prec@5 94,11%`) mengalahkan BM25 murni (`58,97%`) maupun Dense murni (`57,69%`), lalu fusi bebas skala **RRF (`k=60`)** melonjak ke **`NDCG@5 0,8440` (`+43,1%` vs BM25)** dengan **`100%` End-to-End LLM Faithfulness**.
5. **"Kenapa tidak pakai kuesioner SUS / data primer responden?"**
   - *Jawaban:* Fokus ketiga pilar kami adalah validasi rekayasa **objektif & reproducible** tanpa bias subjektivitas kuesioner: metrik ML & CQR pada benchmark UCSD 2023, ablation 6 arsitektur RAG + LLM Faithfulness, serta **KLM-GOMS (`−68,7%` klik / `−64,8%` waktu)**, verifikasi matematis **W3C WCAG 2.1 (`8/8` lulus, `18,42:1`)**, audit kode (`38` ARIA / `0` kebocoran API internal), **10 Heuristik Nielsen**, dan **Black-Box `10/10 PASS`**.
6. **"Kenapa `Test R² = 0,5456`, bukan `0,95`?"**
   - *Jawaban:* Karena kami menerapkan **zero data leakage** (*nested OOF NLP*, *train-only group stats*, tanpa kebocoran *test set*). Pada data perilaku konsumen *cross-sectional* (Cohen, 1988; Hair et al., 2011; Ozili, 2023), `R² = 0,50–0,67` adalah kategori *Moderate–Substantial* karena sisa variansi berasal dari iklan berbayar & viralitas eksternal di luar metadata katalog — dan ketidakpastian tersebut kami tangkap secara jujur lewat **Split Conformal CQR (`79,78%` coverage vs target 80%)**.
