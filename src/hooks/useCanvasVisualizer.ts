import { useEffect, useRef, type RefObject } from 'react';
import type { VfxPattern } from '../visualizers/types';

export function useCanvasVisualizer(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  analyser: AnalyserNode | null,
  patterns: VfxPattern[]
): void {
  const patternsRef = useRef(patterns);
  patternsRef.current = patterns;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !analyser) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const frequencyData = new Float32Array(analyser.frequencyBinCount);
    const timeDomainData = new Float32Array(analyser.fftSize);
    let rafId: number;
    let cancelled = false;

    function resize() {
      const dpr = devicePixelRatio;
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas!.width = w * dpr;
      canvas!.height = h * dpr;
      canvas!.style.width = `${w}px`;
      canvas!.style.height = `${h}px`;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    resize();
    window.addEventListener('resize', resize);

    function loop() {
      if (cancelled) return;
      rafId = requestAnimationFrame(loop);

      analyser!.getFloatFrequencyData(frequencyData);
      analyser!.getFloatTimeDomainData(timeDomainData);

      const w = window.innerWidth;
      const h = window.innerHeight;
      const now = performance.now();
      ctx!.clearRect(0, 0, w, h);

      for (const p of patternsRef.current) {
        p.draw(ctx!, frequencyData, w, h, now, timeDomainData);
      }
    }

    rafId = requestAnimationFrame(loop);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [analyser, canvasRef]);
}
