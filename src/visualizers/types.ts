export interface VfxPattern {
  name: string;
  draw(
    ctx: CanvasRenderingContext2D,
    frequencyData: Float32Array,
    width: number,
    height: number,
    time: number,
    timeDomainData: Float32Array
  ): void;
}
