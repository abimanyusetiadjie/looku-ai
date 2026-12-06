"""
Generator Aset Visual 300-DPI Khusus Template Resmi Sidang Capstone / Sempro UMB — look.u
=========================================================================================
Menghasilkan diagram alur horizontal rasio tepat (12.55 x 5.49 in), UML Use Case Diagram,
infografik tablet GAP, kartu cakupan dataset, showcase demo aplikasi, dan kartu avatar tim
yang bersih tanpa overflow teks dan 100% sinkron dengan metrik zero-leakage terbaru.
"""

from __future__ import annotations

from pathlib import Path
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, Circle, Ellipse, Rectangle, FancyArrowPatch

ROOT = Path(r"c:\Users\abima\.gemini\antigravity\scratch\AI-OOTD")
OUT_DIR = ROOT / "data" / "ppt_assets"
OUT_DIR.mkdir(parents=True, exist_ok=True)

# Editorial Power BI / UMB Clean Accent Palette (High Contrast, Zero AI-Slop Clutter)
C_INK = "#0F172A"
C_SLATE = "#475569"
C_MUTED = "#64748B"
C_BORDER = "#CBD5E1"
C_BG = "#FFFFFF"
C_PAPER = "#F8FAFC"
C_TEAL = "#0F766E"
C_TEAL_BG = "#F0FDFA"
C_NAVY = "#1E3A8A"
C_NAVY_BG = "#EFF6FF"
C_AMBER = "#B45309"
C_AMBER_BG = "#FFFBEB"
C_TERRA = "#C84B31"
C_TERRA_BG = "#FEF2F2"
C_PLUM = "#6D28D9"
C_PLUM_BG = "#F5F3FF"
C_STEEL = "#4E79A7"

plt.rcParams["font.family"] = "DejaVu Sans"


def draw_box(ax, x, y, w, h, fc, ec, lw=1.6, r=0.14, zorder=2):
    patch = FancyBboxPatch(
        (x, y),
        w,
        h,
        boxstyle=f"round,pad=0.02,rounding_size={r}",
        facecolor=fc,
        edgecolor=ec,
        linewidth=lw,
        zorder=zorder,
    )
    ax.add_patch(patch)
    return patch


def draw_arrow(ax, x1, y1, x2, y2, color=C_SLATE, lw=2.0, zorder=3):
    arr = FancyArrowPatch(
        (x1, y1),
        (x2, y2),
        arrowstyle="-|>,head_length=8,head_width=5",
        color=color,
        linewidth=lw,
        zorder=zorder,
    )
    ax.add_patch(arr)


