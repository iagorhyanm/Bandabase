/** Separar as faixas: nome do arquivo -> instrumento, tom e BPM pelo nome, duração. */
import type { Instrument } from "../data/types";

export const AUDIO_EXT = /\.(wav|mp3|m4a|aif|aiff|flac|ogg)$/i;

export const INSTRUMENT_COLOR: Record<Instrument, string> = {
  Click: "#9AA4B6", Guia: "#9AA4B6", Bateria: "#FF7A59", Percussão: "#FFB199", Baixo: "#B69CFF", Violão: "#8BE36E",
  Guitarra: "#FFB547", Teclado: "#4FD1C5", Pad: "#7FB3FF", Vozes: "#F5F0E6", Outro: "#C7CEDB",
};

export const INSTRUMENTS = Object.keys(INSTRUMENT_COLOR) as Instrument[];

const TABLE: [Instrument, string[]][] = [
  ["Click", ["click", "clique", "metro", "metronomo", "met"]],
  ["Guia", ["guia", "guide", "cue", "cues", "contagem"]],
  ["Bateria", ["bateria", "drums", "drum", "dr", "kit", "kick", "snare", "bumbo", "caixa"]],
  ["Percussão", ["perc", "percussao", "percussion", "shaker", "cajon", "loop"]],
  ["Baixo", ["baixo", "bass", "bx", "sub"]],
  ["Violão", ["violao", "acoustic", "ac", "aco", "ag"]],
  ["Guitarra", ["guitarra", "gtr", "eg", "electric", "guit"]],
  ["Teclado", ["teclado", "keys", "key", "piano", "pno", "synth", "rhodes", "organ"]],
  ["Pad", ["pad", "pads", "ambience", "amb", "strings"]],
  ["Vozes", ["voz", "vozes", "bgv", "bv", "backing", "choir", "coro", "vox"]],
];

/** minúsculas, sem acento, sem número no começo, "_" e "-" viram espaço */
export function normalizeName(file: string): string {
  return file
    .replace(/^.*\//, "")
    .replace(AUDIO_EXT, "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[_\-.]+/g, " ")
    .replace(/^\s*\d+\s*/, "")
    .trim();
}

export type Detected = { instrument: Instrument; matched: string | null; name: string };

export function detectInstrument(file: string): Detected {
  const norm = normalizeName(file);
  const words = norm.split(/\s+/).filter(Boolean);
  for (const [inst, keys] of TABLE) {
    const hit = words.find((w) => keys.includes(w)) ?? (keys.find((k) => k.length >= 4 && norm.includes(k)) || null);
    if (hit) return { instrument: inst, matched: hit, name: inst };
  }
  const pretty = file.replace(/^.*\//, "").replace(AUDIO_EXT, "").replace(/^\d+[_\-\s]*/, "").replace(/[_-]+/g, " ").trim();
  return { instrument: "Outro", matched: null, name: pretty || "Faixa" };
}

/** BPM e tom pelo nome do zip ou dos arquivos. */
export function detectKeyBpm(names: string[]): { bpm: number | null; key: string | null } {
  let bpm: number | null = null;
  let key: string | null = null;
  for (const n of names) {
    const b = /(\d{2,3})\s?bpm/i.exec(n);
    if (b && !bpm) {
      const v = Number(b[1]);
      if (v >= 40 && v <= 240) bpm = v;
    }
    const base = n.replace(/^.*\//, "").replace(AUDIO_EXT, "");
    const near = /(?:tom|key)[\s_-]*([A-G](?:#|b)?m?)\b|\(([A-G](?:#|b)?m?)\)/i.exec(base);
    if (near && !key) key = (near[1] || near[2]).replace(/^./, (c) => c.toUpperCase());
  }
  if (!key) {
    for (const n of names) {
      const base = n.replace(/^.*\//, "").replace(AUDIO_EXT, "").replace(/[_-]/g, " ");
      const m = /\b([A-G](?:#|b)?m?)\b/.exec(base);
      if (m) {
        key = m[1];
        break;
      }
    }
  }
  return { bpm, key };
}

/** Duração de um WAV pelo cabeçalho (sem decodificar). */
export async function wavDurationMs(blob: Blob): Promise<number | null> {
  const buf = new DataView(await blob.slice(0, 4096).arrayBuffer());
  const tag = (o: number) => String.fromCharCode(buf.getUint8(o), buf.getUint8(o + 1), buf.getUint8(o + 2), buf.getUint8(o + 3));
  if (buf.byteLength < 44 || tag(0) !== "RIFF" || tag(8) !== "WAVE") return null;
  let o = 12;
  let byteRate = 0;
  while (o + 8 <= buf.byteLength) {
    const id = tag(o);
    const size = buf.getUint32(o + 4, true);
    if (id === "fmt ") byteRate = buf.getUint32(o + 16, true);
    if (id === "data") {
      const dataSize = size === 0xffffffff || size === 0 ? blob.size - o - 8 : Math.min(size, blob.size - o - 8);
      return byteRate ? Math.round((dataSize / byteRate) * 1000) : null;
    }
    o += 8 + size + (size % 2);
  }
  return null;
}

/** Decodifica para saber a duração e (opcional) tirar a forma de onda. */
export async function decodeInfo(blob: Blob, wantPeaks: boolean): Promise<{ durationMs: number; peaks?: number[] }> {
  const Ctx = window.OfflineAudioContext || (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext }).webkitOfflineAudioContext;
  const ctx = new Ctx(1, 1, 22050);
  const audio = await ctx.decodeAudioData(await blob.arrayBuffer());
  const durationMs = Math.round(audio.duration * 1000);
  if (!wantPeaks) return { durationMs };
  const data = audio.getChannelData(0);
  const n = 400;
  const step = Math.max(1, Math.floor(data.length / n));
  const peaks: number[] = [];
  let max = 0;
  for (let i = 0; i < n; i++) {
    let m = 0;
    for (let j = i * step; j < Math.min(data.length, (i + 1) * step); j += 8) m = Math.max(m, Math.abs(data[j]));
    peaks.push(m);
    max = Math.max(max, m);
  }
  return { durationMs, peaks: peaks.map((p) => Math.round((p / (max || 1)) * 100) / 100) };
}
