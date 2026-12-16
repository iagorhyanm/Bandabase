/// <reference lib="webworker" />
/* Separação com IA (Demucs, htdemucs 4 faixas) rodando no próprio aparelho.
   Processa em blocos de 30 s com 1 s de contexto, guarda cada bloco pronto no IndexedDB
   (para continuar de onde parou) e no fim codifica cada faixa em MP3 320 kbps. */
import * as ort from "onnxruntime-web/webgpu";
import { DemucsProcessor } from "demucs-web";
import { Mp3Encoder } from "@breezystack/lamejs";
import { blockKey, idbDel, idbGet, idbPut } from "./store";

declare const self: DedicatedWorkerGlobalScope;

const SR = 44100;
const BLOCK = 30 * SR;
const CTX = SR;
const NAMES = ["drums", "bass", "other", "vocals"] as const;

export type BlockStats = { ss: number[]; dot: number[][]; env: number[]; chroma: number[] };
type RunMsg = { type: "run"; job: string; left: Float32Array; right: Float32Array; alta: boolean; modelUrl: string };
type EncodeMsg = { type: "encode"; job: string; length: number; stems: 2 | 4 };

const post = (m: unknown, t: Transferable[] = []) => self.postMessage(m, t);

let proc: DemucsProcessor | null = null;
let mode = "";

async function loadModel(url: string) {
  if (proc) return;
  let buf: ArrayBuffer | null = null;
  const cache = await caches.open("banda-ia").catch(() => null);
  const hit = await cache?.match(url);
  if (hit) buf = await hit.arrayBuffer();
  else {
    const res = await fetch(url);
    if (!res.ok || !res.body) throw new Error("Não consegui baixar a IA. Confira a internet e tente de novo.");
    const total = Number(res.headers.get("content-length")) || 172_000_000;
    const reader = res.body.getReader();
    const parts: Uint8Array[] = [];
    let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value);
      got += value.length;
      post({ type: "download", got, total });
    }
    const blob = new Blob(parts as BlobPart[]);
    await cache?.put(url, new Response(blob, { headers: { "content-type": "application/octet-stream" } })).catch(() => {});
    buf = await blob.arrayBuffer();
  }
  ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 2) : 1;
  const tryEp = async (ep: string[]) => {
    const p = new DemucsProcessor({ ort, sessionOptions: { executionProviders: ep, graphOptimizationLevel: "basic" } });
    await p.loadModel(buf!);
    return p;
  };
  const hasGpu = "gpu" in navigator && !!(await (navigator as unknown as { gpu: { requestAdapter(): Promise<unknown> } }).gpu.requestAdapter().catch(() => null));
  if (hasGpu) {
    try { proc = await tryEp(["webgpu"]); mode = "WebGPU"; } catch { proc = null; }
  }
  if (!proc) { proc = await tryEp(["wasm"]); mode = self.crossOriginIsolated ? "WASM (várias threads)" : "WASM (1 thread)"; }
  post({ type: "mode", mode });
}

type Out = Record<(typeof NAMES)[number], { left: Float32Array; right: Float32Array }>;

async function separate(l: Float32Array, r: Float32Array, alta: boolean, onFrac: (f: number) => void): Promise<Out> {
  const p = proc!;
  p.onProgress = (x: { progress: number }) => onFrac(alta ? x.progress / 2 : x.progress);
  const a = (await p.separate(l, r)) as Out;
  if (!alta) return a;
  // Alta qualidade: segunda passada deslocada meio segundo, e a média das duas.
  const H = SR / 2, n = l.length;
  const l2 = new Float32Array(n + H), r2 = new Float32Array(n + H);
  l2.set(l, H); r2.set(r, H);
  p.onProgress = (x: { progress: number }) => onFrac(0.5 + x.progress / 2);
  const b = (await p.separate(l2, r2)) as Out;
  for (const k of NAMES) for (let i = 0; i < n; i++) { a[k].left[i] = (a[k].left[i] + b[k].left[i + H]) / 2; a[k].right[i] = (a[k].right[i] + b[k].right[i + H]) / 2; }
  return a;
}

function toInt16(L: Float32Array, R: Float32Array, from: number, to: number): Int16Array {
  const out = new Int16Array((to - from) * 2);
  for (let i = from, j = 0; i < to; i++, j += 2) {
    out[j] = Math.max(-1, Math.min(1, L[i])) * 32767;
    out[j + 1] = Math.max(-1, Math.min(1, R[i])) * 32767;
  }
  return out;
}

