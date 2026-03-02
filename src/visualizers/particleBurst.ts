import type { VfxPattern } from './types';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  hue: number;
  size: number;
}

const POOL_SIZE = 300;
const BASS_THRESHOLD = 0.7;
const SPAWN_BATCH = 15;

export function createParticleBurst(): VfxPattern {
  const pool: Particle[] = [];

  function spawn(cx: number, cy: number, hue: number) {
    if (pool.length >= POOL_SIZE) return;
    const angle = Math.random() * Math.PI * 2;
    const speed = 1 + Math.random() * 3;
    pool.push({
      x: cx,
      y: cy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 1.5,
      life: 0,
      maxLife: 40 + Math.random() * 60,
      hue,
      size: 2 + Math.random() * 3,
    });
  }

  return {
    name: 'Particle Burst',
    draw(ctx, frequencyData, width, height, _time, _timeDomainData) {
      ctx.save();

      // Compute bass energy (first ~10% of bins)
      const bassEnd = Math.floor(frequencyData.length * 0.1);
      let bassSum = 0;
      for (let i = 0; i < bassEnd; i++) {
        bassSum += Math.max(0, (frequencyData[i] + 100) / 100);
      }
      const bassEnergy = bassSum / bassEnd;

      if (bassEnergy > BASS_THRESHOLD) {
        const hue = Math.random() * 360;
        for (let i = 0; i < SPAWN_BATCH; i++) {
          spawn(width / 2, height / 2, hue);
        }
      }

      // Update and draw
      for (let i = pool.length - 1; i >= 0; i--) {
        const p = pool[i];
        p.x += p.vx;
        p.vy += 0.02; // slight gravity
        p.y += p.vy;
        p.life++;

        if (p.life >= p.maxLife) {
          pool.splice(i, 1);
          continue;
        }

        const alpha = 1 - p.life / p.maxLife;
        ctx.fillStyle = `hsla(${p.hue}, 80%, 60%, ${alpha * 0.7})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    },
  };
}
