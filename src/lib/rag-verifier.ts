/**
 * LookU Stage 4 Prose Factual Verifier, Anti-Hallucination Guard & Editorial Fallbacks
 * Shared between `/api/chat` (production) and `scripts/audit-rag-100.mjs` (100-scenario audit).
 */

import { resolveHonestColor } from "./compare-insights";
import type {
  RagQueryIntent,
  RagScoredSku,
  RagSessionSkuSnapshot,
  RagSkuCategory,
} from "./rag-types";

export const FOLLOWUP_DELIMITER = "<<FOLLOWUPS>>";

export const SLOT_LABELS_ID: Record<RagSkuCategory, string> = {
  atasan: "Atasan",
  bawahan: "Bawahan",
  outer_hijab: "Outer & Knitwear",
  sepatu: "Sepatu",
  aksesoris: "Tas & Aksesoris",
};

export function formatRp(amount: number): string {
  return `Rp ${Math.round(amount).toLocaleString("id-ID")}`;
}

export function splitProseAndFollowUps(rawText: string): {
  prose: string;
  followUps: string[] | null;
} {
  const idx = rawText.indexOf(FOLLOWUP_DELIMITER);
  if (idx === -1) {
    return { prose: rawText.trim(), followUps: null };
  }
  const prose = rawText.slice(0, idx).trim();
  const tail = rawText.slice(idx + FOLLOWUP_DELIMITER.length).trim();
  try {
    const cleaned = tail.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
    const jsonMatch = cleaned.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      if (Array.isArray(parsed)) {
        const list = parsed
          .map((x) => String(x || "").trim())
          .filter((x) => x.length >= 6 && x.length <= 95)
          .slice(0, 4);
        if (list.length > 0) {
          return { prose, followUps: list };
        }
      }
    }
  } catch {}
  return { prose, followUps: null };
}

const EXTERNAL_BRAND_CHECKS: Array<{ name: string; re: RegExp }> = [
  { name: "Uniqlo", re: /\buniqlo\b/i },
  { name: "Zara", re: /\bzara\b/i },
  { name: "H&M", re: /\bh\s*&\s*m\b/i },
  { name: "Gucci", re: /\bgucci\b/i },
  { name: "Chanel", re: /\bchanel\b/i },
  { name: "Louis Vuitton", re: /\blouis\s+vuitton\b/i },
  { name: "Prada", re: /\bprada\b/i },
  { name: "Dior", re: /\bdior\b/i },
  { name: "Hermes", re: /\bhermes\b/i },
  { name: "Balenciaga", re: /\bbalenciaga\b/i },
  { name: "Converse", re: /\bconverse\b/i },
  { name: "Vans", re: /\bvans\b/i },
  { name: "Erigo", re: /\berigo\b/i },
  { name: "Eiger", re: /\beiger\b/i },
  { name: "Rolex", re: /\brolex\b/i },
  { name: "Nike", re: /\bnike\b/i },
  { name: "Air Jordan", re: /\bair\s+jordan\b/i },
  { name: "Yeezy", re: /\byeezy\b/i },
  { name: "Dr. Martens", re: /\bdr\.?\s*martens\b/i },
  { name: "Batik", re: /\bbatik\b/i },
  { name: "Kebaya", re: /\bkebaya\b/i },
];

const HONEST_UNAVAILABLE_CUE_RE =
  /\b(belum\s+tersedia|tidak\s+tersedia|belum\s+ada|tidak\s+ada|alternatif|pengganti|serupa|setara|sebagai\s+gantinya)\b/i;

/**
 * Returns true if the prose invents an external brand/item NOT present in `finalSkus`
 * without explicitly stating that it is unavailable in the catalog.
 */