/* ---------- análise (vazamento, batida, tom) ---------- */
function fft(re: Float64Array, im: Float64Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    for (let i = 0; i < n; i += len) for (let k = 0; k < len / 2; k++) {
      const wr = Math.cos(ang * k), wi = Math.sin(ang * k);
      const ur = re[i + k], ui = im[i + k];
      const vr = re[i + k + len / 2] * wr - im[i + k + len / 2] * wi, vi = re[i + k + len / 2] * wi + im[i + k + len / 2] * wr;
      re[i + k] = ur + vr; im[i + k] = ui + vi; re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi;
    }
  }
}

function stats(o: Out, from: number, to: number): BlockStats {
  const mono = NAMES.map((k) => (i: number) => (o[k].left[i] + o[k].right[i]) / 2);
  const ss = [0, 0, 0, 0], dot = NAMES.map(() => [0, 0, 0, 0]);
  for (let i = from; i < to; i += 8) {
    const v = mono.map((f) => f(i));
    for (let a = 0; a < 4; a++) { ss[a] += v[a] * v[a]; for (let b = a + 1; b < 4; b++) dot[a][b] += v[a] * v[b]; }
  }
  // envelope de ataques da bateria (100 quadros por segundo)
  const env: number[] = [];
  let prev = 0;
  for (let s = from; s + 441 <= to; s += 441) {
    let e = 0;
    for (let i = s; i < s + 441; i += 3) { const x = mono[0](i); e += x * x; }
    const le = Math.log(1e-6 + e);
    env.push(Math.max(0, le - prev));
    prev = le;
  }
  // croma de baixo + outros (para o tom)
  const chroma = new Array(12).fill(0), N = 4096, step = 4;
  for (let s = from; s + N * step <= to; s += SR * 2) {
    const re = new Float64Array(N), im = new Float64Array(N);
    for (let i = 0; i < N; i++) re[i] = (mono[1](s + i * step) + mono[2](s + i * step)) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
    fft(re, im);
    const sr = SR / step;
    for (let k = 1; k < N / 2; k++) {
      const f = (k * sr) / N;
      if (f < 55 || f > 1800) continue;
      const pc = ((Math.round(12 * Math.log2(f / 440)) % 12) + 12 + 9) % 12; // 0 = Dó
      chroma[pc] += Math.hypot(re[k], im[k]);
    }
  }
  return { ss, dot, env, chroma };
}

const KEYS = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
const MAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MIN = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

function analyse(all: BlockStats[]) {
  const ss = [0, 0, 0, 0], dot = NAMES.map(() => [0, 0, 0, 0]), chroma = new Array(12).fill(0), env: number[] = [];
  for (const s of all) {
    s.ss.forEach((v, i) => (ss[i] += v));
    s.dot.forEach((row, a) => row.forEach((v, b) => (dot[a][b] += v)));
    s.chroma.forEach((v, i) => (chroma[i] += v));
    env.push(...s.env);
  }
  const leak = NAMES.map((_, a) => {
    let m = 0;
    for (let b = 0; b < 4; b++) if (a !== b) { const d = a < b ? dot[a][b] : dot[b][a]; m = Math.max(m, Math.abs(d) / Math.sqrt(ss[a] * ss[b] + 1e-9)); }
    return m;
  });
  // BPM por autocorrelação do envelope
  let bpm = 0, best = -1, period = 0;
  const E = env.slice(0, 100 * 120);
  for (let b = 60; b <= 180; b += 0.5) {
    const lag = 6000 / b, L = Math.round(lag);
    let s = 0;
    for (let i = 0; i + L < E.length; i++) s += E[i] * E[i + L];
    s *= Math.exp(-0.5 * Math.pow(Math.log2(b / 110), 2) / 0.6);
    if (s > best) { best = s; bpm = b; period = lag; }
  }
  let offset = 0, bestOff = -1;
  for (let o = 0; o < period; o++) {
    let s = 0;
    for (let t = o; t < E.length; t += period) s += E[Math.round(t)] ?? 0;
    if (s > bestOff) { bestOff = s; offset = o; }
  }
  // tom (perfis de Krumhansl)
  const corr = (prof: number[], k: number) => {
    const x = chroma.map((_, i) => chroma[(i + k) % 12]), mx = x.reduce((a, b) => a + b) / 12, mp = prof.reduce((a, b) => a + b) / 12;
    let n = 0, dx = 0, dp = 0;
    for (let i = 0; i < 12; i++) { n += (x[i] - mx) * (prof[i] - mp); dx += (x[i] - mx) ** 2; dp += (prof[i] - mp) ** 2; }
    return n / Math.sqrt(dx * dp + 1e-9);
  };
  let key = "", kb = -2;
  for (let k = 0; k < 12; k++) {
    const a = corr(MAJ, k), m = corr(MIN, k);
    if (a > kb) { kb = a; key = KEYS[k]; }
    if (m > kb) { kb = m; key = KEYS[k] + "m"; }
  }
  return { leak, bpm: Math.round(bpm), beatOffset: offset / 100, key };
}

