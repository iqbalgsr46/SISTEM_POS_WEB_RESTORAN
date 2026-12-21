"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { signIn, signOut, useSession } from "next-auth/react";
import {
  CheckCircle2,
  Loader2,
  Clock,
  ShieldAlert,
  RefreshCw,
  LogOut,
  Eye,
  EyeOff,
  Lock,
  User,
} from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const { data: session, status, update } = useSession();
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isCredLoading, setIsCredLoading] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [credError, setCredError] = useState('');
  const [toastMessage, setToastMessage] = useState('');
  const [toastTone, setToastTone] = useState('success');
  const [hadOAuthError, setHadOAuthError] = useState(false);
  const account = session?.user?.account;

  const targetWorkspace = {
    admin: '/admin',
    cashier: '/pos',
    kitchen: '/kitchen',
  }[account?.role] || '/staff/login';

  useEffect(() => {
    router.prefetch('/admin');
    router.prefetch('/pos');
    router.prefetch('/kitchen');

    const params = new URLSearchParams(window.location.search);
    if (params.has('logged_out')) {
      setToastTone('success');
      setToastMessage('Anda telah berhasil keluar dari sistem.');
      signOut({ redirect: false });
      return;
    }
    if (params.has('error')) {
      const code = params.get('error');
      setHadOAuthError(true);
      setToastTone('error');
      setToastMessage(
        code === 'OAuthCallback'
          ? 'Sesi login Google kedaluwarsa atau berpindah domain. Silakan klik Masuk dengan Google lagi.'
          : 'Login ditolak atau konfigurasi Google belum sesuai. Hubungi admin.'
      );
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [router]);

  // Langsung arahkan ke halaman ruang kerja jika akun sudah disetujui (kecuali baru saja logout atau sedang ada error OAuth)
  useEffect(() => {
    const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const isLoggedOut = Boolean(params?.has('logged_out'));
    const hasError = hadOAuthError || Boolean(params?.has('error'));
    if (!isLoggedOut && !hasError && status === 'authenticated' && account?.status === 'approved') {
      router.replace(targetWorkspace);
    }
  }, [status, account?.status, targetWorkspace, router, hadOAuthError]);

  // Tombol login memulai OAuth Google, lalu kembali ke halaman ini untuk pemeriksaan status akun.
  const handleGoogleSignIn = () => {
    setCredError('');
    setHadOAuthError(false);
    setToastMessage('');
    setIsGoogleLoading(true);
    signIn('google', { callbackUrl: '/staff/login' });
  };

  // Login staf lokal dengan Username & Password buatan Admin (diverifikasi via HMAC + bcrypt + rate limit).
  const handleCredentialsSignIn = async (e) => {
    e.preventDefault();
    if (isCredLoading || isGoogleLoading) return;
    setCredError('');
    const cleanUser = username.trim().toLowerCase();
    if (!cleanUser || !password) {
      setCredError('Username dan password wajib diisi.');
      return;
    }

    setIsCredLoading(true);
    try {
      const result = await signIn('credentials', {
        username: cleanUser,
        password,
        redirect: false,
      });
      if (result?.error) {
        const msg =
          result.error === 'CredentialsSignin'
            ? 'Username atau password salah.'
            : result.error;
        setCredError(msg);
        return;
      }
      if (result?.ok) {
        await update();
        router.refresh();
      }
    } catch {
      setCredError('Tidak dapat terhubung ke server login. Coba lagi.');
    } finally {
      setIsCredLoading(false);
    }
  };

  return (
    <div
      data-lenis-prevent="true"
      className="min-h-screen w-full relative overflow-hidden bg-[#FAF7F2] font-sans text-[#161616] flex items-center justify-center select-none"
    >
      {/* Tombol Kembali ke Halaman Sebelumnya (Pojok Kiri Atas, Clean & Ringkas) */}
      <button
        type="button"
        onClick={() => {
          if (typeof window !== "undefined" && window.history.length > 1) {
            router.back();
          } else {
            router.push("/");
          }
        }}
        aria-label="Kembali ke halaman sebelumnya"
        className="fixed top-5 left-5 z-50 px-3.5 py-1.5 rounded-full bg-white/90 hover:bg-white text-neutral-800 text-xs font-semibold shadow-sm hover:shadow transition-all border border-black/10 active:scale-95 backdrop-blur-sm cursor-pointer"
      >
        <span>Kembali</span>
      </button>

      {/* Toast Notifikasi Bersih */}
      {toastMessage && (
        <div
          role={toastTone === 'error' ? 'alert' : 'status'}
          className="fixed top-6 left-1/2 -translate-x-1/2 z-[100] bg-[#161616] text-white text-xs font-medium px-5 py-2.5 rounded-full shadow-2xl flex items-center gap-2 border border-white/10 animate-fade-in"
        >
          {toastTone === 'error' ? (
            <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-[#70B92B] shrink-0" />
          )}
          <span>{toastMessage}</span>
        </div>
      )}

      {/* ========================================================= */}
      {/* 1. LATAR BELAKANG LENGKUNGAN KUNING & PUTIH PERSIS        */}
      {/* ========================================================= */}
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
        <svg
          className="w-full h-full"
          viewBox="0 0 1000 1000"
          preserveAspectRatio="none"
          fill="none"
        >
          <path
            d="M 0 0 L 1000 0 L 1000 65 C 560 90, 270 460, 0 980 L 0 1000 L 0 0 Z"
            fill="#F5A623"
          />
        </svg>
      </div>

      {/* ========================================================= */}
      {/* 2. DOODLE ZIG-ZAG KILAT & SENI OUTLINE SAYURAN / WRAP     */}
      {/* ========================================================= */}
      {/* Kilat 1: Kiri Atas di Bidang Kuning */}
      <svg
        className="absolute top-8 left-6 sm:left-12 w-8 h-8 z-20 pointer-events-none"
        viewBox="0 0 28 28"
        fill="none"
      >
        <path
          d="M4 6 L16 11 L10 13 L22 22"
          stroke="#161616"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      {/* Kilat 2: Tengah Atas di Bidang Kuning */}
      <svg
        className="hidden sm:block absolute top-7 left-[46%] w-8 h-8 z-20 pointer-events-none"
        viewBox="0 0 28 28"
        fill="none"
      >
        <path
          d="M6 4 L18 10 L12 12 L24 22"
          stroke="#161616"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      {/* Kilat 3: Di Area Terbuka Kanan Doodle */}
      <svg
        className="hidden lg:block absolute top-[36%] left-[44%] w-7 h-7 z-20 pointer-events-none"
        viewBox="0 0 28 28"
        fill="none"
      >
        <path
          d="M4 5 L14 9 L9 11 L19 19"
          stroke="#161616"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      {/* Kilat 4: Bawah Dekat Tengah di Bidang Putih */}
      <svg
        className="hidden md:block absolute bottom-8 left-[45%] w-7 h-7 z-20 pointer-events-none"
        viewBox="0 0 28 28"
        fill="none"
      >
        <path
          d="M5 6 L15 11 L10 12 L20 21"
          stroke="#161616"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      {/* Kilat 5: Sisi Kanan Form (Aksen Kuning Emas) */}
      <svg
        className="absolute top-[48%] sm:top-[52%] right-6 sm:right-16 w-7 h-7 z-20 pointer-events-none"
        viewBox="0 0 28 28"
        fill="none"
      >
        <path
          d="M4 5 L15 10 L10 12 L21 20"
          stroke="#F5A623"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      {/* Seni Outline Mangkuk Mie Terangkat Sumpit Penuh */}
      <div className="hidden md:block absolute top-[5%] lg:top-[5.5%] xl:top-[6%] -left-[50px] lg:-left-[70px] xl:-left-[85px] w-[640px] lg:w-[720px] xl:w-[760px] h-[550px] lg:h-[620px] xl:h-[655px] z-5 pointer-events-none opacity-95">
        <Image
          src="/images/doodle-bowl-noodle-full.svg"
          alt="Doodle Mangkuk Mie Terangkat Sumpit Lengkap"
          width={720}
          height={620}
          unoptimized
          priority
          className="w-full h-full object-contain object-left"
        />
      </div>

      {/* Daun Botanik di Sudut Kanan Atas */}
      <svg
        className="absolute top-2 right-10 sm:right-14 w-24 h-24 sm:w-28 sm:h-28 z-10 pointer-events-none opacity-85 rotate-[-20deg]"
        viewBox="0 0 100 100"
        fill="none"
      >
        <path
          d="M10 90 Q30 40, 85 15 Q70 65, 10 90 Z"
          fill="#527926"
          opacity="0.85"
        />
        <path
          d="M10 90 Q40 50, 85 15"
          stroke="#395517"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M35 62 Q50 65, 60 55"
          stroke="#395517"
          strokeWidth="1.2"
        />
        <path
          d="M50 45 Q65 48, 72 38"
          stroke="#395517"
          strokeWidth="1.2"
        />
      </svg>

      {/* Tekstur Daun Selada Organik di Sudut Kanan Bawah */}
      <svg
        className="absolute -bottom-10 -right-10 w-52 h-52 sm:w-64 sm:h-64 z-10 pointer-events-none opacity-25"
        viewBox="0 0 200 200"
        fill="none"
      >
        <path
          d="M50 200 C30 160, 40 120, 80 90 C120 60, 160 70, 180 110 C200 150, 190 190, 150 200 Z"
          fill="#3F5524"
        />
      </svg>

      {/* ========================================================= */}
      {/* 3. STRIP VERTIKAL DENGAN FOTO KULINER REDUP SESUAI REFERENSI */}
      {/* ========================================================= */}
      <div className="hidden md:flex flex-col justify-between items-center w-[170px] lg:w-[200px] xl:w-[220px] bg-[#0E0E10] h-full absolute left-[8%] lg:left-[10%] xl:left-[11%] top-0 z-10 pt-5 pb-7 shadow-2xl overflow-hidden">
        {/* Foto Suasana Kuliner yang Dibuat Redup */}
        <div className="absolute inset-0 pointer-events-none z-0">
          <Image
            src="/images/strip-bg-dimmed.png"
            alt="Suasana Kuliner Redup Latar Strip"
            fill
            sizes="(max-width: 1280px) 200px, 220px"
            priority
            unoptimized
            className="object-cover opacity-60"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#0E0E10]/85 via-transparent to-[#0E0E10]/90" />
        </div>

        {/* Logo Resmi Mie Elon Musk di Puncak Strip */}
        <div className="relative z-10 flex flex-col items-center text-center px-2 select-none">
          <div className="w-12 h-12 rounded-full bg-white p-0.5 mb-2 ring-2 ring-[#F5A623]/80 shadow-lg overflow-hidden flex items-center justify-center">
            <Image
              src="/images/logo-mie-elon-musk-bw.jpg"
              alt="Logo Mie Elon Musk Cikarang"
              width={48}
              height={48}
              priority
              unoptimized
              className="w-full h-full object-contain rounded-full"
            />
          </div>
          <span className="text-white text-[10px] tracking-[0.25em] font-semibold uppercase leading-tight drop-shadow-sm">
            MIE ELON MUSK
          </span>
          <span className="text-[#9CA3AF] text-[8.5px] tracking-wider uppercase mt-0.5">
            Outlet Cikarang
          </span>
        </div>

        {/* Info Versi POS di Dasar Strip */}
        <div className="relative z-10 text-[9px] text-[#9CA3AF] tracking-wider uppercase font-medium">
          POS v2.4
        </div>
      </div>

      {/* ========================================================= */}
      {/* 3.1 KLUSTER 3 MANGKUK MIE RAPAT (SESUAI REFERENSI)        */}
      {/* ========================================================= */}
      <div className="hidden md:block absolute top-[11.5%] lg:top-[12%] xl:top-[12.5%] left-[3%] lg:left-[4.5%] xl:left-[5.5%] z-20 pointer-events-none w-[330px] lg:w-[390px] xl:w-[440px] h-[520px] lg:h-[600px] xl:h-[660px]">
        {/* Mangkuk 1 (Atas) — Elon Dark Matter */}
        <div className="absolute top-[4%] left-[6%] w-[82%] drop-shadow-[0_24px_42px_rgba(0,0,0,0.55)] z-30 transition-transform duration-500 hover:scale-105 pointer-events-auto">
          <Image
            src="/images/menu/elon-dark-matter.png"
            alt="Elon Dark Matter"
            width={360}
            height={277}
            priority
            unoptimized
            className="w-full h-auto object-contain"
          />
        </div>

        {/* Mangkuk 2 (Tengah) — Tesla Reactor */}
        <div className="absolute top-[44%] left-[42%] w-[60%] drop-shadow-[0_20px_35px_rgba(0,0,0,0.5)] z-20 transition-transform duration-500 hover:scale-105 pointer-events-auto">
          <Image
            src="/images/menu/tesla-reactor.png"
            alt="Tesla Reactor"
            width={260}
            height={200}
            unoptimized
            className="w-full h-auto object-contain"
          />
        </div>

        {/* Mangkuk 3 (Bawah) — Mars Colony Curry */}
        <div className="absolute top-[60%] left-[2%] w-[52%] drop-shadow-[0_18px_32px_rgba(0,0,0,0.45)] z-10 transition-transform duration-500 hover:scale-105 pointer-events-auto">
          <Image
            src="/images/menu/mars-colony-curry.png"
            alt="Mars Colony Curry"
            width={220}
            height={170}
            unoptimized
            className="w-full h-auto object-contain"
          />
        </div>
      </div>

      {/* ========================================================= */}
      {/* 4. FORM LOGIN                                              */}
      {/* ========================================================= */}
      <div className="relative z-30 w-full max-w-[360px] sm:max-w-[390px] mx-auto px-6 py-8 md:py-0 md:ml-[54%] lg:ml-[56%] xl:ml-[58%] translate-y-7 md:translate-y-10">
        <div className="space-y-6 bg-white/80 md:bg-transparent backdrop-blur-xs md:backdrop-blur-none p-6 md:p-0 rounded-3xl md:rounded-none shadow-xl md:shadow-none border border-white/50 md:border-none">
          {/* Judul Form */}
          <div className="text-center">
            <h1 className="text-2xl sm:text-[26px] font-black uppercase tracking-tight text-[#161616]">
              SELAMAT DATANG!
            </h1>
            <p className="text-[11px] font-medium text-[#8F949A] mt-1">
              Portal Akses POS, Kitchen & Admin Mie Elon Musk
            </p>
          </div>

          {/* KONDISI 1: SUDAH DISETUJUI -> LANGSUNG MENGALIHKAN TANPA KARTU TUNGGU */}
          {status === 'authenticated' && account?.status === 'approved' ? (
            <div className="flex flex-col items-center justify-center py-6 text-center space-y-3 bg-white/90 rounded-2xl p-6 shadow-sm border border-neutral-100">
              <Loader2 className="w-7 h-7 animate-spin text-[#F5A623]" />
              <div>
                <p className="text-sm font-bold text-neutral-800">
                  Mengalihkan ke Ruang Kerja {account.role === 'kitchen' ? 'Dapur' : account.role === 'cashier' ? 'Kasir' : 'Admin'}...
                </p>
                <p className="text-xs text-neutral-500 mt-0.5">Memuat antarmuka sistem</p>
              </div>
            </div>
          ) : status === 'authenticated' && account?.status === 'pending' ? (
            /* KONDISI 2: BARU DAFTAR -> MENUNGGU PERSETUJUAN ADMIN */
            <div role="status" className="rounded-2xl bg-white p-5 shadow-md border border-amber-200/80 space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-amber-100 flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4 text-amber-600 animate-pulse" />
                </div>
                <div>
                  <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-800">
                    Menunggu Persetujuan Admin
                  </span>
                  <p className="text-xs font-semibold text-slate-800 mt-0.5 break-all">{session?.user?.email}</p>
                </div>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Pendaftaran akun staf berhasil diterima. Silakan hubungi <strong>Admin Outlet</strong> untuk menyetujui akun dan menentukan peran Anda (Kasir / Dapur).
              </p>
              <div className="pt-1 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="w-full h-9 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-all active:scale-98 shadow-sm cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Cek Status Persetujuan</span>
                </button>
                <button
                  type="button"
                  onClick={() => signOut({ callbackUrl: '/staff/login' })}
                  className="w-full h-9 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center justify-center gap-2 transition-all active:scale-98 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5 text-slate-400" />
                  <span>Keluar / Ganti Akun</span>
                </button>
              </div>
            </div>
          ) : status === 'authenticated' && (account?.status === 'rejected' || account?.status === 'disabled') ? (
            /* KONDISI 3: AKUN DITOLAK ATAU DINONAKTIFKAN */
            <div role="status" className="rounded-2xl bg-white p-5 shadow-md border border-red-200 space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-4 h-4 text-red-600" />
                </div>
                <div>
                  <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-red-100 text-red-800">
                    {account.status === 'rejected' ? 'Akses Ditolak' : 'Akun Dinonaktifkan'}
                  </span>
                  <p className="text-xs font-semibold text-slate-800 mt-0.5 break-all">{session?.user?.email}</p>
                </div>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Akses ke sistem staf ditolak atau dinonaktifkan oleh Administrator. Hubungi Manager Outlet jika memerlukan informasi lebih lanjut.
              </p>
              <button
                type="button"
                onClick={() => signOut({ callbackUrl: '/staff/login' })}
                className="w-full h-9 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center justify-center gap-2 transition-all active:scale-98 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5 text-slate-400" />
                <span>Keluar / Ganti Akun</span>
              </button>
            </div>
          ) : (
            /* KONDISI 4: BELUM LOGIN (DUAL LOGIN: USERNAME/PASSWORD + GOOGLE) */
            <div className="space-y-3.5">
              <form onSubmit={handleCredentialsSignIn} className="space-y-2.5 md:rounded-2xl md:bg-[#FAF7F2]/85 md:p-3.5 md:backdrop-blur-[2px]" noValidate>
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-700">Username</span>
                  <div className="relative">
                    <User className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      autoComplete="username"
                      value={username}
                      onChange={(e) => {
                        setUsername(e.target.value);
                        if (credError) setCredError('');
                      }}
                      placeholder="Masukkan username"
                      maxLength={40}
                      disabled={isCredLoading || isGoogleLoading}
                      className="w-full h-10 pl-9 pr-3.5 rounded-xl border border-[#E5E7EB] bg-white text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#161616] transition-colors disabled:opacity-60"
                    />
                  </div>
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-700">Password</span>
                  <div className="relative">
                    <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (credError) setCredError('');
                      }}
                      placeholder="Masukkan password staf"
                      maxLength={128}
                      disabled={isCredLoading || isGoogleLoading}
                      className="w-full h-10 pl-9 pr-10 rounded-xl border border-[#E5E7EB] bg-white text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#161616] transition-colors disabled:opacity-60"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </label>

                {credError && (
                  <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-medium text-rose-700">
                    {credError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isCredLoading || isGoogleLoading || status === 'loading'}
                  className="w-full h-10 rounded-full bg-[#161616] hover:bg-black text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 shadow-xs transition-all active:scale-98 cursor-pointer disabled:opacity-60 disabled:cursor-wait"
                >
                  {isCredLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Memverifikasi...</span>
                    </>
                  ) : (
                    <span>Masuk Staf</span>
                  )}
                </button>
              </form>

              <div className="flex items-center gap-2.5 py-0.5">
                <span className="h-px flex-1 bg-slate-200" />
                <span className="text-[10.5px] font-semibold text-slate-400 uppercase tracking-wider">atau</span>
                <span className="h-px flex-1 bg-slate-200" />
              </div>

              {/* Tombol Login Google Asli */}
              <div>
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={isGoogleLoading || isCredLoading || status === "loading"}
                  className="w-full h-10 px-4 rounded-full border border-[#E5E7EB] bg-white hover:bg-[#F9FAFB] hover:border-neutral-300 flex items-center justify-center gap-2.5 text-xs sm:text-sm font-semibold text-[#374151] shadow-2xs transition-all active:scale-98 cursor-pointer disabled:opacity-60 disabled:cursor-wait group"
                >
                  {isGoogleLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[#4285F4]" />
                  ) : (
                    <svg className="w-4 h-4 group-hover:scale-105 transition-transform" viewBox="0 0 24 24">
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                      />
                    </svg>
                  )}
                  <span>{isGoogleLoading ? "Menghubungkan..." : "Masuk dengan Google"}</span>
                </button>
              </div>

              {/* Tautan Hubungi Manager */}
              <p className="text-[11px] text-[#6B7280] text-center pt-1">
                Akun staf baru dibuat oleh Admin.{" "}
                <a
                  href="#register"
                  onClick={(e) => {
                    e.preventDefault();
                    setToastMessage("Untuk akun username/password, hubungi Admin Outlet. Atau masuk dengan Google untuk pengajuan akses baru.");
                  }}
                  className="text-[#70B92B] font-semibold hover:underline cursor-pointer"
                >
                  Info Akses
                </a>
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
