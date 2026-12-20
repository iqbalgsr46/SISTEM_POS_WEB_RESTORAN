"use client";

import DigitalReceipt from "./digital-receipt";
import { getOrderPaymentLabel, getOrderTrackingState } from "./order-tracking-state.mjs";
import styles from "./order-tracking.module.css";

export default function OrderTracking({ order }) {
  const state = getOrderTrackingState(order);
  const paymentLabel = getOrderPaymentLabel(order);
  const paymentMethod = String(order?.paymentMethod || "").toUpperCase();
  const isPaid = String(order?.paymentStatus || "").toUpperCase() === "PAID";
  const stages = ["Diterima", "Dimasak", "Siap Saji"];

  return (
    <section
      aria-label="Status pesanan"
      className="m-4 rounded-2xl bg-white border border-gray-200/80 shadow-sm overflow-hidden"
    >
      {/* BAGIAN 1: LIVE TRACKER & STEPPER 3 TAHAP */}
      <div className="p-5 space-y-4">
        <div role="status" aria-live="polite" className="pb-3 border-b border-gray-100">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider block">
                Status Pesanan
              </span>
              <h2
                className={`text-base font-bold mt-0.5 leading-snug ${
                  state.cancelled ? "text-rose-700" : "text-gray-900"
                }`}
              >
                {state.title}
              </h2>
            </div>
            {order && (
              <span
                className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                  state.cancelled
                    ? "bg-rose-50 text-rose-700"
                    : isPaid
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-amber-50 text-amber-700"
                }`}
              >
                {paymentMethod ? `${paymentMethod === "CASH" ? "Tunai" : paymentMethod} · ` : ""}
                {paymentLabel}
              </span>
            )}
          </div>
          <p className="text-xs text-gray-600 mt-1.5 leading-relaxed">{state.description}</p>
        </div>

        {order && !state.terminal && state.stage > 0 && (
          <ol aria-label="Tahapan dapur" className="relative flex items-start justify-between gap-3 py-1">
            {/* Base track + solid completed + animated marching dashes (#4) */}
            <div
              aria-hidden="true"
              className="absolute left-[16.66%] right-[16.66%] top-5 h-[2.5px] -translate-y-1/2 flex rounded-full overflow-hidden"
            >
              {/* Segment 1 -> 2 */}
              <div className="relative flex-1 bg-gray-100 h-full overflow-hidden">
                {state.stage >= 2 ? (
                  <div className="h-full w-full bg-[#FFD400] transition-all duration-300" />
                ) : (
                  <div className={`h-full w-full ${styles.marchingTrack}`} />
                )}
              </div>
              {/* Segment 2 -> 3 */}
              <div className="relative flex-1 bg-gray-100 h-full overflow-hidden">
                {state.stage >= 3 ? (
                  <div className="h-full w-full bg-[#FFD400] transition-all duration-300" />
                ) : state.stage === 2 ? (
                  <div className={`h-full w-full ${styles.marchingTrack}`} />
                ) : null}
              </div>
            </div>
            {stages.map((label, index) => {
              const stepNum = index + 1;
              const isCompleted = state.stage > stepNum;
              const isCurrent = state.stage === stepNum;
              const active = isCompleted || isCurrent;
              return (
                <li
                  key={label}
                  aria-current={isCurrent ? "step" : undefined}
                  className="relative z-10 flex-1 text-center"
                >
                  <span className="relative mx-auto mb-1.5 flex h-8 w-8 items-center justify-center">
                    {/* Pulse radar ring (#1) on active processing step only */}
                    {isCurrent && <span aria-hidden="true" className={styles.radarRing} />}
                    <span
                      className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition-colors ${
                        active
                          ? "bg-[#FFD400] text-gray-950 ring-4 ring-[#FFD400]/20"
                          : "bg-gray-100 text-gray-400"
                      }`}
                    >
                      {stepNum}
                    </span>
                  </span>
                  <span
                    className={`text-[11px] font-medium ${
                      active ? "text-gray-900 font-semibold" : "text-gray-400"
                    }`}
                  >
                    {label}
                  </span>
                </li>
              );
            })}
          </ol>
        )}
      </div>

      {/* BAGIAN 2: E-STRUK THERMAL DIGITAL */}
      {order && (
        <DigitalReceipt
          order={order}
          showPrintButton
          className="bg-gray-50/70 px-4 pb-5 pt-1 sm:px-5"
        />
      )}
    </section>
  );
}
