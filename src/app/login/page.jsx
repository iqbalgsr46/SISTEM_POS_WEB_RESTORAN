"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, History, Loader2, QrCode, Sparkles, Zap } from "lucide-react";
import { CustomerAuthShell } from "@/components/auth/customer-auth-shell";
import { useCustomerAuth } from "@/components/providers/customer-auth-provider";
import { safeNextUrl } from "@/lib/safe-next-url";
import { saveOrderingLanguage, useOrderingLanguage } from "@/lib/ordering-language";

const COPY = {
  id: {
    badge: "Akun Pelanggan",
    back: "Kembali",
    title: "Masuk Pelanggan",
    subtitle: "Masuk cepat dengan Google untuk pengalaman pesan takeaway yang lebih praktis.",
    perks: [
      { key: "history", text: "Riwayat pesanan tersimpan otomatis" },
      { key: "fast", text: "Checkout lebih cepat tanpa ketik ulang" },
      { key: "promo", text: "Info promo & menu terbaru (opsional)" },
    ],
    googleBtn: "Lanjutkan dengan Google",
    googleConnecting: "Menghubungkan ke Google...",
    or: "atau",
    guestBtn: "Pesan Takeaway Tanpa Login",
    guestBtnNext: "Lanjutkan Tanpa Login",
    dineInHint: "Untuk Dine-In, cukup scan barcode QR langsung di meja.",
    errors: {
      cancelled: "Login Google dibatalkan. Kamu tetap bisa memesan Takeaway tanpa login.",
      invalid_state: "Sesi login Google berakhir atau tidak valid. Silakan coba lagi.",
      token_exchange: "Gagal memverifikasi login dengan Google. Silakan coba lagi.",
      profile: "Gagal mengambil profil dari Google. Silakan coba lagi.",
      unverified_email: "Email pada akun Google ini belum terverifikasi.",
      forbidden: "Akun ini tidak dapat digunakan sebagai akun pelanggan.",
      config: "Konfigurasi Google Login belum lengkap. Hubungi pengelola outlet.",
      server: "Terjadi gangguan pada layanan login. Silakan coba beberapa saat lagi.",
    },
  },
  en: {
    badge: "Customer Account",
    back: "Back",
    title: "Customer Sign In",
    subtitle: "Sign in quickly with Google for a faster takeaway ordering experience.",
    perks: [
      { key: "history", text: "Automatic order history saved" },
      { key: "fast", text: "Faster checkout without retyping details" },
      { key: "promo", text: "Latest promos & menu updates (optional)" },
    ],
    googleBtn: "Continue with Google",
    googleConnecting: "Connecting to Google...",
    or: "or",
    guestBtn: "Order Takeaway as Guest",
    guestBtnNext: "Continue Without Signing In",
    dineInHint: "For Dine-In, simply scan the QR code at your table.",
    errors: {
      cancelled: "Google sign-in was cancelled. You can still order Takeaway as a guest.",
      invalid_state: "Google sign-in session expired or is invalid. Please try again.",
      token_exchange: "Could not verify Google sign-in. Please try again.",
      profile: "Could not retrieve your Google profile. Please try again.",
      unverified_email: "Your Google account email is not verified.",
      forbidden: "This account cannot be used as a customer account.",
      config: "Google Login is not fully configured. Please contact the outlet.",
      server: "Login service is temporarily unavailable. Please try again shortly.",
    },
  },
};

function GoogleIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
    </svg>
  );
}

const PERK_ICONS = {
  history: History,
  fast: Zap,
  promo: Sparkles,
};

export function CustomerGoogleAuthView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { customer, loading: authLoading } = useCustomerAuth();
  const { lang } = useOrderingLanguage();
  const t = COPY[lang] || COPY.id;

  const nextParam = searchParams.get("next");
  const errorCode = searchParams.get("error");
  const redirectTarget = safeNextUrl(nextParam, "/");
  const oauthNext = safeNextUrl(nextParam, "/takeaway");
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    if (!authLoading && customer) {
      router.replace(safeNextUrl(nextParam, "/takeaway"));
    }
  }, [authLoading, customer, nextParam, router]);

  const handleGoogleSignIn = () => {
    setStarting(true);
    const startUrl = `/api/customer/google/start?next=${encodeURIComponent(oauthNext)}`;
    window.location.href = startUrl;
  };

  const handleContinueWithoutLogin = () => {
    if (nextParam) {
      router.push(redirectTarget);
      return;
    }
    router.push("/takeaway");
  };

  const errorMessage = errorCode ? t.errors[errorCode] || t.errors.server : "";

  return (
    <CustomerAuthShell
      title={t.title}
      subtitle={t.subtitle}
      backHref={nextParam ? redirectTarget : "/"}
      backLabel={t.back}
      badgeLabel={t.badge}
      lang={lang}
      onSelectLang={saveOrderingLanguage}
    >
      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* 3 Manfaat Singkat */}
      <ul className="rounded-2xl bg-[#FAF7F2] border border-black/5 px-4 py-3.5 space-y-2.5">
        {t.perks.map(({ key, text }) => {
          const Icon = PERK_ICONS[key];
          return (
            <li key={key} className="flex items-center gap-2.5 text-xs font-medium text-neutral-800">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FFD600]/30 text-[#161616]">
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
              <span>{text}</span>
            </li>
          );
        })}
      </ul>

      {/* Tombol Utama: Google */}
      <button
        type="button"
        onClick={handleGoogleSignIn}
        disabled={starting || authLoading}
        className="w-full h-11 px-4 rounded-full border border-neutral-300 bg-white hover:bg-neutral-50 hover:border-neutral-400 flex items-center justify-center gap-2.5 text-sm font-bold text-neutral-900 shadow-xs transition active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD600] disabled:opacity-60 disabled:cursor-wait cursor-pointer"
      >
        {starting ? <Loader2 className="w-4 h-4 animate-spin text-[#4285F4]" /> : <GoogleIcon />}
        <span>{starting ? t.googleConnecting : t.googleBtn}</span>
      </button>

      {/* Pemisah & CTA Takeaway Tanpa Login */}
      <div className="space-y-3 text-center">
        <div className="flex items-center gap-3">
          <div className="h-px flex-1 bg-neutral-200" />
          <span className="text-[11px] font-medium text-neutral-400">{t.or}</span>
          <div className="h-px flex-1 bg-neutral-200" />
        </div>

        <button
          type="button"
          onClick={handleContinueWithoutLogin}
          className="w-full h-10 rounded-full bg-[#161616] hover:bg-black text-[#FFD600] text-xs font-bold transition active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD600] cursor-pointer"
        >
          {nextParam ? t.guestBtnNext : t.guestBtn}
        </button>

        <p className="inline-flex items-center justify-center gap-1.5 text-[11px] text-neutral-500 leading-relaxed">
          <QrCode className="w-3.5 h-3.5 shrink-0 text-neutral-400" aria-hidden="true" />
          <span>{t.dineInHint}</span>
        </p>
      </div>
    </CustomerAuthShell>
  );
}

export default function CustomerLoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FAF7F2]" />}>
      <CustomerGoogleAuthView />
    </Suspense>
  );
}
