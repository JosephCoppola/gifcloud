import type { VfxPattern } from './types';
import { createBarBounce } from './barBounce';
import { createWaveform } from './waveform';
import { createRadialSpectrum } from './radialSpectrum';
import { createParticleBurst } from './particleBurst';
import { createRingPulse } from './ringPulse';
import { createStarfield } from './starfield';
import { createFrequencyHeatmap } from './frequencyHeatmap';

export interface PatternEntry {
  id: string;
  name: string;
  create: () => VfxPattern;
}

export const patternRegistry: PatternEntry[] = [
  { id: 'barBounce', name: 'Bar Bounce', create: createBarBounce },
  { id: 'waveform', name: 'Oscilloscope', create: createWaveform },
  { id: 'radialSpectrum', name: 'Radial Spectrum', create: createRadialSpectrum },
  { id: 'particleBurst', name: 'Particle Burst', create: createParticleBurst },
  { id: 'ringPulse', name: 'Ring Pulse', create: createRingPulse },
  { id: 'starfield', name: 'Starfield Warp', create: createStarfield },
  { id: 'frequencyHeatmap', name: 'Spectrogram', create: createFrequencyHeatmap },
];
