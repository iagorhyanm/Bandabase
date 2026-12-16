declare module "demucs-web" {
  export class DemucsProcessor {
    constructor(o: { ort: unknown; sessionOptions?: Record<string, unknown>; onProgress?: (p: { progress: number }) => void });
    onProgress: (p: { progress: number }) => void;
    loadModel(b: ArrayBuffer | string): Promise<unknown>;
    separate(l: Float32Array, r: Float32Array): Promise<Record<string, { left: Float32Array; right: Float32Array }>>;
  }
}