def make_horizontal_flowchart(
    out_name: str,
    header: str,
    subtitle: str,
    steps: list[tuple[str, str, list[str], str, str]],
    footer_badges: list[tuple[str, str, str]],
) -> None:
    """Crisp 16:7 horizontal flowchart sized cleanly for UMB Layout 7 & 8 (12.55 x 5.49 in)."""
    fig, ax = plt.subplots(figsize=(12.2, 5.2), dpi=240)
    fig.patch.set_facecolor(C_BG)
    ax.set_facecolor(C_BG)
    ax.set_xlim(0, 12.2)
    ax.set_ylim(0, 5.2)
    ax.axis("off")

    # Clean Title Strip
    ax.text(0.35, 4.78, header, fontsize=14.5, fontweight="bold", color=C_INK, va="center")
    ax.text(0.35, 4.42, subtitle, fontsize=9.8, color=C_MUTED, va="center")

    n = len(steps)
    gap = 0.28 if n >= 5 else 0.34
    margin_x = 0.28 if n >= 5 else 0.35
    total_w = 12.2 - 2 * margin_x
    box_w = (total_w - gap * (n - 1)) / n
    box_y = 1.25
    box_h = 2.82

    for i, (num, title, bullets, accent, bg_tint) in enumerate(steps):
        bx = margin_x + i * (box_w + gap)
        # Main card
        draw_box(ax, bx, box_y, box_w, box_h, fc=bg_tint, ec=accent, lw=1.6, r=0.14)
        # Top color header bar
        draw_box(ax, bx + 0.02, box_y + box_h - 0.54, box_w - 0.04, 0.52, fc=accent, ec=accent, lw=0.5, r=0.11, zorder=3)
        ax.text(
            bx + box_w / 2,
            box_y + box_h - 0.28,
            f"{num}  {title}",
            fontsize=9.4 if n >= 5 else 10.6,
            fontweight="bold",
            color="#FFFFFF",
            ha="center",
            va="center",
            zorder=4,
        )

        # Concise bullets inside card
        by = box_y + box_h - 0.85
        line_step = 0.55 if len(bullets) <= 3 else 0.44
        for b in bullets:
            ax.text(
                bx + 0.12,
                by,
                f"• {b}",
                fontsize=7.9 if n >= 5 else 9.6,
                color=C_INK,
                ha="left",
                va="top",
                linespacing=1.28,
                zorder=4,
            )
            by -= line_step

        # Connecting arrow to next step
        if i < n - 1:
            draw_arrow(
                ax,
                bx + box_w + 0.04,
                box_y + box_h / 2,
                bx + box_w + gap - 0.04,
                box_y + box_h / 2,
                color=C_SLATE,
                lw=2.1,
            )

    # Bottom KPI/Output strip
    nb = len(footer_badges)
    b_gap = 0.28
    b_w = (total_w - b_gap * (nb - 1)) / nb
    for j, (lbl, val, col) in enumerate(footer_badges):
        fx = margin_x + j * (b_w + b_gap)
        draw_box(ax, fx, 0.22, b_w, 0.74, fc=C_PAPER, ec=C_BORDER, lw=1.1, r=0.10)
        draw_box(ax, fx + 0.02, 0.24, 0.08, 0.70, fc=col, ec=col, lw=0.2, r=0.04, zorder=3)
        ax.text(fx + 0.22, 0.72, lbl.upper(), fontsize=7.6, fontweight="bold", color=C_MUTED, va="center")
        ax.text(fx + 0.22, 0.42, val, fontsize=10.2, fontweight="bold", color=col, va="center")

    plt.subplots_adjust(left=0, right=1, top=1, bottom=0)
    fig.savefig(OUT_DIR / out_name, dpi=240, facecolor=C_BG)
    plt.close(fig)


