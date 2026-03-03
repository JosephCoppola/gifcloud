import type { VfxPattern } from './types';

const TARGET_BAR_WIDTH = 10;
const MAX_HEIGHT_RATIO = 0.35;
const GAP = 2;
const ATTACK = 0.4;
const DECAY = 0.15;

export function createBarBounce(): VfxPattern {
  // Smoothing buffer covers half the bars (the spectrum half);
  // the other half is a mirror.
  let smoothed = new Float32Array(0);
  let prevHalf = 0;

  return {
    name: 'Bar Bounce',
    draw(ctx, frequencyData, width, height, _time, _timeDomainData) {
      // Total bars spanning full width
      const totalBars = Math.max(2, Math.floor(width / (TARGET_BAR_WIDTH + GAP)));
      // Half the bars map to the spectrum; the other half mirrors them
      const half = Math.ceil(totalBars / 2);
      const barWidth = (width - GAP * (totalBars - 1)) / totalBars;
      const binCount = frequencyData.length;

      if (half !== prevHalf) {
        smoothed = new Float32Array(half);
        prevHalf = half;
      }

      // Compute smoothed values for the spectrum half
      // Use a power curve so bass/mid bins (where the energy is) spread across more bars
      for (let i = 0; i < half; i++) {
        const t = i / half;
        const bin = Math.min(Math.floor(Math.pow(t, 2.5) * binCount), binCount - 1);
        const raw = Math.max(0, Math.min(1, (frequencyData[bin] + 100) / 100));
        const lerp = raw > smoothed[i] ? ATTACK : DECAY;
        smoothed[i] += (raw - smoothed[i]) * lerp;
      }

      // Draw mirrored: bass in center, treble at edges
      for (let i = 0; i < totalBars; i++) {
        // Map bar position to spectrum index: edges = high freq, center = low freq
        const specIdx = i < half
          ? half - 1 - i      // left side: treble → bass
          : i - half;          // right side: bass → treble

        const barHeight = smoothed[specIdx] * height * MAX_HEIGHT_RATIO;
        const x = i * (barWidth + GAP);
        const y = height - barHeight;

        const hue = (specIdx / half) * 270;
        ctx.fillStyle = `hsla(${hue}, 70%, 55%, 0.45)`;
        ctx.fillRect(x, y, barWidth, barHeight);
      }
    },
  };
}