export function detectExternalBrandHallucination(
  reply: string,
  finalSkus: RagScoredSku[],
  unavailableNotice?: RagQueryIntent["unavailableNotice"]
): boolean {
  const skuHaystack = finalSkus
    .map((s) => `${s.brand || ""} ${s.name || ""}`.toLowerCase())
    .join(" ");

  for (const b of EXTERNAL_BRAND_CHECKS) {
    if (!b.re.test(reply)) continue;
    // Allowed if an actual retrieved SKU carries this brand/keyword
    if (b.re.test(skuHaystack)) continue;
    // Allowed ONLY if the engine flagged unavailableNotice AND the prose honestly discloses unavailability
    if (
      unavailableNotice &&
      b.re.test(unavailableNotice.requestedTerm) &&
      HONEST_UNAVAILABLE_CUE_RE.test(reply)
    ) {
      continue;
    }
    return true;
  }
  return false;
}

export interface VerifyReplyOptions {
  gender?: RagQueryIntent["gender"];
  unavailableNotice?: RagQueryIntent["unavailableNotice"];
  minBudgetRp?: number | null;
}

/**
 * Stage 4 Post-Generation Mathematical & Factual Prose Verifier:
 * - Blocks internal jargon or system-prompt echoes
 * - Blocks false budget-fit claims when over/under budget
 * - Verifies every explicit Rupiah amount against grounded SKUs, total, budget, & exact deltas
 * - Blocks hallucinated external brands (Uniqlo/Zara/Nike/Gucci) not in `finalSkus`
 * - Enforces honest disclosure when `unavailableNotice` is active
 * - Guards against cross-gender or anti-hijab prose contradictions
 * - Confirms at least one real selected brand/product is referenced
 */
