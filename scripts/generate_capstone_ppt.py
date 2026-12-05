"""
Generator Presentasi Sidang Capstone / Sempro Resmi Fasilkom UMB — look.u (15 Slide 16:9)
=========================================================================================
Dibangun langsung di atas template resmi UMB:
`LAPORAN_FINAL_BAB_I-V_LOOKU/Template Persentasi Sidang Sempro..pptx`
mempertahankan seluruh Master Layout, Logo UMB/Unggul/Kampus Merdeka, & Footer resmi,
dengan pendekatan VISUAL-FIRST & TEKS MINIMAL (scannable dalam 3 detik, 0 teks menumpuk)
serta 100% sinkron dengan hasil audit zero-leakage terbaru dan Power BI 9-Chart Canvas.
"""

from __future__ import annotations

from pathlib import Path
from PIL import Image
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE
from pptx.oxml import parse_xml
from pptx.oxml.ns import nsdecls

ROOT = Path(r"c:\Users\abima\.gemini\antigravity\scratch\AI-OOTD")
TPL_PATH = ROOT / "LAPORAN_FINAL_BAB_I-V_LOOKU" / "Template Persentasi Sidang Sempro..pptx"
FIG_DIR = ROOT / "data" / "figures_bab4"
AST_DIR = ROOT / "data" / "ppt_assets"
OUT_TPL = ROOT / "LAPORAN_FINAL_BAB_I-V_LOOKU" / "Presentasi_Sidang_Capstone_look.u_Template_UMB_2026.pptx"
OUT_MAIN = ROOT / "LAPORAN_FINAL_BAB_I-V_LOOKU" / "Presentasi_Sidang_Capstone_look.u_Fasilkom_UMB_2026.pptx"
OUT_ROOT = ROOT / "looku_presentation_capstone_final.pptx"

# Clean High-Contrast Typography Colors (Legible from Back of Seminar Room)
C_INK = RGBColor(0x0F, 0x17, 0x2A)
C_MUTED = RGBColor(0x47, 0x55, 0x69)
C_WHITE = RGBColor(0xFF, 0xFF, 0xFF)
C_NAVY = RGBColor(0x1E, 0x3A, 0x8A)
C_TEAL = RGBColor(0x0F, 0x76, 0x6E)
C_TEAL_BG = RGBColor(0xF0, 0xFD, 0xFA)
C_AMBER = RGBColor(0xB4, 0x53, 0x09)
C_AMBER_BG = RGBColor(0xFF, 0xFB, 0xEB)
C_TERRA = RGBColor(0xC8, 0x4B, 0x31)
C_TERRA_BG = RGBColor(0xFE, 0xF2, 0xF2)
C_PAPER = RGBColor(0xF8, 0xFA, 0xFC)
C_BORDER = RGBColor(0xCB, 0xD5, 0xE1)

FONT = "Segoe UI"


def clear_all_slides(prs: Presentation) -> None:
    """Remove starter empty slides from template while keeping all 12 official Slide Layouts intact."""
    sldIdLst = prs.slides._sldIdLst
    for sldId in list(sldIdLst):
        rId = sldId.rId
        prs.part.drop_rel(rId)
        sldIdLst.remove(sldId)


def strip_placeholders(slide, keep_idxs: set[int] | None = None) -> None:
    """Delete unused template placeholders so zero 'Click to add...' prompts remain."""
    keep = keep_idxs or set()
    for ph in list(slide.placeholders):
        if ph.placeholder_format.idx not in keep:
            sp = ph._element
            sp.getparent().remove(sp)


def get_ph(slide, idx: int):
    for ph in slide.placeholders:
        if ph.placeholder_format.idx == idx:
            return ph
    raise KeyError(f"Placeholder idx={idx} not found on layout '{slide.slide_layout.name}'")


