"use client";

import { requestRestaurant } from "@/lib/restaurant-api";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { signOut, useSession } from "next-auth/react";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChefHat,
  Clock,
  Coffee,
  LogOut,
  Menu,
  PackageCheck,
  Search,
  ShoppingBag,
  UtensilsCrossed,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";

function formatClockWIB(date) {
  const datePart = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
  const timePart = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  })
    .format(date)
    .replace(/:/g, ".");
  return `${datePart} • ${timePart} WIB`;
}

function formatTimeOnlyWIB(date) {
  return (
    new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    })
      .format(date)
      .replace(/:/g, ".") + " WIB"
  );
}

function LiveClockWIB({ mode = "full" }) {
  const [text, setText] = useState("");
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setText(mode === "time" ? formatTimeOnlyWIB(now) : formatClockWIB(now));
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [mode]);

  if (!text) return null;
  if (mode === "time") {
    return <span className="tabular-nums">{text}</span>;
  }
  return (
    <span className="hidden md:inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 tabular-nums">
      <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
      <span>{text}</span>
    </span>
  );
}

function stripLeadingQty(rawName) {
  return String(rawName || "").replace(/^\d+\s*[x×]\s*/i, "").trim();
}

function formatVariantLabel(key) {
  const cleaned = String(key || "").replace(/[_-]+/g, " ").trim();
  if (!cleaned) return "";
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function extractVariantChips(variants) {
  if (!variants) return [];
  if (Array.isArray(variants)) {
    return variants
      .map((entry) => {
        if (entry == null) return "";
        if (typeof entry === "string" || typeof entry === "number") return String(entry).trim();
        if (typeof entry === "object") {
          const label = entry.label || entry.name || entry.value || "";
          return String(label).trim();
        }
        return "";
      })
      .filter(Boolean);
  }
  if (typeof variants === "object") {
    return Object.entries(variants)
      .map(([key, value]) => {
        if (value == null || value === "" || value === false) return "";
        if (typeof value === "object") {
          const inner = value.label || value.name || value.value || "";
          return inner ? `${formatVariantLabel(key)}: ${inner}` : "";
        }
        if (value === true) return formatVariantLabel(key);
        return `${formatVariantLabel(key)}: ${value}`;
      })
      .filter(Boolean);
  }
  return [];
}

function getTimerString(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds || 0));
  const min = Math.floor(safe / 60);
  const sec = safe % 60;
  return `${String(min).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

function getSourceStyle(source) {
  const s = String(source || "").toLowerCase();
  if (s.includes("dine")) return "bg-indigo-50 text-indigo-700 border-indigo-200/80";
  if (s.includes("takeaway")) return "bg-amber-50 text-amber-800 border-amber-200/80";
  if (s.includes("kios")) return "bg-sky-50 text-sky-700 border-sky-200/80";
  return "bg-slate-100 text-slate-700 border-slate-200/80";
}

function getPaymentBadge(method, status) {
  const isPaid = String(status || "").toUpperCase() === "PAID";
  const m = String(method || "").toLowerCase();
  const methodLabel = m.includes("qris") ? "QRIS" : "Tunai";
  if (isPaid) {
    return {
      isPending: false,
      label: `${methodLabel} • Lunas`,
      className: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
    };
  }
  return {
    isPending: true,
    label: `${methodLabel} • Belum Dibayar`,
    className: "bg-amber-50 text-amber-800 border-amber-300",
  };
}

export default function DapurKDSPage() {
  const { data: session } = useSession();

  const account = session?.user?.account || null;
  const userRole = String(account?.role || session?.user?.role || "").toLowerCase();
  const isLocalAuth =
    account?.auth_provider === "local" || String(session?.user?.staffSub || "").startsWith("local:");
  const kitchenUser = {
    name: session?.user?.name || account?.name || "Staf Dapur",
    handle: isLocalAuth && account?.username ? `@${account.username}` : session?.user?.email || "",
    providerLabel: isLocalAuth ? "Username" : "Google",
    isLocal: isLocalAuth,
  };

  // Main view: 'cooking' | 'stock'
  const [activeView, setActiveView] = useState("cooking");
  // Stasiun aktif: 'all', 'kitchen' (Mie & Dimsum), 'bar' (Minuman)
  const [activeStation, setActiveStation] = useState("all");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [soundEnabled, setSoundEnabled] = useState(true);
  const soundEnabledRef = useRef(true);
  const audioCtxRef = useRef(null);
  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  const [tickets, setTickets] = useState([]);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [syncError, setSyncError] = useState("");
  const [actionError, setActionError] = useState("");
  const [busyTicketId, setBusyTicketId] = useState(null);
  const [busyItemId, setBusyItemId] = useState(null);

  // Stock panel state
  const [stocks, setStocks] = useState([]);
  const [stockLoading, setStockLoading] = useState(false);
  const [stockError, setStockError] = useState("");
  const [stockSearch, setStockSearch] = useState("");
  const [stockFilter, setStockFilter] = useState("all"); // 'all' | 'available' | 'soldout'
  const [busyStockId, setBusyStockId] = useState(null);

  const isFetchingRef = useRef(false);
  const hasLoadedRef = useRef(false);
  const seenCookingIdsRef = useRef(new Set());

  // Unlock shared AudioContext on first user gesture so loud order bells play reliably
  useEffect(() => {
    const unlock = () => {
      if (typeof window === "undefined") return;
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtor();
      }
      if (audioCtxRef.current.state === "suspended") {
        audioCtxRef.current.resume().catch(() => {});
      }
    };
    window.addEventListener("pointerdown", unlock, { passive: true });
    window.addEventListener("keydown", unlock, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  // Loud multi-harmonic kitchen service bell (audible over sizzling pans & exhaust hood)
  const playChime = useCallback((force = false) => {
    if ((!force && !soundEnabledRef.current) || typeof window === "undefined") return;
    try {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtor();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }

      const master = ctx.createGain();
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-12, ctx.currentTime);
      compressor.knee.setValueAtTime(10, ctx.currentTime);
      compressor.ratio.setValueAtTime(6, ctx.currentTime);
      compressor.attack.setValueAtTime(0.003, ctx.currentTime);
      compressor.release.setValueAtTime(0.15, ctx.currentTime);

      master.gain.setValueAtTime(0.9, ctx.currentTime);
      compressor.connect(master);
      master.connect(ctx.destination);

      const strikeBell = (freq, startOffset, duration, peakGain) => {
        const start = ctx.currentTime + startOffset;
        // Fundamental triangle for punch + bright sine overtone for bell shimmer
        [
          { type: "triangle", mult: 1, gain: peakGain },
          { type: "sine", mult: 2, gain: peakGain * 0.45 },
          { type: "sine", mult: 3, gain: peakGain * 0.18 },
        ].forEach(({ type, mult, gain }) => {
          const osc = ctx.createOscillator();
          const env = ctx.createGain();
          osc.type = type;
          osc.frequency.setValueAtTime(freq * mult, start);
          env.gain.setValueAtTime(0.0001, start);
          env.gain.linearRampToValueAtTime(gain, start + 0.01);
          env.gain.exponentialRampToValueAtTime(0.0001, start + duration);
          osc.connect(env);
          env.connect(compressor);
          osc.start(start);
          osc.stop(start + duration + 0.02);
        });
      };

      // Clear 3-note restaurant kitchen bell: Ding-Dong-Ding!
      strikeBell(1046.5, 0.0, 0.48, 0.75); // C6
      strikeBell(1318.5, 0.22, 0.52, 0.8); // E6
      strikeBell(1568.0, 0.46, 0.75, 0.9); // G6
    } catch {
      // AudioContext policy fallback
    }
  }, []);

  // Fetch active orders with in-flight guard
  const fetchOrders = useCallback(
    async () => {
      if (isFetchingRef.current) return;
      isFetchingRef.current = true;
      try {
        const data = await requestRestaurant("orders?status=active");
        if (!Array.isArray(data)) throw new Error("Format antrean dapur tidak valid.");

        const now = Date.now();
        const mapped = data.map((o) => {
          const createdMs = new Date(o.createdAt).getTime();
          const elapsed = Number.isFinite(createdMs)
            ? Math.max(0, Math.floor((now - createdMs) / 1000))
            : Math.max(0, Number(o.elapsedSeconds || 0));
          const sla = elapsed > 720 ? "red" : elapsed > 360 ? "yellow" : "green";
          const tableLabel = o.tableNumber
            ? String(o.tableNumber).startsWith("Meja")
              ? o.tableNumber
              : `Meja ${o.tableNumber}`
            : o.customerName || "Takeaway";

          const normalizedItems = (Array.isArray(o.items) ? o.items : []).map((item) => ({
            ...item,
            displayName: stripLeadingQty(item.name),
            qty: Math.max(1, Number(item.qty ?? item.quantity ?? 1)),
            station: item.station === "bar" ? "bar" : "kitchen",
            variants: extractVariantChips(item.selected_variants),
            notes: typeof item.notes === "string" ? item.notes.trim() : "",
            ready: Boolean(item.ready),
          }));

          return {
            id: o.id,
            ticketNumber: o.ticketNumber,
            source: o.source,
            table: tableLabel,
            customerName: o.customerName || "",
            orderNotes: typeof o.notes === "string" ? o.notes.trim() : "",
            status: o.status,
            paymentMethod: o.paymentMethod || "cash",
            paymentStatus: String(o.paymentStatus || "").toUpperCase(),
            createdAtIso: o.createdAt,
            readyAtIso: o.readyAt || null,
            elapsedSeconds: elapsed,
            slaStatus: sla,
            items: normalizedItems,
            completed: ["READY", "COMPLETED", "CANCELLED"].includes(o.status),
          };
        });

        // Chime only when a genuinely new COOKING ticket ID appears after initial load
        const currentCookingIds = new Set(
          mapped.filter((t) => !t.completed).map((t) => t.id)
        );
        if (hasLoadedRef.current) {
          let hasNewOrder = false;
          for (const id of currentCookingIds) {
            if (!seenCookingIdsRef.current.has(id)) {
              hasNewOrder = true;
              break;
            }
          }
          if (hasNewOrder) playChime();
        }
        seenCookingIdsRef.current = currentCookingIds;
        hasLoadedRef.current = true;

        setTickets(mapped);
        setLastSyncedAt(new Date());
        setSyncError("");
      } catch (e) {
        setSyncError(`Gagal memperbarui antrean: ${e.message || "Koneksi bermasalah."} Data terakhir mungkin belum terbaru.`);
        console.error("Fetch orders failed", e);
      } finally {
        isFetchingRef.current = false;
      }
    },
    [playChime]
  );

  // Fetch stock list for kitchen quick toggle
  const fetchStocks = useCallback(async () => {
    setStockLoading(true);
    setStockError("");
    try {
      const data = await requestRestaurant("stock");
      if (!Array.isArray(data)) throw new Error("Format data stok tidak valid.");
      setStocks(data);
    } catch (e) {
      setStockError(`Gagal memuat daftar stok: ${e.message || "Silakan coba lagi."}`);
    } finally {
      setStockLoading(false);
    }
  }, []);

  // Poll orders every 2.5s cleanly
  useEffect(() => {
    fetchOrders();
    const interval = setInterval(fetchOrders, 2500);
    const onFocus = () => fetchOrders();
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [fetchOrders]);

  // Fetch stock whenever opening stock view
  useEffect(() => {
    if (activeView === "stock") fetchStocks();
  }, [activeView, fetchStocks]);

  // Close mobile drawer on Escape
  useEffect(() => {
    if (!mobileNavOpen) return;
    const onKey = (e) => {
      if (e.key === "Escape") setMobileNavOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileNavOpen]);

  // Live SLA timer tick every second
  useEffect(() => {
    const timer = setInterval(() => {
      setTickets((prev) =>
        prev.map((t) => {
          if (t.completed) return t;
          const nextSec = t.elapsedSeconds + 1;
          const sla = nextSec > 720 ? "red" : nextSec > 360 ? "yellow" : "green";
          return { ...t, elapsedSeconds: nextSec, slaStatus: sla };
        })
      );
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Toggle single item readiness
  const handleToggleItem = async (ticketId, item) => {
    if (!item || busyItemId === item.id || busyTicketId === ticketId) return;
    setBusyItemId(item.id);
    try {
      await requestRestaurant("orders", {
        method: "PATCH",
        body: { id: ticketId, items: [{ id: item.id, ready: !item.ready }] },
      });
      setActionError("");
      await fetchOrders();
    } catch (error) {
      setActionError(`Status item gagal diperbarui: ${error.message || "Silakan coba lagi."}`);
      console.error("Toggle item failed", error);
    } finally {
      setBusyItemId(null);
    }
  };

  // Complete ticket OR complete only active station items (never prematurely bumps other station!)
  const handleCompleteTicket = async (ticket, stationOnlyItems = null) => {
    if (!ticket || busyTicketId === ticket.id) return;
    setBusyTicketId(ticket.id);
    try {
      if (Array.isArray(stationOnlyItems) && stationOnlyItems.length > 0) {
        await requestRestaurant("orders", {
          method: "PATCH",
          body: {
            id: ticket.id,
            items: stationOnlyItems.map((it) => ({ id: it.id, ready: true })),
          },
        });
      } else {
        await requestRestaurant("orders", {
          method: "PATCH",
          body: { id: ticket.id, status: "READY" },
        });
      }
      setActionError("");
      await fetchOrders();
    } catch (error) {
      setActionError(`Pesanan gagal ditandai siap: ${error.message || "Silakan coba lagi."}`);
      console.error("Complete ticket failed", error);
    } finally {
      setBusyTicketId(null);
    }
  };

  // Toggle stock availability directly from KDS
  const handleToggleStock = async (stock) => {
    if (!stock || busyStockId === stock.id) return;
    setBusyStockId(stock.id);
    setStockError("");
    try {
      const updated = await requestRestaurant("stock", {
        method: "PATCH",
        body: { id: stock.id, available: !stock.available },
      });
      setStocks((prev) =>
        prev.map((row) => (row.id === stock.id ? { ...row, available: Boolean(updated.available) } : row))
      );
    } catch (e) {
      setStockError(`Gagal mengubah stok ${stock.name}: ${e.message || "Silakan coba lagi."}`);
    } finally {
      setBusyStockId(null);
    }
  };

  // Derived lists
  const cookingTickets = useMemo(() => tickets.filter((t) => !t.completed), [tickets]);

  const filteredTickets = useMemo(() => {
    if (activeStation === "all") return cookingTickets;
    return cookingTickets.filter((t) => t.items.some((i) => i.station === activeStation));
  }, [cookingTickets, activeStation]);

  const overdueCount = useMemo(
    () =>
      cookingTickets.filter((t) => {
        if (activeStation !== "all" && !t.items.some((i) => i.station === activeStation)) return false;
        return t.slaStatus === "red";
      }).length,
    [cookingTickets, activeStation]
  );

  const stationCounts = useMemo(
    () => ({
      all: cookingTickets.length,
      kitchen: cookingTickets.filter((t) => t.items.some((i) => i.station === "kitchen")).length,
      bar: cookingTickets.filter((t) => t.items.some((i) => i.station === "bar")).length,
    }),
    [cookingTickets]
  );

  const filteredStocks = useMemo(() => {
    const q = stockSearch.trim().toLowerCase();
    return stocks.filter((s) => {
      if (stockFilter === "available" && !s.available) return false;
      if (stockFilter === "soldout" && s.available) return false;
      if (!q) return true;
      return `${s.name || ""} ${s.category || ""}`.toLowerCase().includes(q);
    });
  }, [stocks, stockSearch, stockFilter]);

  const soldOutCount = useMemo(() => stocks.filter((s) => !s.available).length, [stocks]);

  const stationButtons = [
    { id: "all", label: "Semua Menu", Icon: UtensilsCrossed },
    { id: "kitchen", label: "Dapur Mie & Dimsum", Icon: ChefHat },
    { id: "bar", label: "Bar Minuman", Icon: Coffee },
  ];

  const activeTitle =
    activeView === "stock"
      ? "Ketersediaan Stok Menu"
      : `Sedang Dimasak • ${stationButtons.find((s) => s.id === activeStation)?.label || "Semua Menu"}`;

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col justify-between bg-white">
      <div className="min-h-0 flex-1 overflow-y-auto">
        {/* Brand Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-full bg-white ring-2 ring-[#FFD600]">
              <Image
                src="/images/logo-mie-elon-musk-bw.jpg"
                alt="Logo Mie Elon Musk"
                width={40}
                height={40}
                unoptimized
                className="h-full w-full object-cover scale-[1.18]"
              />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-bold leading-tight tracking-tight text-slate-900">
                Layar Kitchen
              </h1>
              <p className="truncate text-[11px] font-medium text-slate-500">
                Mie Elon Musk Cikarang
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Tutup menu navigasi"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 lg:hidden cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Metrics */}
        <div className="grid grid-cols-2 gap-2 border-b border-slate-100 bg-slate-50/80 p-3.5">
          <div className="rounded-xl border border-slate-200/80 bg-white p-2.5">
            <span className="block text-[10.5px] font-medium text-slate-500">Antrean</span>
            <span className="mt-0.5 block text-base font-bold leading-tight text-slate-900 tabular-nums">
              {stationCounts[activeStation]} Tiket
            </span>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-white p-2.5">
            <span className="block text-[10.5px] font-medium text-slate-500">Terlambat</span>
            <span
              className={`mt-0.5 block text-base font-bold leading-tight tabular-nums ${
                overdueCount > 0 ? "text-rose-600" : "text-slate-900"
              }`}
            >
              {overdueCount} Tiket
            </span>
          </div>
        </div>

        {/* View Mode Switcher */}
        <div className="space-y-1 p-3 pb-1">
          <span className="block px-3 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Tampilan
          </span>
          {[
            { id: "cooking", label: "Sedang Dimasak", count: cookingTickets.length, Icon: ChefHat },
            { id: "stock", label: "Stok Menu", count: soldOutCount > 0 ? `${soldOutCount} habis` : null, Icon: PackageCheck },
          ].map((item) => {
            const active = activeView === item.id;
            const Icon = item.Icon;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setActiveView(item.id);
                  setMobileNavOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? "bg-[#FFD600] text-slate-950"
                    : "text-slate-700 hover:bg-slate-100 hover:text-slate-950"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
                {item.count !== null && (
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10.5px] font-bold tabular-nums ${
                      active
                        ? "bg-slate-950/15 text-slate-950"
                        : item.id === "stock" && soldOutCount > 0
                        ? "bg-rose-100 text-rose-700"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Station Filter (only for cooking & ready views) */}
        {activeView !== "stock" && (
          <div className="space-y-1 p-3 pt-2">
            <span className="block px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Stasiun Masak
            </span>
            {stationButtons.map(({ id, label, Icon }) => {
              const isActive = activeStation === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => {
                    setActiveStation(id);
                    setMobileNavOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-xs font-medium transition-colors cursor-pointer ${
                    isActive
                      ? "bg-slate-900 text-white"
                      : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{label}</span>
                  </span>
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold tabular-nums ${
                      isActive ? "bg-white/15 text-white" : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {stationCounts[id]}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer: Sound, Cross-Links, User Profile & Logout */}
      <div className="space-y-2 border-t border-slate-100 bg-slate-50/70 p-3 shrink-0">
        {(userRole === "admin" || userRole === "cashier") && (
          <div className="flex gap-1.5">
            {userRole === "admin" && (
              <Link
                href="/admin"
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[11px] font-semibold text-slate-700 transition-colors hover:bg-slate-100"
              >
                <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Admin</span>
              </Link>
            )}
            <Link
              href="/pos"
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[11px] font-semibold text-slate-700 transition-colors hover:bg-slate-100"
            >
              <ShoppingBag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Kasir POS</span>
            </Link>
          </div>
        )}

        <button
          type="button"
          aria-pressed={soundEnabled}
          onClick={() => {
            setSoundEnabled((prev) => {
              const next = !prev;
              if (next) playChime(true);
              return next;
            });
          }}
          className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 cursor-pointer"
        >
          <span className="flex items-center gap-2">
            {soundEnabled ? (
              <Volume2 className="h-4 w-4 text-emerald-600 shrink-0" aria-hidden="true" />
            ) : (
              <VolumeX className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
            )}
            <span>Suara Bel Pesanan</span>
          </span>
          <span
            className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
              soundEnabled ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"
            }`}
          >
            {soundEnabled ? "Aktif" : "Mati"}
          </span>
        </button>

        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-2.5">
          <div className="min-w-0 pr-2">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-xs font-semibold text-slate-900">
                {kitchenUser.name}
              </span>
              <span
                className={`shrink-0 rounded px-1.5 py-0.5 text-[9.5px] font-semibold ${
                  kitchenUser.isLocal
                    ? "bg-slate-100 text-slate-700"
                    : "bg-blue-50 text-blue-700"
                }`}
              >
                {kitchenUser.providerLabel}
              </span>
            </div>
            <span className="block truncate text-[10.5px] text-slate-500">
              {kitchenUser.handle || "KDS Cikarang"}
            </span>
          </div>

          <button
            type="button"
            onClick={() => signOut({ callbackUrl: "/staff/login" })}
            title="Keluar dari Kitchen"
            aria-label="Keluar dari Kitchen"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-[#F4F5F7] text-slate-900 font-sans antialiased">
      {/* Mobile Backdrop */}
      {mobileNavOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMobileNavOpen(false)}
          className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-[1px] lg:hidden"
        />
      )}

      {/* Responsive Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 shrink-0 border-r border-slate-200 transition-transform duration-200 lg:static lg:z-20 lg:translate-x-0 ${
          mobileNavOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {renderSidebarContent()}
      </aside>

      {/* Main Content Area */}
      <main className="flex min-w-0 flex-1 flex-col overflow-hidden bg-[#F6F7F9]">
        {/* Sticky Top Header */}
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Buka menu dapur"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 lg:hidden cursor-pointer"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-bold text-slate-900">{activeTitle}</h2>
              <p className="text-[11px] font-medium text-slate-500">
                {activeView === "stock"
                  ? `${stocks.length} item menu • ${soldOutCount} habis`
                  : `${filteredTickets.length} tiket menunggu dimasak`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {overdueCount > 0 && activeView === "cooking" && (
              <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{overdueCount} terlambat</span>
              </span>
            )}

            {/* Live Indicator — matching /pos live clock concept (pulsing dot + ticking seconds, no refresh icon) */}
            <div
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold ${
                syncError
                  ? "border-rose-200 bg-rose-50 text-rose-700"
                  : "border-emerald-200 bg-emerald-50 text-emerald-700"
              }`}
            >
              <span className="relative flex h-2.5 w-2.5 shrink-0">
                {syncError ? (
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-rose-500" />
                ) : (
                  <>
                    <span className="animate-ping motion-reduce:animate-none absolute inline-flex h-full w-full rounded-full bg-[#10B981] opacity-75" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#10B981] animate-pulse motion-reduce:animate-none" />
                  </>
                )}
              </span>
              <span className="tabular-nums">
                {syncError ? (
                  "Terputus"
                ) : lastSyncedAt ? (
                  <>
                    Live: <LiveClockWIB mode="time" />
                  </>
                ) : (
                  "Menghubungkan..."
                )}
              </span>
            </div>
          </div>
        </header>

        {/* Scrollable Workspace */}
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          {(syncError || actionError) && activeView !== "stock" && (
            <div
              role="alert"
              className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800"
            >
              <div className="space-y-0.5">
                {syncError && <p>{syncError}</p>}
                {actionError && <p>{actionError}</p>}
              </div>
              {syncError && (
                <button
                  type="button"
                  onClick={() => fetchOrders()}
                  className="rounded-lg bg-rose-100 px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-200 cursor-pointer"
                >
                  Coba sinkronkan lagi
                </button>
              )}
            </div>
          )}

          {/* VIEW: STOCK MANAGEMENT */}
          {activeView === "stock" ? (
            <div className="space-y-4">
              {stockError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800"
                >
                  {stockError}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
                <label className="relative min-w-0 flex-1 sm:max-w-xs">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={stockSearch}
                    onChange={(e) => setStockSearch(e.target.value)}
                    placeholder="Cari nama menu atau kategori..."
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none"
                  />
                </label>

                <div className="flex items-center gap-1.5">
                  {[
                    { id: "all", label: `Semua (${stocks.length})` },
                    { id: "available", label: `Tersedia (${stocks.length - soldOutCount})` },
                    { id: "soldout", label: `Habis (${soldOutCount})` },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setStockFilter(f.id)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        stockFilter === f.id
                          ? "bg-slate-900 text-white"
                          : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {stockLoading && stocks.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-xs font-medium text-slate-500">
                  Memuat daftar stok menu...
                </div>
              ) : filteredStocks.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs font-medium text-slate-500">
                  Tidak ada menu yang cocok dengan filter stok.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {filteredStocks.map((stock) => {
                    const isBusy = busyStockId === stock.id;
                    return (
                      <div
                        key={stock.id}
                        className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 transition-colors ${
                          stock.available
                            ? "border-slate-200 bg-white"
                            : "border-rose-200 bg-rose-50/40"
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          {stock.image ? (
                            <Image
                              src={stock.image}
                              alt=""
                              width={44}
                              height={44}
                              unoptimized
                              className={`h-11 w-11 shrink-0 rounded-lg border border-slate-200 bg-slate-50 object-contain p-0.5 ${
                                stock.available ? "" : "grayscale opacity-60"
                              }`}
                            />
                          ) : (
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-100 text-slate-400">
                              <UtensilsCrossed className="h-4 w-4" aria-hidden="true" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p
                              className={`truncate text-xs font-bold ${
                                stock.available ? "text-slate-900" : "text-rose-900"
                              }`}
                            >
                              {stock.name}
                            </p>
                            <p className="truncate text-[11px] text-slate-500">
                              {stock.category || "Menu"}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleToggleStock(stock)}
                          className={`min-h-[38px] shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer ${
                            stock.available
                              ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                              : "bg-rose-600 text-white hover:bg-rose-700"
                          }`}
                        >
                          {isBusy ? "..." : stock.available ? "Tersedia" : "Habis"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : filteredTickets.length === 0 ? (
            /* Empty State */
            <div className="flex min-h-[400px] flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-500">
                <UtensilsCrossed className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">
                {syncError ? "Antrean Belum Dapat Dipastikan" : "Dapur Sedang Kosong"}
              </h3>
              <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500">
                {syncError
                  ? "Periksa koneksi lalu sinkronkan ulang untuk melihat pesanan terbaru."
                  : "Tidak ada tiket aktif pada stasiun ini. Pesanan baru akan otomatis muncul di sini."}
              </p>
            </div>
          ) : (
            /* Ticket Grid */
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {filteredTickets.map((ticket) => {
                const isOverdue = !ticket.completed && ticket.slaStatus === "red";
                const isWarning = !ticket.completed && ticket.slaStatus === "yellow";
                const paymentBadge = getPaymentBadge(ticket.paymentMethod, ticket.paymentStatus);

                const stationItems =
                  activeStation === "all"
                    ? ticket.items
                    : ticket.items.filter((it) => it.station === activeStation);
                const otherItems =
                  activeStation === "all"
                    ? []
                    : ticket.items.filter((it) => it.station !== activeStation);
                const otherUnreadyCount = otherItems.filter((it) => !it.ready).length;
                const readyCount = stationItems.filter((it) => it.ready).length;
                const allStationReady = stationItems.length > 0 && readyCount === stationItems.length;
                const progressPct =
                  stationItems.length > 0 ? Math.round((readyCount / stationItems.length) * 100) : 0;

                const isTicketBusy = busyTicketId === ticket.id;
                const otherStationLabel =
                  activeStation === "kitchen" ? "Bar Minuman" : "Dapur Mie & Dimsum";
                const shouldCompleteStationOnly =
                  activeView === "cooking" && activeStation !== "all" && otherUnreadyCount > 0;

                return (
                  <article
                    key={ticket.id}
                    className={`flex flex-col justify-between overflow-hidden rounded-2xl border bg-white ${
                      isOverdue
                        ? "border-rose-300"
                        : isWarning
                        ? "border-amber-300"
                        : ticket.status === "READY"
                        ? "border-emerald-300"
                        : "border-slate-200"
                    }`}
                  >
                    {/* Top 4px SLA Color Stripe */}
                    <div
                      className={`h-1.5 w-full ${
                        ticket.status === "READY"
                          ? "bg-emerald-500"
                          : isOverdue
                          ? "bg-rose-500"
                          : isWarning
                          ? "bg-amber-400"
                          : "bg-emerald-500"
                      }`}
                    />

                    {/* Card Header */}
                    <div
                      className={`border-b px-4 py-3 ${
                        ticket.status === "READY"
                          ? "border-emerald-100 bg-emerald-50/50"
                          : isOverdue
                          ? "border-rose-100 bg-rose-50/60"
                          : isWarning
                          ? "border-amber-100 bg-amber-50/60"
                          : "border-slate-100 bg-slate-50/70"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-lg font-extrabold leading-none tracking-tight text-slate-950 tabular-nums">
                              {ticket.ticketNumber}
                            </span>
                            <span
                              className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${getSourceStyle(
                                ticket.source
                              )}`}
                            >
                              {ticket.source}
                            </span>
                          </div>
                          <p className="mt-1.5 text-xs font-semibold text-slate-700">
                            {ticket.table}
                            {ticket.customerName && ticket.table !== ticket.customerName
                              ? ` • ${ticket.customerName}`
                              : ""}
                          </p>
                        </div>

                        {/* Timer Pill */}
                        <div
                          className={`inline-flex shrink-0 items-center gap-1 rounded-lg border bg-white px-2.5 py-1.5 text-xs font-bold tabular-nums ${
                            ticket.status === "READY"
                              ? "border-emerald-200 text-emerald-700"
                              : isOverdue
                              ? "border-rose-300 text-rose-700"
                              : isWarning
                              ? "border-amber-300 text-amber-800"
                              : "border-slate-200 text-slate-800"
                          }`}
                        >
                          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{getTimerString(ticket.elapsedSeconds)}</span>
                        </div>
                      </div>

                      {/* Payment Status Badge */}
                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10.5px] font-bold ${paymentBadge.className}`}
                        >
                          {paymentBadge.label}
                        </span>
                        {paymentBadge.isPending && (
                          <span className="text-[10.5px] font-medium text-amber-800">
                            Konfirmasi bayar di kasir
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Order-Level Notes */}
                    {ticket.orderNotes && (
                      <div className="border-b border-amber-200/70 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-950">
                        <span className="font-bold">Catatan pesanan:</span> {ticket.orderNotes}
                      </div>
                    )}

                    {/* Station Items List */}
                    <div className="flex-1 space-y-2 p-3.5">
                      {stationItems.map((it) => {
                        const isChecked = it.ready;
                        const isItemBusy = busyItemId === it.id;
                        const canToggle = activeView === "cooking" && !isTicketBusy && !isItemBusy;

                        return (
                          <button
                            key={it.id}
                            type="button"
                            disabled={!canToggle}
                            onClick={() => handleToggleItem(ticket.id, it)}
                            className={`flex min-h-[48px] w-full items-start justify-between gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors ${
                              canToggle ? "cursor-pointer" : "cursor-default"
                            } ${
                              isChecked
                                ? "border-slate-200 bg-slate-50 text-slate-500"
                                : "border-slate-200 bg-white text-slate-900 hover:border-slate-400"
                            } ${isItemBusy ? "opacity-60" : ""}`}
                          >
                            <div className="flex min-w-0 flex-1 items-start gap-2.5">
                              {/* Bold Quantity Badge */}
                              <span
                                className={`mt-0.5 inline-flex h-6 min-w-[28px] shrink-0 items-center justify-center rounded-md px-1.5 text-xs font-extrabold tabular-nums ${
                                  isChecked
                                    ? "bg-slate-200 text-slate-600"
                                    : it.qty > 1
                                    ? "bg-[#FFD600] text-slate-950"
                                    : "bg-slate-900 text-white"
                                }`}
                              >
                                {it.qty}×
                              </span>

                              <div className="min-w-0 flex-1">
                                <p
                                  className={`text-sm font-bold leading-snug break-words ${
                                    isChecked ? "line-through text-slate-400" : "text-slate-900"
                                  }`}
                                >
                                  {it.displayName}
                                </p>

                                {/* Variants / Spicy Level Chips */}
                                {it.variants.length > 0 && (
                                  <div className="mt-1 flex flex-wrap gap-1">
                                    {it.variants.map((chip, idx) => (
                                      <span
                                        key={`${it.id}-v-${idx}`}
                                        className="rounded bg-slate-100 px-1.5 py-0.5 text-[10.5px] font-semibold text-slate-700"
                                      >
                                        {chip}
                                      </span>
                                    ))}
                                  </div>
                                )}

                                {/* Per-Item Note */}
                                {it.notes && (
                                  <p className="mt-1 rounded bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                                    Catatan: {it.notes}
                                  </p>
                                )}
                              </div>
                            </div>

                            {/* Checkbox Target */}
                            <span
                              aria-hidden="true"
                              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition-colors ${
                                isChecked
                                  ? "border-emerald-600 bg-emerald-600 text-white"
                                  : "border-slate-300 bg-white"
                              }`}
                            >
                              {isChecked && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                            </span>
                          </button>
                        );
                      })}

                      {/* Other Station Cross-Awareness Note */}
                      {otherItems.length > 0 && (
                        <p className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] font-medium text-slate-600">
                          +{otherItems.length} item lain di{" "}
                          <span className="font-semibold">{otherStationLabel}</span> (
                          {otherItems.length - otherUnreadyCount}/{otherItems.length} siap)
                        </p>
                      )}
                    </div>

                    {/* Footer Progress + Action Button */}
                    <div className="space-y-2 border-t border-slate-100 bg-slate-50/70 p-3">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 tabular-nums">
                          <span>
                            Progres {readyCount}/{stationItems.length} item
                          </span>
                          <span>{progressPct}%</span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                          <div
                            className="h-full rounded-full bg-emerald-500 transition-all duration-200"
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={isTicketBusy || (shouldCompleteStationOnly && allStationReady)}
                        onClick={() =>
                          handleCompleteTicket(
                            ticket,
                            shouldCompleteStationOnly ? stationItems : null
                          )
                        }
                        className={`flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer ${
                          allStationReady
                            ? "bg-emerald-600 text-white hover:bg-emerald-700"
                            : "bg-slate-900 text-white hover:bg-black"
                        }`}
                      >
                        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>
                          {isTicketBusy
                            ? "Memproses..."
                            : shouldCompleteStationOnly
                            ? allStationReady
                              ? `Menunggu ${otherStationLabel}`
                              : "Selesai Stasiun Ini"
                            : "Selesai Masak"}
                        </span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
