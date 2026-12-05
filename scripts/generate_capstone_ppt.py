"""
Generator Slide Presentasi Sidang Capstone Project — look.u (13 Slide Widescreen 16:9)
Desain Editorial Minimalis look.u (Warm Paper #FAF9F7, Obsidian Ink #141414,
Botanical Sage #1F5E3B, Atelier Terracotta #B85D3B) dengan Grafik Ilmiah 300-DPI.
"""

from __future__ import annotations

from pathlib import Path
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE

ROOT = Path(r"c:\Users\abima\.gemini\antigravity\scratch\AI-OOTD")
FIG_DIR = ROOT / "data" / "figures_bab4"
LOGO_PATH = ROOT / "LAPORAN_FINAL_BAB_I-V_LOOKU" / "umb_logo_extracted.png"
OUT_MAIN = ROOT / "LAPORAN_FINAL_BAB_I-V_LOOKU" / "Presentasi_Sidang_Capstone_look.u_Fasilkom_UMB_2026.pptx"
OUT_ROOT = ROOT / "looku_presentation_capstone_final.pptx"

# LookU Editorial Palette (W3C WCAG 2.1 Verified)
C_PAPER = RGBColor(0xFA, 0xF9, 0xF7)
C_WHITE = RGBColor(0xFF, 0xFF, 0xFF)
C_INK = RGBColor(0x14, 0x14, 0x14)
C_MUTED = RGBColor(0x52, 0x52, 0x5B)
C_SAGE = RGBColor(0x1F, 0x5E, 0x3B)
C_SAGE_BG = RGBColor(0xED, 0xF5, 0xF0)
C_TERRA = RGBColor(0xB8, 0x5D, 0x3B)
C_TERRA_BG = RGBColor(0xFD, 0xF1, 0xEC)
C_BORDER = RGBColor(0xE2, 0xE0, 0xDC)
C_CRIMSON = RGBColor(0xB9, 0x1C, 0x1C)


def set_bg(slide, color: RGBColor) -> None:
    bg = slide.background
    fill = bg.fill
    fill.solid()
    fill.fore_color.rgb = color


def add_rect(slide, x, y, w, h, fc: RGBColor, ec: RGBColor | None = None, radius=False):
    shape_type = MSO_SHAPE.ROUNDED_RECTANGLE if radius else MSO_SHAPE.RECTANGLE
    sh = slide.shapes.add_shape(shape_type, Inches(x), Inches(y), Inches(w), Inches(h))
    sh.fill.solid()
    sh.fill.fore_color.rgb = fc
    if ec is not None:
        sh.line.color.rgb = ec
        sh.line.width = Pt(1.0)
    else:
        sh.line.fill.background()
    return sh


def add_text(
    slide,
    x,
    y,
    w,
    h,
    text: str,
    size: float = 14,
    bold: bool = False,
    color: RGBColor = C_INK,
    align=PP_ALIGN.LEFT,
    font_name: str = "Segoe UI",
):
    tb = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.margin_left = Inches(0.04)
    tf.margin_right = Inches(0.04)
    tf.margin_top = Inches(0.03)
    tf.margin_bottom = Inches(0.03)
    p = tf.paragraphs[0]
    p.alignment = align
    r = p.add_run()
    r.text = text
    r.font.name = font_name
    r.font.size = Pt(size)
    r.font.bold = bold
    r.font.color.rgb = color
    return tb


def add_bullets(
    slide,
    x,
    y,
    w,
    h,
    items: list[tuple[str, str]],
    size: float = 12.5,
    color: RGBColor = C_INK,
    accent: RGBColor = C_SAGE,
    space_after: float = 8,
):
    tb = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame
    tf.word_wrap = True
    for idx, (lead, body) in enumerate(items):
        p = tf.paragraphs[0] if idx == 0 else tf.add_paragraph()
        p.space_after = Pt(space_after)
        p.line_spacing = 1.2
        r0 = p.add_run()
        r0.text = "▪ "
        r0.font.name = "Segoe UI"
        r0.font.size = Pt(size)
        r0.font.bold = True
        r0.font.color.rgb = accent

        if lead:
            r1 = p.add_run()
            r1.text = lead + " "
            r1.font.name = "Segoe UI"
            r1.font.size = Pt(size)
            r1.font.bold = True
            r1.font.color.rgb = color

        r2 = p.add_run()
        r2.text = body
        r2.font.name = "Segoe UI"
        r2.font.size = Pt(size)
        r2.font.color.rgb = C_MUTED if lead else color
    return tb


def add_header(slide, eyebrow: str, title: str, slide_num: int, total: int = 13) -> None:
    set_bg(slide, C_PAPER)
    # Top accent bar
    add_rect(slide, 0, 0, 13.333, 0.08, C_INK)
    add_rect(slide, 0, 0, 3.2, 0.08, C_TERRA)
    add_text(slide, 0.6, 0.25, 9.0, 0.3, eyebrow.upper(), size=10, bold=True, color=C_TERRA)
    add_text(slide, 0.6, 0.52, 11.4, 0.55, title, size=22, bold=True, color=C_INK)
    # Subtle divider line
    add_rect(slide, 0.6, 1.12, 12.13, 0.015, C_BORDER)
    # Footer
    add_text(
        slide,
        0.6,
        7.1,
        8.5,
        0.3,
        "look.u (https://looku.site)  ·  Capstone Project Sistem Informasi Fasilkom UMB 2026",
        size=9.5,
        color=C_MUTED,
    )
    add_text(slide, 11.5, 7.1, 1.2, 0.3, f"{slide_num} / {total}", size=9.5, bold=True, color=C_INK, align=PP_ALIGN.RIGHT)


def add_kpi_card(slide, x, y, w, h, label: str, value: str, sub: str, accent: RGBColor = C_SAGE):
    add_rect(slide, x, y, w, h, C_WHITE, C_BORDER, radius=True)
    add_rect(slide, x, y, 0.09, h, accent)
    add_text(slide, x + 0.18, y + 0.1, w - 0.25, 0.28, label.upper(), size=9, bold=True, color=C_MUTED)
    add_text(slide, x + 0.18, y + 0.36, w - 0.25, 0.48, value, size=21, bold=True, color=C_INK)
    add_text(slide, x + 0.18, y + 0.85, w - 0.25, 0.35, sub, size=9.5, color=accent)


