/**
 * O estado da coordenação. As telas leem com useDb() e mudam com run(op, args).
 * Modo demo (sem VITE_API_URL): tudo no localStorage, áudio no IndexedDB.
 * Modo servidor: conta da Base Jovem, dados em api-banda (MySQL), tempo real por SSE.
 * As regras ficam em shared/v2.js (as mesmas no servidor).
 */
import { useSyncExternalStore } from "react";
import type { State } from "./types";
import { makeSeed } from "./seed";
import { runOp, OpError, emptyState } from "../../shared/v2.js";

export const API: string = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
export const MODE: "demo" | "server" = API ? "server" : "demo";
const KEY = "banda-base:v2";
const AUTH = "banda-base:auth";

export type Session = "loading" | "login" | "pending" | "ready" | "offline";

function readJson<T>(k: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(k);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

const empty = (): State => ({ ...emptyState(null), meId: "" });
function loadDemo(): State {
  const s = readJson<State | null>(KEY, null);
  return s && s.schema === 2 && s.meId ? s : makeSeed();
}

let state: State = MODE === "demo" ? loadDemo() : (readJson<State | null>(`${KEY}:cache`, null) ?? empty());
if (MODE === "demo" && typeof localStorage !== "undefined") localStorage.setItem(KEY, JSON.stringify(state));
let session: Session = MODE === "demo" ? "ready" : "loading";
let pendingName = "";
let serverVersion = 0;
let lastError = "";
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function setState(next: State) {
  state = next;
  try {
    localStorage.setItem(MODE === "demo" ? KEY : `${KEY}:cache`, JSON.stringify(next));
  } catch {
    /* sem espaço */
  }
  emit();
}

if (typeof window !== "undefined" && MODE === "demo") {
  window.addEventListener("storage", (e) => {
    if (e.key === KEY) {
      state = loadDemo();
      emit();
    }
  });
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useDb = (): State => useSyncExternalStore(subscribe, () => state);
export const getDb = (): State => state;
export function useSession(): { status: Session; error: string; name: string } {
  const status = useSyncExternalStore(subscribe, () => session);
  const error = useSyncExternalStore(subscribe, () => lastError);
  return { status, error, name: pendingName };
}

/* ---------------------------------------------------------------- servidor */

type Auth = { id: string; token: string };
const auth = (): Auth | null => readJson<Auth | null>(AUTH, null);
export const headers = (): Record<string, string> => {
  const a = auth();
  return a ? { "x-device-id": a.id, "x-device-key": a.token } : {};
};

export async function call<T>(path: string, body?: unknown, h: Record<string, string> = headers()): Promise<T> {
  const res = await fetch(API + path, {
    method: body === undefined ? "GET" : "POST",
    headers: { ...h, ...(body === undefined ? {} : { "content-type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new OpError(res.status, data.error || "Não deu certo. Tente de novo.");
  return data as T;
}

async function refresh() {
  try {
    const r = await call<{ state?: State; pending?: boolean; name?: string; version: number }>("/api/state");
    if (r.pending) {
      session = "pending";
      pendingName = r.name ?? "";
      emit();
      return;
    }
    serverVersion = r.version;
    const was = session;
    session = "ready";
    setState(r.state!);
    if (was === "pending") connect();
  } catch (e) {
    if (e instanceof OpError && e.status === 401) {
      localStorage.removeItem(AUTH);
      session = "login";
    } else session = state.meId ? "ready" : "offline";
    emit();
  }
}

let stream: EventSource | null = null;
let poll: number | undefined;
function connect() {
  const a = auth();
  if (!a) return;
  stream?.close();
  clearInterval(poll);
  if (session === "pending") {
    poll = window.setInterval(refresh, 15000);
    return;
  }
  stream = new EventSource(`${API}/api/stream?id=${encodeURIComponent(a.id)}&key=${encodeURIComponent(a.token)}`);
  stream.onmessage = (e) => {
    const v = Number(JSON.parse(e.data).version) || 0;
    if (v > serverVersion) refresh();
  };
  poll = window.setInterval(() => {
    if (!stream || stream.readyState !== 1) refresh();
  }, 4000);
}

/** Só a área da coordenação usa a sessão; os links públicos não. */
export function startSession() {
  if (MODE !== "server" || session !== "loading") return;
  if (auth()) refresh().then(connect);
  else {
    session = "login";
    emit();
  }
}

export const account = {
  async login(email: string, password: string) {
    lastError = "";
    try {
      const r = await call<{ id: string; token: string }>("/api/login", { email, password });
      localStorage.setItem(AUTH, JSON.stringify({ id: r.id, token: r.token }));
      await refresh();
      connect();
    } catch (e) {
      lastError = e instanceof Error ? e.message : "Não deu certo.";
      emit();
    }
  },
  logout() {
    localStorage.removeItem(AUTH);
    localStorage.removeItem(`${KEY}:cache`);
    stream?.close();
    clearInterval(poll);
    session = "login";
    state = empty();
    emit();
  },
};

/* ---------------------------------------------------------------- ações */

let toastFn: (msg: string) => void = (m) => console.warn(m);
export function onToast(fn: (msg: string) => void) {
  toastFn = fn;
}
export const toast = (m: string) => toastFn(m);

/** Roda uma ação: muda na hora (otimista) e, no servidor, confirma ou desfaz. */
export function run(op: string, args: Record<string, unknown> = {}) {
  const before = state;
  try {
    setState({ ...(runOp(state, state.meId, op, args) as State), meId: state.meId });
  } catch (e) {
    toastFn(e instanceof Error ? e.message : "Não deu certo.");
    return false;
  }
  if (MODE === "server") {
    call<{ version: number }>(`/api/op/${op}`, args)
      .then((r) => {
        if (r.version > serverVersion + 1) refresh();
        else serverVersion = r.version;
      })
      .catch((e) => {
        setState(before);
        toastFn(e instanceof Error ? e.message : "Não deu certo.");
        refresh();
      });
  }
  return true;
}

/** Só no demo: grava o estado que um link público mudou. */
export function demoCommit(next: State) {
  setState({ ...next, meId: state.meId });
}
export function resetDemo() {
  localStorage.removeItem(KEY);
  setState(makeSeed());
}

/* ---------------------------------------------------------------- arquivos */

function idb(): Promise<IDBDatabase> {
  return new Promise((ok, err) => {
    const r = indexedDB.open("banda-base-audio", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("files");
    r.onsuccess = () => ok(r.result);
    r.onerror = () => err(r.error);
  });
}

const CHUNK = 8 * 1024 * 1024;

/** Áudio de exemplo do demo: um tom por parte, pra dar pra ouvir o kit. */
function demoTone(id: string): Blob {
  const idx = Number(id.split("-").pop()) || 0;
  const sr = 22050, secs = 8, n = sr * secs;
  const buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
  const w = (o: number, t: string) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); w(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, n * 2, true);
  const f = [196, 196 * 4, 392, 294, 247, 330, 98, 523, 60][idx % 9];
  for (let i = 0; i < n; i++) {
    const t = i / sr, beat = (t * 76) / 60;
    const env = idx === 1 || idx === 8 ? Math.exp(-(beat % 1) * 18) : 0.6;
    v.setInt16(44 + i * 2, Math.sin(2 * Math.PI * f * t) * env * 6000, true);
  }
  return new Blob([buf], { type: "audio/wav" });
}

export const files = {
  /** Guarda um arquivo. No servidor, envia em pedaços de 8 MB (retoma de onde parou). */
  async put(id: string, blob: Blob, onProgress?: (sent: number) => void) {
    if (MODE === "demo") {
      const d = await idb();
      await new Promise<void>((ok, err) => {
        const tx = d.transaction("files", "readwrite");
        tx.objectStore("files").put(blob, id);
        tx.oncomplete = () => ok();
        tx.onerror = () => err(tx.error);
      });
      onProgress?.(blob.size);
      return;
    }
    const size = async (fb: number) => Number((await fetch(`${API}/api/files/${id}/size`, { headers: headers() }).then((r) => r.json()).catch(() => ({ size: fb }))).size) || 0;
    let offset = await size(0);
    while (offset < blob.size) {
      const part = blob.slice(offset, offset + CHUNK);
      let tries = 0;
      for (;;) {
        const res = await fetch(`${API}/api/files/${id}?offset=${offset}&total=${blob.size}`, { method: "PUT", headers: { ...headers(), "content-type": "application/octet-stream" }, body: part }).catch(() => null);
        if (res?.ok) break;
        if (res && res.status < 500 && res.status !== 409) throw new Error((await res.json().catch(() => ({}))).error || "Falha ao enviar.");
        if (++tries > 4) throw new Error("A conexão caiu. Tente de novo: o envio continua de onde parou.");
        await new Promise((r) => setTimeout(r, 1000 * tries));
        offset = await size(offset);
      }
      offset += part.size;
      onProgress?.(offset);
    }
  },
  /** Baixa um arquivo. `tk` = token de um link público (a banda não tem login). */
  async get(id: string, tk?: string): Promise<Blob | null> {
    if (MODE === "demo") {
      if (id.startsWith("demo-")) return demoTone(id);
      const d = await idb();
      return new Promise((ok) => {
        const r = d.transaction("files").objectStore("files").get(id);
        r.onsuccess = () => ok((r.result as Blob) ?? null);
        r.onerror = () => ok(null);
      });
    }
    const res = await fetch(`${API}/api/files/${id}${tk ? `?t=${tk}` : ""}`, { headers: tk ? {} : headers() });
    return res.ok ? res.blob() : null;
  },
  /** Abre um PDF (cifra) numa aba nova. */
  async open(id: string, tk?: string) {
    const w = window.open("", "_blank");
    const b = await files.get(id, tk);
    if (!b) {
      w?.close();
      toastFn("Não achei esse arquivo.");
      return;
    }
    const url = URL.createObjectURL(new Blob([b], { type: "application/pdf" }));
    if (w) w.location.href = url;
    else location.href = url;
  },
};