def make_crisp_dm_6stage_flowchart(
    out_name: str,
    header: str,
    subtitle: str,
    steps: list[tuple[str, str, list[str], str, str]],
    footer_badges: list[tuple[str, str, str]],
) -> None:
    """Crisp 2x3 serpentine 6-stage standard CRISP-DM ML flowchart for UMB Layout 8 (12.2 x 5.2 in)."""
    assert len(steps) == 6
    fig, ax = plt.subplots(figsize=(12.2, 5.2), dpi=240)
    fig.patch.set_facecolor(C_BG)
    ax.set_facecolor(C_BG)
    ax.set_xlim(0, 12.2)
    ax.set_ylim(0, 5.2)
    ax.axis("off")

    # Header & Subtitle
    ax.text(0.35, 4.86, header, fontsize=14.0, fontweight="bold", color=C_INK, va="center")
    ax.text(0.35, 4.54, subtitle, fontsize=9.4, color=C_MUTED, va="center")

    margin_x = 0.35
    total_w = 12.2 - 2 * margin_x
    col_gap = 0.42
    box_w = (total_w - 2 * col_gap) / 3.0
    box_h = 1.48

    row1_y = 2.78
    row2_y = 0.96

    coords: list[tuple[float, float]] = []
    for col in range(3):
        coords.append((margin_x + col * (box_w + col_gap), row1_y))
    for col in range(3):
        coords.append((margin_x + col * (box_w + col_gap), row2_y))

    for i, ((num, title, bullets, accent, bg_tint), (bx, by)) in enumerate(zip(steps, coords)):
        # Card container
        draw_box(ax, bx, by, box_w, box_h, fc=bg_tint, ec=accent, lw=1.6, r=0.12)
        # Colored header strip
        hdr_h = 0.40
        draw_box(ax, bx + 0.02, by + box_h - hdr_h - 0.02, box_w - 0.04, hdr_h, fc=accent, ec=accent, lw=0.4, r=0.09, zorder=3)
        ax.text(
            bx + 0.16,
            by + box_h - hdr_h / 2 - 0.02,
            f"{num}  ·  {title}",
            fontsize=9.6,
            fontweight="bold",
            color="#FFFFFF",
            ha="left",
            va="center",
            zorder=4,
        )

        # 3 concise bullets
        ty = by + box_h - hdr_h - 0.17
        for b in bullets:
            ax.text(
                bx + 0.15,
                ty,
                f"•  {b}",
                fontsize=8.6,
                color=C_INK,
                ha="left",
                va="top",
                zorder=4,
            )
            ty -= 0.31

    # Row 1 horizontal arrows: 01 -> 02 -> 03
    for col in (0, 1):
        x1 = coords[col][0] + box_w + 0.05
        x2 = coords[col + 1][0] - 0.05
        ym = row1_y + box_h / 2
        draw_arrow(ax, x1, ym, x2, ym, color=C_SLATE, lw=2.0)

    # Row 2 horizontal arrows: 04 -> 05 -> 06
    for col in (3, 4):
        x1 = coords[col][0] + box_w + 0.05
        x2 = coords[col + 1][0] - 0.05
        ym = row2_y + box_h / 2
        draw_arrow(ax, x1, ym, x2, ym, color=C_SLATE, lw=2.0)

    # Clean stepped lane connector from bottom of 03 -> middle lane -> top of 04
    x_s3 = coords[2][0] + box_w / 2
    x_s4 = coords[3][0] + box_w / 2
    y_lane = (row1_y + (row2_y + box_h)) / 2.0
    ax.plot(
        [x_s3, x_s3, x_s4],
        [row1_y - 0.02, y_lane, y_lane],
        color=C_SLATE,
        linewidth=1.9,
        solid_capstyle="round",
        zorder=3,
    )
    draw_arrow(ax, x_s4, y_lane + 0.01, x_s4, row2_y + box_h + 0.03, color=C_SLATE, lw=1.9)

    # Bottom KPI strip
    nb = len(footer_badges)
    b_gap = 0.28
    b_w = (total_w - b_gap * (nb - 1)) / nb
    for j, (lbl, val, col) in enumerate(footer_badges):
        fx = margin_x + j * (b_w + b_gap)
        draw_box(ax, fx, 0.14, b_w, 0.64, fc=C_PAPER, ec=C_BORDER, lw=1.1, r=0.10)
        draw_box(ax, fx + 0.02, 0.16, 0.08, 0.60, fc=col, ec=col, lw=0.2, r=0.04, zorder=3)
        ax.text(fx + 0.22, 0.58, lbl.upper(), fontsize=7.4, fontweight="bold", color=C_MUTED, va="center")
        ax.text(fx + 0.22, 0.31, val, fontsize=9.8, fontweight="bold", color=col, va="center")

    plt.subplots_adjust(left=0, right=1, top=1, bottom=0)
    fig.savefig(OUT_DIR / out_name, dpi=240, facecolor=C_BG)
    plt.close(fig)


