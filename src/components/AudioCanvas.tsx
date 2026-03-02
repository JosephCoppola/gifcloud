import { useRef } from 'react';
import { useCanvasVisualizer } from '../hooks/useCanvasVisualizer';
import type { VfxPattern } from '../visualizers/types';
import './AudioCanvas.css';

interface Props {
  analyser: AnalyserNode | null;
  patterns: VfxPattern[];
}

export default function AudioCanvas({ analyser, patterns }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useCanvasVisualizer(canvasRef, analyser, patterns);
  return <canvas ref={canvasRef} className="audio-canvas" />;
}
