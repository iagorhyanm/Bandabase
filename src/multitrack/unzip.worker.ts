/// <reference lib="webworker" />
/**
 * Abre o zip em streaming (fflate), sem carregar o zip inteiro na memória.
 * Ignora __MACOSX/, arquivos que começam com "." e o que não for áudio.
 * Manda cada faixa assim que termina de extrair.
 */
import { Unzip, UnzipInflate, UnzipPassThrough } from "fflate";

const AUDIO = /\.(wav|mp3|m4a|aif|aiff|flac|ogg)$/i;

self.onmessage = async (e: MessageEvent<File>) => {
  const file = e.data;
  const post = (m: unknown) => (self as unknown as Worker).postMessage(m);
  try {
    const unzip = new Unzip((entry) => {
      const name = entry.name;
      const base = name.split("/").pop() || "";
      if (name.endsWith("/")) return;
      if (name.startsWith("__MACOSX/") || name.includes("/__MACOSX/") || base.startsWith(".") || !AUDIO.test(base)) {
        post({ type: "ignored", name: name.startsWith("__MACOSX/") ? "pasta __MACOSX" : base });
        return;
      }
      const chunks: Uint8Array[] = [];
      entry.ondata = (err, chunk, final) => {
        if (err) {
          post({ type: "error", message: `Não consegui abrir ${base}.` });
          return;
        }
        chunks.push(chunk);
        if (final) {
          const blob = new Blob(chunks as BlobPart[]);
          chunks.length = 0;
          post({ type: "file", name, blob });
        }
      };
      entry.start();
    });
    unzip.register(UnzipInflate);
    unzip.register(UnzipPassThrough);
    const reader = file.stream().getReader();
    let read = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        unzip.push(new Uint8Array(0), true);
        break;
      }
      read += value.length;
      unzip.push(value);
      post({ type: "progress", read, total: file.size });
    }
    // dedupe de "ignored" __MACOSX acontece na tela
    post({ type: "done" });
  } catch (err) {
    post({ type: "error", message: err instanceof Error ? err.message : "Zip inválido." });
  }
};
