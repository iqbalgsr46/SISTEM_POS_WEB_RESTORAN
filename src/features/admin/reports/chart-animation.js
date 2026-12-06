"use client";

import { useEffect, useMemo, useRef, useState } from 'react';

/**
 * cubic-bezier(0.22, 1, 0.36, 1) solver using Newton-Raphson.
 */
function cubicBezierEaseOut(t) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const x1 = 0.22, y1 = 1.0, x2 = 0.36, y2 = 1.0;
  const sampleX = (u) => ((1 - 3 * x2 + 3 * x1) * u * u * u) + ((3 * x2 - 6 * x1) * u * u) + (3 * x1 * u);
  const sampleDX = (u) => (3 * (1 - 3 * x2 + 3 * x1) * u * u) + (2 * (3 * x2 - 6 * x1) * u) + (3 * x1);
  const sampleY = (u) => ((1 - 3 * y2 + 3 * y1) * u * u * u) + ((3 * y2 - 6 * y1) * u * u) + (3 * y1 * u);

  let u = t;
  for (let i = 0; i < 4; i++) {
    const err = sampleX(u) - t;
    const dx = sampleDX(u);
    if (Math.abs(err) < 1e-4 || Math.abs(dx) < 1e-6) break;
    u -= err / dx;
  }
  u = Math.min(1, Math.max(0, u));
  return sampleY(u);
}

export function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const onChange = (e) => setReduced(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  return reduced;
}

/**
 * Smoothly interpolates an array of numbers using requestAnimationFrame.
 * - Initial mount: 720ms (600-900ms range)
 * - Data updates: 400ms (300-500ms range)
 * - Skips animation if values haven't changed (prevents re-animation on polling).
 */
