# Mie Elon Musk - Restaurant Omnichannel System

Sistem manajemen restoran terpadu omnichannel berbasis web untuk **Mie Elon Musk Restaurant (Cikarang)**.
Dibangun menggunakan **Next.js 14 App Router** (frontend) dan **Laravel 11 / PHP 8.4** (backend REST API) dengan database **MySQL / MariaDB** (`mie_elon_musk`). Mencakup kanal pemesanan mandiri pelanggan (**QR Dine-In** & **Takeaway** dengan tata letak responsif desktop/mobile), **Kitchen Display System (KDS)** multi-stasiun, **Kasir POS (Point of Sale)** bertema gelap, panel administrasi analitik & CRUD + arsip terpadu, serta otentikasi **Google OAuth** dengan siklus persetujuan staf dan alur logout aman.

---

## Pratinjau Antarmuka Sistem

### 1. Pemesanan Pelanggan — Tampilan Laptop / Desktop (`1200px`)
Tata letak desktop mengadopsi grid kontainer `1200px` dengan status pesanan aktif ber-tracker 3 tahap (*Diterima → Dimasak → Siap*) & kartu mode pemesanan yang sejajar `2fr / 1fr` bersama Hero Carousel utama, dua kartu promo samping (*Full Stack* & *Starlink Blue*), kategori menu tanpa border stroke, serta grid menu 6 kolom.

![Tampilan Pemesanan Pelanggan Desktop - Mie Elon Musk](docs/screenshots/ordering-desktop.jpg)

### 2. Pemesanan Pelanggan — Tampilan Mobile / Smartphone
Pada layar ponsel (`< 1024px`), tampilan tetap ringkas dengan kapsul mode pemesanan (*Takeaway • Pickup Counter* / *Dine-In • Meja*), carousel promo tunggal, strip kategori bulat, serta kartu menu 3 kolom yang nyaman dioperasikan satu tangan.

<p align="center">
  <img src="docs/screenshots/ordering-mobile.png" alt="Tampilan Pemesanan Pelanggan Mobile - Mie Elon Musk" width="340" />
</p>

### 3. Kasir Point of Sale (`/pos`)
Antarmuka kasir bertema gelap modern (*POSFood Theme*) dengan pemilihan kategori menu, pengaturan mode `Dine-In` / `Takeaway` & nomor meja tamu (`Meja 07`), kalkulasi subtotal + Pajak Resto 10%, opsi pembayaran `Tunai (Cash)` maupun `QRIS Outlet`, serta pencetakan struk (`Print bills`).

![Tampilan Kasir Point of Sale POS - Mie Elon Musk](docs/screenshots/pos-cashier-desktop.png)

### 4. Kitchen Display System (`/kitchen`)
Layar pantau dapur real-time untuk **Mie Elon Musk Cikarang** dengan ringkasan tiket aktif & terlambat, filter stasiun masak (*Semua Menu*, *Dapur Mie & Dimsum*, *Bar Minuman*), timer tunggu per tiket (`C-0005`, `C-0004`), checklist item pesanan, suara bel notifikasi, serta aksi `Selesai Masak`.

![Tampilan Kitchen Display System KDS - Mie Elon Musk](docs/screenshots/kds-kitchen-desktop.png)

---

## Berkas Dokumentasi & Diagram Resmi

- **Master Flowchart (Markdown & Mermaid):** [`docs/FLOWCHART.md`](docs/FLOWCHART.md)
- **Master Flowchart (High-Res PNG 300 DPI):** [`docs/flowchart/Flowchart_Sistem_Mie_Elon_Musk.png`](docs/flowchart/Flowchart_Sistem_Mie_Elon_Musk.png)
- **Master Flowchart (Cetak PDF):** [`docs/flowchart/Flowchart_Sistem_Mie_Elon_Musk.pdf`](docs/flowchart/Flowchart_Sistem_Mie_Elon_Musk.pdf)
- **Diagram Arsitektur Interaktif:** [`docs/architecture-diagram.html`](docs/architecture-diagram.html)
- **Panduan CRUD & Sistem Arsip Admin:** [`docs/ADMIN_CRUD.md`](docs/ADMIN_CRUD.md)
- **Setup Database Lokal & Layanan:** [`docs/XAMPP_SETUP.md`](docs/XAMPP_SETUP.md)
- **Audit Alur Sistem & State Machine:** [`docs/SYSTEM_FLOW.md`](docs/SYSTEM_FLOW.md)
- **Product Requirement Document (PRD):** [`docs/PRD.md`](docs/PRD.md)
- **Entity Relationship Diagram (ERD):** [`docs/ERD.md`](docs/ERD.md)

