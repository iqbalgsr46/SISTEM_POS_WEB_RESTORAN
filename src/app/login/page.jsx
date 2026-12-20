"use client";

import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, Loader2, ShieldCheck } from "lucide-react";
import { CustomerAuthShell } from "@/components/auth/customer-auth-shell";
import { useCustomerAuth } from "@/components/providers/customer-auth-provider";
import { safeNextUrl } from "@/lib/safe-next-url";

const ERROR_MESSAGES = {
  cancelled: "Login Google dibatalkan. Kamu tetap bisa melanjutkan pemesanan tanpa login.",
  invalid_state: "Sesi login Google sudah berakhir atau tidak valid. Silakan coba lagi.",
  token_exchange: "Gagal memverifikasi login dengan Google. Pastikan redirect URI Google sudah sesuai.",
  profile: "Gagal mengambil informasi profil dari Google. Silakan coba lagi.",
  unverified_email: "Email pada akun Google ini belum terverifikasi.",
  forbidden: "Akun ini tidak dapat digunakan sebagai akun pelanggan.",
  config: "Konfigurasi Google Login belum lengkap. Hubungi pengelola website.",
  server: "Terjadi gangguan pada layanan login. Silakan coba beberapa saat lagi.",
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

export function CustomerGoogleAuthView({ mode = "login" }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { customer, loading: authLoading } = useCustomerAuth();

  const nextParam = searchParams.get("next");
  const errorCode = searchParams.get("error");
  const redirectTarget = safeNextUrl(nextParam, "/");
  const oauthNext = safeNextUrl(nextParam, "/profile");
  const [starting, setStarting] = useState(false);

  const isRegister = mode === "register";
  const alternateHref = isRegister
    ? nextParam ? `/login?next=${encodeURIComponent(redirectTarget)}` : "/login"
    : nextParam ? `/register?next=${encodeURIComponent(redirectTarget)}` : "/register";

  useEffect(() => {
    if (!authLoading && customer) {
      router.replace(safeNextUrl(nextParam, "/profile"));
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

  const errorMessage = errorCode ? ERROR_MESSAGES[errorCode] || ERROR_MESSAGES.server : "";

  return (
    <CustomerAuthShell
      title={isRegister ? "DAFTAR AKUN" : "MASUK AKUN"}
      subtitle="Gunakan akun Google terverifikasi untuk menyimpan riwayat pesanan dan mempercepat checkout."
      backHref={nextParam ? redirectTarget : "/"}
    >
      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMessage}</span>
        </div>
      )}

      <div className="rounded-2xl bg-[#FAF7F2] border border-black/5 px-4 py-3 flex items-start gap-2.5">
        <ShieldCheck className="w-4 h-4 text-[#527926] shrink-0 mt-0.5" />
        <p className="text-xs leading-relaxed text-neutral-700">
          Tanpa password dan tanpa kode OTP. Email diverifikasi langsung oleh Google agar data akun tetap valid.
        </p>
      </div>

      <button
        type="button"
        onClick={handleGoogleSignIn}
        disabled={starting || authLoading}
        className="w-full h-11 px-4 rounded-full border border-neutral-200 bg-white hover:bg-neutral-50 hover:border-neutral-300 flex items-center justify-center gap-2.5 text-sm font-semibold text-neutral-800 shadow-xs transition active:scale-[0.98] disabled:opacity-60 disabled:cursor-wait cursor-pointer"
      >
        {starting ? <Loader2 className="w-4 h-4 animate-spin text-[#4285F4]" /> : <GoogleIcon />}
        <span>{starting ? "Menghubungkan ke Google..." : "Lanjutkan dengan Google"}</span>
      </button>

      <div className="pt-1 space-y-3 text-center">
        <p className="text-xs text-neutral-600">
          {isRegister ? "Sudah punya akun? " : "Belum punya akun? "}
          <Link
            href={alternateHref}
            className="font-semibold text-[#161616] underline decoration-[#F5A623] decoration-2 underline-offset-2 hover:text-black"
          >
            {isRegister ? "Masuk" : "Daftar sekarang"}
          </Link>
        </p>

        <div className="flex items-center gap-3">
          <div className="h-px flex-1 bg-neutral-200" />
          <span className="text-[11px] font-medium text-neutral-400">atau</span>
          <div className="h-px flex-1 bg-neutral-200" />
        </div>

        <button
          type="button"
          onClick={handleContinueWithoutLogin}
          className="w-full h-10 rounded-full border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-800 text-xs font-semibold transition active:scale-[0.98] cursor-pointer"
        >
          Lanjutkan tanpa login
        </button>

        <p className="text-[11px] text-neutral-500 leading-relaxed">
          Nomor WhatsApp bersifat opsional dan dapat disimpan kapan saja di halaman profil untuk pengisian otomatis saat checkout.
        </p>
      </div>
    </CustomerAuthShell>
  );
}

export default function CustomerLoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FAF7F2]" />}>
      <CustomerGoogleAuthView mode="login" />
    </Suspense>
  );
}