export function verifyReplyFactualSync(
  reply: string,
  finalSkus: RagScoredSku[],
  finalTotalRp: number,
  maxBudgetRp: number | null,
  isSingleSlotSearch: boolean,
  options?: VerifyReplyOptions
): boolean {
  if (!reply || reply.trim().length < 25) return false;
  if (
    /\b(b2b|wholesale|procurement|margin\s+b2b|system\s+prompt|selectedSkuIds|KANDIDAT\s+SKU)\b/i.test(
      reply
    )
  ) {
    return false;
  }

  const minBudgetRp = options?.minBudgetRp ?? null;
  const budgetActuallySatisfied = isSingleSlotSearch
    ? (!maxBudgetRp || finalSkus.every((s) => s.priceRp <= maxBudgetRp)) &&
      (!minBudgetRp || finalSkus.every((s) => s.priceRp >= minBudgetRp))
    : (!maxBudgetRp || finalTotalRp <= maxBudgetRp) &&
      (!minBudgetRp || maxBudgetRp !== null || finalTotalRp >= minBudgetRp);

  if (!budgetActuallySatisfied) {
    if (
      /\b(masuk\s+(?:dalam\s+)?budget|aman\s+di\s*bawah\s+budget|masih\s+di\s*bawah\s+budget|sesuai\s+(?:batas\s+)?budget|pas\s+dengan\s+budget|under\s+budget)\b/i.test(
        reply
      )
    ) {
      return false;
    }
  }

  // Unavailable external request MUST be honestly disclosed in prose
  if (options?.unavailableNotice && !HONEST_UNAVAILABLE_CUE_RE.test(reply)) {
    return false;
  }

  // Reject invented external brand names
  if (detectExternalBrandHallucination(reply, finalSkus, options?.unavailableNotice)) {
    return false;
  }

  // Cross-gender & hijab prose contradictions
  if (options?.gender === "pria") {
    if (/\b(gaun\s+pesta|dress\s+wanita|rok\s+(?:midi|maxi|mini|plisket)|stiletto|high\s+heels)\b/i.test(reply)) {
      return false;
    }
  } else if (options?.gender === "hijab") {
    if (
      /\b(?:pakai|padukan|pilih|kombinasikan)\s+(?:crop\s+top|atasan\s+tanpa\s+lengan|sleeveless|mini\s+skirt|rok\s+mini|celana\s+pendek|tank\s*top)\b/i.test(
        reply
      )
    ) {
      return false;
    }
  }

  // Grounded mathematical number space (items, total, max/min budget, deltas, pairwise sums)
  const allowedAmounts: number[] = [finalTotalRp];
  if (maxBudgetRp) {
    allowedAmounts.push(maxBudgetRp);
    const diff = Math.abs(maxBudgetRp - finalTotalRp);
    if (diff > 0) allowedAmounts.push(diff);
    allowedAmounts.push(Math.ceil(finalTotalRp / 100_000) * 100_000);
  }
  if (minBudgetRp) {
    allowedAmounts.push(minBudgetRp);
  }
  for (const s of finalSkus) {
    allowedAmounts.push(s.priceRp);
    if (maxBudgetRp && maxBudgetRp > s.priceRp) {
      allowedAmounts.push(maxBudgetRp - s.priceRp);
    }
  }
  if (finalSkus.length >= 2) {
    const fullSum = finalSkus.reduce((a, b) => a + b.priceRp, 0);
    allowedAmounts.push(fullSum);
    for (let i = 0; i < finalSkus.length; i++) {
      for (let j = i + 1; j < finalSkus.length; j++) {
        allowedAmounts.push(finalSkus[i].priceRp + finalSkus[j].priceRp);
        allowedAmounts.push(Math.abs(finalSkus[i].priceRp - finalSkus[j].priceRp));
      }
    }
  }

  const isNearAllowed = (val: number, referenceList: number[]) =>
    referenceList.some((ref) => Math.abs(val - ref) <= Math.max(15_000, ref * 0.05));

  const rpRegex = /rp\.?\s*(\d{1,3}(?:\.\d{3})+|\d{4,7})/gi;
  let m: RegExpExecArray | null;
  while ((m = rpRegex.exec(reply)) !== null) {
    const parsed = parseInt(m[1].replace(/\./g, ""), 10);
    if (Number.isFinite(parsed) && parsed >= 5_000) {
      if (!isNearAllowed(parsed, allowedAmounts)) {
        return false;
      }
    }
  }

  if (!isSingleSlotSearch) {
    const totalPhraseRegex =
      /(?:total(?:\s+(?:belanja|harga|estimasi|keseluruhan))?|keseluruhan|sebesar)\s*(?:sekitar|hanya|cuma)?\s*(?:rp\.?\s*)?(\d+(?:[.,]\d+)?)\s*(juta|jt|ribu|rb)\b/gi;
    while ((m = totalPhraseRegex.exec(reply)) !== null) {
      const num = parseFloat(m[1].replace(",", "."));
      const unit = m[2].toLowerCase();
      const val = unit.startsWith("j") ? num * 1_000_000 : num * 1_000;
      if (Number.isFinite(val) && val >= 50_000 && !isNearAllowed(val, [finalTotalRp])) {
        return false;
      }
    }
  }

  const lowReply = reply.toLowerCase();
  const mentionsRealSku = finalSkus.some((s) => {
    const b = (s.brand || "").trim().toLowerCase();
    if (b.length >= 2 && lowReply.includes(b)) return true;
    const firstWords = s.name
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length >= 4)
      .slice(0, 3);
    return firstWords.some((w) => lowReply.includes(w));
  });
  if (finalSkus.length > 0 && !mentionsRealSku) return false;

  return true;
}

export interface CatalogFactsSummary {
  totalSkus: number;
  uniqueBrands: number;
  byCategory: Record<string, { count: number; minRp: number; medianRp: number; maxRp: number }>;
  topBrands: string[];
}

/**
 * Verifies advisory responses in Mode A so session item explanations & catalog-meta prices stay 100% factual.
 */
