"use client";

import React, { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Clock, FlaskConical, RefreshCw, X } from "lucide-react";

const QR_DURATION_SECONDS = 5 * 60;
const GRID_SIZE = 21;

function isFinderModule(row, col) {
  const inTopLeft = row < 7 && col < 7;
  const inTopRight = row < 7 && col >= GRID_SIZE - 7;
  const inBottomLeft = row >= GRID_SIZE - 7 && col < 7;
  if (!inTopLeft && !inTopRight && !inBottomLeft) return null;

  const r = inBottomLeft ? row - (GRID_SIZE - 7) : row;
  const c = inTopRight ? col - (GRID_SIZE - 7) : col;

  const onOuter = r === 0 || r === 6 || c === 0 || c === 6;
  const onInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
  return onOuter || onInner;
}

function isCenterLogoZone(row, col) {
  return row >= 8 && row <= 12 && col >= 8 && col <= 12;
}

function buildMockModules(seed) {
  const modules = [];
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let row = 0; row < GRID_SIZE; row += 1) {
    for (let col = 0; col < GRID_SIZE; col += 1) {
      if (isCenterLogoZone(row, col)) continue;
      const finder = isFinderModule(row, col);
      if (finder !== null) {
        if (finder) modules.push({ row, col });
        continue;
      }
      if (
        (row === 7 && col <= 7) ||
        (col === 7 && row <= 7) ||
        (row === 7 && col >= GRID_SIZE - 8) ||
        (col === GRID_SIZE - 8 && row <= 7) ||
        (row === GRID_SIZE - 8 && col <= 7) ||
        (col === 7 && row >= GRID_SIZE - 8)
      ) {
        continue;
      }
      hash ^= (row * 31 + col * 17 + 13) >>> 0;
      hash = Math.imul(hash, 16777619) >>> 0;
      if (hash % 2 === 0) {
        modules.push({ row, col });
      }
    }
  }
  return modules;
}

