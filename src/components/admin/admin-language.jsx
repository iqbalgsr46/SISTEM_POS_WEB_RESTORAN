"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

const ADMIN_LANG_STORAGE_KEY = "admin-lang";

export const ADMIN_COPY = {
  id: {
    shell: {
      skipNav: "Lewati navigasi",
      searchPlaceholder: "Cari halaman...",
      searchLabel: "Cari halaman admin",
      mainMenu: "Menu utama",
      operations: "Operasional",
      posScreen: "Layar Kasir (POS)",
      kitchenScreen: "Layar Dapur (KDS)",
      noPageFound: "Halaman tidak ditemukan.",
      openNav: "Buka menu navigasi",
      closeNav: "Tutup menu navigasi",
      closeNavMobile: "Tutup navigasi admin",
      logoutTitle: "Keluar admin",
      switchToLight: "Beralih ke mode terang",
      switchToDark: "Beralih ke mode gelap",
      lightMode: "Mode Terang",
      darkMode: "Mode Gelap",
      accountApprovalTitle: "Persetujuan akun staf",
      langSwitchLabel: "Pilih bahasa admin",
      greetings: {
        morning: "Selamat pagi",
        afternoon: "Selamat siang",
        evening: "Selamat sore",
        night: "Selamat malam",
        default: "Selamat datang",
      },
      roles: {
        admin: "Administrator",
        cashier: "Kasir",
        kitchen: "Dapur",
      },
      nav: {
        "/admin": "Dashboard",
        "/admin/orders": "Pesanan",
        "/admin/menu": "Menu",
        "/admin/tables": "Meja",
        "/admin/accounts": "Akun Staf",
        "/admin/reports": "Laporan",
        "/admin/archive": "Arsip",
      },
    },
    accounts: {
      title: "Akun staf",
      description:
        "Tinjau permintaan akses Google, buat atau edit akun username/password staf, dan kelola peran dalam satu daftar.",
      addStaff: "Tambah akun staf",
      reload: "Muat ulang",
      stats: {
        total: "Total akun",
        approved: "Aktif",
        pending: "Menunggu",
        disabled: "Nonaktif",
      },
      filters: {
        searchLabel: "Cari akun",
        searchPlaceholder: "Nama, username, atau email",
        statusLabel: "Status",
        allStatus: "Semua status",
        roleLabel: "Peran",
        allRole: "Semua peran",
        providerLabel: "Tipe login",
        allProvider: "Semua tipe",
        countSuffix: "dari",
        accountWord: "akun",
      },
      statuses: {
        pending: "Menunggu",
        approved: "Disetujui",
        rejected: "Ditolak",
        disabled: "Nonaktif",
      },
      roles: {
        admin: "Admin",
        cashier: "Kasir",
        kitchen: "Dapur",
      },
      providers: {
        google: "Google",
        local: "Username",
      },
      table: {
        caption: "Daftar akses akun staf",
        no: "No",
        identity: "Identitas",
        provider: "Tipe login",
        status: "Status",
        role: "Peran",
        actions: "Tindakan",
        youBadge: "Anda",
        empty: "Tidak ada akun yang cocok dengan filter.",
      },
      actions: {
        approve: "Setujui",
        activate: "Aktifkan",
        reject: "Tolak",
        edit: "Edit",
        resetPw: "Reset PW",
        disable: "Nonaktifkan",
        delete: "Hapus",
      },
      footnote:
        "Akun Google baru menunggu persetujuan admin. Akun username/password dikelola admin dengan enkripsi bcrypt dan proteksi rate limit. Akses akun sendiri tidak dapat dicabut; admin terakhir dilindungi server. Penonaktifan tidak menghapus riwayat.",
      createModal: {
        title: "Tambah akun staf",
        closeLabel: "Tutup modal tambah akun",
        nameLabel: "Nama lengkap",
        namePlaceholder: "Masukkan nama lengkap",
        usernameLabel: "Username (tanpa spasi)",
        usernamePlaceholder: "Masukkan username",
        emailLabel: "Email (opsional)",
        emailPlaceholder: "Masukkan email",
        roleLabel: "Peran",
        passwordLabel: "Password",
        passwordPlaceholder: "Minimal 8 karakter",
        showPassword: "Tampilkan password",
        hidePassword: "Sembunyikan password",
        cancel: "Batal",
        submit: "Buat akun",
        submitting: "Menyimpan...",
        errName: "Nama lengkap minimal 2 karakter.",
        errUsername: "Username 4-40 karakter tanpa spasi.",
        errPassword: "Password minimal 8 karakter.",
        errGeneric: "Gagal membuat akun staf.",
        errNetwork: "Tidak dapat terhubung ke server. Coba ulangi.",
        successPrefix: "Akun staf",
        successSuffix: "berhasil dibuat.",
      },
      editModal: {
        title: "Edit akun staf",
        closeLabel: "Tutup modal edit akun",
        nameLabel: "Nama lengkap",
        usernameLabel: "Username (tanpa spasi)",
        emailLabel: "Email (opsional)",
        emailLabelRequired: "Email",
        roleLabel: "Peran",
        cancel: "Batal",
        submit: "Simpan",
        submitting: "Menyimpan...",
        errName: "Nama lengkap minimal 2 karakter.",
        errUsername: "Username 4-40 karakter tanpa spasi.",
        errGeneric: "Gagal memperbarui akun staf.",
        errNetwork: "Tidak dapat terhubung ke server. Coba ulangi.",
        successPrefix: "Perubahan akun",
        successSuffix: "berhasil disimpan.",
      },
      resetModal: {
        title: "Reset password staf",
        closeLabel: "Tutup modal reset password",
        newPasswordLabel: "Password baru",
        newPasswordPlaceholder: "Minimal 8 karakter",
        showPassword: "Tampilkan password",
        hidePassword: "Sembunyikan password",
        cancel: "Batal",
        submit: "Simpan password",
        submitting: "Menyimpan...",
        errPassword: "Password baru minimal 8 karakter.",
        errGeneric: "Gagal mereset password.",
        errNetwork: "Tidak dapat terhubung ke server. Coba ulangi.",
        successPrefix: "Password untuk",
        successSuffix: "berhasil diperbarui.",
      },
      confirmModal: {
        disableTitle: "Nonaktifkan akun staf?",
        disableDesc:
          "Akun ini tidak akan bisa login kembali hingga diaktifkan ulang. Histori transaksi tetap tersimpan aman.",
        disableBtn: "Ya, nonaktifkan",
        rejectTitle: "Tolak permintaan akses?",
        rejectDesc:
          "Permintaan login Google ini akan ditandai Ditolak. Anda tetap dapat mengaktifkannya nanti.",
        rejectBtn: "Ya, tolak",
        deleteTitle: "Hapus akun ke arsip?",
        deleteDesc:
          "Akun akan dinonaktifkan dan dipindahkan ke Arsip. Anda bisa memulihkan atau menghapus permanen dari sana.",
        deleteBtn: "Ya, hapus",
        cancel: "Batal",
        processing: "Memproses...",
      },
      messages: {
        approvedPrefix: "Akses",
        approvedSuffix: "diaktifkan.",
        rejectedPrefix: "Permintaan",
        rejectedSuffix: "ditolak.",
        disabledPrefix: "Akses",
        disabledSuffix: "dinonaktifkan.",
        deletedPrefix: "Akun",
        deletedSuffix: "dipindahkan ke arsip.",
      },
    },
  },
  en: {
    shell: {
      skipNav: "Skip navigation",
      searchPlaceholder: "Search pages...",
      searchLabel: "Search admin pages",
      mainMenu: "Main menu",
      operations: "Operations",
      posScreen: "Cashier POS",
      kitchenScreen: "Kitchen Display (KDS)",
      noPageFound: "No matching page found.",
      openNav: "Open navigation menu",
      closeNav: "Close navigation menu",
      closeNavMobile: "Close admin navigation",
      logoutTitle: "Sign out admin",
      switchToLight: "Switch to light mode",
      switchToDark: "Switch to dark mode",
      lightMode: "Light Mode",
      darkMode: "Dark Mode",
      accountApprovalTitle: "Staff account approvals",
      langSwitchLabel: "Select admin language",
      greetings: {
        morning: "Good morning",
        afternoon: "Good afternoon",
        evening: "Good evening",
        night: "Good evening",
        default: "Welcome back",
      },
      roles: {
        admin: "Administrator",
        cashier: "Cashier",
        kitchen: "Kitchen",
      },
      nav: {
        "/admin": "Dashboard",
        "/admin/orders": "Orders",
        "/admin/menu": "Menu",
        "/admin/tables": "Tables",
        "/admin/accounts": "Staff Accounts",
        "/admin/reports": "Reports",
        "/admin/archive": "Archive",
      },
    },
    accounts: {
      title: "Staff accounts",
      description:
        "Review Google access requests, create or edit username/password staff accounts, and manage roles in one place.",
      addStaff: "Add staff account",
      reload: "Reload",
      stats: {
        total: "Total accounts",
        approved: "Active",
        pending: "Pending",
        disabled: "Disabled",
      },
      filters: {
        searchLabel: "Search accounts",
        searchPlaceholder: "Name, username, or email",
        statusLabel: "Status",
        allStatus: "All statuses",
        roleLabel: "Role",
        allRole: "All roles",
        providerLabel: "Login type",
        allProvider: "All types",
        countSuffix: "of",
        accountWord: "accounts",
      },
      statuses: {
        pending: "Pending",
        approved: "Approved",
        rejected: "Rejected",
        disabled: "Disabled",
      },
      roles: {
        admin: "Admin",
        cashier: "Cashier",
        kitchen: "Kitchen",
      },
      providers: {
        google: "Google",
        local: "Username",
      },
      table: {
        caption: "Staff account access list",
        no: "No",
        identity: "Identity",
        provider: "Login type",
        status: "Status",
        role: "Role",
        actions: "Actions",
        youBadge: "You",
        empty: "No accounts match the selected filters.",
      },
      actions: {
        approve: "Approve",
        activate: "Activate",
        reject: "Reject",
        edit: "Edit",
        resetPw: "Reset PW",
        disable: "Disable",
        delete: "Delete",
      },
      footnote:
        "New Google accounts await admin approval. Username/password accounts are managed by admins with bcrypt encryption and rate limiting. Your own access cannot be revoked; the last admin is protected by the server. Disabling never deletes history.",
      createModal: {
        title: "Add staff account",
        closeLabel: "Close add account dialog",
        nameLabel: "Full name",
        namePlaceholder: "Enter full name",
        usernameLabel: "Username (no spaces)",
        usernamePlaceholder: "Enter username",
        emailLabel: "Email (optional)",
        emailPlaceholder: "Enter email",
        roleLabel: "Role",
        passwordLabel: "Password",
        passwordPlaceholder: "Minimum 8 characters",
        showPassword: "Show password",
        hidePassword: "Hide password",
        cancel: "Cancel",
        submit: "Create account",
        submitting: "Saving...",
        errName: "Full name must be at least 2 characters.",
        errUsername: "Username must be 4-40 characters without spaces.",
        errPassword: "Password must be at least 8 characters.",
        errGeneric: "Failed to create staff account.",
        errNetwork: "Unable to connect to the server. Please retry.",
        successPrefix: "Staff account",
        successSuffix: "created.",
      },
      editModal: {
        title: "Edit staff account",
        closeLabel: "Close edit account dialog",
        nameLabel: "Full name",
        usernameLabel: "Username (no spaces)",
        emailLabel: "Email (optional)",
        emailLabelRequired: "Email",
        roleLabel: "Role",
        cancel: "Cancel",
        submit: "Save",
        submitting: "Saving...",
        errName: "Full name must be at least 2 characters.",
        errUsername: "Username must be 4-40 characters without spaces.",
        errGeneric: "Failed to update staff account.",
        errNetwork: "Unable to connect to the server. Please retry.",
        successPrefix: "Account",
        successSuffix: "updated.",
      },
      resetModal: {
        title: "Reset staff password",
        closeLabel: "Close reset password dialog",
        newPasswordLabel: "New password",
        newPasswordPlaceholder: "Minimum 8 characters",
        showPassword: "Show password",
        hidePassword: "Hide password",
        cancel: "Cancel",
        submit: "Save password",
        submitting: "Saving...",
        errPassword: "New password must be at least 8 characters.",
        errGeneric: "Failed to reset password.",
        errNetwork: "Unable to connect to the server. Please retry.",
        successPrefix: "Password for",
        successSuffix: "updated.",
      },
      confirmModal: {
        disableTitle: "Disable staff account?",
        disableDesc:
          "This account will not be able to sign in until reactivated. Transaction history remains preserved.",
        disableBtn: "Yes, disable",
        rejectTitle: "Reject access request?",
        rejectDesc:
          "This Google sign-in request will be marked Rejected. You can still activate it later.",
        rejectBtn: "Yes, reject",
        deleteTitle: "Move account to archive?",
        deleteDesc:
          "This account will be disabled and moved to Archive. You can restore or permanently delete it there.",
        deleteBtn: "Yes, delete",
        cancel: "Cancel",
        processing: "Processing...",
      },
      messages: {
        approvedPrefix: "Access for",
        approvedSuffix: "activated.",
        rejectedPrefix: "Request for",
        rejectedSuffix: "rejected.",
        disabledPrefix: "Access for",
        disabledSuffix: "disabled.",
        deletedPrefix: "Account",
        deletedSuffix: "moved to archive.",
      },
    },
  },
};

const AdminLanguageContext = createContext({
  lang: "id",
  setLang: () => {},
  copy: ADMIN_COPY.id,
});

export function AdminLanguageProvider({ children }) {
  const [lang, setLangState] = useState("id");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(ADMIN_LANG_STORAGE_KEY);
      if (saved === "en" || saved === "id") setLangState(saved);
    } catch {}
  }, []);

  const setLang = useCallback((next) => {
    const normalized = next === "en" ? "en" : "id";
    setLangState(normalized);
    try {
      window.localStorage.setItem(ADMIN_LANG_STORAGE_KEY, normalized);
    } catch {}
  }, []);

  const value = useMemo(
    () => ({
      lang,
      setLang,
      copy: ADMIN_COPY[lang] || ADMIN_COPY.id,
    }),
    [lang, setLang]
  );

  return (
    <AdminLanguageContext.Provider value={value}>
      {children}
    </AdminLanguageContext.Provider>
  );
}

export function useAdminLanguage() {
  return useContext(AdminLanguageContext);
}
