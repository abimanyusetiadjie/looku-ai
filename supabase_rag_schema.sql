-- =====================================================================
-- LookU Hybrid RAG Database Schema (Supabase PostgreSQL + pgvector)
-- Model Embedding: gemini-embedding-001 (Matryoshka 256 dimensions)
-- Jalankan script ini 1x di Supabase Dashboard -> SQL Editor
-- =====================================================================

-- 1. Aktifkan ekstensi pgvector
create extension if not exists vector;

-- 2. Tabel Master Katalog SKU untuk Hybrid RAG
create table if not exists public.fashion_skus (
  id text primary key,
  name text not null,
  brand text not null,
  category text not null check (category in ('atasan', 'bawahan', 'outer_hijab', 'sepatu', 'aksesoris')),
  sub_category text not null,
  gender text not null check (gender in ('wanita', 'pria', 'unisex')),
  hijab_friendly boolean not null default false,
  color_name text not null,
  color_hex text not null,
  color_family text not null,
  material text not null,
  price_rp integer not null,
  occasions text[] not null default '{}',
  vibes text[] not null default '{}',
  skin_tones text[] not null default '{}',
  image_url text not null,
  shopee_url text not null,
  rating numeric(2,1) not null default 4.8,
  sold_count integer not null default 0,
  source text not null default 'shopee_brand_matrix',
  search_text text not null,
  embedding vector(256),
  updated_at timestamptz not null default now()
);

-- 3. Indeks Metadata untuk Hard Filtering Cepat (0% salah gender / budget)
create index if not exists idx_fashion_skus_category on public.fashion_skus (category);
create index if not exists idx_fashion_skus_gender on public.fashion_skus (gender);
create index if not exists idx_fashion_skus_hijab on public.fashion_skus (hijab_friendly);
create index if not exists idx_fashion_skus_price on public.fashion_skus (price_rp);

-- 4. Indeks HNSW Cosine Similarity untuk Vector Search sub-10ms
create index if not exists idx_fashion_skus_embedding_hnsw
  on public.fashion_skus
  using hnsw (embedding vector_cosine_ops);

-- 5. Row Level Security (Public Read-Only untuk Retrieval, Service Role untuk Indexing)
alter table public.fashion_skus enable row level security;

drop policy if exists "Public can read fashion_skus" on public.fashion_skus;
create policy "Public can read fashion_skus"
  on public.fashion_skus
  for select
  using (true);

-- 6. RPC Function: Hybrid Hard Filter + Vector Cosine Retrieval per Slot
create or replace function public.match_fashion_skus(
  query_embedding vector(256),
  filter_category text default null,
  filter_gender text default null,
  require_hijab boolean default false,
  max_price_rp integer default null,
  match_count integer default 5
)
returns table (
  id text,
  name text,
  brand text,
  category text,
  sub_category text,
  gender text,
  hijab_friendly boolean,
  color_name text,
  color_hex text,
  color_family text,
  material text,
  price_rp integer,
  occasions text[],
  vibes text[],
  skin_tones text[],
  image_url text,
  shopee_url text,
  rating numeric,
  sold_count integer,
  source text,
  search_text text,
  similarity double precision
)
language sql
stable
as $$
  select
    s.id,
    s.name,
    s.brand,
    s.category,
    s.sub_category,
    s.gender,
    s.hijab_friendly,
    s.color_name,
    s.color_hex,
    s.color_family,
    s.material,
    s.price_rp,
    s.occasions,
    s.vibes,
    s.skin_tones,
    s.image_url,
    s.shopee_url,
    s.rating,
    s.sold_count,
    s.source,
    s.search_text,
    1 - (s.embedding <=> query_embedding) as similarity
  from public.fashion_skus s
  where
    s.embedding is not null
    and (filter_category is null or s.category = filter_category)
    and (
      filter_gender is null
      or s.gender = 'unisex'
      or s.gender = filter_gender
    )
    and (not require_hijab or s.hijab_friendly = true)
    and (max_price_rp is null or s.price_rp <= max_price_rp)
  order by s.embedding <=> query_embedding
  limit match_count;
$$;
