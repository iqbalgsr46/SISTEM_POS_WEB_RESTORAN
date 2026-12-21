/**
 * Determines whether the QRIS UAT/demo simulation modal should open before order submission.
 */
export function isQrisSimulationEnabled(env = process.env) {
  const raw = env?.NEXT_PUBLIC_QRIS_SIMULATION;
  if (raw === "true") return true;
  if (raw === "false") return false;
  return env?.NODE_ENV !== "production";
}

export const IS_QRIS_SIMULATION_ENABLED = isQrisSimulationEnabled();