export function verifyAdvisoryFactualSync(
  reply: string,
  message: string,
  lastItems?: RagSessionSkuSnapshot[],
  catalogFacts?: CatalogFactsSummary
): boolean {
  if (!reply || reply.trim().length < 25) return false;
  if (
    /\b(b2b|wholesale|procurement|margin\s+b2b|system\s+prompt|selectedSkuIds|KANDIDAT\s+SKU)\b/i.test(
      reply
    )
  ) {
    return false;
  }

  // If user specifically asked about previous session items, reply MUST ground on at least one real session brand/item
  const asksPrevItems =
    /\b(tadi|sebelumnya|opsi\s*1|opsi\s*2|pertama|kedua|kenapa\s+(?:kamu\s+)?pilih|bandingkan\s+(?:opsi|pilihan))\b/i.test(
      message
    );
  if (asksPrevItems && lastItems && lastItems.length > 0) {
    const low = reply.toLowerCase();
    const grounded = lastItems.some((it) => {
      const b = (it.brand || "").trim().toLowerCase();
      if (b.length >= 2 && low.includes(b)) return true;
      const firstWord = it.name.toLowerCase().split(/\s+/).find((w) => w.length >= 4);
      return firstWord ? low.includes(firstWord) : false;
    });
    if (!grounded) return false;
  }

  // Verify explicit Rupiah prices in advisory prose against session item prices OR real catalog min/median/max stats
  const allowedRefs: number[] = [];
  if (lastItems) {
    for (const it of lastItems) allowedRefs.push(it.priceRp);
    if (lastItems.length >= 2) {
      allowedRefs.push(lastItems.reduce((a, b) => a + b.priceRp, 0));
    }
  }
  if (catalogFacts?.byCategory) {
    for (const stat of Object.values(catalogFacts.byCategory)) {
      allowedRefs.push(stat.minRp, stat.medianRp, stat.maxRp);
    }
  }

  if (allowedRefs.length > 0) {
    const rpRegex = /rp\.?\s*(\d{1,3}(?:\.\d{3})+|\d{4,7})/gi;
    let m: RegExpExecArray | null;
    while ((m = rpRegex.exec(reply)) !== null) {
      const val = parseInt(m[1].replace(/\./g, ""), 10);
      if (Number.isFinite(val) && val >= 5_000) {
        const ok = allowedRefs.some((ref) => Math.abs(val - ref) <= Math.max(20_000, ref * 0.1));
        if (!ok) return false;
      }
    }
  }

  return true;
}

/**
 * Rich, natural Editorial Markdown fallback when Gemini is rate-limited or prose verification fails.
 */
