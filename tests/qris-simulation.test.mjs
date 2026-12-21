import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isQrisSimulationEnabled } from "../src/lib/qris-simulation.js";

test("QRIS demo simulation honors explicit env flag in production and defaults in dev", () => {
  assert.equal(isQrisSimulationEnabled({ NODE_ENV: "production", NEXT_PUBLIC_QRIS_SIMULATION: "true" }), true);
  assert.equal(isQrisSimulationEnabled({ NODE_ENV: "production", NEXT_PUBLIC_QRIS_SIMULATION: "false" }), false);
  assert.equal(isQrisSimulationEnabled({ NODE_ENV: "production" }), false);
  assert.equal(isQrisSimulationEnabled({ NODE_ENV: "development" }), true);
  assert.equal(isQrisSimulationEnabled({ NODE_ENV: "development", NEXT_PUBLIC_QRIS_SIMULATION: "false" }), false);
});

test("OrderingPaymentView and POS share QRIS simulation helper and guard double-submits", () => {
  const paymentView = readFileSync(new URL("../src/components/ordering-payment-view.jsx", import.meta.url), "utf8");
  const posPage = readFileSync(new URL("../src/app/pos/page.jsx", import.meta.url), "utf8");
  const modal = readFileSync(new URL("../src/components/ordering-qris-simulation-modal.jsx", import.meta.url), "utf8");

  assert.match(paymentView, /from "@\/lib\/qris-simulation"/);
  assert.match(posPage, /from "@\/lib\/qris-simulation"/);
  assert.match(posPage, /submitOrderLockRef/);
  assert.match(modal, /if \(!open \|\| isExpired \|\| isSubmitting\) return;/);
  assert.match(modal, /const showExpiredState = isExpired && !isSubmitting;/);
  assert.match(modal, /if \(isSubmitting \|\| isExpired\) return;/);
});
