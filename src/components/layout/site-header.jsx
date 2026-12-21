"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCustomerAuth } from "@/components/providers/customer-auth-provider";
import { getCustomerInitials } from "@/lib/safe-next-url";
import { useOrderingLanguage } from "@/lib/ordering-language";
import { getLandingCopy } from "@/lib/landing-language.mjs";

export function SiteHeader() {
  const router = useRouter();
  const { customer, logout } = useCustomerAuth();
  const { lang, setLanguage } = useOrderingLanguage();
  const h = getLandingCopy(lang).header;
  const [isScrolled, setIsScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const menuRef = useRef(null);
  const toggleRef = useRef(null);

  useEffect(() => {
    setAvatarFailed(false);
  }, [customer?.avatarUrl]);

  useEffect(() => {
    if (!open) return;
    const outside = (event) => {
      if (!menuRef.current?.contains(event.target)) setOpen(false);
    };
    const keyboard = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", keyboard);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", keyboard);
    };
  }, [open]);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleLogout = async () => {
    setOpen(false);
    await logout();
    router.push("/");
  };

  return (
    <header
      className={`sticky top-0 z-50 w-full transition-colors duration-200 select-none ${
        isScrolled
          ? "bg-elon-yellow/95 backdrop-blur-md shadow-sm py-3.5"
          : "bg-elon-yellow py-4 sm:py-5"
      }`}
    >
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-8 flex items-center justify-between gap-2">
        {/* SISI KIRI: Brand Logo Resmi + Teks Bold Hitam */}
        <Link
          href="/"
          className="flex min-w-0 items-center gap-2 sm:gap-2.5 group focus:outline-none"
          aria-label={h.homeAriaLabel}
        >
          {/* Logo Resmi Mie Elon Musk */}
          <div className="h-9 w-9 sm:h-10 sm:w-10 overflow-hidden rounded-full bg-white ring-2 ring-white shadow-sm shrink-0">
            <Image
              src="/images/logo-mie-elon-musk-bw.jpg"
              alt="Logo Mie Elon Musk"
              width={80}
              height={80}
              unoptimized
              className="h-full w-full object-cover scale-[1.18] transition-transform duration-200 group-hover:scale-[1.24]"
              priority
            />
          </div>

          {/* Nama Brand Bold All-Caps */}
          <span className="font-display font-black truncate text-base min-[380px]:text-lg sm:text-2xl tracking-tight text-black leading-none uppercase">
            MIE ELON MUSK
          </span>
        </Link>

        {/* SISI KANAN: Toggle Bahasa ID/EN + Hamburger navigasi */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <div
            role="group"
            aria-label={h.langSwitchLabel}
            className="inline-flex h-9 items-center rounded-full border border-black/15 bg-black/5 p-0.5 text-[11px] font-bold"
          >
            {["id", "en"].map((code) => {
              const active = lang === code;
              return (
                <button
                  key={code}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setLanguage(code)}
                  className={`h-full rounded-full px-2.5 uppercase transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black ${
                    active
                      ? "bg-neutral-900 text-elon-yellow shadow-sm"
                      : "text-neutral-800 hover:text-black"
                  }`}
                >
                  {code}
                </button>
              );
            })}
          </div>

          <div
            className="relative flex items-center"
            ref={menuRef}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
            }}
          >
            <button
              ref={toggleRef}
              type="button"
              aria-label={open ? h.closeNav : h.openNav}
              aria-expanded={open}
              aria-controls="header-navigation"
              onClick={() => setOpen(!open)}
              className="relative z-10 w-11 h-11 rounded-full hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black transition-colors cursor-pointer"
            >
              <span className={`absolute left-3 w-5 h-0.5 bg-neutral-900 rounded-full transition-transform duration-300 motion-reduce:transition-none ${open ? "top-[21px] rotate-45" : "top-[15px]"}`} />
              <span className={`absolute left-3 top-[21px] w-5 h-0.5 bg-neutral-900 rounded-full transition-opacity duration-200 ${open ? "opacity-0" : "opacity-100"}`} />
              <span className={`absolute left-3 w-5 h-0.5 bg-neutral-900 rounded-full transition-transform duration-300 motion-reduce:transition-none ${open ? "top-[21px] -rotate-45" : "top-[27px]"}`} />
            </button>

            <nav
              id="header-navigation"
              aria-label={h.menuTitle}
              aria-hidden={!open}
              className={`absolute right-0 top-full mt-3 w-[290px] max-w-[calc(100vw-32px)] origin-top-right rounded-2xl bg-elon-yellow p-3 text-neutral-800 shadow-[0_16px_48px_rgba(0,0,0,0.14)] transition-[opacity,transform,visibility] duration-300 ease-out motion-reduce:transition-none ${open ? "visible scale-100 translate-y-0 opacity-100" : "invisible scale-95 -translate-y-2 opacity-0 pointer-events-none"}`}
            >
              <p className="px-3 pt-2 pb-2 text-xs font-medium text-neutral-700">{h.menuTitle}</p>

              {customer ? (
                <>
                  <Link
                    href="/profile"
                    tabIndex={open ? 0 : -1}
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-3 rounded-xl px-3 py-3 hover:bg-black/5 focus-visible:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-300 transition-colors"
                  >
                    <span className="w-9 h-9 rounded-full bg-neutral-900 text-elon-yellow flex items-center justify-center text-xs font-black shrink-0 overflow-hidden">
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
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold truncate">{customer.name}</span>
                      <span className="block mt-0.5 text-xs text-neutral-700">{h.viewProfile}</span>
                    </span>
                  </Link>

                  <div className="my-2 border-t border-black/10" />

                  <Link
                    href="/takeaway"
                    tabIndex={open ? 0 : -1}
                    onClick={() => setOpen(false)}
                    className="block rounded-xl px-3 py-3 hover:bg-black/5 focus-visible:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-300 transition-colors"
                  >
                    <span className="block text-sm font-semibold">{h.takeawayTitle}</span>
                    <span className="block mt-1 text-xs leading-relaxed text-neutral-700">{h.takeawayDesc}</span>
                  </Link>

                  <Link
                    href="/orders"
                    tabIndex={open ? 0 : -1}
                    onClick={() => setOpen(false)}
                    className="block rounded-xl px-3 py-3 hover:bg-black/5 focus-visible:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-300 transition-colors"
                  >
                    <span className="block text-sm font-semibold">{h.ordersTitle}</span>
                    <span className="block mt-1 text-xs leading-relaxed text-neutral-700">{h.ordersDesc}</span>
                  </Link>

                  <div className="my-2 border-t border-black/10" />

                  <button
                    type="button"
                    tabIndex={open ? 0 : -1}
                    onClick={handleLogout}
                    className="w-full text-left block rounded-xl px-3 py-2.5 text-sm font-semibold text-neutral-900 hover:bg-black/5 focus-visible:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-300 transition-colors cursor-pointer"
                  >
                    {h.logout}
                  </button>
                </>
              ) : (
                <>
                  <Link
                    href="/takeaway"
                    tabIndex={open ? 0 : -1}
                    onClick={() => setOpen(false)}
                    className="block rounded-xl px-3 py-3 hover:bg-black/5 focus-visible:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-300 transition-colors"
                  >
                    <span className="block text-sm font-semibold">{h.takeawayTitle}</span>
                    <span className="block mt-1 text-xs leading-relaxed text-neutral-700">{h.takeawayDesc}</span>
                  </Link>

                  <div className="my-2 border-t border-black/10" />

                  <Link
                    href="/login"
                    tabIndex={open ? 0 : -1}
                    onClick={() => setOpen(false)}
                    className="block rounded-xl px-3 py-3 hover:bg-black/5 focus-visible:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-300 transition-colors"
                  >
                    <span className="block text-sm font-semibold">{h.login}</span>
                    <span className="block mt-1 text-xs leading-relaxed text-neutral-700">{h.loginDesc}</span>
                  </Link>

                  <p className="px-3 pt-1 pb-2 text-xs text-neutral-700">
                    {h.noAccount}{" "}
                    <Link
                      href="/register"
                      tabIndex={open ? 0 : -1}
                      onClick={() => setOpen(false)}
                      className="font-semibold text-neutral-950 underline underline-offset-2 hover:opacity-75 transition-opacity"
                    >
                      {h.registerNow}
                    </Link>
                  </p>
                </>
              )}
            </nav>
          </div>
        </div>
      </div>
    </header>
  );
}