export function buildRichEditorialFallbackReply(params: {
  finalSkus: RagScoredSku[];
  finalTotalRp: number;
  maxBudgetRp: number | null;
  minBudgetRp?: number | null;
  isSingleSlot: boolean;
  occasions: string[];
  neededSlots: RagSkuCategory[];
  ownedItem: { slot: RagSkuCategory; name: string; color?: string } | null;
  ownedItems?: Array<{ slot: RagSkuCategory; name: string; color?: string }>;
  targetSwapSlots?: RagSkuCategory[];
  hijabRequired?: boolean;
  avoidColors?: string[];
  avoidSubCategories?: string[];
  monochromeRequested?: boolean;
  styleNotes?: string[];
  unavailableNotice?: { requestedTerm: string; reason: string } | null;
}): string {
  const {
    finalSkus,
    finalTotalRp,
    maxBudgetRp,
    minBudgetRp,
    isSingleSlot,
    occasions,
    neededSlots,
    ownedItem,
    ownedItems,
    targetSwapSlots,
    hijabRequired,
    avoidColors,
    avoidSubCategories,
    monochromeRequested,
    styleNotes,
    unavailableNotice,
  } = params;
  const occLabel = (occasions[0] || "harian").replace(/_/g, " ");
  const activeOwnedList = ownedItems && ownedItems.length > 0 ? ownedItems : ownedItem ? [ownedItem] : [];

  const unavailableLead = unavailableNotice
    ? `Catatan jujur: **${unavailableNotice.requestedTerm}** ${unavailableNotice.reason}. Sebagai gantinya, berikut alternatif nyata yang paling setara dari koleksi Amazon Fashion Look.u:\n\n`
    : "";

  const constraintTags: string[] = [];
  if (hijabRequired) constraintTags.push("hijab-friendly (lengan panjang & potongan tertutup)");
  if (monochromeRequested) constraintTags.push("palet monokrom senada");
  if (avoidColors && avoidColors.length > 0) constraintTags.push(`menghindari warna ${avoidColors.slice(0, 2).join("/")}`);
  if (avoidSubCategories && avoidSubCategories.length > 0) constraintTags.push(`tanpa ${avoidSubCategories.slice(0, 2).join("/")}`);
  const constraintSuffix = constraintTags.length > 0 ? ` (${constraintTags.join(", ")})` : "";

  if (isSingleSlot) {
    const slotLabel = (hijabRequired && neededSlots[0] === "outer_hijab"
      ? "outer & hijab"
      : SLOT_LABELS_ID[neededSlots[0]] || "produk"
    ).toLowerCase();
    const budgetOk =
      (!maxBudgetRp || finalSkus.every((s) => s.priceRp <= maxBudgetRp)) &&
      (!minBudgetRp || finalSkus.every((s) => s.priceRp >= minBudgetRp));
    const budgetLead = maxBudgetRp
      ? budgetOk
        ? `yang seluruhnya berada di dalam batas budget **${formatRp(maxBudgetRp)}**`
        : `(opsi katalog terdekat mulai **${formatRp(finalTotalRp)}**, sedikit di atas batas ${formatRp(maxBudgetRp)})`
      : minBudgetRp
      ? `mulai kelas budget **${formatRp(minBudgetRp)}**`
      : `kurasi teratas dari koleksi Look.u`;

    const bullets = finalSkus
      .map((s, idx) => {
        const color = resolveHonestColor(s).label;
        const colorText = color !== "Sesuai Foto Produk" ? ` · warna ${color}` : "";
        return `${idx + 1}. **${s.brand} — ${s.name}** (**${formatRp(s.priceRp)}**): material *${s.material}*${colorText}, rating **${s.rating}★** (${s.soldCount.toLocaleString("id-ID")} ulasan).`;
      })
      .join("\n");

    return `${unavailableLead}Berikut **${finalSkus.length} pilihan ${slotLabel}** terbaik ${budgetLead}${constraintSuffix}:\n\n${bullets}\n\n> **Tips Styling:** Kamu bisa langsung lanjutkan dengan *"padukan opsi pertama jadi outfit lengkap"* atau klik **Coba di Studio**.`;
  }

  let intro = "";
  if (targetSwapSlots && targetSwapSlots.length > 0) {
    intro = `Siap! Aku sudah menukar slot **${targetSwapSlots.map((s) => SLOT_LABELS_ID[s]).join(" & ")}** sesuai arahanmu${constraintSuffix} sambil mengunci item lainnya agar keseluruhan setelan tetap seimbang.\n\n`;
  } else if (activeOwnedList.length > 0) {
    const ownedNames = activeOwnedList.map((o) => `**${o.name}**`).join(" dan ");
    intro = `Untuk memadukan ${ownedNames} milikmu pada agenda **${occLabel}**${constraintSuffix}, berikut pasangan produk nyata yang paling selaras:\n\n`;
  } else {
    intro = `Untuk agenda **${occLabel}**${constraintSuffix}, aku merakit kombinasi **${finalSkus.length} produk nyata** lintas merek yang seimbang antara siluet, bahan, dan palet warna:\n\n`;
  }

  const bullets = finalSkus
    .map((s) => {
      const slot =
        hijabRequired && s.category === "outer_hijab"
          ? "Outer / Hijab"
          : SLOT_LABELS_ID[s.category] || s.category;
      const color = resolveHonestColor(s).label;
      const colorText = color !== "Sesuai Foto Produk" ? ` bernuansa ${color}` : "";
      return `- **${slot} — ${s.brand}** (${s.name}, **${formatRp(s.priceRp)}**): bahan *${s.material}*${colorText}, rating **${s.rating}★**.`;
    })
    .join("\n");

  let budgetLine = `Total estimasi setelan ini adalah **${formatRp(finalTotalRp)}**.`;
  if (minBudgetRp && maxBudgetRp) {
    if (finalTotalRp >= minBudgetRp && finalTotalRp <= maxBudgetRp) {
      budgetLine = `Total belanja aktif **${formatRp(finalTotalRp)}** — pas di rentang target **${formatRp(minBudgetRp)}–${formatRp(maxBudgetRp)}** (sisa **${formatRp(maxBudgetRp - finalTotalRp)}**).`;
    } else if (finalTotalRp <= maxBudgetRp) {
      budgetLine = `Total belanja aktif **${formatRp(finalTotalRp)}** — tetap aman di bawah batas atas **${formatRp(maxBudgetRp)}**.`;
    } else {
      budgetLine = `Secara jujur, kombinasi paling hemat di katalog saat ini berjumlah **${formatRp(finalTotalRp)}** (di atas batas ${formatRp(maxBudgetRp)}). Kamu bisa fokus memilih item prioritas terlebih dahulu.`;
    }
  } else if (maxBudgetRp) {
    budgetLine =
      finalTotalRp <= maxBudgetRp
        ? `Total belanja aktif **${formatRp(finalTotalRp)}** — masih aman dan hemat **${formatRp(maxBudgetRp - finalTotalRp)}** dari batas budget **${formatRp(maxBudgetRp)}**.`
        : `Secara jujur, untuk setelan ${finalSkus.length} item, kombinasi paling hemat di katalog nyata kami berjumlah **${formatRp(finalTotalRp)}** (melampaui batas ${formatRp(maxBudgetRp)} sebesar ${formatRp(finalTotalRp - maxBudgetRp)}). Kamu bisa memilih 1 item prioritas terlebih dahulu atau menyesuaikan batas budget.`;
  } else if (minBudgetRp) {
    budgetLine = `Total estimasi setelan kelas **${formatRp(minBudgetRp)}+** ini adalah **${formatRp(finalTotalRp)}**.`;
  }

  const tipNote =
    styleNotes && styleNotes.length > 0
      ? `Disesuaikan untuk kebutuhan ${styleNotes.join(" dan ")}. Kamu bisa klik **Tukar** di salah satu slot pada kartu di bawah jika ingin membandingkan alternatif lain.`
      : `Kamu bisa klik **Tukar** di salah satu slot pada kartu di bawah untuk melihat alternatif lain tanpa mengubah keseluruhan gaya.`;

  return `${unavailableLead}${intro}${bullets}\n\n${budgetLine}\n\n> **Tips Styling:** ${tipNote}`;
}

