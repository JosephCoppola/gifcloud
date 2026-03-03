import type { VfxPattern } from './types';

const SPOKE_COUNT = 128;
const INNER_RADIUS = 40;
const MAX_SPOKE_LEN = 180;
const ATTACK = 0.35;
const DECAY = 0.12;

export function createRadialSpectrum(): VfxPattern {
  let smoothed = new Float32Array(SPOKE_COUNT);

  return {
    name: 'Radial Spectrum',
    draw(ctx, frequencyData, width, height, _time, _timeDomainData) {
      ctx.save();

      const cx = width / 2;
      const cy = height / 2;
      const binCount = frequencyData.length;

      for (let i = 0; i < SPOKE_COUNT; i++) {
        const t = i / SPOKE_COUNT;
        const bin = Math.min(Math.floor(Math.pow(t, 2.5) * binCount), binCount - 1);
        const raw = Math.max(0, Math.min(1, (frequencyData[bin] + 100) / 100));
        const lerp = raw > smoothed[i] ? ATTACK : DECAY;
        smoothed[i] += (raw - smoothed[i]) * lerp;
      }

      for (let i = 0; i < SPOKE_COUNT; i++) {
        const angle = (i / SPOKE_COUNT) * Math.PI * 2 - Math.PI / 2;
        const len = INNER_RADIUS + smoothed[i] * MAX_SPOKE_LEN;
        const x1 = cx + Math.cos(angle) * INNER_RADIUS;
        const y1 = cy + Math.sin(angle) * INNER_RADIUS;
        const x2 = cx + Math.cos(angle) * len;
        const y2 = cy + Math.sin(angle) * len;

        const hue = (i / SPOKE_COUNT) * 360;
        ctx.strokeStyle = `hsla(${hue}, 80%, 60%, 0.6)`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }

      ctx.restore();
    },
  };
}