def set_ph_text(
    slide,
    idx: int,
    text: str,
    size: float = 14,
    bold: bool = False,
    color: RGBColor = C_INK,
    align=PP_ALIGN.LEFT,
    valign=MSO_ANCHOR.MIDDLE,
    no_bullet: bool = False,
) -> None:
    ph = get_ph(slide, idx)
    tf = ph.text_frame
    tf.clear()
    tf.word_wrap = True
    tf.vertical_anchor = valign
    lines = text.split("\n")
    for li, ln in enumerate(lines):
        p = tf.paragraphs[0] if li == 0 else tf.add_paragraph()
        p.alignment = align
        if no_bullet:
            pPr = p._p.get_or_add_pPr()
            for child in list(pPr):
                if child.tag.endswith(("buAutoNum", "buChar", "buBlip", "buNone")):
                    pPr.remove(child)
            pPr.append(parse_xml(f'<a:buNone {nsdecls("a")}/>'))
        r = p.add_run()
        r.text = ln
        r.font.name = FONT
        r.font.size = Pt(size)
        r.font.bold = bold
        r.font.color.rgb = color


def insert_ph_pic(slide, idx: int, img_path: Path) -> None:
    ph = get_ph(slide, idx)
    ph.insert_picture(str(img_path))


def add_rect(slide, x, y, w, h, fc: RGBColor, ec: RGBColor | None = None, radius: bool = True):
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
    valign=MSO_ANCHOR.TOP,
):
    tb = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = valign
    tf.margin_left = Inches(0.05)
    tf.margin_right = Inches(0.05)
    tf.margin_top = Inches(0.03)
    tf.margin_bottom = Inches(0.03)
    p = tf.paragraphs[0]
    p.alignment = align
    r = p.add_run()
    r.text = text
    r.font.name = FONT
    r.font.size = Pt(size)
    r.font.bold = bold
    r.font.color.rgb = color
    return tb


def add_img_fit(slide, img_path: Path, x, y, max_w, max_h, frame: bool = True):
    with Image.open(img_path) as im:
        iw, ih = im.size
    ratio = min(max_w / iw, max_h / ih)
    w = iw * ratio
    h = ih * ratio
    cx = x + (max_w - w) / 2
    cy = y + (max_h - h) / 2
    if frame:
        add_rect(slide, cx - 0.05, cy - 0.05, w + 0.10, h + 0.10, C_WHITE, C_BORDER, radius=False)
    slide.shapes.add_picture(str(img_path), Inches(cx), Inches(cy), width=Inches(w), height=Inches(h))


def add_note(slide, text: str) -> None:
    slide.notes_slide.notes_text_frame.text = text


