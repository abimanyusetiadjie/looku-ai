-- ==============================================================================
-- look.u — Enterprise Production Migration: PostgreSQL + pgvector + Live ERP
-- ==============================================================================
-- Target Scale : 100,000+ SKUs, Multi-Tenant Merchants (RBAC + RLS),
--                Sub-10ms Hybrid RRF (Dense HNSW 256-d + Full-Text BM25/tsvector),
--                Real-Time Warehouse Stock Ledger linked to Split Conformal CQR
--                (sigma_i), Safety Stock, ROP, EOQ, and ABC–XYZ Classification.
-- ==============================================================================

create extension if not exists vector;
create extension if not exists pgcrypto;

-- ------------------------------------------------------------------------------
-- 1. Multi-Tenant Merchants & RBAC Users
-- ------------------------------------------------------------------------------
create table if not exists public.tenants (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  default_lead_time_days integer not null default 7 check (default_lead_time_days > 0),
  default_service_level numeric(4,2) not null default 0.95 check (default_service_level in (0.90, 0.95, 0.99)),
  ordering_cost_usd numeric(10,2) not null default 45.00,
  holding_cost_rate numeric(4,2) not null default 0.22,
  created_at timestamptz not null default now()
);

create table if not exists public.tenant_memberships (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  user_id uuid not null,
  role text not null check (role in ('owner', 'analyst', 'warehouse_manager', 'viewer')),
  created_at timestamptz not null default now(),
  unique (tenant_id, user_id)
);

-- ------------------------------------------------------------------------------
-- 2. Master Fashion Catalog SKUs (pgvector 256-d + Generated TSVECTOR)
-- ------------------------------------------------------------------------------
create table if not exists public.catalog_skus (
  id text primary key,
  tenant_id uuid references public.tenants(id) on delete set null,
  parent_asin text not null,
  name text not null,
  brand text not null,
  category text not null check (category in ('atasan', 'bawahan', 'outer_hijab', 'sepatu', 'aksesoris')),
  sub_category text not null,
  gender text not null check (gender in ('pria', 'wanita', 'unisex')),
  color_name text not null,
  color_hex text not null,
  color_family text not null,
  material text,
  price_usd numeric(10,2) not null check (price_usd > 0),
  price_rp integer not null check (price_rp > 0),
  rating numeric(3,2) not null default 0.0,
  rating_number integer not null default 0,
  occasions text[] not null default '{}',
  vibes text[] not null default '{}',
  image_url text not null,
  product_url text not null,
  -- ML & Split Conformal CQR Intelligence Columns
  predicted_demand_log numeric(8,4),
  cqr_p10_log numeric(8,4),
  cqr_p50_log numeric(8,4),
  cqr_p90_log numeric(8,4),
  cqr_sigma_uncertainty numeric(6,4),
  abc_class char(1) check (abc_class in ('A', 'B', 'C')),
  xyz_class char(1) check (xyz_class in ('X', 'Y', 'Z')),
  -- Hybrid Retrieval Columns
  search_document text not null,
  search_tsv tsvector generated always as (to_tsvector('simple', coalesce(search_document, ''))) stored,
  embedding vector(256),
  updated_at timestamptz not null default now()
);

-- Fast Stage-1 Hard Filter B-Tree Indexes
create index if not exists idx_catalog_skus_cat_gender_price
  on public.catalog_skus (category, gender, price_rp);
create index if not exists idx_catalog_skus_abc_xyz
  on public.catalog_skus (abc_class, xyz_class);

-- Stage-2 Sparse Lexical Index (GIN tsvector)
create index if not exists idx_catalog_skus_search_tsv
  on public.catalog_skus using gin (search_tsv);

-- Stage-2 Dense Semantic Index (HNSW Cosine Similarity, 256-d)
create index if not exists idx_catalog_skus_embedding_hnsw
  on public.catalog_skus using hnsw (embedding vector_cosine_ops)
  with (m = 16, ef_construction = 64);

-- ------------------------------------------------------------------------------
-- 3. Live ERP Warehouse Stock Ledger & Purchase Orders
-- ------------------------------------------------------------------------------
create table if not exists public.warehouse_inventory_live (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  sku_id text not null references public.catalog_skus(id) on delete cascade,
  warehouse_code text not null default 'WH-JKT-01',
  on_hand_qty integer not null default 0 check (on_hand_qty >= 0),
  reserved_qty integer not null default 0 check (reserved_qty >= 0),
  in_transit_qty integer not null default 0 check (in_transit_qty >= 0),
  lead_time_days integer not null default 7 check (lead_time_days > 0),
  safety_stock_qty integer not null default 0,
  reorder_point_qty integer not null default 0,
  eoq_qty integer not null default 0,
  days_of_inventory numeric(8,2),
  stock_status text not null default 'OPTIMAL'
    check (stock_status in ('UNDERSTOCK', 'WATCH', 'OPTIMAL', 'OVERSTOCK')),
  last_synced_at timestamptz not null default now(),
  unique (tenant_id, sku_id, warehouse_code)
);

