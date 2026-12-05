# Laporan Evaluasi 3-Stage Hybrid RAG — Strictly Zero Oracle Leakage (Bab IV)
- **Tanggal Evaluasi:** 2026-12-05T04:23:30.885Z
- **Katalog Terindeks:** 1000 SKU (732 brand nyata McAuley-Lab/Amazon-Reviews-2023)
- **Live 256-d Query Embeddings:** **36/36** (`gemini-embedding-001`, 256-dimensi int8)
- **Algoritma Fusion:** Reciprocal Rank Fusion (RRF, k=60: 0.35 Dense 256-d + 0.25 BM25 + 0.40 Query-Parsed Metadata — Zero Oracle Leakage)
- **Akurasi Stage-1 Query-Only NLP Parser (36 kueri mentah):** Gender **100%** · Budget **100%** · Occasion **100%** · Owned-Item **100%**
- **Transparansi Latensi:** Retrieval In-Memory = **1.63 ms** (P95 2.27 ms) · End-to-End Gemini LLM Generation = **849.2 ms**

## 1. Benchmark 7 Arsitektur (Zero Oracle Leakage — Independent Garment-Keyword Relevance Rubric)
| Arsitektur | Grounded | Halusinasi | Gender Fit | Budget Fit | Color Harmony | NDCG@5 | Precision@5 | MRR | Latensi Retrieval |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Baseline 0: Vanilla Gemini (No-RAG) | 0% | **100%** | 91.7% | 90.9%* | 100% | N/A | N/A | N/A | 1319.7 ms (LLM) |
| Baseline A: Naive Keyword | 100% | 0.0% | 55.6% | 3.8% | 41.7% | 0.6289 | 0.786 | 0.5851 | 2.24 ms |
| Baseline B: Sparse BM25 + Parsed Filter | 100% | 0.0% | 100% | 11.5% | 50% | 0.7502 | 0.9473 | 0.6748 | 1.23 ms |
| Baseline C: Dense 256-d Only + Parsed Filter | 100% | 0.0% | 100% | 0% | 55.6% | 0.6813 | 0.893 | 0.5468 | 1.46 ms |
| Baseline D1: 2-Signal RRF (Dense + BM25, No Meta) | 100% | 0.0% | 100% | 7.7% | 47.2% | 0.7561 | 0.9705 | 0.6556 | 1.57 ms |
| Baseline D2: Linear Hybrid + Knapsack | 100% | 0.0% | 100% | 100% | 50% | 0.8959 | 0.9814 | 0.8875 | 1.48 ms |
| **LookU Proposed: RRF (k=60) + Knapsack + Harmony** | **100%** | **0.0%** | **100%** | **100%** | **94.4%** | **0.8984** | **0.9845** | **0.8668** | **1.63 ms** |

## 2. Uji Signifikansi Statistik (Paired Permutation Test, 36 Skenario)
| Pembanding | Δ NDCG@5 | Menang/Seri/Kalah | p-value | Signifikan (α=0.05) |
| :--- | :---: | :---: | :---: | :---: |
| Naive Keyword | `+0.272` | 34/1/1 | `0.0005` | **Ya** |
| Sparse BM25 + Parsed Filter | `+0.1508` | 31/2/3 | `0.0005` | **Ya** |
| Dense 256-d Only + Parsed Filter | `+0.2181` | 36/0/0 | `0.0005` | **Ya** |
| 2-Signal RRF (Dense + BM25, Tanpa Metadata) | `+0.145` | 32/3/1 | `0.0005` | **Ya** |
| Linear Hybrid + Knapsack | `+0.0031` | 14/7/15 | `0.7056` | Tidak |

## 3. Alpha Sensitivity Sweep (Dense α vs BM25 1-α)
| Bobot α | NDCG@5 | Precision@5 | Recall@5 | MRR |
| :--- | :---: | :---: | :---: | :---: |
| 0.0 (BM25 Only) | 0.7502 | 0.9473 | 0.9473 | 0.6748 |
| α=0.2 | 0.7529 | 0.9597 | 0.9597 | 0.6619 |
| α=0.4 | 0.761 | 0.9721 | 0.9721 | 0.6516 |
| α=0.5 | 0.7638 | 0.9705 | 0.9705 | 0.6693 |
| α=0.6 | 0.7613 | 0.969 | 0.969 | 0.6673 |
| α=0.8 | 0.7336 | 0.9488 | 0.9488 | 0.6293 |
| 1.0 (Dense 256-d Only) | 0.6813 | 0.893 | 0.893 | 0.5468 |
| **2-Signal RRF (Dense + BM25, No Meta)** | **0.7561** | **0.9705** | **0.9705** | **0.6556** |
| **3-Signal RRF (Dense + BM25 + Parsed Meta)** | **0.8984** | **0.9845** | **0.9845** | **0.8668** |

## 4. End-to-End LLM Faithfulness Audit (gemini-2.5-flash, n=8)
- Total Item Dikutip LLM: **18** | ASIN Faithfulness: **100%** | Price Faithfulness: **100%** | Hallucinated ASINs: **0** | Mean LLM Latency: **849.2 ms**
