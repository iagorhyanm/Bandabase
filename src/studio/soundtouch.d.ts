declare module "soundtouchjs" {
  export class SoundTouch { tempo: number; pitchSemitones: number; rate: number; }
  export class SimpleFilter {
    constructor(source: { extract(t: Float32Array, n: number, pos: number): number }, pipe: SoundTouch, onEnd?: () => void);
    sourcePosition: number;
    extract(target: Float32Array, numFrames: number): number;
    clear(): void;
  }
}