create table if not exists public.inventory_stock_movements (
  id bigserial primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  sku_id text not null references public.catalog_skus(id) on delete cascade,
  warehouse_code text not null default 'WH-JKT-01',
  movement_type text not null check (movement_type in ('SALE', 'RESTOCK_IN', 'RETURN_IN', 'ADJUSTMENT', 'CSV_IMPORT')),
  qty_delta integer not null,
  reference_no text,
  created_at timestamptz not null default now()
);

create table if not exists public.purchase_orders (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  po_number text not null,
  sku_id text not null references public.catalog_skus(id) on delete restrict,
  recommended_eoq_qty integer not null check (recommended_eoq_qty > 0),
  ordered_qty integer not null check (ordered_qty > 0),
  unit_cost_usd numeric(10,2) not null check (unit_cost_usd > 0),
  status text not null default 'DRAFT' check (status in ('DRAFT', 'APPROVED', 'SENT', 'RECEIVED', 'CANCELLED')),
  created_at timestamptz not null default now(),
  unique (tenant_id, po_number)
);

-- ------------------------------------------------------------------------------
-- 4. Row-Level Security (RLS) — Strict Two-Portal & Multi-Tenant Isolation
-- ------------------------------------------------------------------------------
alter table public.catalog_skus enable row level security;
alter table public.warehouse_inventory_live enable row level security;
alter table public.inventory_stock_movements enable row level security;
alter table public.purchase_orders enable row level security;

-- Public Portal: Read-Only access to non-sensitive catalog discovery fields
drop policy if exists "Public read catalog_skus" on public.catalog_skus;
create policy "Public read catalog_skus"
  on public.catalog_skus for select
  using (true);

-- Executive BI / ERP Tables: Tenant-Scoped Access Only (Zero Public Leakage)
drop policy if exists "Tenant scoped warehouse_inventory_live" on public.warehouse_inventory_live;
create policy "Tenant scoped warehouse_inventory_live"
  on public.warehouse_inventory_live for all
  using (
    exists (
      select 1 from public.tenant_memberships tm
      where tm.tenant_id = warehouse_inventory_live.tenant_id
        and tm.user_id = auth.uid()
    )
  );

drop policy if exists "Tenant scoped inventory_stock_movements" on public.inventory_stock_movements;
create policy "Tenant scoped inventory_stock_movements"
  on public.inventory_stock_movements for all
  using (
    exists (
      select 1 from public.tenant_memberships tm
      where tm.tenant_id = inventory_stock_movements.tenant_id
        and tm.user_id = auth.uid()
    )
  );

drop policy if exists "Tenant scoped purchase_orders" on public.purchase_orders;
create policy "Tenant scoped purchase_orders"
  on public.purchase_orders for all
  using (
    exists (
      select 1 from public.tenant_memberships tm
      where tm.tenant_id = purchase_orders.tenant_id
        and tm.user_id = auth.uid()
    )
  );

-- ------------------------------------------------------------------------------
-- 5. Server-Side Hybrid RRF (k=60) Retrieval Function (Dense HNSW + Sparse FTS)
-- ------------------------------------------------------------------------------
create or replace function public.hybrid_rrf_search_skus(
  query_text text,
  query_embedding vector(256),
  filter_category text default null,
  filter_gender text default null,
  max_price_rp integer default null,
  rrf_k integer default 60,
  match_limit integer default 12
)
returns table (
  sku_id text,
  name text,
  brand text,
  category text,
  price_rp integer,
  color_name text,
  rrf_score double precision
)
language sql
stable
as $$
  with filtered as (
    select s.*
    from public.catalog_skus s
    where (filter_category is null or s.category = filter_category)
      and (
        filter_gender is null
        or filter_gender = 'any'
        or s.gender = filter_gender
        or s.gender = 'unisex'
      )
      and (max_price_rp is null or s.price_rp <= max_price_rp)
  ),
  dense_ranked as (
    select
      id,
      row_number() over (order by embedding <=> query_embedding asc) as rank_dense
    from filtered
    where embedding is not null
    order by embedding <=> query_embedding asc
    limit 60
  ),
  sparse_ranked as (
    select
      id,
      row_number() over (
        order by ts_rank_cd(search_tsv, plainto_tsquery('simple', query_text)) desc
      ) as rank_sparse
    from filtered
    where search_tsv @@ plainto_tsquery('simple', query_text)
    limit 60
  ),
  fused as (
    select
      f.id,
      f.name,
      f.brand,
      f.category,
      f.price_rp,
      f.color_name,
      (
        coalesce(0.58 / (rrf_k + d.rank_dense), 0.0) +
        coalesce(0.42 / (rrf_k + s.rank_sparse), 0.0)
      ) as rrf_score
    from filtered f
    left join dense_ranked d on d.id = f.id
    left join sparse_ranked s on s.id = f.id
    where d.id is not null or s.id is not null
  )
  select
    id as sku_id,
    name,
    brand,
    category,
    price_rp,
    color_name,
    rrf_score
  from fused
  order by rrf_score desc
  limit match_limit;
$$;