def build_deck() -> None:
    if not TPL_PATH.exists():
        raise FileNotFoundError(f"Template resmi tidak ditemukan: {TPL_PATH}")

    prs = Presentation(str(TPL_PATH))
    clear_all_slides(prs)
    L = prs.slide_layouts

    # ==========================================================================
    # SLIDE 1 — COVER PRESENTASI (Layout 0)
    # ==========================================================================
    s1 = prs.slides.add_slide(L[0])
    keep1 = {13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27}
    strip_placeholders(s1, keep1)

    insert_ph_pic(s1, 16, AST_DIR / "avatar_advisor.png")
    set_ph_text(s1, 18, "Dr. Ruci Meiyanti, S.Kom, M.Kom", size=13, bold=True, color=C_WHITE, align=PP_ALIGN.CENTER)

    set_ph_text(
        s1,
        17,
        "Rancang Bangun Platform E-Commerce Fashion Intelligence Berbasis ML, Hybrid RAG, dan UI/UX Terapan (look.u)",
        size=19,
        bold=True,
        color=C_WHITE,
        align=PP_ALIGN.LEFT,
    )

    # Row 1 — Abimanyu (idx 15 pic, 19 title, 22 NIM, 23 Name)
    insert_ph_pic(s1, 15, AST_DIR / "avatar_abimanyu.png")
    set_ph_text(s1, 19, "Prediksi Permintaan Pra-Peluncuran, Segmentasi Pengulas & Optimasi Inventori (Stacking, CQR, Apriori)", size=13, bold=True, color=C_WHITE)
    set_ph_text(s1, 22, "41823010115", size=12, bold=True, color=RGBColor(0xA7, 0xF3, 0xD0))
    set_ph_text(s1, 23, "Abimanyu Setiadjie", size=13, bold=True, color=C_WHITE)

    # Row 2 — Rafly (idx 13 pic, 20 title, 24 NIM, 25 Name)
    insert_ph_pic(s1, 13, AST_DIR / "avatar_rafly.png")
    set_ph_text(s1, 20, "Perancangan UI/UX Dua Portal & Dashboard Executive BI (UCD, KLM-GOMS, WCAG 2.1, Heuristic)", size=13, bold=True, color=C_WHITE)
    set_ph_text(s1, 24, "41823010057", size=12, bold=True, color=RGBColor(0xA7, 0xF3, 0xD0))
    set_ph_text(s1, 25, "Rafly Yogtavia Ramadhan", size=13, bold=True, color=C_WHITE)

    # Row 3 — Fauzan (idx 14 pic, 21 title, 26 NIM, 27 Name)
    insert_ph_pic(s1, 14, AST_DIR / "avatar_fauzan.png")
    set_ph_text(s1, 21, "Optimasi Retrieval & Mitigasi Halusinasi LLM Berbasis 3-Stage Hybrid RAG (RRF k=60 & Knapsack)", size=13, bold=True, color=C_WHITE)
    set_ph_text(s1, 26, "41823010032", size=12, bold=True, color=RGBColor(0xA7, 0xF3, 0xD0))
    set_ph_text(s1, 27, "Fauzan Nur Hidayat", size=13, bold=True, color=C_WHITE)
    add_note(s1, "Cover resmi Fasilkom UMB. Avatar inisial (DR/AS/RY/FN) bisa diganti foto asli via klik kanan -> Change Picture.")

    # ==========================================================================
    # SLIDE 2 — FENOMENA PENELITIAN (Layout 1) — Visual Kiri + 3 Kartu Ringkas Kanan
    # ==========================================================================
    s2 = prs.slides.add_slide(L[1])
    strip_placeholders(s2, set())

    add_img_fit(s2, FIG_DIR / "Fig_4_01_CRISP_DM_Cleaning_Funnel.png", 0.35, 1.02, 6.75, 5.10, frame=True)

    phenom_cards = [
        ("01 · Bias & Stok Buta", "8.156 SKU (4.093 brand) tanpa prediksi pra-peluncuran bebas leakage & interval stok CQR.", C_TEAL, C_TEAL_BG),
        ("02 · Halusinasi AI (100%)", "Vanilla LLM mengarang produk/URL fiktif & gagal menghitung anggaran multi-slot.", C_TERRA, C_TERRA_BG),
        ("03 · Antarmuka Monolitik", "Katalog publik bercampur analitik internal → 43 klik pada 6 alur kerja inti.", C_AMBER, C_AMBER_BG),
    ]
    for i, (head, desc, col, bg) in enumerate(phenom_cards):
        cy = 1.32 + i * 1.66
        sh_c = add_rect(s2, 7.35, cy, 5.55, 1.44, bg, col, radius=True)
        sh_c.line.width = Pt(1.6)
        add_text(s2, 7.56, cy + 0.14, 5.18, 0.36, head, size=14.5, bold=True, color=col)
        add_text(s2, 7.56, cy + 0.54, 5.18, 0.80, desc, size=12.5, color=C_INK)
    add_note(s2, "Fokus pada 3 fenomena empiris utama dengan dukungan grafik funnel CRISP-DM Amazon Reviews 2023 di sisi kiri.")

    # ==========================================================================
    # SLIDE 3 — IDENTIFIKASI MASALAH (Layout 2) — 3 Baris Berundak Ringkas
    # ==========================================================================
    s3 = prs.slides.add_slide(L[2])
    strip_placeholders(s3, {13, 14, 15})

    insert_ph_pic(s3, 15, AST_DIR / "avatar_abimanyu.png")
    insert_ph_pic(s3, 13, AST_DIR / "avatar_rafly.png")
    insert_ph_pic(s3, 14, AST_DIR / "avatar_fauzan.png")

    id_rows = [
        (2.25, 1.15, "Abimanyu · ML & Inventori", "Model lama bocor rating CLT (R² semu 0,5389), bias left-censoring (−87,2 pp), & stok tanpa interval CQR.", C_NAVY, C_PAPER),
        (4.10, 3.22, "Rafly · UI/UX & Power BI", "Portal publik/admin bercampur, click-depth tinggi (43 klik), & ringkasan BI belum visual-interaktif.", C_TEAL, C_TEAL_BG),
        (5.45, 5.26, "Fauzan · Hybrid RAG RRF", "Vanilla LLM 100% halusinasi, Pure Dense RAG 0% budget fit, & Linear Hybrid hanya 50% harmoni warna.", C_AMBER, C_AMBER_BG),
    ]
    for rx, ry, title_r, body_r, col, bg in id_rows:
        sh_r = add_rect(s3, rx, ry, 7.35, 1.68, bg, col, radius=True)
        sh_r.line.width = Pt(1.6)
        add_text(s3, rx + 0.24, ry + 0.18, 6.95, 0.36, title_r, size=14.5, bold=True, color=col)
        add_text(s3, rx + 0.24, ry + 0.62, 6.95, 0.92, body_r, size=13, color=C_INK)
    add_note(s3, "Setiap anggota menyampaikan 1 masalah utama secara padat tanpa membaca paragraf panjang.")

    # ==========================================================================
    # SLIDE 4 — STATE OF THE ART (Layout 3) — 3 Kartu SOTA Singkat & Kontras
    # ==========================================================================
    s4 = prs.slides.add_slide(L[3])
    strip_placeholders(s4, {13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24})

    insert_ph_pic(s4, 15, AST_DIR / "avatar_abimanyu.png")
    insert_ph_pic(s4, 13, AST_DIR / "avatar_rafly.png")
    insert_ph_pic(s4, 14, AST_DIR / "avatar_fauzan.png")

    sota_items = [
        # Card 1 (White bg -> dark text)
        (16, "Hou et al. (2024)\nDataset Amazon Reviews 2023", C_INK),
        (17, "Chen & Guestrin (2016) · Ke (2017)\nXGBoost & LightGBM Boosting", C_INK),
        (18, "Romano et al. (2019)\nSplit Conformal Quantile (CQR)", C_INK),
        # Card 2 (Bright green bg -> crisp dark navy/ink bold text!)
        (19, "Nielsen (1994)\n10 Heuristik & Severity Rating", C_INK),
        (20, "Card, Moran & Newell (1983)\nPemodelan Analitis KLM-GOMS", C_INK),
        (21, "W3C (2018)\nStandar Kontras WCAG 2.1 AA/AAA", C_INK),
        # Card 3 (White bg -> dark text)
        (22, "Lewis et al. (2020)\nRetrieval-Augmented Generation", C_INK),
        (23, "Ji et al. (2023)\nTaksonomi & Audit Halusinasi LLM", C_INK),
        (24, "Cormack et al. (2009)\nReciprocal Rank Fusion (RRF k=60)", C_INK),
    ]
    for idx, txt, col in sota_items:
        set_ph_text(s4, idx, txt, size=12, bold=(idx in (19, 20, 21)), color=col, align=PP_ALIGN.LEFT)
    add_note(s4, "Tiga rujukan SOTA paling inti per anggota — singkat, jelas, dan seragam dengan Tabel 2.1 Proposal TA.")

    # ==========================================================================
    # SLIDE 5 — GAP PENELITIAN (Layout 4) — Tablet Visual + 3 GAP Tajam
    # ==========================================================================
    s5 = prs.slides.add_slide(L[4])
    strip_placeholders(s5, {10, 19, 20, 21, 22, 23, 24})

    insert_ph_pic(s5, 10, AST_DIR / "PPT_Tablet_Gap_Summary.png")

    set_ph_text(s5, 19, "GAP 1 · Abimanyu (Pre-Launch ML & Stok)", size=14.5, bold=True, color=C_NAVY)
    set_ph_text(s5, 20, "Studi lama memakai rating pasca-jual (leakage) & point forecast.\n→ look.u: Stacking 0 Rating (R² 0,359), Split CQR (78,92%), & Fisher Apriori.", size=12.5, color=C_INK)

    set_ph_text(s5, 21, "GAP 2 · Rafly (UI/UX Dua Portal & Power BI)", size=14.5, bold=True, color=C_TEAL)
    set_ph_text(s5, 22, "Dasbor e-commerce kerap mencampur peran & minim visualisasi lintas-filter.\n→ look.u: Dua Portal (HTTP 401), 9-Chart Power BI Cross-Filter, & KLM −68,7%.", size=12.5, color=C_INK)

    set_ph_text(s5, 23, "GAP 3 · Fauzan (Zero-Oracle Hybrid RAG)", size=14.5, bold=True, color=C_AMBER)
    set_ph_text(s5, 24, "Pure Dense gagal di budget (0%) & Linear Hybrid lemah di harmoni (50%).\n→ look.u: 3-Stage RRF + Knapsack + Harmony (NDCG@5 0,8984 · 94,4% Harmoni).", size=12.5, color=C_INK)
    add_note(s5, "Setiap GAP menggunakan format kontras singkat: Keterbatasan Lama -> Solusi Terukur look.u.")

    # ==========================================================================
    # SLIDE 6 — RUMUSAN MASALAH (Layout 5) — 3 Pill Banner (1 Pertanyaan Tajam / Pill)
    # ==========================================================================
    s6 = prs.slides.add_slide(L[5])
    strip_placeholders(s6, {14, 15, 16, 17, 18, 19})

    # Top Blue Pill (Anggota 1)
    insert_ph_pic(s6, 16, AST_DIR / "avatar_abimanyu.png")
    set_ph_text(
        s6,
        17,
        "RM 1 · Bagaimana memprediksi permintaan pra-peluncuran bebas leakage, mengkalibrasi interval CQR, dan mengoptimalkan stok?",
        size=15,
        bold=True,
        color=C_WHITE,
        no_bullet=True,
    )

    # Middle Bright Green Pill (Anggota 2 -> dark ink for crisp contrast!)
    insert_ph_pic(s6, 18, AST_DIR / "avatar_rafly.png")
    set_ph_text(
        s6,
        19,
        "RM 2 · Bagaimana merancang Dua Portal & Dashboard Executive BI visual-interaktif yang efisien (KLM-GOMS) dan aksesibel WCAG 2.1?",
        size=15,
        bold=True,
        color=C_INK,
        no_bullet=True,
    )

    # Bottom Cyan Pill (Anggota 3)
    insert_ph_pic(s6, 14, AST_DIR / "avatar_fauzan.png")
    set_ph_text(
        s6,
        15,
        "RM 3 · Bagaimana mengoptimalkan 3-Stage Hybrid RAG (RRF k=60) bebas oracle agar halusinasi 0% & budget fit 100%?",
        size=15,
        bold=True,
        color=C_WHITE,
        no_bullet=True,
    )
    add_note(s6, "Tiga rumusan masalah satu kalimat — langsung terbaca jelas dari baris paling belakang ruangan.")

    # ==========================================================================
    # SLIDE 7 — BATASAN MASALAH (Layout 6) — 4 Poin Singkat + Kartu Cakupan Kanan
    # ==========================================================================
    s7 = prs.slides.add_slide(L[6])
    strip_placeholders(s7, {16})

    insert_ph_pic(s7, 16, AST_DIR / "PPT_Scope_Card.png")

    scopes = [
        ("Dataset Tunggal", "Amazon Reviews 2023 (8.156 SKU bersih, 16.326 ulasan 38 bln, 1.000 SKU katalog aktif).", C_NAVY),
        ("Proksi & Anti-Leakage", "Target kecepatan ulasan/thn (0 fitur rating/usia); stok gudang via input/CSV (0 data fiktif).", C_TEAL),
        ("Evaluasi Hybrid RAG", "Indeks 1.000 SKU vektor 256-d, 36 skenario Zero-Oracle, & 8 audit live Gemini 2.5 Flash.", C_AMBER),
        ("Evaluasi UI/UX", "Analytical KLM-GOMS, verifikasi WCAG 2.1 matematis, & self-audit 10 Heuristik (tanpa SUS/PII).", C_TERRA),
    ]
    for i, (st, sb, col) in enumerate(scopes):
        sy = 1.15 + i * 1.04
        sh_s = add_rect(s7, 0.55, sy, 6.45, 0.90, C_PAPER, col, radius=True)
        sh_s.line.width = Pt(1.4)
        add_text(s7, 0.74, sy + 0.08, 6.12, 0.30, st, size=12.5, bold=True, color=col)
        add_text(s7, 0.74, sy + 0.38, 6.12, 0.46, sb, size=11.0, color=C_INK)
    add_note(s7, "Batasan masalah diringkas jadi 4 poin transparan disertai ringkasan angka cakupan di sisi kanan.")

    # ==========================================================================
    # SLIDE 8 — TAHAPAN CAPSTONE (Layout 7) — Flowchart 300-DPI Full Canvas
    # ==========================================================================
    s8 = prs.slides.add_slide(L[7])
    strip_placeholders(s8, set())
    add_img_fit(s8, AST_DIR / "PPT_Tahapan_Capstone.png", 0.50, 1.08, 12.33, 5.30, frame=False)
    add_note(s8, "Peta alur kolaborasi Capstone 16 minggu dari CRISP-DM hingga produksi live looku.site.")

    # ==========================================================================
    # SLIDE 9 — TAHAPAN PENELITIAN ANGGOTA 1: ABIMANYU (Layout 8)
    # ==========================================================================
    s9 = prs.slides.add_slide(L[8])
    strip_placeholders(s9, {16})
    add_img_fit(s9, AST_DIR / "PPT_Tahapan_TA1_Abimanyu.png", 0.46, 1.12, 10.68, 5.20, frame=False)
    insert_ph_pic(s9, 16, AST_DIR / "avatar_abimanyu.png")
    add_note(s9, "Slide tahapan penelitian khusus Anggota 1 sesuai aturan template Fasilkom UMB (slide terpisah per mahasiswa).")

    # ==========================================================================
    # SLIDE 10 — TAHAPAN PENELITIAN ANGGOTA 2: RAFLY (Layout 8)
    # ==========================================================================
    s10 = prs.slides.add_slide(L[8])
    strip_placeholders(s10, {16})
    add_img_fit(s10, AST_DIR / "PPT_Tahapan_TA2_Rafly.png", 0.46, 1.12, 10.68, 5.20, frame=False)
    insert_ph_pic(s10, 16, AST_DIR / "avatar_rafly.png")
    add_note(s10, "Slide tahapan penelitian khusus Anggota 2 (UCD, Power BI 9-Chart Cross-Filter, KLM-GOMS, WCAG 2.1).")

    # ==========================================================================
    # SLIDE 11 — TAHAPAN PENELITIAN ANGGOTA 3: FAUZAN (Layout 8)
    # ==========================================================================
    s11 = prs.slides.add_slide(L[8])
    strip_placeholders(s11, {16})
    add_img_fit(s11, AST_DIR / "PPT_Tahapan_TA3_Fauzan.png", 0.46, 1.12, 10.68, 5.20, frame=False)
    insert_ph_pic(s11, 16, AST_DIR / "avatar_fauzan.png")
    add_note(s11, "Slide tahapan penelitian khusus Anggota 3 (3-Stage Hybrid RAG RRF, Ablation 7 Arsitektur, Faithfulness & QA).")

    # ==========================================================================
    # SLIDE 12 — USE CASE DIAGRAM (Layout 9) — Tabel Ringkas Kiri + UML Kanan
    # ==========================================================================
    s12 = prs.slides.add_slide(L[9])
    strip_placeholders(s12, set())

    # Crisp compact Actor & Use Case Table on left (below header, above bottom-left footer!)
    uc_rows = [
        ("Aktor", "Use Case Utama"),
        ("Pengunjung\n& Pembeli", "• Chat Hybrid RAG (0% Halusinasi)\n• Filter Katalog & Compare Sejenis\n• Rakit Studio Flat-Lay 4-Slot"),
        ("Admin /\nOwner BI", "• Login PIN (HMAC-SHA256)\n• 9-Chart Power BI Cross-Filter\n• Audit Stok CSV, CQR & EOQ\n• Ekspor Laporan & Audit ML/RAG"),
        ("Gemini AI &\nML Engine", "• Embedding 256-d & RRF Fusion\n• Stacking Pre-Launch & CQR"),
    ]
    tbl_sh = s12.shapes.add_table(len(uc_rows), 2, Inches(0.32), Inches(1.02), Inches(4.78), Inches(4.95))
    tbl = tbl_sh.table
    tbl.columns[0].width = Inches(1.42)
    tbl.columns[1].width = Inches(3.36)
    for ri, (c0, c1) in enumerate(uc_rows):
        for ci, val in enumerate((c0, c1)):
            cell = tbl.cell(ri, ci)
            cell.fill.solid()
            cell.fill.fore_color.rgb = C_NAVY if ri == 0 else (C_WHITE if ri % 2 == 1 else C_PAPER)
            cell.vertical_anchor = MSO_ANCHOR.MIDDLE
            p = cell.text_frame.paragraphs[0]
            p.alignment = PP_ALIGN.LEFT
            r = p.add_run()
            r.text = val
            r.font.name = FONT
            r.font.size = Pt(11.0 if ri == 0 else 10.2)
            r.font.bold = (ri == 0) or (ci == 0)
            r.font.color.rgb = C_WHITE if ri == 0 else (C_NAVY if ci == 0 else C_INK)

    # UML Use Case Diagram on right (positioned strictly below top-right UMB logo!)
    add_img_fit(s12, AST_DIR / "PPT_Use_Case_LookU.png", 5.28, 1.05, 7.72, 6.18, frame=True)
    add_note(s12, "Use Case Diagram menegaskan pemisahan akses Portal Publik vs Portal BI Executive (PIN + HTTP 401).")

    # ==========================================================================
    # SLIDE 13 — HASIL EMPIRIS KUNCI (3 GRAFIK 300-DPI · MINIMAL TEKS) (Layout 7)
    # ==========================================================================
    s13 = prs.slides.add_slide(L[7])
    strip_placeholders(s13, set())

    # Replace top-left static header cleanly so it reads "Hasil Empiris Kunci" (exact UMB blue)
    add_rect(s13, 0.48, 0.12, 6.20, 0.68, C_WHITE, radius=False)
    add_text(s13, 0.55, 0.14, 6.00, 0.62, "Hasil Empiris Kunci", size=28, bold=True, color=RGBColor(0x00, 0x22, 0xCC))

    # Replace bottom-right blue tag cleanly with custom dark pill overlay
    add_rect(s13, 9.18, 6.68, 4.00, 0.56, C_NAVY, radius=False)
    add_text(s13, 9.25, 6.76, 3.85, 0.40, "HASIL EMPIRIS ZERO-LEAKAGE", size=11, bold=True, color=C_WHITE, align=PP_ALIGN.CENTER)

    # 3 verified publication charts side-by-side (ZERO text walls!)
    charts_row = [
        (FIG_DIR / "Fig_4_04_Regression_Ablation_and_5Models.png", "ML PRA-PELUNCURAN (0 RATING)", "R² 0,3590 · Cold-Brand 0,2197 · CQR 78,92%", C_TEAL),
        (FIG_DIR / "Fig_4_13_Hybrid_RAG_6Architectures_RRF_and_AlphaSweep.png", "HYBRID RAG ZERO-ORACLE (7-ARCH)", "NDCG@5 0,8984 · Harmoni 94,4% · 0% Halus.", C_AMBER),
        (FIG_DIR / "Fig_4_14_Applied_UIUX_KLM_GOMS_and_WCAG_Audit.png", "UI/UX & POWER BI 9-CHART", "KLM −68,7% Klik · WCAG 17,85:1 · 0 Leak", C_TERRA),
    ]
    for i, (img_p, k_lbl, k_val, col) in enumerate(charts_row):
        cx = 0.52 + i * 4.16
        add_img_fit(s13, img_p, cx, 1.15, 3.98, 3.85, frame=True)
        sh_k = add_rect(s13, cx, 5.15, 3.98, 1.12, C_WHITE, col, radius=True)
        sh_k.line.width = Pt(1.8)
        add_text(s13, cx + 0.14, 5.26, 3.70, 0.30, k_lbl, size=9.5, bold=True, color=col, align=PP_ALIGN.CENTER)
        add_text(s13, cx + 0.12, 5.60, 3.74, 0.55, k_val, size=11.5, bold=True, color=C_INK, align=PP_ALIGN.CENTER)
    add_note(s13, "Ringkasan visual 3 hasil empiris utama tanpa tembok teks: ML zero-leakage, Hybrid RAG 7 arsitektur, dan Audit UI/UX.")

    # ==========================================================================
    # SLIDE 14 — DEMO APLIKASI (Layout 10)
    # ==========================================================================
    s14 = prs.slides.add_slide(L[10])
    strip_placeholders(s14, {10, 11, 18, 19, 20, 22})

    set_ph_text(
        s14,
        10,
        "•  Portal Publik: Chat Hybrid RAG (0% halusinasi), Katalog 1.000 SKU & Compare Apple-to-Apple, Studio 4-Slot.\n"
        "•  Portal BI Admin: 9-Chart Power BI Cross-Filter, Audit Stok CSV + Donut Status, Panel Pengulas & Validasi ML/RAG.\n"
        "•  Produksi Aman: PIN HMAC-SHA256, API HTTP 401, & 39/39 CI PASS.",
        size=11.5,
        color=C_INK,
        valign=MSO_ANCHOR.TOP,
        no_bullet=True,
    )
    set_ph_text(s14, 11, "look.u\nlooku.site", size=18, bold=True, color=C_NAVY, align=PP_ALIGN.CENTER, no_bullet=True)

    insert_ph_pic(s14, 18, AST_DIR / "avatar_abimanyu.png")
    insert_ph_pic(s14, 19, AST_DIR / "avatar_rafly.png")
    insert_ph_pic(s14, 20, AST_DIR / "avatar_fauzan.png")
    add_text(s14, 0.85, 6.42, 7.15, 0.45, "Tim Pengembang:  Abimanyu  ·  Rafly  ·  Fauzan", size=13.5, bold=True, color=C_WHITE, align=PP_ALIGN.CENTER)

    insert_ph_pic(s14, 22, AST_DIR / "PPT_Demo_App_Showcase.png")
    add_note(s14, "Transisi langsung ke demo live browser pada https://looku.site (Portal Publik -> Gerbang PIN -> Power BI 9-Chart -> Stok CSV).")

    # ==========================================================================
    # SLIDE 15 — TERIMA KASIH (Layout 11)
    # ==========================================================================
    s15 = prs.slides.add_slide(L[11])
    strip_placeholders(s15, {16, 17, 18})

    insert_ph_pic(s15, 16, AST_DIR / "avatar_team.png")
    set_ph_text(
        s15,
        17,
        "Platform E-Commerce Fashion Intelligence\nBerbasis ML, Hybrid RAG, dan UI/UX Terapan (look.u)",
        size=20,
        bold=True,
        color=C_WHITE,
        align=PP_ALIGN.CENTER,
    )
    set_ph_text(
        s15,
        18,
        "Tim look.u  ·  Abimanyu · Rafly · Fauzan  ·  https://looku.site",
        size=15,
        bold=True,
        color=RGBColor(0xA7, 0xF3, 0xD0),
        align=PP_ALIGN.CENTER,
    )
    add_note(s15, "Penutup resmi Fasilkom UMB — lanjutkan ke sesi tanya jawab dewan penguji.")

    OUT_TPL.parent.mkdir(parents=True, exist_ok=True)
    OUT_FALLBACK = OUT_TPL.with_name("Presentasi_Sidang_Capstone_look.u_Template_UMB_2026_CRISP6.pptx")
    saved_primary = None
    try:
        prs.save(OUT_TPL)
        saved_primary = OUT_TPL
        print(f"SUCCESS PPTX (UMB TEMPLATE): {OUT_TPL.name} ({OUT_TPL.stat().st_size:,} bytes, {len(prs.slides)} slides)")
    except PermissionError:
        prs.save(OUT_FALLBACK)
        saved_primary = OUT_FALLBACK
        print(f"NOTE: {OUT_TPL.name} sedang dibuka di PowerPoint — versi terbaru disimpan di {OUT_FALLBACK.name} ({OUT_FALLBACK.stat().st_size:,} bytes, {len(prs.slides)} slides).")
    try:
        prs.save(OUT_MAIN)
        print(f"UPDATED MAIN COPY          : {OUT_MAIN.name} ({OUT_MAIN.stat().st_size:,} bytes)")
    except PermissionError:
        print(f"NOTE: {OUT_MAIN.name} sedang dibuka di PowerPoint — gunakan {saved_primary.name} atau {OUT_ROOT.name}.")
    try:
        prs.save(OUT_ROOT)
        print(f"ROOT COPY                  : {OUT_ROOT.name} ({OUT_ROOT.stat().st_size:,} bytes)")
    except PermissionError:
        print(f"NOTE: {OUT_ROOT.name} sedang dibuka di PowerPoint.")


if __name__ == "__main__":
    build_deck()
