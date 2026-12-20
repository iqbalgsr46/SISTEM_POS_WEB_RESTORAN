"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, Globe, LogOut, ReceiptText, Search, ShoppingCart, User, X } from "lucide-react";
import { useCustomerAuth } from "@/components/providers/customer-auth-provider";
import { getCustomerInitials } from "@/lib/safe-next-url";
import {
  getOrderingGreeting,
  useOrderingLanguage,
} from "@/lib/ordering-language";
import styles from "./ordering-navbar.module.css";

/** One navbar for both ordering channels and every viewport. */
export default function OrderingNavbar({
  searchQuery,
  onSearchChange,
  unreadCount,
  totalCartItems,
  onNotifications,
  onCart,
}) {
  const router = useRouter();
  const { customer, logout } = useCustomerAuth();
  const { lang, copy, setLanguage } = useOrderingLanguage();
  const inputRef = useRef(null);
  const profileRef = useRef(null);
  const profileBtnRef = useRef(null);

  const [menuOpen, setMenuOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const firstName = customer?.name ? customer.name.trim().split(/\s+/)[0] : "";
  const [greetingText, setGreetingText] = useState(() => getOrderingGreeting("id", ""));

  useEffect(() => {
    setAvatarFailed(false);
  }, [customer?.avatarUrl]);

  useEffect(() => {
    const update = () => setGreetingText(getOrderingGreeting(lang, firstName));
    update();
    const interval = setInterval(update, 30000);
    return () => clearInterval(interval);
  }, [lang, firstName]);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (event) => {
      if (!profileRef.current?.contains(event.target)) setMenuOpen(false);
    };
    const handleKey = (event) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        profileBtnRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("pointerdown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [menuOpen]);

  const handleSelectLanguage = (nextLang) => {
    setLanguage(nextLang);
  };

  const handleLoginClick = () => {
    setMenuOpen(false);
    const currentPath =
      typeof window !== "undefined" ? `${window.location.pathname}${window.location.search}` : "/takeaway";
    router.push(`/login?next=${encodeURIComponent(currentPath)}`);
  };

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
  };

  const t = copy.nav;

  return (
    <header data-ordering="menu-header" className={styles.header}>
      <div data-ordering="navbar-content" className={styles.content}>
        <div className={styles.identity}>
          <span suppressHydrationWarning className={styles.greeting}>
            {greetingText}
          </span>
          <h1>{t.headline}</h1>
          <p>{t.subtitle}</p>
        </div>

        <div className={styles.toolbar}>
          <div role="search" aria-label={t.searchRegionLabel} className={styles.search}>
            <Search size={19} strokeWidth={1.8} aria-hidden="true" className={styles.searchIcon} />
            <input
              ref={inputRef}
              type="search"
              aria-label={t.searchLabel}
              placeholder={t.searchPlaceholder}
              autoComplete="off"
              value={searchQuery}
              onChange={(event) => onSearchChange(event.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                aria-label={t.clearLabel}
                className={styles.clear}
                onClick={() => {
                  onSearchChange("");
                  inputRef.current?.focus();
                }}
              >
                <X size={18} aria-hidden="true" />
              </button>
            )}
          </div>

          <div className={styles.actions}>
            <button
              type="button"
              data-ordering-action="notifications"
              aria-label={t.notificationsLabel}
              className={styles.action}
              onClick={onNotifications}
            >
              <Bell size={24} strokeWidth={1.8} aria-hidden="true" />
              {unreadCount > 0 && <span className={styles.badge}>{unreadCount > 99 ? "99+" : unreadCount}</span>}
            </button>
            <button
              type="button"
              data-ordering-action="cart"
              aria-label={t.cartLabel}
              className={styles.action}
              onClick={onCart}
            >
              <ShoppingCart size={25} strokeWidth={1.8} aria-hidden="true" />
              {totalCartItems > 0 && <span className={styles.badge}>{totalCartItems > 99 ? "99+" : totalCartItems}</span>}
            </button>

            <div
              className={styles.profileWrap}
              ref={profileRef}
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) setMenuOpen(false);
              }}
            >
              <button
                ref={profileBtnRef}
                type="button"
                data-ordering-action="profile"
                aria-label={t.profileLabel}
                aria-expanded={menuOpen}
                aria-controls="ordering-profile-menu"
                className={customer ? styles.profileAvatarBtn : styles.action}
                onClick={() => setMenuOpen((prev) => !prev)}
              >
                {customer ? (
                  customer.avatarUrl && !avatarFailed ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={customer.avatarUrl}
                      alt={customer.name}
                      className={styles.avatarImg}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarFailed(true)}
                    />
                  ) : (
                    <span className={styles.avatarInitials}>{getCustomerInitials(customer.name)}</span>
                  )
                ) : (
                  <User size={24} strokeWidth={1.8} aria-hidden="true" />
                )}
              </button>

              {menuOpen && (
                <div
                  id="ordering-profile-menu"
                  role="menu"
                  aria-label={t.profileLabel}
                  className={styles.profileMenu}
                >
                  {customer ? (
                    <div className={styles.menuHeader}>
                      <span className={styles.menuAvatar}>
                        {customer.avatarUrl && !avatarFailed ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={customer.avatarUrl}
                            alt={customer.name}
                            className={styles.avatarImg}
                            referrerPolicy="no-referrer"
                            onError={() => setAvatarFailed(true)}
                          />
                        ) : (
                          getCustomerInitials(customer.name)
                        )}
                      </span>
                      <div className={styles.menuIdentity}>
                        <strong className={styles.menuName}>{customer.name}</strong>
                        <span className={styles.menuEmail}>{customer.email}</span>
                      </div>
                    </div>
                  ) : (
                    <div className={styles.menuGuest}>
                      <strong className={styles.menuName}>{t.guestTitle}</strong>
                      <span className={styles.menuEmail}>{t.guestSubtitle}</span>
                    </div>
                  )}

                  <div className={styles.menuDivider} />

                  {customer ? (
                    <>
                      <Link
                        href="/profile"
                        role="menuitem"
                        className={styles.menuItem}
                        onClick={() => setMenuOpen(false)}
                      >
                        <User size={15} aria-hidden="true" />
                        <span>{t.myProfile}</span>
                      </Link>
                      <Link
                        href="/orders"
                        role="menuitem"
                        className={styles.menuItem}
                        onClick={() => setMenuOpen(false)}
                      >
                        <ReceiptText size={15} aria-hidden="true" />
                        <span>{t.orderHistory}</span>
                      </Link>
                    </>
                  ) : (
                    <button
                      type="button"
                      role="menuitem"
                      className={styles.menuPrimary}
                      onClick={handleLoginClick}
                    >
                      {t.signIn}
                    </button>
                  )}

                  <div className={styles.menuDivider} />

                  <div className={styles.langRow}>
                    <span className={styles.langLabel}>
                      <Globe size={14} aria-hidden="true" />
                      <span>{t.languageLabel}</span>
                    </span>
                    <div role="group" aria-label={t.languageLabel} className={styles.langGroup}>
                      <button
                        type="button"
                        aria-pressed={lang === "id"}
                        onClick={() => handleSelectLanguage("id")}
                        className={`${styles.langBtn} ${lang === "id" ? styles.langBtnActive : ""}`}
                      >
                        ID
                      </button>
                      <button
                        type="button"
                        aria-pressed={lang === "en"}
                        onClick={() => handleSelectLanguage("en")}
                        className={`${styles.langBtn} ${lang === "en" ? styles.langBtnActive : ""}`}
                      >
                        EN
                      </button>
                    </div>
                  </div>

                  {customer && (
                    <>
                      <div className={styles.menuDivider} />
                      <button
                        type="button"
                        role="menuitem"
                        className={styles.menuLogout}
                        onClick={handleLogout}
                      >
                        <LogOut size={15} aria-hidden="true" />
                        <span>{t.logout}</span>
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
