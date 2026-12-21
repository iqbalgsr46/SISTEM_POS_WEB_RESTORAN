"use client";
/* eslint-disable @next/next/no-img-element */
import AdminSelect from "@/components/admin/admin-select";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AdminShell,
  Feedback,
  Field,
  buttonClass,
  inputClass,
  money,
  secondaryClass,
  useAdminResource,
} from "@/components/admin/admin-ui";

// Opsi kanal penjualan untuk filtering data
const channels = [
  ["all", "Semua kanal (Ditautkan)"],
  ["dine_in", "Dine-in"],
  ["takeaway", "Takeaway"],
  ["kios", "Kios"],
  ["pos", "Kasir / POS"],
];

const MONTHS = {
  Jan: "01", Feb: "02", Mar: "03", Apr: "04", May: "05", Jun: "06",
  Jul: "07", Aug: "08", Sep: "09", Oct: "10", Nov: "11", Dec: "12",
};

// Tampilkan tanggal audit sebagai angka + jam: 29 Nov 2026 05:25 -> 29/11/2026 05:25
const shortDate = (value) => {
  if (!value) return "-";
  const parts = String(value).match(/^(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})(?:\s+(\d{2}:\d{2}))?/);
  if (!parts) return value;
  const date = `${parts[1].padStart(2, "0")}/${MONTHS[parts[2]] || parts[2]}/${parts[3]}`;
  return parts[4] ? `${date} ${parts[4]}` : date;
};

const auditTime = (value) => {
  const parts = String(value || "").match(/^(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})(?:\s+(\d{2}):(\d{2}))?/);
  if (!parts) return 0;
  return new Date(
    Number(parts[3]), Number(MONTHS[parts[2]] || 1) - 1, Number(parts[1]),
    Number(parts[4] || 0), Number(parts[5] || 0),
  ).getTime();
};

const STATIONS = [
  { value: "bar", label: "Bar" },
  { value: "kitchen", label: "Dapur" },
  { value: "packing", label: "Packing" },
];
const stationLabel = (value) =>
  STATIONS.find((station) => station.value === value)?.label ?? "Lainnya";

const SortHeader = ({ label, column, sort, onSort, className }) => {
  const active = sort.key === column;
  return (
    <th className={className}>
      <button
        type="button"
        onClick={() => onSort(column)}
        className={`inline-flex cursor-pointer select-none items-center gap-1 ${active ? "text-slate-900 dark:text-white" : "hover:text-slate-900 dark:hover:text-white"}`}
      >
        <span>{label}</span>
        <span className={active ? "text-[11px] font-semibold text-slate-900 dark:text-white" : "text-[11px] text-slate-300 dark:text-slate-600"}>
          {active ? (sort.dir === "asc" ? "↑" : "↓") : "↕"}
        </span>
      </button>
    </th>
  );
};

// Nilai awal formulir saat membuka form Tambah Menu baru
const blank = {
  name: "",
  category_id: "",
  category_title: "",
  price: "",
  station: "kitchen",
  image: "",
  description: "",
  shortDesc: "",
  sort_order: 0,
};

