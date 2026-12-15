/* Motor do Estúdio: mistura as faixas num ScriptProcessor e passa pelo SoundTouch (andamento e tom). */
import { SimpleFilter, SoundTouch } from "soundtouchjs";

export type Ch = { buf: AudioBuffer; gain: number; mute: boolean; solo: boolean; fone: boolean };

export class Engine {
  ctx = new AudioContext();
  chans: Ch[] = [];
  st = new SoundTouch();
  filter: SimpleFilter;
  node: ScriptProcessorNode | null = null;
  pos = 0; // em amostras da fonte
  len = 0;
  loop: [number, number] | null = null;
  foneMode = false;
  playing = false;
  onEnd = () => {};

  constructor() {
    this.filter = new SimpleFilter({ extract: (t, n, p) => this.mix(t, n, p) }, this.st);
  }
  get rate() { return this.ctx.sampleRate; }

  async load(blobs: Blob[]) {
    const bufs = await Promise.all(blobs.map(async (b) => this.ctx.decodeAudioData(await b.arrayBuffer())));
    this.chans = bufs.map((buf) => ({ buf, gain: 0.8, mute: false, solo: false, fone: false }));
    this.len = Math.max(0, ...bufs.map((b) => b.length));
  }

  /** Picos de cada faixa (0..1), para desenhar as ondas. */
  peaks(n = 90): number[][] {
    return this.chans.map(({ buf }) => {
      const d = buf.getChannelData(0), step = Math.max(1, Math.floor(this.len / n)), out: number[] = [];
      for (let i = 0; i < n; i++) {
        let m = 0;
        for (let j = i * step; j < Math.min(d.length, (i + 1) * step); j += 16) m = Math.max(m, Math.abs(d[j]));
        out.push(m);
      }
      const top = Math.max(0.01, ...out);
      return out.map((v) => v / top);
    });
  }

  private mix(t: Float32Array, n: number, p: number) {
    if (this.loop && p >= this.loop[1]) { p = this.loop[0]; this.filter.sourcePosition = p; }
    const solo = this.chans.some((c) => c.solo);
    t.fill(0, 0, n * 2);
    for (const c of this.chans) {
      if (c.mute || (solo && !c.solo)) continue;
      const L = c.buf.getChannelData(0), R = c.buf.numberOfChannels > 1 ? c.buf.getChannelData(1) : L;
      const g = c.gain;
      const toL = this.foneMode ? (c.fone ? 1 : 0) : 1, toR = this.foneMode ? (c.fone ? 0 : 1) : 1;
      const end = Math.min(n, L.length - p);
      for (let i = 0; i < end; i++) {
        const l = L[p + i] * g, r = R[p + i] * g;
        if (this.foneMode) { const m = (l + r) / 2; t[i * 2] += m * toL; t[i * 2 + 1] += m * toR; }
        else { t[i * 2] += l; t[i * 2 + 1] += r; }
      }
    }
    this.pos = p + n;
    return Math.max(0, Math.min(n, this.len - p));
  }

  play() {
    if (this.playing) return;
    void this.ctx.resume();
    const node = this.ctx.createScriptProcessor(4096, 2, 2);
    const tmp = new Float32Array(4096 * 2);
    node.onaudioprocess = (e) => {
      const l = e.outputBuffer.getChannelData(0), r = e.outputBuffer.getChannelData(1);
      const got = this.filter.extract(tmp, 4096);
      for (let i = 0; i < 4096; i++) { l[i] = i < got ? tmp[i * 2] : 0; r[i] = i < got ? tmp[i * 2 + 1] : 0; }
      if (got === 0 && this.pos >= this.len) { this.stop(); this.seek(0); this.onEnd(); }
    };
    node.connect(this.ctx.destination);
    this.node = node;
    this.playing = true;
  }
  stop() {
    this.node?.disconnect();
    if (this.node) this.node.onaudioprocess = null;
    this.node = null;
    this.playing = false;
  }
  seek(sec: number) {
    const p = Math.max(0, Math.min(this.len - 1, Math.round(sec * this.rate)));
    this.filter.clear();
    this.filter.sourcePosition = p;
    this.pos = p;
  }
  get time() { return this.pos / this.rate; }
  get duration() { return this.len / this.rate; }
  set tempo(v: number) { this.st.tempo = v; }
  set semis(v: number) { this.st.pitchSemitones = v; }
  close() { this.stop(); void this.ctx.close(); }
}

/** Gera um WAV simples (para as faixas de exemplo do modo demonstração). */
export function wav(buf: AudioBuffer): Blob {
  const n = buf.length, ch = buf.numberOfChannels, out = new DataView(new ArrayBuffer(44 + n * ch * 2));
  const w = (o: number, s: string) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF"); out.setUint32(4, 36 + n * ch * 2, true); w(8, "WAVEfmt "); out.setUint32(16, 16, true);
  out.setUint16(20, 1, true); out.setUint16(22, ch, true); out.setUint32(24, buf.sampleRate, true);
  out.setUint32(28, buf.sampleRate * ch * 2, true); out.setUint16(32, ch * 2, true); out.setUint16(34, 16, true);
  w(36, "data"); out.setUint32(40, n * ch * 2, true);
  let o = 44;
  for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) { out.setInt16(o, Math.max(-1, Math.min(1, buf.getChannelData(c)[i])) * 32767, true); o += 2; }
  return new Blob([out], { type: "audio/wav" });
}

/** Faixas de exemplo: click, baixo e teclado num loop de 4 acordes. */
export async function demoStems(bpm: number, seconds = 40): Promise<{ name: string; blob: Blob }[]> {
  const rate = 22050, beat = 60 / bpm;
  const render = async (fn: (ctx: OfflineAudioContext) => void) => { const c = new OfflineAudioContext(1, rate * seconds, rate); fn(c); return wav(await c.startRendering()); };
  const roots = [110, 87.31, 130.81, 98];
  const tone = (c: OfflineAudioContext, f: number, t: number, d: number, type: OscillatorType, v: number) => {
    const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(g).connect(c.destination); o.start(t); o.stop(t + d);
  };
  const click = await render((c) => { for (let t = 0, i = 0; t < seconds; t += beat, i++) tone(c, i % 4 ? 1000 : 1600, t, 0.05, "square", 0.3); });
  const bass = await render((c) => { for (let t = 0, i = 0; t < seconds; t += beat, i++) tone(c, roots[Math.floor(i / 4) % 4], t, beat * 0.9, "triangle", 0.5); });
  const keys = await render((c) => { for (let t = 0, i = 0; t < seconds; t += beat * 4, i++) { const r = roots[i % 4] * 2; [1, 1.26, 1.5].forEach((m) => tone(c, r * m, t, beat * 4, "sine", 0.15)); } });
  return [{ name: "Click", blob: click }, { name: "Baixo", blob: bass }, { name: "Teclado", blob: keys }];
}
