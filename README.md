<div align="center">

# Mie Elon Musk - Restaurant System

Sistem manajemen restoran terpadu berbasis web untuk **Mie Elon Musk Restaurant (Cikarang)** yang mencakup pemesanan mandiri pelanggan (**QR Dine-In** & **Takeaway**), **Kasir Point of Sale (POS)**, **Kitchen Display System (KDS)** multi-stasiun, serta **Panel Administrasi** terpusat.

**Next.js 14 (App Router)** · **Laravel 11 (PHP 8.4)** · **MySQL / MariaDB** · **NextAuth Google OAuth**

</div>

---

## Daftar Isi

- [Pratinjau Antarmuka Sistem](#pratinjau-antarmuka-sistem)
- [Dokumentasi & Diagram Resmi](#dokumentasi--diagram-resmi)
- [Arsitektur Sistem](#arsitektur-sistem)
- [Tech Stack](#tech-stack)
- [Halaman & Fitur Utama](#halaman--fitur-utama)
- [Alur Status Pesanan & Autentikasi Staf](#alur-status-pesanan--autentikasi-staf)
- [API Endpoints](#api-endpoints)
- [Struktur Direktori](#struktur-direktori)
- [Instalasi & Menjalankan Lokal](#instalasi--menjalankan-lokal)
- [Environment Variables](#environment-variables)
- [Scripts Tersedia](#scripts-tersedia)
- [Lisensi & Tim Pengembang](#lisensi--tim-pengembang)

---

## Pratinjau Antarmuka Sistem

### Tampilan Mobile — Landing Page (`/`) & Pemesanan Pelanggan

| Landing Page Restoran (`/`) | Pemesanan Pelanggan Mobile (`/takeaway` & `/dine-in`) |
| :---: | :---: |
| <img src="docs/screenshots/landing-mobile.png" alt="Landing Page Mobile Mie Elon Musk" width="240" /> | <img src="docs/screenshots/ordering-mobile.png" alt="Pemesanan Pelanggan Mobile Mie Elon Musk" width="240" /> |
| Halaman utama (*Landing Page*) bergaya visual khas Mie Elon Musk dengan hero produk unggulan, lencana *100% Resmi Halal MUI*, marquee berjalan, dan highlight menu populer. | Tampilan pemesanan seluler (`< 1024px`) yang ringkas dengan kapsul mode pemesanan, hero carousel tunggal, strip kategori bulat, serta kartu menu 3 kolom. |

### Pemesanan Pelanggan — Tampilan Laptop / Desktop (`1200px`)

<p align="center">
  <img src="docs/screenshots/ordering-desktop.jpg" alt="Tampilan Pemesanan Pelanggan Desktop 1200px" width="800" />
</p>

Tata letak desktop bergrid `1200px` (`2fr / 1fr`) dengan kartu pelacakan pesanan aktif 3 tahap (*Diterima → Dimasak → Siap*) & kartu mode layanan di baris atas, Hero Carousel 2:1 + kartu samping (*Full Stack* & *Starlink Blue*), kategori menu tanpa border stroke, serta grid produk 6 kolom.

### Operasional Restoran — Kasir POS & Layar Dapur KDS

| Kasir Point of Sale (`/pos`) | Kitchen Display System (`/kitchen`) |
| :---: | :---: |
| <img src="docs/screenshots/pos-cashier-desktop.png" alt="Tampilan Kasir POS" width="430" /> | <img src="docs/screenshots/kds-kitchen-desktop.png" alt="Tampilan Layar Kitchen KDS" width="430" /> |
| Antarmuka kasir bertema gelap (*POSFood Theme*) dengan filter kategori, mode `Dine-In` / `Takeaway`, pilihan meja (`Meja 07`), kalkulasi Subtotal + Pajak Resto 10%, pembayaran `Tunai (Cash)` / `QRIS Outlet`, dan fitur `Print bills`. | Layar pantau dapur multi-stasiun (*Semua Menu*, *Dapur Mie & Dimsum*, *Bar Minuman*) dengan ringkasan antrean & tiket terlambat, timer SLA per tiket (`C-0005`, `C-0004`), checklist item masak, bel notifikasi suara, serta tombol `Selesai Masak`. |

### Autentikasi Staf & Panel Administrasi (`/login` & `/admin`)

| Portal Login Staf (`/login`) | Panel Admin — Kelola Menu (`/admin`) |
| :---: | :---: |
| <img src="docs/screenshots/staff-login.png" alt="Portal Login Staf Google OAuth" width="430" /> | <img src="docs/screenshots/admin-menu.png" alt="Panel Admin Kelola Menu" width="430" /> |
| Gerbang masuk staf untuk akses **POS**, **Kitchen**, dan **Admin** menggunakan akun Google, lengkap dengan alur tunggu persetujuan admin sebelum mengakses sistem. | Panel administrasi terpusat untuk kelola katalog menu lintas kanal, stok bahan, meja, pesanan, laporan, arsip soft-delete, dan persetujuan akun staf. |

---

## Dokumentasi & Diagram Resmi

| Dokumen | Tautan | Keterangan |
|---|---|---|
| **Master Flowchart (Markdown & Mermaid)** | [`docs/FLOWCHART.md`](docs/FLOWCHART.md) | Dokumentasi alur end-to-end berbasis Mermaid & ISO 5807 |
| **Master Flowchart (PNG 300 DPI)** | [`docs/flowchart/Flowchart_Sistem_Mie_Elon_Musk.png`](docs/flowchart/Flowchart_Sistem_Mie_Elon_Musk.png) | Diagram resolusi tinggi untuk presentasi dan laporan |
| **Master Flowchart (PDF Cetak)** | [`docs/flowchart/Flowchart_Sistem_Mie_Elon_Musk.pdf`](docs/flowchart/Flowchart_Sistem_Mie_Elon_Musk.pdf) | Dokumen flowchart siap cetak |
| **Diagram Arsitektur Interaktif** | [`docs/architecture-diagram.html`](docs/architecture-diagram.html) | Visualisasi arsitektur layanan frontend, proxy & backend |
| **Panduan CRUD & Sistem Arsip Admin** | [`docs/ADMIN_CRUD.md`](docs/ADMIN_CRUD.md) | Spesifikasi manajemen menu lintas kanal, soft delete & restore |
| **Setup Database Lokal & Layanan** | [`docs/XAMPP_SETUP.md`](docs/XAMPP_SETUP.md) | Panduan konfigurasi database lokal dan port layanan |
| **Audit Alur Sistem & State Machine** | [`docs/SYSTEM_FLOW.md`](docs/SYSTEM_FLOW.md) | Rincian siklus state pesanan, meja, stok & otorisasi |
| **Product Requirement Document (PRD)** | [`docs/PRD.md`](docs/PRD.md) | Spesifikasi kebutuhan fungsional & non-fungsional sistem |
| **Entity Relationship Diagram (ERD)** | [`docs/ERD.md`](docs/ERD.md) | Struktur tabel relasional database `mie_elon_musk` |

---

## Arsitektur Sistem

```text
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
                     - Signed Identity & Session Guard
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

Frontend Next.js melayani antarmuka publik dan operasional staf, lalu meneruskan seluruh permintaan API ke backend Laravel melalui internal proxy (`src/lib/backend-proxy.js`). Backend Laravel menjaga integritas data katalog menu lintas kanal, transaksi pesanan, inventori bahan baku, status meja, arsip data, serta persetujuan akun staf di database `mie_elon_musk`.

---

## Tech Stack

| Layer | Teknologi | Peran & Detail |
|---|---|---|
| **Frontend** | Next.js `14.2.x`, React `18.3`, Tailwind CSS | App Router, SSR/CSR, Responsive Ordering UI, POS & Admin UI |
| **Backend API** | Laravel 11, PHP 8.4 | RESTful API, Eloquent lifecycle sync, Service Layer, Middleware Auth |
| **Database** | MySQL 8 / MariaDB (`mie_elon_musk`) | Database lokal Laragon (`127.0.0.1:3307`) / XAMPP (`127.0.0.1:3306`) |
| **Autentikasi** | NextAuth.js `4.24.x` (Google OAuth 2.0) | Kontrol peran (`ADMIN`, `CASHIER`, `KITCHEN`) & persetujuan staf |
| **Pengujian** | Playwright, ESLint (`next lint`), Artisan Test | Uji halaman E2E, uji sticky navbar & responsif viewport |

---

## Halaman & Fitur Utama

### 1. Kanal Publik & Pelanggan

| Rute | Modul | Ringkasan Fitur |
|---|---|---|
| `/` | Landing Page | Hero section restoran, menu unggulan, testimoni, FAQ interaktif, dan footer |
| `/dine-in` | QR Meja (`/dine-in?meja=01..16`) | Pemesanan langsung dari meja, tracker status pesanan real-time, pilihan level pedas & catatan |
| `/takeaway` | Bawa Pulang | Pemesanan ke Pickup Counter dengan tampilan responsif laptop `1200px` dan mobile ringkas |
| `/kios` | Kios Mandiri | Pemesanan layar sentuh mandiri untuk lobby restoran |
| `/cart` & `/checkout` | Keranjang & Bayar | Tinjau item terpilih, metode `Tunai` atau `QRIS`, dan konfirmasi pembayaran |
| `/alur` | Alur Operasional | Penjelasan visual alur penggunaan sistem |

### 2. Kanal Operasional Staf (Terproteksi)

| Rute | Modul | Ringkasan Fitur |
|---|---|---|
| `/login` | Portal Staf | Masuk via Google OAuth, status persetujuan akun `PENDING/APPROVED`, serta logout aman |
| `/pos` | Kasir (*POSFood Theme*) | Order `Dine-In`/`Takeaway`, pilih meja, pajak 10%, pembayaran Tunai/QRIS, cetak struk |
| `/kitchen` | Layar Dapur (*KDS*) | Filter stasiun masak (*Semua*, *Mie & Dimsum*, *Bar*), SLA timer, checklist item, bel pesanan |
| `/admin` | Panel Administrasi | Analitik pendapatan, CRUD menu tersinkronisasi, stok, meja, arsip/restore, dan kelola akun staf |
| `/tables` | Denah & QR Meja | Manajemen status meja dan pembuatan QR Code rute `/dine-in?meja=NN` |

---

## Alur Status Pesanan & Autentikasi Staf

### Siklus Status Pesanan
```text
[DRAFT] ──> [PENDING / PAID] ──> [COOKING] ──> [READY] ──> [COMPLETED]
  Pilih       Tersimpan di         Diproses      Siap        Diserahkan
  Menu        Antrean KDS          Dapur         Saji        ke Pelanggan
```

### Autentikasi & Keamanan Sesi Staf
1. **Persetujuan Staf:** Calon staf masuk menggunakan Google OAuth di `/login`; akun baru berstatus `PENDING` hingga disetujui dan diberi peran (`ADMIN`, `CASHIER`, atau `KITCHEN`) oleh Admin di `/admin`.
2. **Safe Logout Kasir:** Kontrol **Logout** menghapus sesi JWT NextAuth lalu mengarahkan ke `/login?logged_out=1` dengan `prompt: 'select_account'` agar pergantian akun staf berjalan bersih tanpa bentrok sesi Google.

---

## API Endpoints

### Internal Proxy Routes (Next.js — Port `3000`)

| Method | Endpoint | Deskripsi |
|---|---|---|
| `GET`, `POST`, `PATCH`, `DELETE` | `/api/menu` | Katalog & manajemen menu restoran lintas kanal |
| `GET`, `POST`, `PATCH` | `/api/orders` | Pembuatan pesanan baru & pembaruan status pesanan |
| `GET`, `POST`, `PATCH`, `DELETE` | `/api/tables` | Monitor, CRUD, dan pembaruan status meja restoran |
| `GET`, `PATCH` | `/api/stock` | Cek ketersediaan dan pembaruan stok bahan |
| `GET`, `POST`, `PATCH`, `DELETE` | `/api/accounts` | Daftar, persetujuan peran, dan penghapusan akun staf |
| `GET`, `POST` | `/api/archive` | Daftar arsip soft-delete, restore, dan purge permanen |
| `POST` | `/api/upload` | Unggah aset gambar menu |
| `*` | `/api/auth/[...]` | Handler NextAuth.js Google OAuth & Session Management |

### Backend REST API (Laravel 11 — Port `8000`)

Didefinisikan di [`backend/routes/api.php`](backend/routes/api.php) dengan middleware `RequireLocalDevelopment`, `SignedIdentity`, dan `StaffIdentity`:

| Method | Endpoint | Controller | Hak Akses |
|---|---|---|---|
| `POST`, `GET` | `/api/auth/google`, `/api/auth/me` | `StaffAuthController` | Signed Proxy Identity |
| `GET`, `PATCH`, `DELETE` | `/api/accounts` | `StaffAuthController` | `ADMIN` |
| `GET`, `POST` | `/api/archive`, `/api/archive/restore`, `/api/archive/purge` | `ArchiveController` | `ADMIN` |
| `GET`, `POST`, `PATCH`, `DELETE` | `/api/menu` | `MenuController` | Publik (`GET`) · `ADMIN` (Mutasi) |
| `GET`, `POST`, `PATCH` | `/api/orders` | `OrderController` | Publik (`POST`) · `ADMIN`, `CASHIER`, `KITCHEN` (`GET`, `PATCH`) |
| `GET`, `PATCH` | `/api/stock` | `StockController` | Publik (`GET`) · `ADMIN`, `KITCHEN` (`PATCH`) |
| `GET`, `POST`, `PATCH`, `DELETE` | `/api/tables` | `TableController` | Publik (`GET`) · `ADMIN`, `CASHIER` (`PATCH`) · `ADMIN` (`POST`, `DELETE`) |

---

## Struktur Direktori

```text
.
├── backend/                          # Laravel 11 REST API (Port 8000)
│   ├── app/
│   │   ├── Http/Controllers/         # Menu, Order, Table, Stock, StaffAuth, Archive
│   │   ├── Http/Middleware/          # RequireLocalDevelopment, SignedIdentity, StaffIdentity
│   │   ├── Models/                   # Eloquent models & sinkronisasi kanal menu
│   │   └── Services/                 # Business logic & kalkulasi pesanan
│   ├── database/migrations/          # Skema tabel & audit fields database
│   └── routes/api.php                # Definisi seluruh endpoint backend
│
├── docs/                             # Dokumentasi arsitektur, SOP & screenshot UI
│   ├── flowchart/                    # Master Flowchart resmi (PNG 300 DPI & PDF)
│   ├── screenshots/                  # Pratinjau UI Desktop, Mobile, POS & Kitchen (KDS)
│   ├── system/                       # SRS, SAD, API Spec, ERD & Runbook
│   ├── ADMIN_CRUD.md                 # Panduan CRUD Admin & Archive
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
│   ├── app/                          # Next.js 14 App Router (admin, alur, cart, checkout, dine-in, kios, kitchen, login, pos, tables, takeaway)
│   ├── components/                   # Komponen UI modular (Hero, ModeBar, OfferBanner, Navbar, OrderTracking, dll.)
│   └── lib/                          # Helper autentikasi, backend proxy & utilitas
│
├── .env.example                      # Template environment variable frontend
└── package.json                      # Dependensi proyek & scripts npm
```

---

## Instalasi & Menjalankan Lokal

### Prasyarat
- **Node.js** `v20.x` / `v22.x`
- **PHP** `v8.4.x` (`pdo_mysql`, `curl`, `mbstring`, `openssl`, `fileinfo`, `dom`, `xml`)
- **Database** MySQL 8 / MariaDB (Laragon lokal port `3307` atau XAMPP port `3306`)

```bash
# 1. Instal dependensi frontend & backend
npm install
composer install --working-dir=backend

# 2. Nyalakan database lokal & jalankan migrasi awal
npm run db:start
npm run db:migrate

# 3. Jalankan backend Laravel (Port 8000) dan frontend Next.js (Port 3000) di terminal terpisah
npm run dev:api
npm run dev
```

*(Alternatif manual dengan XAMPP: aktifkan MySQL pada port `3306`, buat database `mie_elon_musk`, sesuaikan `backend/.env`, lalu jalankan `php artisan migrate --seed` dari direktori `backend/`.)*

---

## Environment Variables

Salin berkas template frontend sebelum menjalankan aplikasi:

```bash
cp .env.example .env.local
```

| Berkas | Konfigurasi Utama |
|---|---|
| **`.env.local`** | `LARAVEL_API_URL=http://127.0.0.1:8000/api`, `NEXTAUTH_URL=http://localhost:3000`, `NEXTAUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `STAFF_PROXY_SECRET` |
| **`backend/.env`** | `APP_URL=http://127.0.0.1:8000`, `DB_CONNECTION=mysql`, `DB_HOST=127.0.0.1`, `DB_PORT=3307`, `DB_DATABASE=mie_elon_musk` |

---

## Scripts Tersedia

| Perintah | Deskripsi |
|---|---|
| `npm run dev` | Menjalankan server development Next.js (Port `3000`) |
| `npm run dev:api` | Menjalankan backend REST API Laravel (Port `8000`) |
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

## Lisensi & Tim Pengembang

Proyek ini dikembangkan oleh **Kelompok 1** untuk memenuhi tugas Mata Kuliah **Pemrograman Web 1**, Program Studi Teknik Informatika, Universitas Pelita Bangsa.

| No | Nama Anggota | Kelompok | Kelas | Mata Kuliah |
| :---: |---|---| :---: |---|
| 1 | **Tubagus Iqbal Husaeni** | Kelompok 1 | `I253E` | Pemrograman Web 1 |
| 2 | **Muhammad Sopian Maulana** | Kelompok 1 | `I253E` | Pemrograman Web 1 |
| 3 | **Aril Raihan** | Kelompok 1 | `I253E` | Pemrograman Web 1 |
| 4 | **Muhammad Rohid** | Kelompok 1 | `I253E` | Pemrograman Web 1 |

> Dikembangkan untuk keperluan akademik (**Kelompok 1 — Kelas I253E — Pemrograman Web 1**).