def make_use_case_diagram() -> None:
    """Clean 300-DPI UML Use Case Diagram tailored to UMB Layout 9 right panel (8.14 x 7.43 in)."""
    fig, ax = plt.subplots(figsize=(8.2, 7.2), dpi=240)
    fig.patch.set_facecolor(C_BG)
    ax.set_facecolor(C_BG)
    ax.set_xlim(0, 8.2)
    ax.set_ylim(0, 7.2)
    ax.axis("off")

    # Outer System Boundary
    draw_box(ax, 1.75, 0.35, 4.75, 6.45, fc="#FAFAFA", ec=C_INK, lw=1.8, r=0.16, zorder=1)
    ax.text(4.12, 6.55, "SISTEM PLATFORM  look.u  (https://looku.site)", fontsize=10.5, fontweight="bold", color=C_INK, ha="center", va="center", zorder=3)

    # Sub-boundary 1: Portal Publik
    draw_box(ax, 1.95, 3.65, 4.35, 2.62, fc=C_TEAL_BG, ec=C_TEAL, lw=1.3, r=0.12, zorder=2)
    ax.text(4.12, 6.08, "PORTAL PUBLIK  (/, /lookbook, /studio)", fontsize=8.8, fontweight="bold", color=C_TEAL, ha="center", va="center", zorder=3)

    # Sub-boundary 2: Portal BI Executive (Protected)
    draw_box(ax, 1.95, 0.55, 4.35, 2.90, fc=C_AMBER_BG, ec=C_AMBER, lw=1.3, r=0.12, zorder=2)
    ax.text(4.12, 3.26, "PORTAL ADMIN BI  (/admin · Login PIN)", fontsize=8.6, fontweight="bold", color=C_AMBER, ha="center", va="center", zorder=3)

    def draw_actor(cx, cy, label, col):
        # Stick figure
        ax.add_patch(Circle((cx, cy + 0.42), 0.16, facecolor="#FFFFFF", edgecolor=col, linewidth=1.8, zorder=5))
        ax.plot([cx, cx], [cy + 0.26, cy - 0.12], color=col, linewidth=1.8, zorder=5)
        ax.plot([cx - 0.22, cx + 0.22], [cy + 0.14, cy + 0.14], color=col, linewidth=1.8, zorder=5)
        ax.plot([cx, cx - 0.18], [cy - 0.12, cy - 0.44], color=col, linewidth=1.8, zorder=5)
        ax.plot([cx, cx + 0.18], [cy - 0.12, cy - 0.44], color=col, linewidth=1.8, zorder=5)
        ax.text(cx, cy - 0.65, label, fontsize=8.4, fontweight="bold", color=C_INK, ha="center", va="top", zorder=5)

    def draw_uc(cx, cy, text, ec=C_TEAL, fc="#FFFFFF"):
        ell = Ellipse((cx, cy), width=3.55, height=0.52, facecolor=fc, edgecolor=ec, linewidth=1.4, zorder=4)
        ax.add_patch(ell)
        ax.text(cx, cy, text, fontsize=8.3, fontweight="bold", color=C_INK, ha="center", va="center", zorder=5)

    # Left Actors
    draw_actor(0.82, 5.15, "Pengunjung\n& Pembeli", C_TEAL)
    draw_actor(0.82, 2.15, "Admin /\nOwner BI", C_AMBER)

    # Right Actor (External AI / ML Engine)
    draw_actor(7.38, 3.65, "Mesin AI &\nModel ML", C_NAVY)

    # Public Use Cases
    uc_pub = [
        (4.12, 5.56, "Konsultasi AI Stylist (Hybrid RAG)"),
        (4.12, 4.92, "Filter Katalog & Compare Pintar"),
        (4.12, 4.28, "Padu-Padan Studio 4-Slot"),
    ]
    for cx, cy, txt in uc_pub:
        draw_uc(cx, cy, txt, ec=C_TEAL)
        ax.plot([1.15, cx - 1.78], [5.15, cy], color=C_TEAL, lw=1.2, zorder=3)

    # Admin Use Cases
    uc_adm = [
        (4.12, 2.74, "Login PIN Terproteksi"),
        (4.12, 2.14, "Pantau 9 Grafik BI Interaktif"),
        (4.12, 1.54, "Audit Stok CSV, EOQ & Prioritas"),
        (4.12, 0.94, "Cek Validasi ML/RAG & Ekspor"),
    ]
    for cx, cy, txt in uc_adm:
        draw_uc(cx, cy, txt, ec=C_AMBER)
        ax.plot([1.15, cx - 1.78], [2.15, cy], color=C_AMBER, lw=1.2, zorder=3)

    # Connections to External AI & ML Engine
    for target_y in [5.56, 2.14, 1.54, 0.94]:
        ax.plot([4.12 + 1.78, 7.05], [target_y, 3.65], color=C_NAVY, lw=1.1, linestyle="--", zorder=3)

    plt.subplots_adjust(left=0, right=1, top=1, bottom=0)
    fig.savefig(OUT_DIR / "PPT_Use_Case_LookU.png", dpi=240, facecolor=C_BG)
    plt.close(fig)


