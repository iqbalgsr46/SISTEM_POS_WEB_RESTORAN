"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Globe,
  Loader2,
  LogOut,
  Mail,
  Phone,
  ReceiptText,
  Save,
  ShieldCheck,
  ShoppingBag,
  User,
} from "lucide-react";
import { SiteHeader } from "@/components/layout/site-header";
import { useCustomerAuth } from "@/components/providers/customer-auth-provider";
import { CustomerOrdersList } from "@/components/customer/customer-orders-list";
import { getCustomerInitials } from "@/lib/safe-next-url";
import { readOrderingLanguage, saveOrderingLanguage } from "@/lib/ordering-language";

function LanguagePreferenceCard({ lang, onSelect }) {
  return (
    <section className="rounded-3xl bg-white border border-black/10 p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-full bg-[#F5A623]/20 flex items-center justify-center shrink-0">
          <Globe className="w-5 h-5 text-[#161616]" />
        </div>
        <div>
          <h2 className="text-sm font-bold text-neutral-900">Bahasa Tampilan Pemesanan</h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            Atur bahasa header halaman Takeaway dan Dine-In.
          </p>
        </div>
      </div>

      <div role="group" aria-label="Pilih bahasa pemesanan" className="inline-flex rounded-full bg-[#FAF7F2] border border-black/10 p-1 shrink-0 self-start sm:self-auto">
        {[
          { code: "id", label: "Indonesia" },
          { code: "en", label: "English" },
        ].map((option) => {
          const active = lang === option.code;
          return (
            <button
              key={option.code}
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(option.code)}
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                active
                  ? "bg-[#161616] text-[#F5A623] shadow-xs"
                  : "text-neutral-600 hover:text-neutral-900"
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </section>
  );
}

export default function CustomerProfilePage() {
  const router = useRouter();
  const { customer, loading, setCustomer, logout } = useCustomerAuth();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", message: "" });
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [lang, setLang] = useState("id");

  useEffect(() => {
    setLang(readOrderingLanguage());
  }, []);

  useEffect(() => {
    if (!customer) return;
    setName(customer.name || "");
    setPhone(customer.phone || "");
    setAvatarFailed(false);
  }, [customer]);

  const handleLanguageSelect = (nextLang) => {
    setLang(saveOrderingLanguage(nextLang));
  };

  const handleSaveProfile = async (event) => {
    event.preventDefault();
    setFeedback({ type: "", message: "" });
    setSaving(true);
    try {
      const response = await fetch("/api/customer/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ name: name.trim(), phone: phone.trim() }),
      });
      const data = await response.json();
      if (!response.ok) {
        const firstErr = data?.errors ? Object.values(data.errors).flat()[0] : null;
        setFeedback({ type: "error", message: firstErr || data?.message || "Gagal menyimpan profil." });
        return;
      }
      setCustomer(data.customer);
      setFeedback({ type: "success", message: "Profil berhasil disimpan. Data akan terisi otomatis saat checkout." });
    } catch {
      setFeedback({ type: "error", message: "Tidak dapat terhubung ke server." });
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    router.push("/");
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#161616]">
      <SiteHeader />

      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-2 text-neutral-500">
            <Loader2 className="w-7 h-7 animate-spin text-[#F5A623]" />
            <p className="text-xs font-medium">Memuat profil pelanggan...</p>
          </div>
        ) : !customer ? (
          <>
            <div className="rounded-3xl bg-white border border-black/10 p-8 text-center space-y-4 shadow-xs">
              <div className="w-12 h-12 rounded-full bg-[#F5A623]/20 flex items-center justify-center mx-auto">
                <User className="w-6 h-6 text-[#161616]" />
              </div>
              <div>
                <h1 className="font-display text-xl font-black uppercase">Masuk untuk melihat profil</h1>
                <p className="text-xs text-neutral-500 mt-1">
                  Kamu tetap bisa memesan tanpa login, atau masuk dengan Google untuk melihat profil dan riwayat pesananmu.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <Link
                  href="/login?next=/profile"
                  className="rounded-full bg-[#161616] px-6 py-2.5 text-xs font-bold text-[#F5A623] hover:bg-neutral-800 transition"
                >
                  Masuk dengan Google
                </Link>
                <Link
                  href="/takeaway"
                  className="rounded-full border border-neutral-300 bg-white px-5 py-2.5 text-xs font-semibold text-neutral-800 hover:bg-neutral-50 transition"
                >
                  Lanjutkan tanpa login
                </Link>
              </div>
            </div>

            <LanguagePreferenceCard lang={lang} onSelect={handleLanguageSelect} />
          </>
        ) : (
          <>
            <section className="rounded-3xl bg-white border border-black/10 p-5 sm:p-7 shadow-xs space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-[#161616] text-[#F5A623] flex items-center justify-center font-display text-xl font-black shrink-0 overflow-hidden">
                    {customer.avatarUrl && !avatarFailed ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={customer.avatarUrl}
                        alt={customer.name}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                        onError={() => setAvatarFailed(true)}
                      />
                    ) : (
                      getCustomerInitials(customer.name)
                    )}
                  </div>
                  <div className="min-w-0">
                    <h1 className="font-display text-xl sm:text-2xl font-black text-neutral-900 truncate">
                      {customer.name}
                    </h1>
                    <p className="text-xs font-medium text-neutral-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                      <span>Pelanggan Mie Elon Musk</span>
                      {customer.emailVerified && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                          <ShieldCheck className="w-3 h-3" />
                          Terverifikasi Google
                        </span>
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    href="/takeaway"
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#F5A623] px-4 py-2 text-xs font-bold text-black hover:brightness-95 transition"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    Pesan Takeaway
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-4 py-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 transition cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Keluar
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,0.85fr)] gap-3 border-t border-black/5 pt-5">
                <div className="rounded-2xl bg-[#FAF7F2] px-4 py-3 min-w-0">
                  <p className="text-[11px] font-medium text-neutral-500 flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5" /> Email
                  </p>
                  <p title={customer.email} className="text-xs sm:text-sm font-semibold text-neutral-900 mt-1 truncate">
                    {customer.email}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#FAF7F2] px-4 py-3 min-w-0">
                  <p className="text-[11px] font-medium text-neutral-500 flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5" /> WhatsApp
                  </p>
                  <p className="text-xs sm:text-sm font-semibold text-neutral-900 mt-1 truncate">
                    {customer.phone || "Belum diisi"}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#FAF7F2] px-4 py-3 min-w-0">
                  <p className="text-[11px] font-medium text-neutral-500 flex items-center gap-1.5">
                    <ReceiptText className="w-3.5 h-3.5" /> Total Pesanan
                  </p>
                  <p className="text-xs sm:text-sm font-semibold text-neutral-900 mt-1">
                    {customer.orderCount ?? 0} pesanan
                  </p>
                </div>
              </div>

              <form onSubmit={handleSaveProfile} className="border-t border-black/5 pt-5 space-y-3">
                <div>
                  <h2 className="text-sm font-bold text-neutral-900">Lengkapi Data Checkout</h2>
                  <p className="text-[11px] text-neutral-500 mt-0.5">
                    Simpan nama dan nomor WhatsApp (opsional) agar otomatis terisi saat memesan takeaway atau dine-in.
                  </p>
                </div>

                {feedback.message && (
                  <div
                    role="status"
                    className={`flex items-start gap-2 rounded-xl px-3.5 py-2.5 text-xs border ${
                      feedback.type === "success"
                        ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                        : "bg-red-50 border-red-200 text-red-700"
                    }`}
                  >
                    {feedback.type === "success" ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    )}
                    <span>{feedback.message}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label htmlFor="profile-name" className="block text-xs font-semibold text-neutral-800">
                      Nama lengkap
                    </label>
                    <input
                      id="profile-name"
                      type="text"
                      required
                      minLength={2}
                      maxLength={120}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full h-10 rounded-xl border border-neutral-200 bg-white px-3.5 text-sm text-neutral-900 focus:border-[#161616] focus:outline-none focus:ring-2 focus:ring-[#F5A623]/40 transition"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="profile-phone" className="block text-xs font-semibold text-neutral-800">
                      Nomor WhatsApp (Opsional)
                    </label>
                    <input
                      id="profile-phone"
                      type="tel"
                      placeholder="081234567890"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full h-10 rounded-xl border border-neutral-200 bg-white px-3.5 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-[#161616] focus:outline-none focus:ring-2 focus:ring-[#F5A623]/40 transition"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#161616] px-5 py-2 text-xs font-bold text-[#F5A623] hover:bg-neutral-800 transition disabled:opacity-60 disabled:cursor-wait cursor-pointer"
                  >
                    {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                    <span>{saving ? "Menyimpan..." : "Simpan Profil"}</span>
                  </button>
                </div>
              </form>
            </section>

            <LanguagePreferenceCard lang={lang} onSelect={handleLanguageSelect} />

            <section id="riwayat" className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-black uppercase text-neutral-900">Riwayat Pesanan</h2>
                <Link href="/orders" className="text-xs font-semibold text-neutral-600 hover:text-black underline underline-offset-2">
                  Lihat semua
                </Link>
              </div>
              <CustomerOrdersList />
            </section>
          </>
        )}
      </main>
    </div>
  );
}
