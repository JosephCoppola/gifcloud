import { useEffect, useRef } from 'react';

/**
 * Adaptive beat detector.
 *
 * Instead of a fixed dB threshold, it compares the current bass energy
 * against a rolling average of recent energy. A "kick" fires when the
 * current frame is significantly louder than the recent trend (a spike).
 *
 * This works regardless of overall track volume because it's relative.
 */

const HISTORY_SIZE = 43; // ~0.7 s of history at 60 fps
const SPIKE_MULTIPLIER = 1.4; // current must exceed average × this
const MIN_KICK_INTERVAL = 280; // ms – prevents double-triggers
const BASS_LOW = 1; // skip DC bin
const BASS_HIGH = 12; // ~250 Hz at 2048-fft / 44.1 kHz

export function useBeatDetector(
  analyser: AnalyserNode | null,
  onKick: () => void
): void {
  const onKickRef = useRef(onKick);
  onKickRef.current = onKick;

  useEffect(() => {
    if (!analyser) return;

    const data = new Float32Array(analyser.frequencyBinCount);
    const history = new Float32Array(HISTORY_SIZE);
    let histIdx = 0;
    let histFilled = 0;
    let lastKickTime = 0;
    let rafId: number;
    let cancelled = false;

    function loop() {
      if (cancelled) return;
      rafId = requestAnimationFrame(loop);
      analyser!.getFloatFrequencyData(data);

      // Compute current bass energy (linear scale, so averaging is meaningful)
      let sum = 0;
      for (let i = BASS_LOW; i <= BASS_HIGH; i++) {
        // dB values are negative; convert to linear power for comparison
        sum += Math.pow(10, data[i] / 20);
      }
      const current = sum / (BASS_HIGH - BASS_LOW + 1);

      // Push into ring buffer
      history[histIdx] = current;
      histIdx = (histIdx + 1) % HISTORY_SIZE;
      if (histFilled < HISTORY_SIZE) histFilled++;

      // Need enough history before we can judge spikes
      if (histFilled < HISTORY_SIZE) return;

      // Compute average energy over the window
      let avg = 0;
      for (let i = 0; i < HISTORY_SIZE; i++) avg += history[i];
      avg /= HISTORY_SIZE;

      const now = performance.now();
      if (
        avg > 0.0001 && // silence guard
        current > avg * SPIKE_MULTIPLIER &&
        now - lastKickTime > MIN_KICK_INTERVAL
      ) {
        lastKickTime = now;
        onKickRef.current();
      }
    }

    rafId = requestAnimationFrame(loop);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [analyser]);
}