export function useMorphArray(targetValues, { initialDuration = 720, updateDuration = 400 } = {}) {
  const reducedMotion = usePrefersReducedMotion();
  const [display, setDisplay] = useState(targetValues);
  const currentRef = useRef(targetValues.map((v) => Number(v ?? 0)));
  const isFirstRunRef = useRef(true);
  const rafRef = useRef(null);

  useEffect(() => {
    const normalized = targetValues.map((v) => Number(v ?? 0));
    const prev = currentRef.current;

    const unchanged =
      prev.length === normalized.length &&
      prev.every((val, idx) => Math.abs(val - normalized[idx]) < 1e-6);

    if (unchanged && !isFirstRunRef.current) {
      return;
    }

    if (reducedMotion) {
      currentRef.current = normalized;
      isFirstRunRef.current = false;
      setDisplay(normalized);
      return;
    }

    const from = isFirstRunRef.current
      ? normalized.map(() => 0)
      : prev.length === normalized.length
      ? prev
      : normalized.map(() => 0);

    const duration = isFirstRunRef.current ? initialDuration : updateDuration;
    isFirstRunRef.current = false;

    const startTime = performance.now();
    if (rafRef.current) cancelAnimationFrame(rafRef.current);

    const tick = (now) => {
      const progress = Math.min(1, (now - startTime) / duration);
      if (progress >= 1) {
        currentRef.current = normalized;
        setDisplay(normalized);
        return;
      }
      const eased = cubicBezierEaseOut(progress);
      const next = normalized.map((endVal, i) => {
        const startVal = from[i] ?? 0;
        return startVal + (endVal - startVal) * eased;
      });
      currentRef.current = next;
      setDisplay(next);
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [targetValues, initialDuration, updateDuration, reducedMotion]);

  return display;
}

/**
 * Smoothly counts up a single numeric KPI value in 300ms.
 */
export function useCountUp(targetValue, options = {}) {
  const numeric = Number(targetValue ?? 0);
  const arr = useMemo(() => [numeric], [numeric]);
  const [morphed] = useMorphArray(arr, { initialDuration: 300, updateDuration: 260, ...options });
  return Math.round(morphed ?? numeric);
}

/**
 * Left-to-right reveal progress (0 -> 1) when enabled & whenever triggerKey changes.
 */
export function useMountReveal(duration = 1250, enabled = true, triggerKey = 'init') {
  const reducedMotion = usePrefersReducedMotion();
  const [progress, setProgress] = useState(reducedMotion ? 1 : 0);

  useEffect(() => {
    if (!enabled) {
      setProgress(0);
      return;
    }
    if (reducedMotion) {
      setProgress(1);
      return;
    }

    setProgress(0);
    const startTime = performance.now();
    let rafId = null;

    const tick = (now) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = cubicBezierEaseOut(t);
      setProgress(eased);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [duration, enabled, triggerKey, reducedMotion]);

  return progress;
}

/**
 * cubic-bezier(0.4, 0, 0.2, 1) solver using Newton-Raphson.
 */
function cubicBezierStandard(t) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const x1 = 0.4, y1 = 0.0, x2 = 0.2, y2 = 1.0;
  const sampleX = (u) => ((1 - 3 * x2 + 3 * x1) * u * u * u) + ((3 * x2 - 6 * x1) * u * u) + (3 * x1 * u);
  const sampleDX = (u) => (3 * (1 - 3 * x2 + 3 * x1) * u * u) + (2 * (3 * x2 - 6 * x1) * u) + (3 * x1);
  const sampleY = (u) => ((1 - 3 * y2 + 3 * y1) * u * u * u) + ((3 * y2 - 6 * y1) * u * u) + (3 * y1 * u);

  let u = t;
  for (let i = 0; i < 4; i++) {
    const err = sampleX(u) - t;
    const dx = sampleDX(u);
    if (Math.abs(err) < 1e-4 || Math.abs(dx) < 1e-6) break;
    u -= err / dx;
  }
  u = Math.min(1, Math.max(0, u));
  return sampleY(u);
}

/**
 * Synchronized one-time initial reveal (0 -> 1) with cubic-bezier(0.4, 0, 0.2, 1).
 * Starts once `ready` becomes true and never re-runs on polling updates.
 */
export function useSynchronizedReveal(duration = 2000, ready = true) {
  const reducedMotion = usePrefersReducedMotion();
  const [progress, setProgress] = useState(0);
  const completedRef = useRef(false);

  useEffect(() => {
    if (!ready) return;
    if (reducedMotion) {
      completedRef.current = true;
      setProgress(1);
      return;
    }
    if (completedRef.current) {
      setProgress(1);
      return;
    }

    const startTime = performance.now();
    let rafId = null;

    const tick = (now) => {
      const t = Math.min(1, (now - startTime) / duration);
      setProgress(cubicBezierStandard(t));
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        completedRef.current = true;
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [duration, ready, reducedMotion]);

  return reducedMotion || completedRef.current ? 1 : progress;
}

/**
 * Smoothly interpolates numeric values with:
 * - Fixed initialDuration (default 200ms for numbers, or 2000ms for geometry)
 * - Fixed updateDuration (default 300ms for real-time polling updates)
 * - cubic-bezier(0.4, 0, 0.2, 1) easing
 * - Skips animation when values have not changed
 */
export function useStandardMorph(
  targetValues,
  { initialDuration = 200, updateDuration = 300, ready = true } = {}
) {
  const reducedMotion = usePrefersReducedMotion();
  const [display, setDisplay] = useState(() => targetValues.map((v) => Number(v ?? 0)));
  const currentRef = useRef(targetValues.map((v) => Number(v ?? 0)));
  const hasInitializedRef = useRef(false);
  const rafRef = useRef(null);

  useEffect(() => {
    if (!ready) return;
    const normalized = targetValues.map((v) => {
      const n = Number(v ?? 0);
      return Number.isFinite(n) ? n : 0;
    });
    const prev = currentRef.current;

    const unchanged =
      prev.length === normalized.length &&
      prev.every((val, idx) => Math.abs(val - normalized[idx]) < 1e-6);

    if (unchanged && hasInitializedRef.current) {
      return;
    }

    if (reducedMotion) {
      currentRef.current = normalized;
      hasInitializedRef.current = true;
      setDisplay(normalized);
      return;
    }

    const isInitial = !hasInitializedRef.current;
    hasInitializedRef.current = true;
    const duration = isInitial ? initialDuration : updateDuration;

    if (duration <= 0) {
      currentRef.current = normalized;
      setDisplay(normalized);
      return;
    }

    const from = isInitial
      ? normalized.map(() => 0)
      : prev.length === normalized.length
      ? prev
      : normalized.map(() => 0);

    const startTime = performance.now();
    if (rafRef.current) cancelAnimationFrame(rafRef.current);

    const tick = (now) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = cubicBezierStandard(progress);
      const next = normalized.map((endVal, i) => {
        const startVal = from[i] ?? 0;
        return startVal + (endVal - startVal) * eased;
      });
      currentRef.current = next;
      setDisplay(next);
      if (progress < 1) {
        rafRef.current = requestAnimationFrame(tick);
      }
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [targetValues, initialDuration, updateDuration, ready, reducedMotion]);

  return display;
}

export function useFixedNumber(targetValue, { ready = true, initialDuration = 200, updateDuration = 300 } = {}) {
  const arr = useMemoSafe(targetValue);
  const [val] = useStandardMorph(arr, { initialDuration, updateDuration, ready });
  return Number.isFinite(val) ? val : 0;
}

function useMemoSafe(v) {
  const n = Number(v ?? 0);
  const safe = Number.isFinite(n) ? n : 0;
  const ref = useRef([safe]);
  if (Math.abs(ref.current[0] - safe) > 1e-6) {
    ref.current = [safe];
  }
  return ref.current;
}
