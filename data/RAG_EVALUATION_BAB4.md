# Laporan Evaluasi Pendalaman 3-Stage Hybrid RAG — RRF & Metrik IR (Bab IV)
- **Tanggal Evaluasi:** 2026-12-04T01:56:22.441Z
- **Katalog Terindeks:** 1000 SKU (732 brand nyata McAuley-Lab/Amazon-Reviews-2023)
- **Live 256-d Query Embeddings:** **36/36** (`gemini-embedding-001`, 256-dimensi int8)
- **Algoritma Fusion:** Reciprocal Rank Fusion (RRF, k=60: 0.35 Dense 256-d + 0.25 BM25 + 0.40 Metadata)
- **Kohort Uji (Zero Hijab):** 9 Pria, 9 Outer & Layering, 9 Wanita, 9 Mix & Match (`n = 36`)

## 1. Benchmark 6 Arsitektur (Vanilla LLM vs Ablation Retrieval vs RRF Hybrid RAG)
| Arsitektur | Grounded | Halusinasi | Gender Fit | Budget Fit | Color Harmony | NDCG@5 | Precision@5 | MRR | Latensi |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Baseline 0: Vanilla Gemini (No-RAG) | 0% | **100%** | 91.7% | 90.9%* | 100% | N/A | N/A | N/A | 1319.7 ms |
| Baseline A: Naive Keyword | 100% | 0.0% | 55.6% | 3.8% | 41.7% | 0.4908 | 0.7457 | 0.4128 | 1.83 ms |
| Baseline B: Sparse BM25 + Filter | 100% | 0.0% | 100% | 11.5% | 50% | 0.5897 | 0.8992 | 0.4877 | 1.23 ms |
| Baseline C: Dense 256-d Only + Filter | 100% | 0.0% | 100% | 0% | 55.6% | 0.5769 | 0.876 | 0.45 | 1.37 ms |
| Baseline D: Linear Hybrid + Knapsack | 100% | 0.0% | 100% | 100% | 50% | 0.7713 | 0.9829 | 0.7457 | 1.35 ms |
| **LookU Proposed: RRF (k=60) + Knapsack + Harmony** | **100%** | **0.0%** | **100%** | **100%** | **88.9%** | **0.844** | **0.9969** | **0.8415** | **1.49 ms** |

## 2. Alpha Sensitivity Sweep (Dense α vs BM25 1-α)
| Bobot α | NDCG@5 | Precision@5 | Recall@5 | MRR |
| :--- | :---: | :---: | :---: | :---: |
| 0.0 (BM25 Only) | 0.5897 | 0.8992 | 0.8992 | 0.4877 |
| α=0.2 | 0.5858 | 0.9256 | 0.9256 | 0.4483 |
| α=0.4 | 0.5922 | 0.9349 | 0.9349 | 0.4295 |
| α=0.5 | 0.6004 | 0.9364 | 0.9364 | 0.4504 |
| α=0.6 | 0.6081 | 0.9411 | 0.9411 | 0.4563 |
| α=0.8 | 0.603 | 0.9178 | 0.9178 | 0.4705 |
| 1.0 (Dense 256-d Only) | 0.5769 | 0.876 | 0.876 | 0.45 |
| **RRF (k = 60, Scale-Invariant)** | **0.844** | **0.9969** | **0.9969** | **0.8415** |

## 3. End-to-End LLM Faithfulness Audit (gemini-2.5-flash, n=8)
- Total Item Dikutip LLM: **18** | ASIN Faithfulness: **100%** | Price Faithfulness: **100%** | Hallucinated ASINs: **0**