export default function MenuAdminPage() {
  // State untuk menyimpan pilihan filter kanal (default: 'all' untuk katalog terpadu)
  const [channel, setChannel] = useState("all");

  // OPERASI READ: Memanggil API GET /api/menu?channel=... untuk memuat daftar menu dari server
  const resource = useAdminResource(`menu?channel=${channel}`);

  // State untuk kata kunci pencarian, modal editor form, data form, dan status upload foto
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState({ key: null, dir: "asc" });
  const [stockFilter, setStockFilter] = useState("all");
  const [stationFilter, setStationFilter] = useState("all");
  const [editor, setEditor] = useState(null); // null = modal form tertutup, objek = modal form terbuka
  const [form, setForm] = useState(blank);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const fileInputRef = useRef(null);

  // Auto-refresh: memperbarui data secara berkala jika tidak sedang dalam mode edit form
  const { reload, busy } = resource;
  useEffect(() => {
    if (editor) return;
    const timer = setInterval(() => {
      if (!busy) reload();
    }, 5000);
    const onFocus = () => {
      if (!busy && !editor) reload();
    };
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [reload, busy, editor]);

  // Menggabungkan dan meratakan menu dari semua kategori
  const items = useMemo(
    () =>
      resource.data.flatMap((category) =>
        (category.items || []).map((item) => ({
          ...item,
          categoryId: item.categoryId || category.id,
          categoryTitle: item.categoryTitle || category.title,
        })),
      ),
    [resource.data],
  );

  // Klik header: Menu A-Z -> Z-A -> default; Harga/created asc -> desc -> default;
  // updated desc (terbaru) -> asc (terlama) -> default.
  const cycleSort = (key) => {
    const first = key === "updated" ? "desc" : "asc";
    setSort((previous) => {
      if (previous.key !== key) return { key, dir: first };
      if (previous.dir === first) return { key, dir: first === "asc" ? "desc" : "asc" };
      return { key: null, dir: "asc" };
    });
  };

  const cycleStock = () =>
    setStockFilter((value) =>
      value === "all" ? "available" : value === "available" ? "unavailable" : "all",
    );

  const cycleStation = () =>
    setStationFilter((value) => {
      const index = STATIONS.findIndex((station) => station.value === value);
      return index === -1 ? STATIONS[0].value : STATIONS[index + 1]?.value ?? "all";
    });

  // Pencarian, filter stok, dan sorting header jalan berurutan di satu pipeline.
  const filtered = useMemo(() => {
    const needle = search.toLowerCase();
    const result = items.filter(
      (item) =>
        `${item.name} ${item.categoryTitle}`.toLowerCase().includes(needle) &&
        (stockFilter === "all" ||
          (stockFilter === "available" ? !!item.available : !item.available)) &&
        (stationFilter === "all" || item.station === stationFilter),
    );
    if (!sort.key) return result;

    const sign = sort.dir === "asc" ? 1 : -1;
    return [...result].sort((a, b) => {
      let av;
      let bv;
      if (sort.key === "name") {
        av = String(a.name || "").toLowerCase();
        bv = String(b.name || "").toLowerCase();
        return av.localeCompare(bv, "id") * sign;
      }
      if (sort.key === "price") {
        av = Number(a.price) || 0;
        bv = Number(b.price) || 0;
      } else if (sort.key === "created") {
        av = auditTime(a.createdDate);
        bv = auditTime(b.createdDate);
      } else {
        av = auditTime(a.lastUpdatedDate);
        bv = auditTime(b.lastUpdatedDate);
      }
      return (av - bv) * sign || String(a.name || "").localeCompare(String(b.name || ""), "id");
    });
  }, [items, search, stockFilter, stationFilter, sort]);

  const emptyMessage = !items.length
    ? "Belum ada menu yang terdaftar. Tambahkan menu pertama."
    : search.trim()
      ? `Tidak ada menu cocok dengan "${search}".`
      : stockFilter === "available"
        ? "Tidak ada menu dengan stok tersedia."
        : stockFilter === "unavailable"
            ? "Semua stok tersedia. Tidak ada menu dengan stok habis."
            : stationFilter !== "all"
              ? `Tidak ada menu untuk stasiun ${stationLabel(stationFilter)}.`
              : "Tidak ada menu yang cocok dengan filter saat ini.";

  // Helper untuk update nilai input formulir
  const update = (key, value) =>
    setForm((previous) => ({ ...previous, [key]: value }));

  // OPERASI PERSIAPAN FORM (Buka modal untuk Tambah baru atau Edit)
  const openEditor = (item) => {
    setUploadError("");
    setEditor(item || { isNew: true });
    // Prefill form: jika klik edit, isi data lama. Jika tambah baru, isi data kosong.
    setForm(
      item
        ? {
            name: item.name,
            category_id: item.categoryId,
            category_title: item.categoryTitle,
            price: item.price,
            station: item.station,
            image: item.image || "",
            description: item.description || "",
            shortDesc: item.shortDesc || "",
            sort_order: item.sortOrder || 0,
          }
        : { ...blank },
    );
  };

  // Helper upload file gambar menu ke server (/api/upload)
  const handleFileUpload = async (file) => {
    if (!file) return;
    setUploadError("");
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setUploadError("Pilih file PNG, JPG, JPEG, atau WebP.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setUploadError("Ukuran file maksimal 5 MB.");
      return;
    }
    setUploading(true);
    try {
      const data = new FormData();
      data.append("file", file);
      const response = await fetch("/api/upload", {
        method: "POST",
        body: data,
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || "Gagal mengunggah gambar.");
      }
      update("image", result.url);
    } catch (err) {
      setUploadError(err.message || "Gagal mengunggah gambar.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  // OPERASI CREATE & UPDATE: Menyimpan data menu baru (POST) atau memperbarui menu (PATCH)
  const save = async (event) => {
    event.preventDefault();
    const body = {
      ...form,
      channel,
      sync_all: channel === "all", // Sinkronkan ke semua kanal jika memilih Semua Kanal
      price: Number(form.price),
      sort_order: Number(form.sort_order),
    };
    if (!editor.isNew) body.id = editor.adminId; // Sertakan ID menu jika sedang mengedit

    // Kirim request mutasi ke backend:
    // POST jika menu baru, PATCH jika mengedit menu lama
    if (
      await resource.mutate(
        "menu",
        editor.isNew ? "POST" : "PATCH",
        body,
        editor.isNew
          ? channel === "all"
            ? "Menu baru berhasil ditambahkan ke semua kanal."
            : "Menu baru berhasil ditambahkan."
          : channel === "all"
            ? "Menu berhasil diperbarui di semua kanal."
            : "Menu berhasil diperbarui.",
      )
    ) {
      setEditor(null); // Tutup modal form setelah berhasil disimpan
    }
  };

  // OPERASI DELETE: Melakukan soft delete / memindahkan menu ke arsip (DELETE)
  const archive = async (item) => {
    const targetScope =
      channel === "all" ? "seluruh kanal pemesanan" : `kanal ${channel}`;
    if (
      !window.confirm(
        `Hapus "${item.name}"? Menu akan dipindahkan ke Arsip dan dinonaktifkan di ${targetScope}.`,
      )
    )
      return;

    // Kirim request DELETE /api/menu dengan membawa ID menu
    await resource.mutate(
      "menu",
      "DELETE",
      { id: item.adminId, channel, sync_all: channel === "all" },
      "Menu berhasil dipindahkan ke Arsip.",
    );
  };

  return (
    <AdminShell
      title="Kelola menu"
      description="Atur katalog dan harga menu terpadu. Perubahan otomatis berlaku untuk seluruh kanal pemesanan (Dine-in, Takeaway, Kios, dan Kasir POS)."
      action={
        <button
          className={buttonClass}
          disabled={resource.busy || resource.loading || !!resource.error}
          onClick={() => openEditor(null)}
        >
          Tambah menu
        </button>
      }
    >
      {/* Bar Filter dan Pencarian Menu */}
      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-neutral-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4">
        <div className="w-full sm:w-56">
          <Field label="Kanal">
            <AdminSelect
              className={inputClass}
              value={channel}
              disabled={resource.busy || !!editor}
              onChange={(e) => setChannel(e.target.value)}
            >
              {channels.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </AdminSelect>
          </Field>
        </div>
        <div className="min-w-0 flex-1 sm:min-w-[220px]">
          <Field label="Cari menu">
            <input
              className={inputClass}
              value={search}
              placeholder="Nama atau kategori"
              onChange={(e) => setSearch(e.target.value)}
            />
          </Field>
        </div>
        <button
          className={`${secondaryClass} h-9 sm:h-8`}
          disabled={resource.loading || resource.busy}
          onClick={resource.reload}
        >
          Muat ulang
        </button>
      </div>

      {/* Pesan status sukses atau pesan error */}
      <Feedback {...resource} />

      {/* FORM MODAL: Digunakan untuk CREATE (Tambah) dan UPDATE (Edit) */}
      {editor &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="menu-editor-title"
              className="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-neutral-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl"
            >
              {/* Header Modal (Tetap di atas) */}
              <div className="flex shrink-0 items-start justify-between gap-4 border-b border-neutral-100 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-4">
                <div>
                  <h2
                    id="menu-editor-title"
                    className="text-base font-semibold text-neutral-900 dark:text-slate-100"
                  >
                    {editor.isNew
                      ? "Tambah menu baru"
                      : `Edit menu: ${editor.name}`}
                  </h2>
                  <p className="mt-0.5 text-xs text-neutral-500 dark:text-slate-400">
                    Lengkapi formulir di bawah untuk memperbarui katalog menu
                    sistem POS.
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Tutup"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-neutral-400 transition hover:bg-neutral-100 hover:text-neutral-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 disabled:opacity-40"
                  disabled={resource.busy}
                  onClick={() => setEditor(null)}
                >
                  ✕
                </button>
              </div>

              {/* Form Wrapper (Body bisa di-scroll, Footer tetap diam di bawah) */}
              <form onSubmit={save} className="flex min-h-0 flex-1 flex-col">
                <div className="flex-1 overflow-y-auto px-6 py-5">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Nama menu">
                      <input
                        className={inputClass}
                        required
                        maxLength={120}
                        value={form.name}
                        onChange={(e) => update("name", e.target.value)}
                      />
                    </Field>

                    <Field label="Harga (Rp)">
                      <input
                        className={inputClass}
                        type="number"
                        required
                        min="1"
                        max="10000000"
                        step="1"
                        value={form.price}
                        onChange={(e) => update("price", e.target.value)}
                      />
                    </Field>

                    <Field label="Stasiun">
                      <AdminSelect
                        className={inputClass}
                        value={form.station}
                        onChange={(e) => update("station", e.target.value)}
                      >
                        <option value="kitchen">Dapur</option>
                        <option value="bar">Bar / minuman</option>
                      </AdminSelect>
                    </Field>

                    <Field
                      label="ID kategori"
                      hint="Gunakan ID yang sama untuk mengelompokkan menu."
                    >
                      <input
                        className={inputClass}
                        required
                        maxLength={80}
                        pattern="[a-z0-9][a-z0-9_\-]*"
                        title="Huruf kecil, angka, tanda hubung, atau garis bawah"
                        list="menu-category-ids"
                        value={form.category_id}
                        onChange={(e) => {
                          update("category_id", e.target.value);
                          const category = resource.data.find(
                            (c) => c.id === e.target.value,
                          );
                          if (category)
                            update("category_title", category.title);
                        }}
                      />
                      <datalist id="menu-category-ids">
                        {resource.data.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.title}
                          </option>
                        ))}
                      </datalist>
                    </Field>

                    <Field label="Nama kategori">
                      <input
                        className={inputClass}
                        required
                        maxLength={120}
                        value={form.category_title}
                        onChange={(e) =>
                          update("category_title", e.target.value)
                        }
                      />
                    </Field>

                    <Field label="Urutan tampilan">
                      <input
                        className={inputClass}
                        type="number"
                        min="0"
                        max="100000"
                        step="1"
                        required
                        value={form.sort_order}
                        onChange={(e) => update("sort_order", e.target.value)}
                      />
                    </Field>

                    {/* Upload Foto Menu */}
                    <Field label="Foto menu" className="sm:col-span-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          if (e.target.files?.[0])
                            handleFileUpload(e.target.files[0]);
                        }}
                      />
                      {form.image ? (
                        <div className="flex h-[38px] items-center justify-between gap-2 rounded-lg border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5">
                          <div className="flex min-w-0 items-center gap-2">
                            <img
                              src={form.image}
                              alt=""
                              className="h-7 w-7 shrink-0 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 object-contain p-0.5"
                            />
                            <span className="truncate text-xs text-slate-700 dark:text-slate-200">
                              {form.image.split("/").pop()}
                            </span>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              disabled={uploading || resource.busy}
                              onClick={() => fileInputRef.current?.click()}
                              className="rounded bg-slate-100 dark:bg-slate-700 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 transition hover:bg-slate-200/70 dark:hover:bg-slate-600 disabled:opacity-40"
                            >
                              {uploading ? "..." : "Ganti"}
                            </button>
                            <button
                              type="button"
                              disabled={uploading || resource.busy}
                              onClick={() => update("image", "")}
                              className="rounded bg-rose-50 dark:bg-rose-950/50 px-2 py-0.5 text-[11px] font-medium text-rose-600 dark:text-rose-300 transition hover:bg-rose-100 dark:hover:bg-rose-900/60 disabled:opacity-40"
                            >
                              Hapus
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div
                          onDragOver={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            if (e.dataTransfer.files?.[0])
                              handleFileUpload(e.dataTransfer.files[0]);
                          }}
                          onClick={() => fileInputRef.current?.click()}
                          className="flex h-[38px] cursor-pointer items-center justify-between gap-2 rounded-lg border border-dashed border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 transition hover:border-neutral-400 dark:hover:border-slate-500 hover:bg-slate-50 dark:hover:bg-slate-700/60"
                        >
                          <div className="flex min-w-0 items-center gap-2 text-slate-500 dark:text-slate-400">
                            <svg
                              className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                              strokeWidth={1.75}
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5"
                              />
                            </svg>
                            <span className="truncate text-xs text-slate-600 dark:text-slate-300">
                              {uploading ? "Mengunggah..." : "Unggah foto menu"}
                            </span>
                          </div>
                          <span className="shrink-0 rounded bg-slate-100 dark:bg-slate-700 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-200">
                            Pilih
                          </span>
                        </div>
                      )}
                      {uploadError && (
                        <p className="mt-1 text-[11px] text-rose-600">
                          {uploadError}
                        </p>
                      )}
                    </Field>

                    <Field label="Deskripsi singkat" className="sm:col-span-2">
                      <input
                        className={inputClass}
                        maxLength={200}
                        value={form.shortDesc}
                        onChange={(e) => update("shortDesc", e.target.value)}
                      />
                    </Field>

                    <Field label="Deskripsi" className="sm:col-span-2">
                      <textarea
                        className={inputClass}
                        rows={2}
                        maxLength={2000}
                        value={form.description}
                        onChange={(e) => update("description", e.target.value)}
                      />
                    </Field>

                    <p className="rounded-lg border border-slate-200/80 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2.5 text-xs leading-5 text-neutral-500 dark:text-slate-400 sm:col-span-2">
                      Menu terhubung otomatis ke seluruh kanal (Dine-in,
                      Takeaway, Kios, dan Kasir POS) serta tersinkronisasi
                      dengan status ketersediaan stok dapur.
                    </p>
                  </div>
                </div>

                {/* Footer Modal (Tetap di bawah, rapi & tidak meluber) */}
                <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-neutral-100 dark:border-slate-800 bg-neutral-50/80 dark:bg-slate-900 px-6 py-4">
                  <button
                    type="button"
                    className={secondaryClass}
                    disabled={resource.busy}
                    onClick={() => setEditor(null)}
                  >
                    Batal
                  </button>
                  <button
                    className={buttonClass}
                    disabled={
                      resource.busy || (!editor.isNew && !editor.adminId)
                    }
                  >
                    {resource.busy ? "Menyimpan..." : "Simpan menu"}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* TABEL DATA MENU — header tetap tampil walau hasil filter kosong */}
      {!resource.loading && !resource.error && (
        <div className="overflow-x-auto rounded-2xl border border-[#F0F2F6] dark:border-slate-800 bg-white dark:bg-slate-900/90">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#F0F2F6] dark:border-slate-800 bg-[#F8F9FE] dark:bg-slate-800/70 text-xs font-medium text-slate-500 dark:text-slate-400">
              <tr>
                <th className="w-8 px-2 py-3 font-medium">No</th>
                <SortHeader label="Menu" column="name" sort={sort} onSort={cycleSort} className="px-2 py-3 font-medium" />
                <SortHeader label="Harga" column="price" sort={sort} onSort={cycleSort} className="px-2 py-3 font-medium" />
                <th className="px-2 py-3 font-medium">
                  <button
                    type="button"
                    onClick={cycleStation}
                    className={`inline-flex cursor-pointer select-none items-center gap-1 ${stationFilter !== "all" ? "text-slate-900 dark:text-white" : "hover:text-slate-900 dark:hover:text-white"}`}
                  >
                    <span>Stasiun</span>
                    {stationFilter !== "all" && (
                      <span className="rounded-full bg-slate-900 dark:bg-[#FFC903] px-1.5 py-0.5 text-[9px] font-medium text-white dark:text-slate-950">
                        {stationLabel(stationFilter)}
                      </span>
                    )}
                    <span className="text-[11px] text-slate-300 dark:text-slate-600">▽</span>
                  </button>
                </th>
                <th className="px-2 py-3 font-medium">
                  <button
                    type="button"
                    onClick={cycleStock}
                    className={`inline-flex cursor-pointer select-none items-center gap-1 ${stockFilter !== "all" ? "text-slate-900 dark:text-white" : "hover:text-slate-900 dark:hover:text-white"}`}
                  >
                    <span>Stok</span>
                    {stockFilter !== "all" && (
                      <span className="rounded-full bg-slate-900 dark:bg-[#FFC903] px-1.5 py-0.5 text-[9px] font-medium text-white dark:text-slate-950">
                        {stockFilter === "available" ? "Tersedia" : "Habis"}
                      </span>
                    )}
                    <span className="text-[11px] text-slate-300 dark:text-slate-600">▽</span>
                  </button>
                </th>
                <SortHeader label="Dibuat" column="created" sort={sort} onSort={cycleSort} className="px-2 py-3 font-medium" />
                <SortHeader label="Diperbarui" column="updated" sort={sort} onSort={cycleSort} className="px-2 py-3 font-medium" />
                <th className="px-2 py-3 font-medium text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F2F6] dark:divide-slate-800">
              {!filtered.length && (
                <tr>
                  <td colSpan={8} className="px-3 py-10 text-center text-slate-500 dark:text-slate-400">
                    {emptyMessage}
                  </td>
                </tr>
              )}
              {filtered.map((item, index) => (
                <tr
                  key={item.adminId || item.id}
                  className={`${index % 2 === 1 ? "bg-[#F8F9FE] dark:bg-slate-800/35" : "bg-white dark:bg-slate-900/60"} hover:bg-[#EEF1FA] dark:hover:bg-slate-800/70 transition-colors`}
                >
                  {/* Nomor urut */}
                  <td className="w-8 px-2 py-3 font-medium text-slate-400 dark:text-slate-500 tabular-nums">
                    {index + 1}
                  </td>

                  {/* Foto dan Nama Menu */}
                  <td className="min-w-[155px] px-2 py-3">
                    <div className="flex items-center gap-2.5">
                      {item.image ? (
                        <img
                          src={item.image}
                          alt=""
                          className="h-9 w-9 rounded-lg object-contain bg-slate-50 dark:bg-slate-800 p-0.5 shrink-0 border border-slate-200/60 dark:border-slate-700"
                        />
                      ) : (
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 text-[10px] font-medium text-slate-400 dark:text-slate-500 shrink-0 border border-slate-200/60 dark:border-slate-700">
                          Menu
                        </div>
                      )}
                      <p className="font-medium text-slate-800 dark:text-slate-100 leading-snug">{item.name}</p>
                    </div>
                  </td>

                  {/* Harga Menu */}
                  <td className="whitespace-nowrap px-2 py-3 font-semibold text-slate-900 dark:text-white tabular-nums">
                    {money(item.price)}
                  </td>

                  {/* Stasiun Masak */}
                  <td className="whitespace-nowrap px-2 py-3 text-slate-500 dark:text-slate-400">
                    {stationLabel(item.station)}
                  </td>

                  {/* Status Stok Tersedia / Habis */}
                  <td className="px-2 py-3">
                    <button
                      type="button"
                      disabled={resource.busy || !item.stockId}
                      onClick={() =>
                        resource.mutate(
                          "stock",
                          "PATCH",
                          { id: item.stockId, available: !item.available },
                          "Ketersediaan stok diperbarui.",
                        )
                      }
                      className={`inline-flex items-center justify-center whitespace-nowrap rounded-full px-2 py-0.5 text-center text-[11px] font-semibold transition-all active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 ${
                        item.available
                          ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-200/70 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25"
                          : "bg-rose-100 text-rose-700 hover:bg-rose-200/70 dark:bg-rose-500/15 dark:text-rose-300 dark:hover:bg-rose-500/25"
                      }`}
                    >
                      {item.available ? "Tersedia" : "Habis"}
                    </button>
                  </td>

                  {/* Audit: nama + tanggal/jam dalam 2 kolom */}
                  <td className="whitespace-nowrap px-2 py-3 text-[11px]">
                    <div className="flex flex-col">
                      <span className="max-w-[115px] truncate font-medium text-slate-700 dark:text-slate-200" title={item.createdBy || "Administrator POS"}>{item.createdBy || "Administrator POS"}</span>
                      <span className="text-[10.5px] text-slate-500 dark:text-slate-400 tabular-nums">{shortDate(item.createdDate)}</span>
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-2 py-3 text-[11px]">
                    <div className="flex flex-col">
                      <span className="max-w-[115px] truncate font-medium text-slate-700 dark:text-slate-200" title={item.lastUpdatedBy || "-"}>{item.lastUpdatedBy || "-"}</span>
                      <span className="text-[10.5px] text-slate-500 dark:text-slate-400 tabular-nums">{shortDate(item.lastUpdatedDate)}</span>
                    </div>
                  </td>

                  {/* Tombol Tindakan: Edit (UPDATE) dan Hapus (DELETE) */}
                  <td className="whitespace-nowrap px-2 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 transition hover:bg-slate-200/70 dark:hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
                        disabled={resource.busy || !item.adminId}
                        onClick={() => openEditor(item)}
                      >
                        <img
                          src="/icons/edit-square.svg"
                          alt=""
                          className="h-3.5 w-3.5 shrink-0 dark:invert"
                          aria-hidden="true"
                        />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        className="inline-flex items-center gap-1 rounded-lg bg-rose-50 dark:bg-rose-950/50 px-2.5 py-1.5 text-[11px] font-medium text-rose-600 dark:text-rose-300 transition hover:bg-rose-100 dark:hover:bg-rose-900/60 disabled:cursor-not-allowed disabled:opacity-40"
                        disabled={resource.busy || !item.adminId}
                        onClick={() => archive(item)}
                      >
                        <img
                          src="/icons/trash-circle.svg"
                          alt=""
                          className="h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Hapus</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminShell>
  );
}