def make_tablet_gap_infographic() -> None:
    """Vertical visual card sized for the Tablet screen on UMB Layout 4 (2.99 x 4.22 in)."""
    fig, ax = plt.subplots(figsize=(3.4, 4.8), dpi=240)
    fig.patch.set_facecolor("#0F172A")
    ax.set_facecolor("#0F172A")
    ax.set_xlim(0, 3.4)
    ax.set_ylim(0, 4.8)
    ax.axis("off")

    ax.text(1.7, 4.46, "look.u", fontsize=20, fontweight="bold", color="#FFFFFF", ha="center", va="center")
    ax.text(1.7, 4.14, "3 PILAR SOLUSI UTAMA", fontsize=7.8, fontweight="bold", color="#5EEAD4", ha="center", va="center")

    cards = [
        ("PILAR 1 · PREDIKSI & STOK", "R² 0,359  ·  AUC 0,774", "Tanpa Rating · CQR 78,9% · EOQ & ROP", "#0F766E"),
        ("PILAR 2 · UI/UX & BI", "9 Grafik BI  ·  −68,7% Klik", "Dua Portal · WCAG 8/8 · Filter Interaktif", "#D97706"),
        ("PILAR 3 · HYBRID RAG", "NDCG@5 0,8984", "0% Halusinasi · 94,4% Harmoni · 100% Budget", "#C84B31"),
    ]
    for i, (k, big, sub, col) in enumerate(cards):
        cy = 2.86 - i * 1.18
        draw_box(ax, 0.22, cy, 2.96, 1.00, fc="#1E293B", ec=col, lw=1.6, r=0.12)
        draw_box(ax, 0.24, cy + 0.02, 0.09, 0.96, fc=col, ec=col, lw=0.2, r=0.04, zorder=3)
        ax.text(0.45, cy + 0.78, k, fontsize=7.4, fontweight="bold", color="#94A3B8", va="center")
        ax.text(0.45, cy + 0.48, big, fontsize=12.2, fontweight="bold", color="#FFFFFF", va="center")
        ax.text(0.45, cy + 0.19, sub, fontsize=7.0, color="#CBD5E1", va="center")

    ax.text(1.7, 0.20, "https://looku.site  ·  39/39 CI PASS", fontsize=7.6, fontweight="bold", color="#94A3B8", ha="center", va="center")
    plt.subplots_adjust(left=0, right=1, top=1, bottom=0)
    fig.savefig(OUT_DIR / "PPT_Tablet_Gap_Summary.png", dpi=240, facecolor="#0F172A")
    plt.close(fig)


def make_scope_card() -> None:
    """Vertical scope infographic for UMB Layout 6 right panel (3.74 x 5.00 in)."""
    fig, ax = plt.subplots(figsize=(3.8, 5.0), dpi=240)
    fig.patch.set_facecolor(C_BG)
    ax.set_facecolor(C_BG)
    ax.set_xlim(0, 3.8)
    ax.set_ylim(0, 5.0)
    ax.axis("off")

    draw_box(ax, 0.12, 0.12, 3.56, 4.76, fc=C_PAPER, ec=C_BORDER, lw=1.4, r=0.16)
    ax.text(1.9, 4.55, "CAKUPAN DATA PENELITIAN", fontsize=10.5, fontweight="bold", color=C_NAVY, ha="center", va="center")
    ax.text(1.9, 4.26, "Dataset Amazon Reviews 2023", fontsize=8.2, color=C_MUTED, ha="center", va="center")

    stats = [
        ("8.156 Produk", "Katalog Bersih · 4.093 Merek", C_TEAL, C_TEAL_BG),
        ("16.326 Ulasan", "Triwulan 2020–2023 · 2.738 Pengulas", C_STEEL, C_NAVY_BG),
        ("1.000 Produk", "Katalog Aktif & Indeks Hybrid RAG", C_AMBER, C_AMBER_BG),
        ("Data Nyata", "Tanpa Rating Bocor · Tanpa Data PII", C_TERRA, C_TERRA_BG),
    ]
    for i, (val, sub, col, bg) in enumerate(stats):
        y = 3.22 - i * 0.96
        draw_box(ax, 0.30, y, 3.20, 0.80, fc=bg, ec=col, lw=1.3, r=0.12)
        ax.text(1.9, y + 0.52, val, fontsize=14.0, fontweight="bold", color=col, ha="center", va="center")
        ax.text(1.9, y + 0.21, sub, fontsize=8.0, color=C_INK, ha="center", va="center")

    plt.subplots_adjust(left=0, right=1, top=1, bottom=0)
    fig.savefig(OUT_DIR / "PPT_Scope_Card.png", dpi=240, facecolor=C_BG)
    plt.close(fig)


