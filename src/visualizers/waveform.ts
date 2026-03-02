import type { VfxPattern } from './types';

export function createWaveform(): VfxPattern {
  return {
    name: 'Oscilloscope',
    draw(ctx, _frequencyData, width, height, _time, timeDomainData) {
      ctx.save();

      const len = timeDomainData.length;
      const midY = height / 2;

      ctx.strokeStyle = 'rgba(0, 255, 255, 0.8)';
      ctx.lineWidth = 2;
      ctx.shadowColor = 'cyan';
      ctx.shadowBlur = 12;

      ctx.beginPath();
      for (let i = 0; i < len; i++) {
        const x = (i / len) * width;
        const y = midY + timeDomainData[i] * midY * 0.8;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      ctx.restore();
    },
  };
}
