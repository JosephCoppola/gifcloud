import type { VfxPattern } from './types';

interface Ring {
  radius: number;
  maxRadius: number;
  hue: number;
  life: number;
  maxLife: number;
}

const BASS_THRESHOLD = 0.72;
const MIN_INTERVAL = 150; // ms between rings

export function createRingPulse(): VfxPattern {
  const rings: Ring[] = [];
  let lastSpawn = 0;

  return {
    name: 'Ring Pulse',
    draw(ctx, frequencyData, width, height, time, _timeDomainData) {
      ctx.save();

      const cx = width / 2;
      const cy = height / 2;
      const maxR = Math.hypot(cx, cy) * 0.6;

      // Compute bass energy
      const bassEnd = Math.floor(frequencyData.length * 0.1);
      let bassSum = 0;
      for (let i = 0; i < bassEnd; i++) {
        bassSum += Math.max(0, (frequencyData[i] + 100) / 100);
      }
      const bassEnergy = bassSum / bassEnd;

      if (bassEnergy > BASS_THRESHOLD && time - lastSpawn > MIN_INTERVAL) {
        lastSpawn = time;
        rings.push({
          radius: 10,
          maxRadius: maxR,
          hue: Math.random() * 360,
          life: 0,
          maxLife: 80,
        });
      }

      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i];
        r.life++;
        const t = r.life / r.maxLife;
        r.radius = 10 + t * (r.maxRadius - 10);

        if (r.life >= r.maxLife) {
          rings.splice(i, 1);
          continue;
        }

        const alpha = (1 - t) * 0.5;
        ctx.strokeStyle = `hsla(${r.hue}, 70%, 55%, ${alpha})`;
        ctx.lineWidth = 2 + (1 - t) * 3;
        ctx.beginPath();
        ctx.arc(cx, cy, r.radius, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();
    },
  };
}