function formatCountdown(totalSeconds) {
  const safe = Math.max(0, totalSeconds);
  const mm = String(Math.floor(safe / 60)).padStart(2, "0");
  const ss = String(safe % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

export default function OrderingQrisSimulationModal({
  open,
  amount,
  serviceBadge,
  isSubmitting,
  error,
  copy,
  onConfirmPaid,
  onClose,
}) {
  const [secondsLeft, setSecondsLeft] = useState(QR_DURATION_SECONDS);
  const [qrVersion, setQrVersion] = useState(1);

  const isExpired = secondsLeft <= 0;
  const showExpiredState = isExpired && !isSubmitting;

  useEffect(() => {
    if (!open || isExpired || isSubmitting) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [open, isExpired, isSubmitting]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape" && !isSubmitting) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, isSubmitting, onClose]);

  const qrModules = useMemo(
    () => buildMockModules(`mie-elon-uat-${amount}-${qrVersion}`),
    [amount, qrVersion]
  );

  if (!open) return null;

  const handleRegenerate = () => {
    if (isSubmitting) return;
    setQrVersion((v) => v + 1);
    setSecondsLeft(QR_DURATION_SECONDS);
  };

  const handleConfirmPaid = () => {
    if (isSubmitting || isExpired) return;
    onConfirmPaid?.();
  };

  const handleExpireNow = () => {
    if (isSubmitting || isExpired) return;
    setSecondsLeft(0);
  };

  // True transparent ticket notch cutouts at the dashed tear line
  const tearRowMaskStyle = {
    WebkitMaskImage:
      "radial-gradient(circle 10px at 0 50%, transparent 98%, #000 100%), radial-gradient(circle 10px at 100% 50%, transparent 98%, #000 100%)",
    WebkitMaskComposite: "source-in",
    maskImage:
      "radial-gradient(circle 10px at 0 50%, transparent 98%, #000 100%), radial-gradient(circle 10px at 100% 50%, transparent 98%, #000 100%)",
    maskComposite: "intersect",
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="qris-sim-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-[3px] animate-in fade-in duration-150"
      onClick={() => {
        if (!isSubmitting) onClose();
      }}
    >
      <div
        className="w-full max-w-[380px] rounded-3xl overflow-hidden shadow-2xl animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Ticket Section */}
        <div className="bg-white">
          {/* Disclaimer Header Strip */}
          <div className="bg-[#FFF2BF] px-5 py-3.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <FlaskConical className="w-4 h-4 text-gray-900 shrink-0 stroke-[2]" />
              <span
                id="qris-sim-title"
                className="text-[11.5px] sm:text-[12.5px] font-semibold text-gray-950 leading-tight"
              >
                {copy.qrisSimNotice}
              </span>
            </div>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              aria-label={copy.qrisSimCancel}
              className="p-1 -mr-1 text-gray-900 hover:text-black rounded-full hover:bg-black/5 transition-colors cursor-pointer shrink-0 disabled:opacity-50"
            >
              <X className="w-5 h-5 stroke-[1.8]" />
            </button>
          </div>

          {/* Merchant, Amount, Service, Mock QR, Timer */}
          <div className="px-6 pt-6 pb-4 flex flex-col items-center text-center">
            <p className="text-[17px] font-bold text-gray-950 tracking-tight leading-snug">
              Mie Elon Musk
            </p>
            <p className="text-[36px] sm:text-[40px] font-black text-black tabular-nums tracking-tight leading-[1.08] mt-2">
              Rp{Number(amount || 0).toLocaleString("id-ID")}
            </p>
            <p className="text-[13px] font-medium text-gray-500 mt-1.5">
              {serviceBadge}
            </p>

            {/* Borderless Mock QR with Yellow Corner Brackets */}
            <div className="relative mt-6 p-4 w-[212px] h-[212px] flex items-center justify-center">
              {/* 4 Yellow Corner Brackets */}
              <span
                aria-hidden="true"
                className="absolute top-0 left-0 w-7 h-7 border-t-[3.5px] border-l-[3.5px] border-[#FFCC00] rounded-tl-xl pointer-events-none"
              />
              <span
                aria-hidden="true"
                className="absolute top-0 right-0 w-7 h-7 border-t-[3.5px] border-r-[3.5px] border-[#FFCC00] rounded-tr-xl pointer-events-none"
              />
              <span
                aria-hidden="true"
                className="absolute bottom-0 left-0 w-7 h-7 border-b-[3.5px] border-l-[3.5px] border-[#FFCC00] rounded-bl-xl pointer-events-none"
              />
              <span
                aria-hidden="true"
                className="absolute bottom-0 right-0 w-7 h-7 border-b-[3.5px] border-r-[3.5px] border-[#FFCC00] rounded-br-xl pointer-events-none"
              />

              <svg
                viewBox={`0 0 ${GRID_SIZE} ${GRID_SIZE}`}
                className={`w-full h-full transition-opacity ${showExpiredState ? "opacity-15 blur-[1px]" : "opacity-100"}`}
                aria-label={copy.qrisSimMockAria}
                role="img"
              >
                <rect width={GRID_SIZE} height={GRID_SIZE} fill="#FFFFFF" />
                {qrModules.map(({ row, col }) => (
                  <rect
                    key={`${row}-${col}`}
                    x={col + 0.04}
                    y={row + 0.04}
                    width={0.92}
                    height={0.92}
                    rx={0.04}
                    fill="#0A0A0A"
                  />
                ))}
                {/* Clean Yellow UAT Center Badge */}
                <rect
                  x={8.1}
                  y={8.1}
                  width={4.8}
                  height={4.8}
                  rx={0.65}
                  fill="#FFCC00"
                />
                <text
                  x={10.5}
                  y={11.15}
                  textAnchor="middle"
                  fontSize="1.9"
                  fontWeight="800"
                  fill="#0A0A0A"
                  fontFamily="system-ui, sans-serif"
                >
                  UAT
                </text>
              </svg>

              {showExpiredState && (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center">
                  <span className="w-10 h-10 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mb-2">
                    <Clock className="w-5 h-5" />
                  </span>
                  <p className="text-xs font-bold text-gray-950">{copy.qrisSimExpiredTitle}</p>
                  <p className="text-[11px] text-gray-600 leading-snug mt-1">
                    {copy.qrisSimExpiredDesc}
                  </p>
                </div>
              )}
            </div>

            {/* Minimal Countdown Row */}
            <div className="mt-4 h-5 flex items-center justify-center gap-1.5 text-[13px]">
              {!showExpiredState && (
                <>
                  <Clock className="w-4 h-4 text-gray-800 stroke-[2]" />
                  <span className="text-gray-600 font-medium">{copy.qrisSimExpiresIn}</span>
                  <span className="font-bold text-gray-950 tabular-nums ml-0.5">
                    {formatCountdown(secondsLeft)}
                  </span>
                </>
              )}
            </div>

            {error && (
              <p
                role="alert"
                className="mt-3 w-full rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 text-left"
              >
                {error}
              </p>
            )}
          </div>
        </div>

        {/* Perforated Tear Line with True Transparent Notches */}
        <div
          className="h-5 bg-white flex items-center px-6"
          style={tearRowMaskStyle}
          aria-hidden="true"
        >
          <div className="w-full border-t-[1.5px] border-dashed border-gray-300" />
        </div>

        {/* Bottom Ticket Action Section */}
        <div className="bg-white px-5 pt-2 pb-5">
          {showExpiredState ? (
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleRegenerate}
              className="w-full py-3.5 px-4 rounded-2xl bg-[#FFCC00] hover:bg-[#F2C200] disabled:bg-gray-200 disabled:text-gray-400 text-black text-[14px] font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <RefreshCw className="w-4 h-4 stroke-[2.2]" />
              <span>{copy.qrisSimRegenerate}</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleConfirmPaid}
              className="w-full py-3.5 px-4 rounded-2xl bg-[#FFCC00] hover:bg-[#F2C200] disabled:bg-gray-200 disabled:text-gray-400 text-black text-[14px] font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-2xs"
            >
              <CheckCircle2 className="w-[18px] h-[18px] stroke-[2.2]" />
              <span>{isSubmitting ? (copy.processing || "Memproses...") : copy.qrisSimPaySuccess}</span>
            </button>
          )}

          {/* Clean Secondary Action Links */}
          <div className="mt-4 flex items-center justify-center">
            {showExpiredState ? (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={onClose}
                className="text-[12.5px] font-semibold text-gray-900 hover:text-black cursor-pointer px-3 py-1 disabled:opacity-50"
              >
                {copy.qrisSimCancel}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleExpireNow}
                  className="flex-1 text-center text-[12.5px] font-semibold text-gray-900 hover:text-black cursor-pointer py-1 disabled:opacity-50"
                >
                  {copy.qrisSimExpireNow}
                </button>
                <span className="h-4 w-px bg-gray-300 shrink-0" aria-hidden="true" />
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={onClose}
                  className="flex-1 text-center text-[12.5px] font-semibold text-gray-900 hover:text-black cursor-pointer py-1 disabled:opacity-50"
                >
                  {copy.qrisSimCancel}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