/* ---------- mensagens ---------- */
async function run(m: RunMsg) {
  await loadModel(m.modelUrl);
  const len = m.left.length, n = Math.ceil(len / BLOCK);
  const all: BlockStats[] = [];
  for (let b = 0; b < n; b++) {
    const s = b * BLOCK, e = Math.min(len, s + BLOCK);
    const saved = (await idbGet(`${m.job}:stats:${b}`)) as BlockStats | undefined;
    if (saved) { all.push(saved); post({ type: "progress", frac: (b + 1) / n, block: b, blocks: n, resumed: true }); continue; }
    const a = Math.max(0, s - CTX), z = Math.min(len, e + CTX);
    const o = await separate(m.left.subarray(a, z), m.right.subarray(a, z), m.alta, (f) => post({ type: "progress", frac: (b + f) / n, block: b, blocks: n }));
    const peaks: Record<string, number> = {};
    for (const k of NAMES) {
      const pcm = toInt16(o[k].left, o[k].right, s - a, e - a);
      let mx = 0;
      for (let i = 0; i < pcm.length; i += 64) mx = Math.max(mx, Math.abs(pcm[i]));
      peaks[k] = mx / 32767;
      await idbPut(blockKey(m.job, b, k), new Blob([pcm.buffer as ArrayBuffer]));
    }
    const st = stats(o, s - a, e - a);
    await idbPut(`${m.job}:stats:${b}`, st);
    all.push(st);
    post({ type: "progress", frac: (b + 1) / n, block: b, blocks: n, peaks });
  }
  post({ type: "separated", ...analyse(all), mode });
}

async function encode(m: EncodeMsg) {
  const n = Math.ceil(m.length / BLOCK);
  const outs: { name: string; parts: Uint8Array[]; peaks: number[]; enc: Mp3Encoder }[] =
    (m.stems === 2 ? ["vocals", "instrumental"] : ["vocals", "drums", "bass", "other"]).map((name) => ({ name, parts: [], peaks: [], enc: new Mp3Encoder(2, SR, 320) }));
  for (let b = 0; b < n; b++) {
    const pcm: Record<string, Int16Array> = {};
    for (const k of NAMES) {
      const blob = (await idbGet(blockKey(m.job, b, k))) as Blob | undefined;
      if (!blob) throw new Error("Faltou um pedaço da separação. Separe de novo.");
      pcm[k] = new Int16Array(await blob.arrayBuffer());
    }
    if (m.stems === 2) {
      const inst = new Int16Array(pcm.drums.length);
      for (let i = 0; i < inst.length; i++) inst[i] = Math.max(-32768, Math.min(32767, pcm.drums[i] + pcm.bass[i] + pcm.other[i]));
      pcm.instrumental = inst;
    }
    for (const o of outs) {
      const x = pcm[o.name], frames = x.length / 2;
      const L = new Int16Array(frames), R = new Int16Array(frames);
      for (let i = 0; i < frames; i++) { L[i] = x[i * 2]; R[i] = x[i * 2 + 1]; }
      for (let i = 0; i < frames; i += 1152 * 20) {
        const chunk = o.enc.encodeBuffer(L.subarray(i, i + 1152 * 20), R.subarray(i, i + 1152 * 20));
        if (chunk.length) o.parts.push(new Uint8Array(chunk));
      }
      const per = Math.max(1, Math.floor(frames / 30));
      for (let i = 0; i < frames; i += per) { let mx = 0; for (let j = i; j < Math.min(frames, i + per); j += 16) mx = Math.max(mx, Math.abs(L[j])); o.peaks.push(mx / 32767); }
    }
    post({ type: "encoding", frac: (b + 1) / n });
  }
  for (const o of outs) {
    const end = o.enc.flush();
    if (end.length) o.parts.push(new Uint8Array(end));
    const top = Math.max(0.01, ...o.peaks);
    post({ type: "file", name: o.name, blob: new Blob(o.parts as BlobPart[], { type: "audio/mpeg" }), peaks: o.peaks.map((p) => p / top) });
  }
  post({ type: "encoded" });
}

async function clear(job: string, blocks: number) {
  for (let b = 0; b < blocks; b++) {
    await idbDel(`${job}:stats:${b}`);
    for (const k of NAMES) await idbDel(blockKey(job, b, k));
  }
  await idbDel(`${job}:file`);
}

self.onmessage = async (e: MessageEvent) => {
  const m = e.data;
  try {
    if (m.type === "run") await run(m);
    else if (m.type === "encode") await encode(m);
    else if (m.type === "clear") await clear(m.job, m.blocks);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    post({ type: "error", message: /memory|alloc|OOM|RangeError/i.test(msg) ? "Faltou memória no aparelho. Tente na qualidade Rápida ou uma música mais curta." : msg });
  }
};
