import { useEffect, useRef, useState, type RefObject } from 'react';

export function useAudioAnalyser(
  audioRef: RefObject<HTMLAudioElement | null>,
  enabled: boolean
): AnalyserNode | null {
  const ctxRef = useRef<AudioContext | null>(null);
  const srcRef = useRef<MediaElementAudioSourceNode | null>(null);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);

  useEffect(() => {
    if (!enabled || !audioRef.current) return;

    const audio = audioRef.current;

    if (!ctxRef.current) {
      ctxRef.current = new AudioContext();
    }
    const ctx = ctxRef.current;

    if (!srcRef.current) {
      srcRef.current = ctx.createMediaElementSource(audio);
    }
    const source = srcRef.current;

    const node = ctx.createAnalyser();
    node.fftSize = 2048;
    node.smoothingTimeConstant = 0.4;
    source.connect(node);
    node.connect(ctx.destination);

    ctx.resume();

    setAnalyser(node);

    return () => {
      source.disconnect(node);
      node.disconnect();
      setAnalyser(null);
    };
  }, [enabled]);

  return analyser;
}
