import type { VfxPattern } from './types';

interface Star {
  x: number;
  y: number;
  z: number;
}

const STAR_COUNT = 200;

export function createStarfield(): VfxPattern {
  let stars: Star[] = [];
  let initialized = false;

  function initStars() {
    stars = [];
    for (let i = 0; i < STAR_COUNT; i++) {
      stars.push({
        x: (Math.random() - 0.5) * 2,
        y: (Math.random() - 0.5) * 2,
        z: Math.random(),
      });
    }
    initialized = true;
  }

  return {
    name: 'Starfield Warp',
    draw(ctx, frequencyData, width, height, _time, _timeDomainData) {
      ctx.save();

      if (!initialized) initStars();

      // Overall energy
      let total = 0;
      for (let i = 0; i < frequencyData.length; i++) {
        total += Math.max(0, (frequencyData[i] + 100) / 100);
      }
      const energy = total / frequencyData.length;
      const speed = 0.005 + energy * 0.03;

      const cx = width / 2;
      const cy = height / 2;

      for (const star of stars) {
        const prevZ = star.z;
        star.z -= speed;

        if (star.z <= 0.001) {
          star.x = (Math.random() - 0.5) * 2;
          star.y = (Math.random() - 0.5) * 2;
          star.z = 1;
          continue;
        }

        const sx = cx + (star.x / star.z) * cx;
        const sy = cy + (star.y / star.z) * cy;
        const px = cx + (star.x / prevZ) * cx;
        const py = cy + (star.y / prevZ) * cy;

        const brightness = Math.min(1, (1 - star.z) * 1.5);
        ctx.strokeStyle = `rgba(255, 255, 255, ${brightness * 0.7})`;
        ctx.lineWidth = (1 - star.z) * 2.5;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(sx, sy);
        ctx.stroke();
      }

      ctx.restore();
    },
  };
}
