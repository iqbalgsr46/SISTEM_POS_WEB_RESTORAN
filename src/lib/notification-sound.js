/**
 * Plays a gentle two-note chime via the Web Audio API (no external audio asset needed).
 * Silently ignores environments where autoplay or Web Audio is unavailable.
 */
export function playReadyNotificationChime() {
  if (typeof window === "undefined") return;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq, startOffset, duration, peakGain) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + startOffset);

      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(peakGain, now + startOffset + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    // Soft pleasant ding: E6 -> A6
    playTone(1318.51, 0, 0.28, 0.14);
    playTone(1760.0, 0.14, 0.42, 0.16);

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 900);
  } catch {
    // Autoplay blocked or audio device unavailable — fail silently.
  }
}
