import { useEffect, useRef, useState } from 'react';

/**
 * Centralized Premium Motion Tokens for Mie Elon Musk Omnichannel POS Dashboard.
 * Easing: cubic-bezier(0.22, 1, 0.36, 1)
 * Durations: Micro-interaction 120-200ms | Component 200-350ms | Entrance 450ms | Chart 800-1400ms
 */
export const EASE_PREMIUM = 'cubic-bezier(0.22, 1, 0.36, 1)';

export const MOTION_DURATION = {
  press: 120,
  tooltip: 120,
  fast: 150,
  dropdown: 180,
  hover: 200,
  tab: 220,
  modal: 220,
  status: 250,
  sidebar: 280,
  number: 300,
  card: 450,
  progress: 600,
  miniChart: 800,
  gauge: 900,
  mainChart: 1400,
};

export const KPI_STAGGER_MS = 65;
export const LIST_STAGGER_MS = 60;

export const BUTTON_INTERACTION_CLS =
  'transition-[background-color,border-color,color,box-shadow,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] active:duration-[120ms] motion-reduce:transition-none motion-reduce:active:scale-100';

export const PRESS_FEEDBACK_CLS =
  'active:scale-[0.97] active:duration-[120ms] motion-reduce:active:scale-100';

export function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const onChange = (event) => setReduced(event.matches);
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    mq.addListener(onChange);
    return () => mq.removeListener(onChange);
  }, []);

  return reduced;
}

/**
 * Triggers once on initial mount and stays true forever across polling, resize,
 * and sidebar toggles so entrance animations never replay unexpectedly.
 */
export function useMountedOnce() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') {
      setMounted(true);
      return;
    }
    const raf = window.requestAnimationFrame(() => setMounted(true));
    return () => window.cancelAnimationFrame(raf);
  }, []);

  return mounted;
}

/**
 * One-time scroll reveal using IntersectionObserver. Disconnects immediately after
 * the element first enters the viewport so scrolling back up never replays animations.
 */
export function useInViewOnce(ref, { threshold = 0.06, rootMargin = '0px 0px -24px 0px' } = {}) {
  const [visible, setVisible] = useState(false);
  const triggeredRef = useRef(false);

  useEffect(() => {
    if (triggeredRef.current) return;
    const el = ref?.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      triggeredRef.current = true;
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          triggeredRef.current = true;
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold, rootMargin }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, threshold, rootMargin]);

  return visible;
}

/**
 * Brief soft highlight flag when a tracked numeric/status value changes on live polling,
 * without triggering a flash on initial mount.
 */
export function useChangedFlash(value, durationMs = 700) {
  const prevRef = useRef(value);
  const initializedRef = useRef(false);
  const [flashing, setFlashing] = useState(false);

  useEffect(() => {
    if (!initializedRef.current) {
      initializedRef.current = true;
      prevRef.current = value;
      return;
    }
    if (prevRef.current === value) return;
    prevRef.current = value;
    setFlashing(true);
    const timer = setTimeout(() => setFlashing(false), durationMs);
    return () => clearTimeout(timer);
  }, [value, durationMs]);

  return flashing;
}