---

## Daftar Isi

- [Pratinjau Antarmuka Sistem](#pratinjau-antarmuka-sistem)
- [Arsitektur Sistem](#arsitektur-sistem)
- [Tech Stack](#tech-stack)
- [Halaman dan Fitur Utama](#halaman-dan-fitur-utama)
- [Alur Bisnis & Transaksi](#alur-bisnis--transaksi)
- [Autentikasi Staf & Alur Logout Aman](#autentikasi-staf--alur-logout-aman)
- [API Endpoints](#api-endpoints)
- [Struktur Direktori](#struktur-direktori)
- [Instalasi dan Menjalankan Lokal](#instalasi-dan-menjalankan-lokal)
- [Environment Variables](#environment-variables)
- [Scripts Tersedia](#scripts-tersedia)
- [Lisensi](#lisensi)

---

## Arsitektur Sistem

```
Pelanggan (Smartphone / Desktop / Kios)   Staf Kasir / Dapur / Admin
                 |                                    |
                 v                                    v
     Scan QR Dine-In / Takeaway              NextAuth.js (Google OAuth)
                 |                                    |
                 +-----------------+------------------+
                                   |
                                   v
                    Next.js 14 Frontend (Port 3000)
                    - App Router & Tailwind CSS
                    - Ordering 1200px Desktop & Mobile UI
                    - POSFood Cashier & Admin Workspace
                                   |
                                   v
                     Next.js API Proxy (/api/*)
                     - HMAC Signed Identity Proxy
                                   |
                                   v
                   Laravel 11 Backend API (Port 8000)
                    - PHP 8.4 RESTful Services
                    - Request Validation & State Guards
                                   |
                                   v
                  MySQL / MariaDB (mie_elon_musk)
                    - Laragon MySQL (Port 3307) / XAMPP (Port 3306)
                    - Soft Delete Archive & Menu Sync
```

Frontend Next.js melayani antarmuka pelanggan maupun operasional staf dan meneruskan seluruh mutasi data terproteksi ke backend Laravel melalui internal proxy (`src/lib/backend-proxy.js`). Backend Laravel mengelola database `mie_elon_musk` untuk menjamin integritas katalog menu lintas kanal, transaksi pesanan, inventori bahan baku, status meja, arsip data, serta persetujuan akun staf.

---

## Tech Stack

| Layer | Teknologi & Versi | Peran & Detail |
|---|---|---|
| **Frontend** | Next.js 14 (`14.2.x`), React 18, Tailwind CSS | App Router, SSR/CSR, Responsive Ordering UI, POSFood & Admin UI |
| **Backend API** | Laravel 11, PHP 8.4 | RESTful API, Eloquent lifecycle sync, Service Layer, Middleware auth |
| **Database** | MySQL 8 / MariaDB (`mie_elon_musk`) | Database lokal Laragon (`127.0.0.1:3307`) / XAMPP (`127.0.0.1:3306`) |
| **Autentikasi** | NextAuth.js (`4.24.x`, Google OAuth 2.0) | Multi-role (`ADMIN`, `CASHIER`, `KITCHEN`), approval workflow |
| **Pengujian** | Playwright, ESLint (`next lint`), Artisan Test | Uji halaman E2E, uji sticky navbar & responsif viewport |

---

## Halaman dan Fitur Utama

### 1. Halaman Publik & Pelanggan
- `/` - **Landing Page Restoran:** Hero section Mie Elon Musk, menu unggulan, keunggulan restoran, testimoni, FAQ interaktif, dan footer resmi.
- `/dine-in` - **Pemesanan QR Meja:** Scan QR meja (`/dine-in?meja=01..16`), bar status pesanan aktif + mode pemesanan terintegrasi, hero banner 2:1 di desktop, pemilihan level pedas & catatan, serta pelacakan status dapur real-time.
- `/takeaway` - **Pemesanan Bawa Pulang:** Alur pesanan bungkus ke Pickup Counter dengan tampilan responsif laptop `1200px` dan tampilan HP yang ringkas.
- `/kios` - **Kios Mandiri:** Mode pemesanan mandiri layar sentuh untuk lobby restoran.
- `/cart` & `/checkout` - **Keranjang & Pembayaran:** Tinjau item terpilih, metode Tunai maupun QRIS, dan konfirmasi pesanan.
- `/alur` - **Dokumentasi Alur Sistem:** Panduan visual alur operasional di dalam aplikasi.

### 2. Halaman Operasional Staf (Terproteksi)
- `/login` - **Portal Masuk Staf:** Otentikasi Google OAuth dengan deteksi status persetujuan akun staf dan notifikasi logout aman.
- `/pos` - **Point of Sale (Kasir):**
  - Antarmuka gelap modern (*POSFood Theme*) dengan filter kategori menu.
  - Mode `Dine-In` dan `Takeaway` dengan sinkronisasi status meja real-time.
  - Kalkulasi subtotal + Pajak Resto 10%, pilihan metode `Tunai (Cash)` & `QRIS Outlet`, serta `Print bills`.
  - Fitur logout aman dari bilah navigasi samping.
- `/kitchen` - **Kitchen Display System (KDS):**
  - Filter stasiun masak (*Semua Menu*, *Dapur Mie & Dimsum*, *Bar Minuman*).
  - Counter antrean & keterlambatan, timer memasak per tiket, serta checklist item per pesanan.
  - Suara bel notifikasi pesanan masuk dan tombol rilis `Selesai Masak`.
- `/admin` - **Panel Administrasi:**
  - Ringkasan analitik penjualan, transaksi aktif, dan okupansi meja.
  - CRUD penuh katalog menu lintas kanal, manajemen stok bahan, pengelolaan meja, sistem **Arsip & Restore/Purge**, serta persetujuan **Akun Staf**.
- `/tables` - **Manajemen Meja & QR Generator:** Denah meja interaktif beserta pembuatan tautan/QR ke `/dine-in?meja=NN`.

---

## Alur Bisnis & Transaksi

### Siklus Status Pesanan (Order State Lifecycle)
```
[DRAFT] -> Pelanggan / Kasir memilih menu
   ↓
[PENDING / PAID] -> Order tersimpan di database (Antrean Masuk)
   ↓
[COOKING] -> Tiket diproses KDS Dapur (per stasiun masak)
   ↓
[READY] -> Semua item pesanan selesai dimasak dan siap disajikan / diambil
   ↓
[COMPLETED] -> Pesanan selesai diserahkan kepada pelanggan
```

---

## Autentikasi Staf & Alur Logout Aman

Sistem menerapkan kontrol akses berbasis Google OAuth 2.0 dan persetujuan admin:

1. **Pendaftaran & Persetujuan Staf:**
   - Calon staf masuk lewat Google OAuth di `/login`.
   - Akun baru tercatat dengan status `PENDING` dan diarahkan ke layar tunggu persetujuan.
   - Admin membuka `/admin` untuk menyetujui akun serta menetapkan peran (`ADMIN`, `CASHIER`, atau `KITCHEN`).
2. **Alur Logout Aman (*Safe Logout*):**
   - Staf dapat keluar melalui kontrol **Logout** pada bilah navigasi.
   - NextAuth menghapus sesi dan mengarahkan ke `/login?logged_out=1` dengan `prompt: 'select_account'` agar staf berikutnya dapat masuk tanpa konflik sesi Google.

---

## API Endpoints

### Internal Proxy Routes (Next.js - Port 3000)

| Method | Endpoint | Deskripsi |
|---|---|---|
| `GET`, `POST`, `PATCH`, `DELETE` | `/api/menu` | Katalog & manajemen menu restoran lintas kanal |
| `GET`, `POST`, `PATCH` | `/api/orders` | Pembuatan pesanan baru & pembaruan status siklus pesanan |
| `GET`, `POST`, `PATCH`, `DELETE` | `/api/tables` | Monitor, CRUD, dan pembaruan status meja restoran |
| `GET`, `PATCH` | `/api/stock` | Cek ketersediaan dan mutasi stok bahan |
| `GET`, `POST`, `PATCH`, `DELETE` | `/api/accounts` | Daftar, persetujuan peran, dan penghapusan akun staf |
| `GET`, `POST` | `/api/archive` | Daftar arsip soft-delete, restore, dan purge permanen |
| `POST` | `/api/upload` | Unggah aset gambar menu |
| `*` | `/api/auth/[...]` | Handler NextAuth.js Google OAuth & Session Management |

### Backend REST API (Laravel 11 - Port 8000)

Dikelompokkan di [`backend/routes/api.php`](backend/routes/api.php) dengan middleware `RequireLocalDevelopment`, `SignedIdentity`, dan `StaffIdentity` sesuai hak akses peran:

| Method | Endpoint | Controller | Akses |
|---|---|---|---|
| `POST`, `GET` | `/api/auth/google`, `/api/auth/me` | `StaffAuthController` | Signed Proxy Identity |
| `GET`, `PATCH`, `DELETE` | `/api/accounts` | `StaffAuthController` | Admin |
| `GET`, `POST` | `/api/archive`, `/api/archive/restore`, `/api/archive/purge` | `ArchiveController` | Admin |
| `GET`, `POST`, `PATCH`, `DELETE` | `/api/menu` | `MenuController` | Publik (`GET`) / Admin (Mutasi) |
| `GET`, `POST`, `PATCH` | `/api/orders` | `OrderController` | Publik (`POST`) / Admin, Kasir, Dapur (`GET`, `PATCH`) |
| `GET`, `PATCH` | `/api/stock` | `StockController` | Publik (`GET`) / Admin, Dapur (`PATCH`) |
| `GET`, `POST`, `PATCH`, `DELETE` | `/api/tables` | `TableController` | Publik (`GET`) / Admin, Kasir (`PATCH`) / Admin (`POST`, `DELETE`) |

---

## Struktur Direktori

```
.
├── backend/                          # Laravel 11 REST API (Port 8000)
│   ├── app/
│   │   ├── Http/Controllers/         # Menu, Order, Table, Stock, StaffAuth, Archive
│   │   ├── Http/Middleware/          # RequireLocalDevelopment, SignedIdentity, StaffIdentity
│   │   ├── Models/                   # Eloquent models & sinkronisasi kanal menu
│   │   └── Services/                 # Business logic & kalkulasi pesanan
│   ├── database/
│   │   └── migrations/               # Skema tabel & audit fields database
│   └── routes/api.php                # Definisi seluruh endpoint backend
│
├── docs/                             # Dokumentasi arsitektur, SOP & screenshot UI
│   ├── flowchart/                    # Master Flowchart resmi (PNG 300 DPI & PDF)
│   ├── screenshots/                  # Pratinjau UI Desktop, Mobile, POS & Kitchen (KDS)
│   ├── system/                       # SRS, SAD, API Spec, ERD & Runbook
│   ├── ADMIN_CRUD.md                 # Dokumentasi CRUD Admin & Archive
│   ├── ERD.md                        # Entity Relationship Diagram
│   ├── FLOWCHART.md                  # Dokumentasi alur Mermaid & ISO 5807
│   ├── PRD.md                        # Product Requirement Document
│   ├── SYSTEM_FLOW.md                # Audit alur sistem komprehensif
│   └── XAMPP_SETUP.md                # Panduan setup database lokal
│
├── public/                           # Aset publik, logo restoran, ikon & gambar menu
├── scripts/                          # Skrip backend helper, DB start & Playwright E2E
│
├── src/
│   ├── app/                          # Next.js 14 App Router
│   │   ├── login/                    # Layar login staf Google OAuth & Safe Logout
│   │   ├── admin/                    # Panel admin (Analitik, CRUD Menu, Arsip, Akun Staf)
│   │   ├── alur/                     # Visualisasi alur operasional sistem
│   │   ├── cart/ & checkout/         # Keranjang belanja & pembayaran
│   │   ├── dine-in/                  # Pemesanan QR Meja pelanggan
│   │   ├── kios/                     # Kios pemesanan mandiri
│   │   ├── kitchen/                  # Kitchen Display System (KDS multi-stasiun)
│   │   ├── pos/                      # Kasir POSFood (Kategori, Meja, Tunai, QRIS)
│   │   ├── tables/                   # Denah meja & QR Code generator
│   │   ├── takeaway/                 # Pemesanan bawa pulang
│   │   ├── layout.jsx                # Root layout Next.js
│   │   └── page.jsx                  # Landing page utama Mie Elon Musk
│   ├── components/                   # Komponen UI modular (Hero, ModeBar, OfferBanner, KDS, dll.)
│   └── lib/                          # Helper autentikasi, backend proxy & utilitas
│
├── .env.example                      # Template environment variable frontend
└── package.json                      # Dependensi proyek & scripts npm
```

---

## Instalasi dan Menjalankan Lokal

### Prasyarat
- **Node.js:** v20.x atau v22.x
- **PHP:** v8.4.x (`pdo_mysql`, `curl`, `mbstring`, `openssl`, `fileinfo`, `dom`, `xml`)
- **Database:** MySQL 8 / MariaDB (Laragon lokal port `3307` atau XAMPP port `3306`)

### 1. Menyalakan Database Lokal & Migrasi
```bash
# Menyalakan instance MySQL lokal (Laragon helper pada port 3307)
npm run db:start

# Menjalankan migrasi dan seed data awal ke database mie_elon_musk
npm run db:migrate
```
*(Alternatif manual dengan XAMPP: aktifkan modul MySQL di XAMPP Control Panel pada port `3306`, buat database `mie_elon_musk`, sesuaikan `backend/.env`, lalu jalankan `php artisan migrate --seed` di folder `backend/`.)*

### 2. Menjalankan Backend Laravel (Port 8000)
```bash
# Dari root proyek (otomatis memuat ekstensi PHP lokal & menjalankan serve di 127.0.0.1:8000)
npm run dev:api
```

### 3. Menjalankan Frontend Next.js (Port 3000)
```bash
# Dari root proyek pada terminal terpisah
npm install
npm run dev
```
Aplikasi dapat diakses melalui browser di `http://localhost:3000`.

---

## Environment Variables

Salin berkas template lingkungan frontend:
```bash
cp .env.example .env.local
```

### Konfigurasi Frontend (`.env.local`)
```env
LARAVEL_API_URL=http://127.0.0.1:8000/api
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=[REDACTED]
GOOGLE_CLIENT_ID=[REDACTED]
GOOGLE_CLIENT_SECRET=[REDACTED]
STAFF_PROXY_SECRET=[REDACTED]
NEXT_PUBLIC_APP_NAME="Mie Elon Musk Cikarang"
NEXT_PUBLIC_STORE_LOCATION="Cikarang, Jawa Barat"
```

### Konfigurasi Backend (`backend/.env`)
```env
APP_NAME="Mie Elon Musk API"
APP_ENV=local
APP_KEY=[REDACTED]
APP_URL=http://127.0.0.1:8000

DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3307
DB_DATABASE=mie_elon_musk
DB_USERNAME=restaurant
DB_PASSWORD=[REDACTED]
```

---

## Scripts Tersedia

| Perintah | Deskripsi |
|---|---|
| `npm run dev` | Menjalankan server development Next.js (Port 3000) |
| `npm run dev:api` | Menjalankan backend REST API Laravel (Port 8000) |
| `npm run db:start` | Menyalakan server MySQL lokal proyek |
| `npm run db:migrate` | Menjalankan migrasi schema & seed database backend |
| `npm run build` | Melakukan kompilasi build produksi Next.js |
| `npm run start` | Menjalankan build produksi Next.js |
| `npm run lint` | Menjalankan pemeriksaan ESLint |
| `npm run test` | Menjalankan suite test Laravel Artisan |
| `npm run test:pages` | Memverifikasi seluruh endpoint rute halaman Next.js |
| `npm run test:sticky` | Uji Playwright navbar sticky & viewport (`320px–1920px`) |
| `npm run docs:verify` | Validasi kelengkapan dokumen sistem di folder `docs/` |

---

## Lisensi

Dikembangkan oleh **Tubagus Iqbal Husaeni** (NIM: `312510036`, Kelas: `I253C`) untuk keperluan akademik program studi Teknik Informatika, Universitas Pelita Bangsa. Hak cipta dilindungi undang-undang.
