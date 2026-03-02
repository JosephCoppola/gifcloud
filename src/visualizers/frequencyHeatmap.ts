import type { VfxPattern } from './types';

const BIN_ROWS = 64;

export function createFrequencyHeatmap(): VfxPattern {
  let offscreen: OffscreenCanvas | null = null;
  let offCtx: OffscreenCanvasRenderingContext2D | null = null;
  let prevW = 0;
  let prevH = 0;

  function heatColor(value: number): string {
    // 0=black, 0.25=blue, 0.5=green, 0.75=yellow, 1=red
    const v = Math.max(0, Math.min(1, value));
    if (v < 0.25) {
      const t = v / 0.25;
      return `rgb(0, 0, ${Math.floor(t * 255)})`;
    } else if (v < 0.5) {
      const t = (v - 0.25) / 0.25;
      return `rgb(0, ${Math.floor(t * 255)}, ${Math.floor((1 - t) * 255)})`;
    } else if (v < 0.75) {
      const t = (v - 0.5) / 0.25;
      return `rgb(${Math.floor(t * 255)}, 255, 0)`;
    } else {
      const t = (v - 0.75) / 0.25;
      return `rgb(255, ${Math.floor((1 - t) * 255)}, 0)`;
    }
  }

  return {
    name: 'Spectrogram',
    draw(ctx, frequencyData, width, height, _time, _timeDomainData) {
      ctx.save();

      // Recreate offscreen if size changed
      if (!offscreen || width !== prevW || height !== prevH) {
        offscreen = new OffscreenCanvas(width, height);
        offCtx = offscreen.getContext('2d');
        prevW = width;
        prevH = height;
      }
      if (!offCtx) { ctx.restore(); return; }

      // Scroll existing content left by 1 column
      const imgData = offCtx.getImageData(1, 0, width - 1, height);
      offCtx.putImageData(imgData, 0, 0);

      // Draw new column on the right edge
      const binCount = frequencyData.length;
      const rowH = height / BIN_ROWS;

      for (let row = 0; row < BIN_ROWS; row++) {
        // Map row to frequency bin (bottom = low freq, top = high freq)
        const t = row / BIN_ROWS;
        const bin = Math.min(Math.floor(Math.pow(t, 2) * binCount), binCount - 1);
        const value = Math.max(0, Math.min(1, (frequencyData[bin] + 100) / 100));

        offCtx.fillStyle = heatColor(value);
        // Bottom row = low freq
        const y = height - (row + 1) * rowH;
        offCtx.fillRect(width - 1, y, 1, rowH);
      }

      ctx.globalAlpha = 0.5;
      ctx.drawImage(offscreen, 0, 0);
      ctx.globalAlpha = 1;

      ctx.restore();
    },
  };
}