/**
 * Rich, domain-specific advisory fallback for consultative fashion Q&A when Gemini is unreachable or unverified.
 */
export function buildAdvisoryFallbackReply(
  message: string,
  lastItems?: RagSessionSkuSnapshot[],
  catalogFacts?: CatalogFactsSummary
): string {
  const low = message.toLowerCase();

  // 1. Catalog Meta Questions ("merek apa aja", "harga mulai berapa")
  if (
    catalogFacts &&
    /\b(merek|brand|merk|harga\s+(?:mulai|rata|sepatu|baju|celana)|kisaran\s+harga|berapa\s+(?:produk|sku)|koleksi)\b/.test(low)
  ) {
    const sepatuStat = catalogFacts.byCategory["sepatu"];
    const atasanStat = catalogFacts.byCategory["atasan"];
    const bawahanStat = catalogFacts.byCategory["bawahan"];
    const outerStat = catalogFacts.byCategory["outer_hijab"];
    return `Saat ini katalog resmi **Look.u** memuat **${catalogFacts.totalSkus.toLocaleString("id-ID")} produk nyata** lintas **${catalogFacts.uniqueBrands} merek resmi** Amazon Fashion.\n\n- **Merek populer:** ${catalogFacts.topBrands.slice(0, 10).join(", ")}, serta ratusan brand resmi lainnya.\n${atasanStat ? `- **Atasan (${atasanStat.count} SKU):** mulai **${formatRp(atasanStat.minRp)}** (median **${formatRp(atasanStat.medianRp)}**).\n` : ""}${bawahanStat ? `- **Bawahan (${bawahanStat.count} SKU):** mulai **${formatRp(bawahanStat.minRp)}** (median **${formatRp(bawahanStat.medianRp)}**).\n` : ""}${outerStat ? `- **Outer & Knitwear (${outerStat.count} SKU):** mulai **${formatRp(outerStat.minRp)}** (median **${formatRp(outerStat.medianRp)}**).\n` : ""}${sepatuStat ? `- **Sepatu (${sepatuStat.count} SKU):** mulai **${formatRp(sepatuStat.minRp)}** (median **${formatRp(sepatuStat.medianRp)}**).\n` : ""}\n> **Tips:** Sebutkan saja brand, warna, atau budget yang kamu incar supaya aku pilihkan produk nyatanya!`;
  }

  // 2. Skin Tone / Color Theory (MUST run before material care because "kulit sawo matang" contains "kulit"!)
  if (/\b(sawo matang|kuning langsat|undertone|warna kulit|tone kulit|warna apa|cocoknya warna)\b/.test(low)) {
    return `Kunci memilih palet warna adalah menyelaraskan **kontras kulit** dengan **warna netral jangkar**:\n\n- **Kulit Sawo Matang:** Sangat bersinar dengan palet *earth tone* hangat seperti **Olive Green, Terracotta, Sand/Beige, Espresso Brown, Navy, dan Off-White**.\n- **Kulit Kuning Langsat / Cerah:** Cocok dengan **Navy, Charcoal Gray, Dusty Rose, Sage, Camel, dan Hitam** untuk memberi kontras tegas yang tetap lembut.\n- **Aturan Praktis 2–3 Warna:** Gunakan maksimal 2 warna netral dominan dan 1 warna aksen agar tampilan terlihat mahal dan tidak ramai.\n\n> **Tips:** Kalau mau langsung kucoba ke rekomendasi nyata, ketik misalnya *"Outfit earth tone sawo matang budget 1,2jt"*!`;
  }

  // 3. Garment & Shoe Care
  if (/\b(merawat|mencuci|membersihkan|care|wash|clean|suede|linen|katun)\b/.test(low) || /\b(sepatu|tas|jaket|bahan)\s+kulit\b/.test(low)) {
    const shoeRef = lastItems?.find((i) => i.category === "sepatu");
    const refIntro = shoeRef
      ? `Untuk merawat **${shoeRef.brand} — ${shoeRef.name}** (material *${shoeRef.material}*) agar tetap awet dan rapi:\n\n`
      : `Berikut panduan praktis merawat material sepatu dan pakaian agar tekstur serta warnanya tetap tahan lama:\n\n`;
    return `${refIntro}- **Bersihkan debu setelah dipakai:** Untuk suede gunakan *suede brush* halus searah serat; untuk kulit atau kain cukup lap dengan kain mikrofiber lembap.\n- **Hindari perendaman & jemur matahari langsung:** Gunakan air dingin dengan deterjen lembut untuk katun/linen, lalu angin-anginkan di tempat teduh agar lem sepatu dan serat kain tidak menyusut.\n- **Jaga struktur penyimpanan:** Gunakan *shoe tree* atau pengganjal kertas bebas tinta untuk sepatu, serta hanger berkontur lebar untuk blazer atau kemeja.\n\n> **Tips:** Simpan di tempat kering dengan *silica gel* supaya terhindar dari jamur dan bau lembap.`;
  }

  // 4. Body-Type Styling
  if (/\b(badan|tubuh|petite|mungil|berisi|gemuk|kurus|tinggi|proporsi)\b/.test(low)) {
    return `Menata proporsi siluet jauh lebih menentukan ketimbang harga pakaian itu sendiri:\n\n- **Tubuh Mungil / Petite:** Prioritaskan bawahan *high-waist*, panjang celana tepat di mata kaki, dan padanan warna senada (*monochrome / tonal*) agar garis kaki terlihat lebih jenjang.\n- **Tubuh Berisi:** Pilih potongan *structured fit* (seperti blazer atau kemeja berkerah rapi dengan garis vertikal V-neck), kain jatuh yang tidak terlalu kaku, dan warna gelap/netral pada area yang ingin dirampingkan.\n- **Tinggi Kurus:** Tambahkan tekstur dan *layering* (misal kemeja katun dipadu *cardigan/knitwear* atau celana *relaxed/straight fit*) agar dimensi bahu dan torso lebih bervolume.\n\n> **Tips:** Mau langsung kuracik setelannya? Tinggal sebutkan tinggi/posturmu beserta acaranya ya!`;
  }

  // 5. Dress Code Comparison
  if (/\b(beda|bedanya|perbedaan|smart casual|business casual|formal|difference)\b/.test(low)) {
    return `Perbedaan utama ketiganya ada pada **tingkat struktur dan kelonggaran material**:\n\n1. **Business Formal:** Setelan paling resmi (*dress shirt*, celana bahan berlipit/rapi, blazer/jas terstruktur, dan *loafers/oxford* kulit). Wajib bebas jeans dan sneakers.\n2. **Business Casual:** Tetap rapi untuk lingkungan korporat tanpa harus memakai jas penuh—misalnya kemeja *Oxford* berkerah atau *blouse* dipadu celana *chino/trousers* dan *loafers/ballet flats*.\n3. **Smart Casual:** Perpaduan item rapi dan kasual yang tetap bersih—misalnya kemeja atau kaos polo berstruktur dengan *chino* atau *dark jeans* bersih tanpa robekan, dipadu *sneakers* minimalis kulit atau *loafers*.\n\n> **Tips:** Mau kubuatkan setelan **Smart Casual** atau **Business Casual** dari katalog sekarang? Sebutkan saja gender dan budgetmu!`;
  }

  // 6. Session Items Explanation / Comparison
  if (lastItems && lastItems.length > 0) {
    const summary = lastItems
      .map(
        (it) =>
          `- **${SLOT_LABELS_ID[it.category] || it.category} — ${it.brand}** (${it.name}, **${formatRp(it.priceRp)}**, bahan *${it.material}*, rating **${it.rating}★**)`
      )
      .join("\n");
    return `Kombinasi sebelumnya dipilih berdasarkan keseimbangan **tingkat formalitas, harmoni warna jujur, dan rekam jejak ulasan asli** dari katalog Look.u:\n\n${summary}\n\nKalau kamu ingin menukar salah satu item saja (misal warna sepatu atau model celana) atau membandingkan alternatif lain, langsung tulis saja ya!`;
  }

  return `Dengan senang hati! Sebagai **Look.u AI Fashion Stylist**, prinsip utamaku adalah menyeimbangkan **proporsi siluet**, **aturan 2–3 warna harmonis** dengan minimal satu warna netral jangkar, serta **kesesuaian bahan dengan agenda acara**.\n\nKalau kamu ingin aku langsung mencontohkan padu-padan produk nyata sesuai acara, warna, atau budgetmu, sebutkan saja ya!`;
}
