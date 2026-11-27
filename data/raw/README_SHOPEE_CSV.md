# Drop-in Folder Dataset Shopee CSV (`data/raw/`)

Taruh file `.csv` produk fashion Shopee Indonesia (misal dari **Shopee Affiliate Product Feed** atau dataset publik **Kaggle Shopee Indonesia**) di folder ini, lalu jalankan 2 perintah:

```bash
npm run catalog:ingest
npm run rag:index
```

## Kolom CSV yang Otomatis Dikenali
Pipeline `scripts/ingest-catalog.mjs` otomatis membaca berbagai alias kolom umum:
- **Nama Produk**: `name`, `title`, `product_name`, `nama_produk`, `item_name` *(spam seperti COD/VIRAL/TERMURAH/emoji otomatis dibersihkan)*
- **Brand / Toko**: `brand`, `shop_name`, `toko`, `merchant`
- **Kategori**: `category`, `kategori`, `sub_category` *(otomatis dipetakan ke `atasan`, `bawahan`, `outer_hijab`, `sepatu`, `aksesoris`)*
- **Harga (Rp)**: `price`, `harga`, `price_min`, `price_rp`
- **Bahan & Warna**: `material`/`bahan`, `color`/`warna` *(jika kosong otomatis dideteksi dari judul)*
- **URL Foto & Produk**: `image_url`/`image`, `product_url`/`shopee_url`/`url`
- **Rating & Terjual**: `rating`, `sold`/`terjual`/`historical_sold`