def make_demo_showcase() -> None:
    """Clean vertical 2-portal live app showcase graphic for Layout 10 right panel (4.27 x 5.46 in)."""
    fig, ax = plt.subplots(figsize=(4.3, 5.5), dpi=240)
    fig.patch.set_facecolor(C_INK)
    ax.set_facecolor(C_INK)
    ax.set_xlim(0, 4.3)
    ax.set_ylim(0, 5.5)
    ax.axis("off")

    ax.text(2.15, 5.15, "LIVE PRODUKSI · VERCEL", fontsize=8.5, fontweight="bold", color="#5EEAD4", ha="center")
    ax.text(2.15, 4.82, "https://looku.site", fontsize=15.5, fontweight="bold", color="#FFFFFF", ha="center")

    # Portal 1 card
    draw_box(ax, 0.25, 2.72, 3.80, 1.80, fc="#1E293B", ec=C_TEAL, lw=1.6, r=0.14)
    ax.text(0.45, 4.26, "PORTAL PUBLIK  (/, /lookbook, /studio)", fontsize=8.2, fontweight="bold", color="#5EEAD4")
    pub_items = [
        "•  Asisten AI Stylist (0% Halusinasi)",
        "•  Katalog 1.000 Produk & Compare Pintar",
        "•  Studio Padu-Padan 4-Slot & Ekspor PNG",
        "•  Terpisah dari data analitik internal",
    ]
    for idx, line in enumerate(pub_items):
        ax.text(0.45, 3.92 - idx * 0.30, line, fontsize=8.0, color="#F8FAFC")

    # Portal 2 card
    draw_box(ax, 0.25, 0.65, 3.80, 1.85, fc="#1E293B", ec="#D97706", lw=1.6, r=0.14)
    ax.text(0.45, 2.24, "PORTAL ADMIN BI  (/admin · Login PIN)", fontsize=8.2, fontweight="bold", color="#FCD34D")
    bi_items = [
        "•  9 Grafik BI Interaktif & Tren Triwulan",
        "•  Peta Prioritas Stok & Audit Gudang CSV",
        "•  Segmentasi Pengulas & Bundling Produk",
        "•  Validasi 15 Model ML, Hybrid RAG & UX",
    ]
    for idx, line in enumerate(bi_items):
        ax.text(0.45, 1.90 - idx * 0.30, line, fontsize=8.0, color="#F8FAFC")

    ax.text(2.15, 0.28, "Next.js 14 · TypeScript · Recharts · 39/39 Uji Lulus", fontsize=7.6, color="#94A3B8", ha="center")
    plt.subplots_adjust(left=0, right=1, top=1, bottom=0)
    fig.savefig(OUT_DIR / "PPT_Demo_App_Showcase.png", dpi=240, facecolor=C_INK)
    plt.close(fig)


def make_avatar_card(filename: str, initials: str, name: str, role: str, bg_hex: str, aspect=(2.0, 2.2)) -> None:
    """Clean, high-craft editable portrait placeholder card with true circular badge."""
    w_in, h_in = aspect
    fig, ax = plt.subplots(figsize=(w_in, h_in), dpi=220)
    fig.patch.set_facecolor(bg_hex)
    ax.set_facecolor(bg_hex)
    ax.set_xlim(0, w_in)
    ax.set_ylim(0, h_in)
    ax.set_aspect("equal")
    ax.axis("off")

    cx = w_in / 2.0
    cy = h_in * 0.60
    rad = min(w_in, h_in) * 0.27
    ax.add_patch(Circle((cx, cy), rad, facecolor="#FFFFFF", edgecolor="#FFFFFF", alpha=0.16, linewidth=2))
    ax.text(cx, cy, initials, fontsize=24 if "\n" not in initials else 20, fontweight="bold", color="#FFFFFF", ha="center", va="center")
    ax.text(cx, h_in * 0.24, name, fontsize=9.8, fontweight="bold", color="#FFFFFF", ha="center", va="center")
    ax.text(cx, h_in * 0.13, role, fontsize=7.8, color="#E2E8F0", ha="center", va="center")
    plt.subplots_adjust(left=0, right=1, top=1, bottom=0)
    fig.savefig(OUT_DIR / filename, dpi=220, facecolor=bg_hex)
    plt.close(fig)