def add_note(slide, text: str) -> None:
    notes_slide = slide.notes_slide
    notes_slide.notes_text_frame.text = text


def add_img_fit(slide, img_path: Path, x, y, max_w, max_h):
    from PIL import Image
    with Image.open(img_path) as im:
        iw, ih = im.size
    ratio = min(max_w / iw, max_h / ih)
    w = iw * ratio
    h = ih * ratio
    cx = x + (max_w - w) / 2
    cy = y + (max_h - h) / 2
    add_rect(slide, cx - 0.06, cy - 0.06, w + 0.12, h + 0.12, C_WHITE, C_BORDER, radius=False)
    slide.shapes.add_picture(str(img_path), Inches(cx), Inches(cy), width=Inches(w), height=Inches(h))


def build_deck() -> None:
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)
    blank = prs.slide_layouts[6]

    # ==========================================================================
    # SLIDE 1 — COVER
    # ==========================================================================
    s1 = prs.slides.add_slide(blank)
    set_bg(s1, C_INK)
    add_rect(s1, 0, 0, 0.32, 7.5, C_TERRA)
    add_rect(s1, 9.2, 0, 4.133, 7.5, C_PAPER)

    if LOGO_PATH.exists():
        s1.shapes.add_picture(str(LOGO_PATH), Inches(10.45), Inches(0.65), width=Inches(1.65))

    add_text(s1, 0.8, 0.7, 7.8, 0.35, "SIDANG CAPSTONE PROJECT  ·  FASILKOM UMB 2026", size=11, bold=True, color=RGBColor(0xF0, 0xB4, 0x99))
    add_text(
        s1,
        0.8,
        1.15,
        8.0,
        2.55,
        "Rancang Bangun Platform E-Commerce Fashion Intelligence Berbasis Analitik Prediktif Machine Learning, Hybrid Retrieval-Augmented Generation, dan UI/UX Terapan",
        size=27,
        bold=True,
        color=C_WHITE,
    )
    add_text(s1, 0.8, 3.8, 7.8, 0.4, "(Studi Kasus: Aplikasi Web look.u  ·  https://looku.site)", size=14, bold=True, color=RGBColor(0xA7, 0xF3, 0xD0))

    add_rect(s1, 0.8, 4.45, 7.6, 0.02, RGBColor(0x3F, 0x3F, 0x46))
    add_text(s1, 0.8, 4.65, 7.6, 0.3, "TIM PENGEMBANG (PROGRAM STUDI SISTEM INFORMASI):", size=10, bold=True, color=RGBColor(0xA1, 0xA1, 0xAA))
    add_text(
        s1,
        0.8,
        5.0,
        7.8,
        1.7,
        "1. Abimanyu Setiadjie (41823010115) — Prediksi ML, Pembeli RFM, Apriori & Inventori\n"
        "2. Rafly Yogtavia Ramadhan (41823010057) — UI/UX Dua Portal, KLM-GOMS & WCAG 2.1\n"
        "3. Fauzan Nur Hidayat (41823010032) — 3-Stage Hybrid RAG (RRF k=60) & Black-Box QA",
        size=12.5,
        color=C_WHITE,
    )

    # Right cream panel — Academic metadata
    add_text(s1, 9.55, 2.55, 3.45, 0.3, "DOSEN PEMBIMBING", size=9.5, bold=True, color=C_TERRA)
    add_text(s1, 9.55, 2.83, 3.45, 0.65, "Dr. Ruci Meiyanti, S.Kom, M.Kom\nNIDN: 0304056803", size=12, bold=True, color=C_INK)

    add_text(s1, 9.55, 3.7, 3.45, 0.3, "DOSEN PENGAMPU KELAS", size=9.5, bold=True, color=C_SAGE)
    add_text(s1, 9.55, 3.98, 3.45, 0.65, "Nur Ani, ST, MMSI\nNIDN: 0310117801", size=12, bold=True, color=C_INK)

    add_rect(s1, 9.55, 4.95, 3.35, 0.02, C_BORDER)
    add_text(
        s1,
        9.55,
        5.15,
        3.45,
        1.7,
        "Program Studi Sistem Informasi\nFakultas Ilmu Komputer\nUniversitas Mercu Buana\nJakarta · 4 Desember 2026",
        size=11.5,
        bold=True,
        color=C_MUTED,
    )
    add_note(s1, "Pembukaan: perkenalkan tim 3 anggota, dosen pembimbing Ibu Dr. Ruci Meiyanti, dosen pengampu Ibu Nur Ani, dan live platform looku.site.")

    # ==========================================================================
    # SLIDE 2 — LATAR BELAKANG & 3 KESENJANGAN MASALAH
    # ==========================================================================
    s2 = prs.slides.add_slide(blank)
    add_header(s2, "01 · Latar Belakang & Rumusan Masalah", "Tiga Kesenjangan Nyata E-Commerce Fesyen & Solusi Terpadu look.u", 2)

    cols = [
        (
            "MASALAH 1 · ANALITIK & STOK",
            "Prediksi Rentan Leakage & Stok Tak Terhubung",
            [
                ("Kebocoran CLT Rating:", "Pembulatan average_rating membocorkan n ulasan (R² semu 0,5389) & usia tayang."),
                ("Point Forecast Tunggal:", "Tanpa interval ketidakpastian per-SKU & sensitivitas harga cross-sectional."),
                ("Bias Kohort & Aturan Rapuh:", "Left-censoring Jan 2020 (−87,2 pp) & aturan Apriori tanpa uji Fisher."),
                ("Solusi look.u:", "Pre-Launch Stacking (0 Rating/Usia, R² 0,3590) + Split CQR (78,92%) + Fisher Apriori + ABC–XYZ."),
            ],
            C_SAGE,
        ),
        (
            "MASALAH 2 · HALUSINASI AI",
            "Vanilla LLM & Pure RAG Gagal di Ritel Multi-Slot",
            [
                ("100% Halusinasi:", "Vanilla Gemini mengarang nama produk, ASIN, dan URL fiktif."),
                ("Pure Dense RAG Gagal Budget:", "Vektor semantik buta aritmetika harga multi-slot (Budget Fit 0%)."),
                ("Harmoni Warna Rendah:", "Linear Hybrid + Knapsack hanya mencapai Color Harmony 50,0%."),
                ("Solusi look.u:", "Zero-Oracle 3-Stage RRF (k=60) + Knapsack + Harmony (NDCG@5 0,8984, Harmony 94,4%, 0% halusinasi)."),
            ],
            C_TERRA,
        ),
        (
            "MASALAH 3 · UI/UX MONOLITIK",
            "Beban Kognitif & Palet Terlalu Ramai",
            [
                ("Portal Bercampur:", "Katalog konsumen bercampur metrik admin & overlay badge."),
                ("Click-Depth Tinggi:", "Pengguna butuh 43 klik pada 6 tugas inti sebelum redesign."),
                ("Audit Warna Usang:", "Audit kontras wajib langsung memverifikasi token produksi aktif."),
                ("Solusi look.u:", "Dua Portal (Publik vs BI 5 Menu Calm Royal Blue), WCAG 8/8 (17,85:1), KLM −68,7% klik."),
            ],
            C_INK,
        ),
    ]
    for i, (tag, head, items, col) in enumerate(cols):
        x = 0.6 + i * 4.15
        add_rect(s2, x, 1.35, 3.92, 5.5, C_WHITE, C_BORDER, radius=True)
        add_rect(s2, x, 1.35, 3.92, 0.1, col)
        add_text(s2, x + 0.18, 1.58, 3.55, 0.3, tag, size=9.5, bold=True, color=col)
        add_text(s2, x + 0.18, 1.88, 3.55, 0.65, head, size=14.5, bold=True, color=C_INK)
        add_bullets(s2, x + 0.18, 2.65, 3.55, 4.0, items, size=11.2, accent=col, space_after=9)
    add_note(s2, "Tegaskan bahwa seluruh proyek telah diaudit forensik bebas leakage: 0 fitur rating/usia di ML, 0 oracle leakage di RAG, tanpa PII, dan tanpa kuesioner SUS.")

    # ==========================================================================
    # SLIDE 3 — DATASET TUNGGAL & CRISP-DM CLEANING FUNNEL
    # ==========================================================================
    s3 = prs.slides.add_slide(blank)
    add_header(s3, "02 · Dataset Tunggal Terverifikasi", "CRISP-DM Bebas Leakage pada McAuley-Lab/Amazon-Reviews-2023 (UCSD)", 3)

    add_kpi_card(s3, 0.6, 1.32, 2.9, 1.25, "SKU Bersih (CRISP-DM)", "8.156 SKU", "Dari 30K mentah · 4.093 brand", C_SAGE)
    add_kpi_card(s3, 3.68, 1.32, 2.9, 1.25, "Ulasan Terverifikasi", "16.326 Ulasan", "38 bln makro (irisan ASIN 6,09%)", C_TERRA)
    add_kpi_card(s3, 6.76, 1.32, 2.9, 1.25, "Panel Pengulas (Zero PII)", "2.738 user_id", "Koreksi left-censoring −87,2 pp", C_INK)
    add_kpi_card(s3, 9.84, 1.32, 2.89, 1.25, "Indeks Hybrid RAG", "1.000 SKU", "732 brand · 256-d int8 vector", C_SAGE)

    add_img_fit(s3, FIG_DIR / "Fig_4_01_CRISP_DM_Cleaning_Funnel.png", 0.6, 2.75, 7.6, 4.15)

    add_rect(s3, 8.45, 2.75, 4.28, 4.15, C_WHITE, C_BORDER, radius=True)
    add_text(s3, 8.65, 2.92, 3.9, 0.35, "Jaminan Anti-Leakage & Transparansi", size=14, bold=True, color=C_INK)
    add_bullets(
        s3,
        8.65,
        3.38,
        3.9,
        3.4,
        [
            ("Sumber Tunggal Peer-Reviewed:", "Hou et al. (2024), UC San Diego (Clothing_Shoes_and_Jewelry)."),
            ("Anti-Leakage Guard LOLOS:", "0 fitur rating & 0 usia; maks |r| fitur 0,4489 & fitur-target 0,2494."),
            ("Nested OOF TF-IDF Ketat:", "Seluruh group stats, target encoding & TF-IDF di-fit di dalam tiap fold."),
            ("Keterbukaan Ruang Lingkup:", "Irisan ASIN ulasan–produk 6,09% & zero PII/stok sintetis diungkap penuh."),
        ],
        size=11.0,
        accent=C_SAGE,
        space_after=8,
    )
    add_note(s3, "Jelaskan funnel pembersihan data Amazon 2023 dan keterbukaan ruang lingkup ulasan makro vs katalog 8.156 SKU.")

    # ==========================================================================
    # SLIDE 4 — ARSITEKTUR TERPADU & 3 PILAR TIM
    # ==========================================================================
    s4 = prs.slides.add_slide(blank)
    add_header(s4, "03 · Arsitektur Sistem & Pembagian Fokus", "Integrasi End-to-End: Python ML · 3-Stage Hybrid RAG · Next.js 14 Dua Portal", 4)

    pillars = [
        (
            "PILAR 1 · ABIMANYU SETIADJIE (41823010115)",
            "Prediksi ML Pra-Peluncuran & Stok",
            C_SAGE,
            [
                ("15 Model Bebas Leakage:", "Stacking (R² 0,3590 · Cold-Brand 0,2197), Holt-Winters (MASE 0,235)."),
                ("Split Conformal CQR:", "P10/P50/P90 pra-peluncuran (71,14% → 78,92% vs 80%)."),
                ("Sensitivitas Harga:", "3/5 kategori signifikan 95% CI (Sepatu −0,64, Tas −0,40, Outer −0,31)."),
                ("Panel RFE & Fisher Apriori:", "2.738 user_id (koreksi −87,2 pp) & Reebok→AE Lift 3,15× (p=0,013)."),
                ("Engine Stok:", "ABC–XYZ indeks nilai (AX 66,0%), EOQ, ROP, DOI, & Upload CSV."),
            ],
        ),
        (
            "PILAR 2 · FAUZAN NUR HIDAYAT (41823010032)",
            "3-Stage Hybrid RAG (Zero-Oracle) & QA",
            C_TERRA,
            [
                ("Stage 1 Query-Only Parser:", "100% akurat (36/36) tanpa menyontek label ground-truth."),
                ("Stage 2 RRF (k=60):", "0,35 Dense 256-d + 0,25 BM25 + 0,40 Meta."),
                ("Stage 3 Optimizer:", "Multi-Slot Budget Knapsack + Color Harmony Reranking."),
                ("Ablation 7 Arsitektur:", "36/36 live vectors → NDCG@5 0,8984, Harmony 94,4% (+44,4 pp)."),
                ("Faithfulness & QA:", "100% ASIN/Harga (849 ms live LLM) & Black-Box 10/10 PASS."),
            ],
        ),
        (
            "PILAR 3 · RAFLY YOGTAVIA R. (41823010057)",
            "UI/UX Dua Portal & Executive BI",
            C_INK,
            [
                ("Portal Publik:", "/, /lookbook, /studio — Editorial Hero, 16 jenis & Apple-to-Apple Compare."),
                ("Portal BI Admin:", "/admin Calm Royal Blue + Slate (5 menu terfokus, 12+ grafik Recharts)."),
                ("Keamanan 2 Portal:", "Sesi HMAC-SHA256 HttpOnly & HTTP 401 pada /api/b2b/*."),
                ("W3C WCAG 2.1 Aktif:", "8/8 pasangan token aktif lulus (3 AAA, maks 17,85:1)."),
                ("KLM-GOMS & Nielsen:", "Estimasi klik −68,7% (43→13), waktu −64,8%, Severity 0,20/4,00."),
            ],
        ),
    ]
    for i, (who, title_p, col, items) in enumerate(pillars):
        x = 0.6 + i * 4.15
        add_rect(s4, x, 1.38, 3.92, 5.45, C_WHITE, C_BORDER, radius=True)
        add_rect(s4, x, 1.38, 3.92, 0.42, col)
        add_text(s4, x + 0.14, 1.44, 3.65, 0.3, who, size=9.2, bold=True, color=C_WHITE)
        add_text(s4, x + 0.18, 1.92, 3.55, 0.45, title_p, size=14.5, bold=True, color=C_INK)
        add_bullets(s4, x + 0.18, 2.48, 3.55, 4.2, items, size=11.0, accent=col, space_after=8)
    add_note(s4, "Tunjukkan batas tanggung jawab yang tegas untuk masing-masing anggota yang juga langsung menjadi 3 topik Tugas Akhir individual.")

    # ==========================================================================
    # SLIDE 5 — PILAR 1A: 15 MODEL ML PRA-PELUNCURAN, AUDIT LEAKAGE & EXACT SHAP
    # ==========================================================================
    s5 = prs.slides.add_slide(blank)
    add_header(s5, "04 · Pilar 1A — ML Pra-Peluncuran Bebas Leakage (Abimanyu)", "Regresi Stacking (0 Rating/Usia), Cold-Brand Stress Test, & Exact SHAP", 5)

    add_img_fit(s5, FIG_DIR / "Fig_4_04_Regression_Ablation_and_5Models.png", 0.6, 1.32, 6.0, 4.1)
    add_img_fit(s5, FIG_DIR / "Fig_4_06_SHAP_and_Permutation_Explainability.png", 6.75, 1.32, 6.0, 4.1)

    add_kpi_card(s5, 0.6, 5.58, 2.9, 1.28, "Stacking Regresi", "Test R² 0,3590", "CV 0,3604 · Cold-Brand 0,2197 · p<0,05", C_SAGE)
    add_kpi_card(s5, 3.68, 5.58, 2.9, 1.28, "High-Velocity Klasif.", "AUC 0,7736", "PR-AUC 0,5814 · Brier 0,1563 · F1 0,5325", C_TERRA)
    add_kpi_card(s5, 6.76, 5.58, 2.9, 1.28, "Holt-Winters 38 Bln", "MAPE 6,76%", "Rolling CV 6,93% · MASE 0,235 · 95% PI", C_INK)
    add_kpi_card(s5, 9.84, 5.58, 2.89, 1.28, "Driver SHAP #1 & #2", "NLP + Brand", "31,72% Teks NLP + 21,68% Reputasi Brand", C_SAGE)
    add_note(s5, "Jelaskan audit forensik leakage: menghapus fitur pembulatan rating menurunkan R² dari 0,5389 semu ke 0,3590 jujur (dan 0,2197 pada brand 100% baru), dengan 100% fitur pra-peluncuran.")

    # ==========================================================================
    # SLIDE 6 — PILAR 1B: PANEL PENGULAS RFE & AFINITAS CO-REVIEW APRIORI
    # ==========================================================================
    s6 = prs.slides.add_slide(blank)
    add_header(s6, "05 · Pilar 1B — Panel Pengulas & Afinitas Co-Review (Abimanyu)", "RFE-Tenure Bebas Left-Censoring (2.738 user_id) & Apriori + Fisher Exact", 6)

    add_img_fit(s6, FIG_DIR / "Fig_4_11_Buyer_RFM_and_Market_Basket_Apriori.png", 0.6, 1.32, 8.15, 5.55)

    add_rect(s6, 8.95, 1.32, 3.78, 5.55, C_WHITE, C_BORDER, radius=True)
    add_text(s6, 9.15, 1.5, 3.4, 0.35, "Temuan Kunci & Koreksi Bias", size=14, bold=True, color=C_INK)
    add_bullets(
        s6,
        9.15,
        1.98,
        3.4,
        4.7,
        [
            ("Keterbukaan Panel (Zero PII):", "2.738 user_id aktif (panel clustering ratio 1,0000); bukan sampel acak populasi."),
            ("Koreksi Left-Censoring (−87,2 pp):", "Riwayat penuh pra-2020 memperbaiki Jan 2020 dari 0,0% semu → 87,2% pengulas berulang."),
            ("Konsentrasi Power Reviewers:", "13,0% teratas menyumbang 52,2% ulasan (Silhouette 0,3445, DBI 0,9476)."),
            ("Apriori + Fisher Exact (p < 0,05):", "Reebok → Amazon Essentials (Lift 3,15×, p=0,013) & Men Acc → Men Shoes (1,65×, p=0,033); Lift negatif terhapus."),
        ],
        size=10.6,
        accent=C_SAGE,
        space_after=8,
    )
    add_note(s6, "Tekankan kejujuran statistik: uji Fisher Exact menyaring aturan negatif (0,898) dan merek spam POD; koreksi pra-2020 menghapus bias left-censoring −87,2 pp.")

    # ==========================================================================
    # SLIDE 7 — PILAR 1C: SENSITIVITAS HARGA, SPLIT CQR & INVENTORI ABC-XYZ
    # ==========================================================================
    s7 = prs.slides.add_slide(blank)
    add_header(s7, "06 · Pilar 1C — Ketidakpastian Stok & Keputusan Inventori (Abimanyu)", "Sensitivitas Harga Cross-Sectional, Split CQR Pre-Launch, & ABC–XYZ Indeks Nilai", 7)

    add_img_fit(s7, FIG_DIR / "Fig_4_12_Elasticity_QuantileCQR_and_ABCXYZ_Inventory.png", 0.6, 1.32, 8.15, 5.55)

    add_rect(s7, 8.95, 1.32, 3.78, 5.55, C_WHITE, C_BORDER, radius=True)
    add_text(s7, 9.15, 1.5, 3.4, 0.35, "3 Lapisan Keputusan Inventori", size=14, bold=True, color=C_INK)
    add_bullets(
        s7,
        9.15,
        1.98,
        3.4,
        4.7,
        [
            ("Split Conformal CQR (0 Rating):", "LightGBM P10/P50/P90 dikalibrasi 71,14% → 78,92% (target 80%, q_hat = 0,3478) → σᵢ per-SKU."),
            ("Sensitivitas Harga (3/5 Signifikan):", "Sepatu (−0,64), Tas (−0,40), Outer (−0,31) signifikan 95% CI; Bawahan & Atasan n.s. (observasional, bukan A/B)."),
            ("ABC–XYZ Indeks Nilai (8.156 SKU):", "AX (25,7% SKU) = 66,0% indeks nilai; CZ (27,5% SKU) = 3,2% (proksi nilai, bukan omzet ERP)."),
            ("Stok Aktual / Upload CSV:", "Hitung EOQ parametrik, Safety Stock (SL 90/95/99%), ROP, & DOI tanpa data stok sintetis."),
        ],
        size=10.5,
        accent=C_TERRA,
        space_after=8,
    )
    add_note(s7, "Jelaskan nuansa ekonometrika jujur: setelah fitur rating dibersihkan, 3 dari 5 kategori signifikan negatif sedangkan Bawahan & Atasan melintasi 0.")

    # ==========================================================================
    # SLIDE 8 — PILAR 2A: MENGAPA HYBRID RAG, BUKAN PURE RAG? (7 ARSITEKTUR)
    # ==========================================================================
    s8 = prs.slides.add_slide(blank)
    add_header(s8, "07 · Pilar 2A — Mengapa Hybrid RAG, Bukan Pure RAG? (Fauzan)", "Ablation 7 Arsitektur Zero-Oracle-Leakage (n = 36 · 36/36 Live 256-d Vektor)", 8)

    # Clean 7-architecture comparison table (1 header + 7 rows = 8 rows)
    rows = 8
    cols_t = 8
    tbl_shape = s8.shapes.add_table(rows, cols_t, Inches(0.6), Inches(1.32), Inches(12.13), Inches(3.38))
    tbl = tbl_shape.table
    headers = ["Arsitektur Sistem (Zero-Oracle)", "Halusinasi", "Gender Fit", "Budget Fit", "Harmony", "NDCG@5", "MRR", "Latensi"]
    data_rows = [
        ["0. Vanilla Gemini (No-RAG)", "100,0%", "91,7%", "90,9%*", "100,0%*", "N/A", "N/A", "1.319,7 ms (LLM)"],
        ["A. Naive Keyword Search", "0,0%", "55,6%", "3,8%", "41,7%", "0,6289", "0,5851", "2,24 ms"],
        ["B. Sparse BM25 + Parsed Filter", "0,0%", "100,0%", "11,5%", "50,0%", "0,7502", "0,6748", "1,23 ms"],
        ["C. Pure Dense 256-d + Parsed Filter", "0,0%", "100,0%", "0,0%", "55,6%", "0,6813", "0,5468", "1,46 ms"],
        ["D1. 2-Signal RRF (Dense + BM25, No Meta)", "0,0%", "100,0%", "7,7%", "47,2%", "0,7561", "0,6556", "1,57 ms"],
        ["D2. Linear Hybrid + Knapsack", "0,0%", "100,0%", "100,0%", "50,0%", "0,8959", "0,8875", "1,48 ms"],
        ["LookU Proposed: RRF (k=60) + Knapsack + Harmony", "0,0%", "100,0%", "100,0%", "94,4%", "0,8984", "0,8668", "1,63 ms"],
    ]
    col_widths = [4.05, 1.1, 1.1, 1.1, 1.08, 1.1, 1.05, 1.55]
    for ci, w in enumerate(col_widths):
        tbl.columns[ci].width = Inches(w)

    for ci, htxt in enumerate(headers):
        cell = tbl.cell(0, ci)
        cell.fill.solid()
        cell.fill.fore_color.rgb = C_INK
        cell.vertical_anchor = MSO_ANCHOR.MIDDLE
        p = cell.text_frame.paragraphs[0]
        p.alignment = PP_ALIGN.LEFT if ci == 0 else PP_ALIGN.CENTER
        r = p.add_run()
        r.text = htxt
        r.font.name = "Segoe UI"
        r.font.size = Pt(10.0)
        r.font.bold = True
        r.font.color.rgb = C_WHITE

    for ri, rdata in enumerate(data_rows, start=1):
        is_best = ri == 7
        is_pure_dense = ri == 4
        for ci, val in enumerate(rdata):
            cell = tbl.cell(ri, ci)
            cell.fill.solid()
            if is_best:
                cell.fill.fore_color.rgb = C_SAGE_BG
            elif is_pure_dense:
                cell.fill.fore_color.rgb = C_TERRA_BG
            else:
                cell.fill.fore_color.rgb = C_WHITE if ri % 2 == 1 else C_PAPER
            cell.vertical_anchor = MSO_ANCHOR.MIDDLE
            p = cell.text_frame.paragraphs[0]
            p.alignment = PP_ALIGN.LEFT if ci == 0 else PP_ALIGN.CENTER
            r = p.add_run()
            r.text = val
            r.font.name = "Segoe UI"
            r.font.size = Pt(9.8)
            r.font.bold = is_best or (is_pure_dense and ci in (0, 3)) or (ri == 1 and ci == 1)
            if ri == 1 and ci == 1:
                r.font.color.rgb = C_CRIMSON
            elif is_pure_dense and ci == 3:
                r.font.color.rgb = C_CRIMSON
            elif is_best:
                r.font.color.rgb = C_SAGE
            else:
                r.font.color.rgb = C_INK

    # 4 Reasons cards below table
    reasons = [
        ("1. Zero-Oracle Parser (100%)", "Semua 7 arsitektur hanya membaca teks kueri mentah (0 kebocoran label ground-truth)."),
        ("2. Unggul Signifikan vs Dense", "Paired Permutation Test (p=0,0005): menang 36/36 vs Pure Dense (0,8984 vs 0,6813; Budget 100% vs 0%)."),
        ("3. Harmoni Warna +44,4 pp", "Setara Linear Hybrid di NDCG@5 tunggal (p=0,706), tetapi unggul telak di Harmony (94,4% vs 50,0%)."),
        ("4. Transparansi Latensi", "Retrieval indeks lokal 1,63 ms (P95 2,27 ms); latensi end-to-end live LLM 849,2 ms."),
    ]
    for i, (rt, rb) in enumerate(reasons):
        x = 0.6 + i * 3.08
        add_rect(s8, x, 4.88, 2.9, 1.98, C_WHITE, C_BORDER, radius=True)
        add_rect(s8, x, 4.88, 2.9, 0.08, C_TERRA if i < 2 else C_SAGE)
        add_text(s8, x + 0.14, 5.04, 2.62, 0.38, rt, size=11.0, bold=True, color=C_INK)
        add_text(s8, x + 0.14, 5.44, 2.62, 1.32, rb, size=10.0, color=C_MUTED)
    add_note(s8, "Slide kunci bebas oracle leakage: jelaskan peran Baseline D1 (2-Signal RRF), keunggulan signifikan atas Pure Dense (36/36, p=0,0005), dan dominasi Color Harmony 94,4% vs 50,0% Linear Hybrid.")

    # ==========================================================================
    # SLIDE 9 — PILAR 2B: ABLATION VISUAL, ALPHA SWEEP & 100% LLM FAITHFULNESS
    # ==========================================================================
    s9 = prs.slides.add_slide(blank)
    add_header(s9, "08 · Pilar 2B — Sensitivitas Bobot α, Faithfulness & Black-Box (Fauzan)", "Bukti Kontribusi Dense 256-d, Audit LLM Faithfulness 100%, & Black-Box 10/10", 9)

    add_img_fit(s9, FIG_DIR / "Fig_4_13_Hybrid_RAG_6Architectures_RRF_and_AlphaSweep.png", 0.6, 1.32, 8.2, 5.55)

    add_kpi_card(s9, 9.0, 1.32, 3.73, 1.25, "End-to-End Faithfulness", "100% ASIN & Harga", "gemini-2.5-flash · 18/18 item · 0 fiktif", C_SAGE)
    add_kpi_card(s9, 9.0, 2.74, 3.73, 1.25, "Puncak Alpha Sweep", "α = 0,5 (Hybrid)", "NDCG@5 76,38% > BM25 (75,02%) & Dense (68,13%)", C_TERRA)
    add_kpi_card(s9, 9.0, 4.16, 3.73, 1.25, "Black-Box & CI Live", "10/10 & 39/39 PASS", "4 kohort, batas budget, fallback, & HTTP 401", C_INK)
    add_kpi_card(s9, 9.0, 5.58, 3.73, 1.28, "Latensi Retrieval vs LLM", "1,63 ms / 849 ms", "1,63 ms retrieval lokal · 849,2 ms live LLM", C_SAGE)
    add_note(s9, "Tunjukkan bahwa Dense 256-d dan BM25 saling menguatkan pada alpha=0,5 dan mencapai puncak dengan RRF k=60 + Knapsack + Harmony serta 100% kesetiaan sitasi LLM.")

    # ==========================================================================
    # SLIDE 10 — PILAR 3: UI/UX DUA PORTAL, WCAG 2.1 AKTIF & KLM-GOMS
    # ==========================================================================
    s10 = prs.slides.add_slide(blank)
    add_header(s10, "09 · Pilar 3 — UI/UX Terapan Dua Portal & Audit HCI (Rafly)", "Estimasi KLM-GOMS (−68,7% Klik), W3C WCAG 2.1 Aktif (17,85:1), & 10 Heuristik", 10)

    add_img_fit(s10, FIG_DIR / "Fig_4_14_Applied_UIUX_KLM_GOMS_and_WCAG_Audit.png", 0.6, 1.32, 8.2, 5.55)

    add_kpi_card(s10, 9.0, 1.32, 3.73, 1.25, "KLM-GOMS (Analitis)", "−68,7% Klik", "43 → 13 klik · Estimasi waktu −64,8%", C_TERRA)
    add_kpi_card(s10, 9.0, 2.74, 3.73, 1.25, "WCAG 2.1 Token Aktif", "8 / 8 Lulus (≥ AA)", "3/8 AAA · Calm Royal Blue + Slate (17,85:1)", C_SAGE)
    add_kpi_card(s10, 9.0, 4.16, 3.73, 1.25, "Self-Audit 10 Heuristik", "0,20 / 4,00", "0 isu mayor/katastrofik (H1–H10)", C_INK)
    add_kpi_card(s10, 9.0, 5.58, 3.73, 1.28, "Static Isolation Scan", "0 Kebocoran API", "75 file TSX/TS · 121 ARIA · 68 HTML5 landmarks", C_SAGE)
    add_note(s10, "Tegaskan transparansi HCI: WCAG & pemindaian kode otomatis terverifikasi pada token aktif Calm Royal Blue + Slate; KLM-GOMS adalah estimasi analitis; Heuristik adalah self-audit internal.")

    # ==========================================================================
    # SLIDE 11 — KEAMANAN, CI/CD & ROADMAP SKALABILITAS ERP
    # ==========================================================================
    s11 = prs.slides.add_slide(blank)
    add_header(s11, "10 · Rekayasa Produksi, Keamanan & Skalabilitas", "Proteksi 2 Portal, Automated CI/CD (39/39 PASS), & Blueprint PostgreSQL + pgvector", 11)

    boxes = [
        (
            "KEAMANAN & ISOLASI PRODUKSI",
            C_INK,
            [
                ("Sesi Admin HMAC-SHA256:", "Cookie HttpOnly SameSite=Lax melindungi /admin & seluruh 5 menu BI."),
                ("Penolakan Keras HTTP 401:", "/api/b2b/analytics, /inventory, /predict, & /rag-report menolak akses tanpa sesi."),
                ("Zero Leak di Publik:", "Komponen publik tidak pernah mengunduh bundel Recharts atau memanggil API internal."),
                ("Live Health:", "0 console error & 39/39 live check PASS terverifikasi pada https://looku.site."),
            ],
        ),
        (
            "AUTOMATED CI/CD VERIFICATION",
            C_SAGE,
            [
                ("GitHub Actions Workflow:", ".github/workflows/ci.yml otomatis jalan pada setiap push & PR."),
                ("39 Automated Checks:", "scripts/ci-verify.mjs memvalidasi anti-leakage ML, Brand-Grouped, Fisher, Zero-Oracle RRF, & WCAG."),
                ("Static Hygiene Guard:", "Memastikan 0 rute /sus, 0 kebocoran PIN di README, & 0 API leak di portal publik."),
                ("Typecheck & Build:", "npx tsc --noEmit + npm run build (Next.js 14 App Router, 21 rute)."),
            ],
        ),
        (
            "BLUEPRINT SKALA INDUSTRI (FUTURE WORK)",
            C_TERRA,
            [
                ("PostgreSQL + pgvector HNSW:", "Skema siap pakai (supabase/migrations/20261204_*.sql) untuk 100.000+ SKU."),
                ("Server-Side Hybrid RRF SQL:", "RPC hybrid_rrf_search_skus() menggabungkan HNSW 256-d + GIN tsvector."),
                ("Live Warehouse ERP Ledger:", "Tabel warehouse_inventory_live, stock_movements, & auto-draft purchase_orders."),
                ("Multi-Tenant RBAC + RLS:", "Isolasi data antar-toko/merek berbasis Row-Level Security PostgreSQL."),
            ],
        ),
    ]
    for i, (btitle, col, items) in enumerate(boxes):
        x = 0.6 + i * 4.15
        add_rect(s11, x, 1.4, 3.92, 5.4, C_WHITE, C_BORDER, radius=True)
        add_rect(s11, x, 1.4, 3.92, 0.42, col)
        add_text(s11, x + 0.15, 1.47, 3.6, 0.3, btitle, size=10, bold=True, color=C_WHITE)
        add_bullets(s11, x + 0.18, 2.0, 3.55, 4.6, items, size=11.0, accent=col, space_after=9)
    add_note(s11, "Tunjukkan kesiapan engineering nyata: CI/CD otomatis 39/39 PASS + migrasi SQL PostgreSQL pgvector ERP sudah disiapkan.")

    # ==========================================================================
    # SLIDE 12 — DEMO LIVE & PETA JALAN 3 TUGAS AKHIR INDIVIDUAL
    # ==========================================================================
    s12 = prs.slides.add_slide(blank)
    add_header(s12, "11 · Demo Live Produksi & Peta Jalan Skripsi", "Alur Demo Live https://looku.site (8 Menit) & 3 Tugas Akhir Individual", 12)

    add_rect(s12, 0.6, 1.38, 5.8, 5.45, C_WHITE, C_BORDER, radius=True)
    add_text(s12, 0.8, 1.55, 5.4, 0.35, "Skenario Demo Live Produksi (8 Menit)", size=14.5, bold=True, color=C_INK)
    add_bullets(
        s12,
        0.8,
        2.02,
        5.4,
        4.6,
        [
            ("Menit 0–2 · Portal Publik:", "Split Hero Showcase & Chat RAG (/), Katalog 16 jenis + Compare Apple-to-Apple (/lookbook), & Studio (/studio)."),
            ("Menit 2–3 · Gerbang 401:", "Tunjukkan proteksi sesi PIN HMAC-SHA256 & penolakan 401 pada /api/b2b/*."),
            ("Menit 3–5 · ML & Inventori:", "Ringkasan BI, Audit Forensik Leakage & Brand-Grouped, Panel RFE, Fisher Apriori, CQR, & Upload CSV."),
            ("Menit 5–7 · RAG & Audit UX:", "Tab Hybrid RAG (7 arsitektur Zero-Oracle & 100% Faithfulness) + Tab KLM-GOMS & WCAG 17,85:1."),
            ("Menit 7–8 · Laporan & Logout:", "Model Card SHA-256, unduh Laporan BI (.md), lalu keluar sesi aman."),
        ],
        size=11.0,
        accent=C_TERRA,
        space_after=9,
    )

    add_rect(s12, 6.65, 1.38, 6.08, 5.45, C_WHITE, C_BORDER, radius=True)
    add_text(s12, 6.85, 1.55, 5.7, 0.35, "3 Topik Tugas Akhir Individual (Template SI UMB Rev 1)", size=14.5, bold=True, color=C_INK)
    tas = [
        (
            "TA 1 · Abimanyu Setiadjie (41823010115)",
            "Prediksi Permintaan, Segmentasi Pembeli, dan Optimasi Keputusan Inventori E-Commerce Fesyen Menggunakan Stacking Ensemble, Split Conformal Quantile Regression, dan Apriori.",
            C_SAGE,
        ),
        (
            "TA 2 · Rafly Yogtavia Ramadhan (41823010057)",
            "Perancangan UI/UX Terapan Berarsitektur Dua Portal dan Dashboard Executive BI pada Platform E-Commerce Fesyen dengan Metode User-Centered Design, KLM-GOMS, dan Heuristic Evaluation.",
            C_INK,
        ),
        (
            "TA 3 · Fauzan Nur Hidayat (41823010032)",
            "Optimasi Retrieval dan Mitigasi Halusinasi Large Language Model pada Rekomendasi E-Commerce Fesyen Menggunakan 3-Stage Hybrid RAG Berbasis Reciprocal Rank Fusion dan Budget Knapsack.",
            C_TERRA,
        ),
    ]
    for i, (who, ttitle, col) in enumerate(tas):
        y = 2.08 + i * 1.55
        add_rect(s12, 6.85, y, 5.68, 1.38, C_PAPER, C_BORDER, radius=True)
        add_rect(s12, 6.85, y, 0.08, 1.38, col)
        add_text(s12, 7.05, y + 0.08, 5.35, 0.3, who, size=10.5, bold=True, color=col)
        add_text(s12, 7.05, y + 0.38, 5.35, 0.92, ttitle, size=10.2, color=C_INK)
    add_note(s12, "Sampaikan bahwa ketiga proposal TA BAB I–III beserta draf lengkap BAB I–V individual telah 100% sinkron dengan hasil audit bebas leakage.")

    # ==========================================================================
    # SLIDE 13 — KESIMPULAN & PENUTUP
    # ==========================================================================
    s13 = prs.slides.add_slide(blank)
    set_bg(s13, C_INK)
    add_rect(s13, 0, 0, 13.333, 0.12, C_TERRA)
    add_text(s13, 0.8, 0.55, 11.7, 0.35, "12 · KESIMPULAN & PENUTUP", size=11, bold=True, color=RGBColor(0xF0, 0xB4, 0x99))
    add_text(s13, 0.8, 0.95, 11.7, 0.6, "Kesimpulan Utama Platform look.u (Terverifikasi Bebas Leakage)", size=26, bold=True, color=C_WHITE)

    concs = [
        ("ML Pra-Peluncuran Jujur", "0 Rating/Usia: Stacking Test R² 0,3590 (Cold-Brand 0,2197, p<0,05), AUC 0,7736 (PR-AUC 0,5814), CQR 78,92%, koreksi left-censoring −87,2 pp, Fisher Apriori & ABC–XYZ."),
        ("Hybrid RAG Zero-Oracle 0% Halusinasi", "7 arsitektur: RRF (k=60) + Knapsack + Harmony meraih NDCG@5 0,8984, Harmony 94,4% (+44,4 pp vs Linear), 1,63 ms lokal / 849 ms live LLM, & 100% Faithfulness."),
        ("UI/UX Dua Portal & WCAG Aktif", "Portal Publik vs BI Admin 5 Menu Calm Royal Blue (HTTP 401), WCAG 2.1 aktif 8/8 (17,85:1 AAA), 121 ARIA / 68 HTML5, estimasi KLM −68,7%, & Heuristik 0,20/4,00."),
        ("Siap Produksi & Skalabel", "Live di https://looku.site (39/39 CI & live security PASS), dilengkapi blueprint PostgreSQL + pgvector + Live Warehouse ERP."),
    ]
    for i, (ct, cb) in enumerate(concs):
        row = i // 2
        col_i = i % 2
        x = 0.8 + col_i * 6.0
        y = 1.85 + row * 1.85
        add_rect(s13, x, y, 5.7, 1.6, RGBColor(0x1F, 0x1F, 0x23), RGBColor(0x3F, 0x3F, 0x46), radius=True)
        add_rect(s13, x, y, 0.08, 1.6, C_SAGE if i % 2 == 0 else C_TERRA)
        add_text(s13, x + 0.22, y + 0.14, 5.3, 0.35, ct, size=14, bold=True, color=RGBColor(0xA7, 0xF3, 0xD0) if i % 2 == 0 else RGBColor(0xF0, 0xB4, 0x99))
        add_text(s13, x + 0.22, y + 0.54, 5.3, 0.95, cb, size=11.2, color=C_WHITE)

    add_text(s13, 0.8, 5.85, 11.7, 0.55, "Terima Kasih — Sesi Demo Live & Tanya Jawab", size=22, bold=True, color=C_WHITE, align=PP_ALIGN.CENTER)
    add_text(
        s13,
        0.8,
        6.45,
        11.7,
        0.4,
        "Live Platform: https://looku.site  ·  Program Studi Sistem Informasi, Fakultas Ilmu Komputer, Universitas Mercu Buana (2026)",
        size=11.5,
        color=RGBColor(0xA1, 0xA1, 0xAA),
        align=PP_ALIGN.CENTER,
    )
    add_note(s13, "Tutup presentasi dengan ringkas, lalu langsung buka browser https://looku.site untuk sesi demo live 8 menit.")

    OUT_MAIN.parent.mkdir(parents=True, exist_ok=True)
    prs.save(OUT_MAIN)
    prs.save(OUT_ROOT)
    print(f"SUCCESS PPTX: {OUT_MAIN.name} ({OUT_MAIN.stat().st_size:,} bytes, {len(prs.slides)} slides)")
    print(f"ROOT COPY   : {OUT_ROOT.name} ({OUT_ROOT.stat().st_size:,} bytes)")


if __name__ == "__main__":
    build_deck()
