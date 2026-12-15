/** Partes da música, cores e leitura da letra. */
import type { PartKind, Song } from "./types";

export const PART_COLOR: Record<PartKind, string> = {
  intro: "#9AA4B6",
  verso: "#4FD1C5",
  pre: "#7FB3FF",
  refrao: "#8BE36E",
  ponte: "#B69CFF",
  instrumental: "#FFB547",
  final: "#FF7A59",
};

const TAG_KIND: [RegExp, PartKind][] = [
  [/^intro/i, "intro"],
  [/^(verso|estrofe)/i, "verso"],
  [/^pr[eé]/i, "pre"],
  [/^(refr[aã]o|coro)/i, "refrao"],
  [/^ponte/i, "ponte"],
  [/^(instrumental|solo)/i, "instrumental"],
  [/^(final|fim|outro)/i, "final"],
];

export function kindOfTag(tag: string): PartKind {
  return TAG_KIND.find(([re]) => re.test(tag.trim()))?.[1] ?? "verso";
}

export type LyricBlock = { tag: string; kind: PartKind; text: string };

/**
 * Separa a letra em partes pelas linhas em branco.
 * Uma linha "[Refrão]" no começo do bloco dá o nome da parte. Sem nome: os blocos que
 * se repetem viram Refrão e os outros Verso 1, Verso 2...
 */
export function lyricBlocks(lyrics: string): LyricBlock[] {
  const raw = lyrics
    .replace(/\r/g, "")
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean);
  const parsed = raw.map((b) => {
    const m = b.match(/^\[([^\]]{1,30})\]\s*\n?/);
    return m ? { tag: m[1].trim(), text: b.slice(m[0].length).trim() } : { tag: "", text: b };
  });
  const count = new Map<string, number>();
  for (const p of parsed) count.set(p.text, (count.get(p.text) ?? 0) + 1);
  let verse = 0;
  return parsed.map((p) => {
    if (p.tag) return { tag: p.tag, kind: kindOfTag(p.tag), text: p.text };
    if ((count.get(p.text) ?? 0) > 1) return { tag: "Refrão", kind: "refrao" as const, text: p.text };
    verse += 1;
    return { tag: `Verso ${verse}`, kind: "verso" as const, text: p.text };
  });
}

export const keyLabel = (song: Pick<Song, "key" | "minor">) => `${song.key}${song.minor ? "m" : ""}`;