def main() -> None:
    # 1. Tahapan Capstone Project (Slide 8)
    make_horizontal_flowchart(
        "PPT_Tahapan_Capstone.png",
        "Tahapan Pengembangan Capstone Project — look.u (16 Minggu)",
        "Kolaborasi 3 Bidang Riset (Machine Learning, UI/UX & Dashboard BI, dan Hybrid RAG) dalam Satu Platform Web",
        [
            ("01", "Pengolahan Data", ["30K → 8.156 produk bersih", "50K → 16.326 ulasan 2020–2023", "Pembersihan & cek data bocor"], C_NAVY, C_NAVY_BG),
            ("02", "ML & Hybrid RAG", ["15 model prediksi tanpa rating", "Interval stok CQR, EOQ & ROP", "Mesin Hybrid RAG (1.000 SKU)"], C_TEAL, C_TEAL_BG),
            ("03", "Web Dua Portal", ["Publik: AI Chat, Katalog, Studio", "Admin: 9 Grafik BI & Stok CSV", "Login PIN & isolasi API admin"], C_AMBER, C_AMBER_BG),
            ("04", "Uji & Publikasi", ["Uji fungsional & CI (39/39)", "Uji kontras WCAG & klik KLM", "Publikasi online di looku.site"], C_TERRA, C_TERRA_BG),
        ],
        [
            ("Dataset Bersih", "8.156 SKU · 4.093 Merek", C_NAVY),
            ("Prediksi & Stok", "R² 0,359 · CQR 78,92%", C_TEAL),
            ("Hybrid RAG", "NDCG@5 0,8984 · 0% Halus.", C_AMBER),
            ("Status Web Live", "looku.site · 39/39 Lulus", C_TERRA),
        ],
    )

    # 2. Tahapan Penelitian TA 1 — Abimanyu (Slide 9: 6-Stage Standard CRISP-DM ML Pipeline)
    make_crisp_dm_6stage_flowchart(
        "PPT_Tahapan_TA1_Abimanyu.png",
        "Tahapan Penelitian TA 1 — 6 Tahap Standar Machine Learning (CRISP-DM)",
        "Abimanyu Setiadjie (41823010115) · Business Understanding → Data Understanding → Data Preparation → Modeling → Evaluation → Deployment",
        [
            ("01", "Business Understanding", [
                "Rumusan 4 tugas prediksi produk baru",
                "Target: kecepatan ulasan per tahun",
                "Tujuan stok: CQR, EOQ, ROP & prioritas",
            ], C_NAVY, C_NAVY_BG),
            ("02", "Data Understanding", [
                "Dataset Amazon 2023 (30K SKU, 50K ulasan)",
                "Eksplorasi harga, kategori & musiman",
                "Identifikasi kebocoran fitur rating",
            ], C_TEAL, C_TEAL_BG),
            ("03", "Data Preparation", [
                "Pembersihan → 8.156 SKU & 16.326 ulasan",
                "Bagi data 80/20 & uji merek baru",
                "Scaling, encoding & ekstraksi teks",
            ], C_STEEL, C_NAVY_BG),
            ("04", "Modeling & Tuning", [
                "15 model (Stacking, XGB, LGB, HW, KM)",
                "Penyetelan parameter (RandomizedSearch)",
                "Interval stok CQR & pola beli (Apriori)",
            ], C_AMBER, C_AMBER_BG),
            ("05", "Evaluation", [
                "Uji 10-Fold CV (p < 0,05) & merek baru",
                "Cakupan CQR 78,92% · MAPE 6,76%",
                "Analisis faktor penentu (SHAP)",
            ], C_TERRA, C_TERRA_BG),
            ("06", "Deployment", [
                "Simpan 7 file model terlatih (.joblib)",
                "Hubungkan prediksi ke API /api/b2b/*",
                "Tampilkan di Dashboard BI & Audit CSV",
            ], C_PLUM, C_PLUM_BG),
        ],
        [
            ("Regresi Produk Baru", "R² 0,3590 (Merek Baru 0,2197)", C_TEAL),
            ("Klasifikasi Populer", "ROC-AUC 0,7736", C_NAVY),
            ("Interval Stok CQR", "Cakupan 78,92% (Target 80%)", C_AMBER),
            ("Peramalan Tren", "MAPE 6,76% (Sangat Akurat)", C_TERRA),
        ],
    )

    # 3. Tahapan Penelitian TA 2 — Rafly (Slide 10)
    make_horizontal_flowchart(
        "PPT_Tahapan_TA2_Rafly.png",
        "Tahapan Penelitian TA 2 — Perancangan UI/UX Dua Portal & Dashboard BI",
        "Rafly Yogtavia Ramadhan (41823010057) · User-Centered Design (UCD), Dashboard BI Interaktif, KLM-GOMS & WCAG 2.1",
        [
            ("1", "Analisis UI Awal", ["Evaluasi UI monolitik", "Temuan 43 klik (6 tugas)", "Pemetaan Pembeli & Admin"], C_NAVY, C_NAVY_BG),
            ("2", "Dua Portal", ["Publik: Chat, Katalog, Studio", "Admin: 5 Menu BI Executive", "Login PIN & isolasi API"], C_TEAL, C_TEAL_BG),
            ("3", "Sistem Desain", ["Palet tenang & kontras", "Kartu & Compare Pintar", "Tata letak responsif"], C_AMBER, C_AMBER_BG),
            ("4", "Dashboard BI", ["9 Grafik + Filter Lintas", "Tren Triwulan & Prioritas", "Optimasi muat grafik"], C_STEEL, C_NAVY_BG),
            ("5", "Evaluasi UI/UX", ["Efisiensi klik (KLM-GOMS)", "Uji kontras WCAG (8/8)", "Audit 10 Heuristik Nielsen"], C_TERRA, C_TERRA_BG),
        ],
        [
            ("Efisiensi Klik (KLM)", "Hemat 68,7% (43 → 13 klik)", C_TEAL),
            ("Kontras WCAG 2.1", "8/8 Lulus · Maks 17,85:1", C_NAVY),
            ("10 Heuristik Nielsen", "Skor Masalah 0,20 / 4,00", C_AMBER),
            ("Isolasi Portal", "0 Kebocoran Akses Publik", C_TERRA),
        ],
    )

    # 4. Tahapan Penelitian TA 3 — Fauzan (Slide 11)
    make_horizontal_flowchart(
        "PPT_Tahapan_TA3_Fauzan.png",
        "Tahapan Penelitian TA 3 — Asisten Rekomendasi Outfit Hybrid RAG 3-Tahap",
        "Fauzan Nur Hidayat (41823010032) · Pemahaman Prompt, Penggabungan Peringkat RRF, Optimasi Anggaran & Uji Halusinasi",
        [
            ("1", "Indeks Produk", ["1.000 SKU (732 merek)", "Vektor makna (256-d)", "Indeks kata kunci BM25"], C_NAVY, C_NAVY_BG),
            ("2", "Analisis Prompt", ["Baca prompt bahasa ID", "Ekstrak gender & budget", "Akurasi 100% (36/36 uji)"], C_TEAL, C_TEAL_BG),
            ("3", "Susun Outfit", ["Gabung RRF (Vektor+BM25)", "Optimasi batas anggaran", "Cek keserasian warna"], C_AMBER, C_AMBER_BG),
            ("4", "Uji 7 Metode", ["Banding 7 arsitektur RAG", "Ukur NDCG, budget, warna", "36 skenario seimbang"], C_STEEL, C_NAVY_BG),
            ("5", "Uji Halusinasi", ["Audit Gemini 2.5 Flash", "Cek 100% ID & harga", "Black-Box 10/10 lulus"], C_TERRA, C_TERRA_BG),
        ],
        [
            ("Kualitas Peringkat", "NDCG@5 0,8984 · P@5 98,5%", C_TEAL),
            ("Budget & Warna", "Budget 100% · Harmoni 94,4%", C_AMBER),
            ("Anti-Halusinasi", "0,0% Halusinasi (18/18 item)", C_TERRA),
            ("Waktu Respon", "1,63 ms Lokal · 0,85 dtk AI", C_NAVY),
        ],
    )

    # 5. UML Use Case Diagram (Slide 12)
    make_use_case_diagram()

    # 6. Vertical Tablet GAP, Scope Card, Demo Showcase
    make_tablet_gap_infographic()
    make_scope_card()
    make_demo_showcase()

    # 7. Clean Editable Member & Advisor Avatar Cards
    make_avatar_card("avatar_advisor.png", "DR", "Dr. Ruci Meiyanti", "Dosen Pembimbing", "#0F766E", (2.8, 3.4))
    make_avatar_card("avatar_abimanyu.png", "AS", "Abimanyu S.", "ML & Inventori", "#1E3A8A", (2.0, 2.1))
    make_avatar_card("avatar_rafly.png", "RY", "Rafly Yogtavia", "UI/UX & Power BI", "#0F766E", (2.0, 2.1))
    make_avatar_card("avatar_fauzan.png", "FN", "Fauzan Nur H.", "Hybrid RAG & QA", "#B45309", (2.0, 2.1))
    make_avatar_card("avatar_team.png", "TIM\nlook.u", "Abimanyu · Rafly · Fauzan", "Sistem Informasi UMB 2026", "#0F172A", (3.2, 5.2))

    print("ALL PPT VISUAL ASSETS GENERATED IN:", OUT_DIR)
    for f in sorted(OUT_DIR.glob("*.png")):
        print(f"  {f.name:42s} {f.stat().st_size:>9,} bytes")


if __name__ == "__main__":
    main()
