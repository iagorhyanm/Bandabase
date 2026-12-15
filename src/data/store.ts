/**
 * O estado do app. As telas leem com useDb() e mudam com as ações de `db`.
 * Modo demo (sem VITE_API_URL): tudo no localStorage e o áudio no IndexedDB.
 * Modo servidor: a conta da Base Jovem, os dados em api-banda (MySQL) e tempo real por SSE.
 * As regras de cada ação ficam em shared/ops.js (as mesmas no servidor).
 */
import { useSyncExternalStore } from "react";
import type { DbState, SlotStatus } from "./types";
import { makeSeed } from "./seed";
import { runOp, OpError } from "../../shared/ops.js";

export const API: string = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
export const MODE: "demo" | "server" = API ? "server" : "demo";
const KEY = "banda-base:demo:v3";
const LOCAL = "banda-base:local";
const AUTH = "banda-base:auth";

type Session = "loading" | "login" | "join" | "ready" | "offline";
type Local = { readAt: Record<string, number>; viewAsMember: boolean };

function readJson<T>(k: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(k);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

let local: Local = readJson<Local>(LOCAL, { readAt: {}, viewAsMember: false });
let base: DbState = MODE === "demo" ? loadDemo() : (readJson<DbState | null>(`${KEY}:cache`, null) ?? makeEmpty());
let state: DbState = withLocal(base);
let session: Session = MODE === "demo" ? "ready" : "loading";
let serverVersion = 0;
let lastError = "";
const listeners = new Set<() => void>();

function makeEmpty(): DbState {
  const s = makeSeed();
  return { ...s, people: [], songs: [], schedules: [], messages: [], posts: [], tracks: [], rehearsed: {}, meId: "" };
}

function loadDemo(): DbState {
  const s = readJson<DbState | null>(KEY, null);
  if (s && s.version === 3) return s;
  const seed = makeSeed();
  // O demo começa com "Banda toda" com 2 não lidas.
  local = { ...local, readAt: { ...seed.readAt, ...local.readAt } };
  return seed;
}

function withLocal(s: DbState): DbState {
  return { ...s, readAt: { ...s.readAt, ...local.readAt }, viewAsMember: local.viewAsMember };
}

function emit() {
  state = withLocal(base);
  for (const l of listeners) l();
}

function setBase(next: DbState) {
  base = next;
  try {
    localStorage.setItem(MODE === "demo" ? KEY : `${KEY}:cache`, JSON.stringify(next));
  } catch {
    /* sem espaço */
  }
  emit();
}

function setLocal(patch: Partial<Local>) {
  local = { ...local, ...patch };
  localStorage.setItem(LOCAL, JSON.stringify(local));
  emit();
}

if (typeof window !== "undefined" && MODE === "demo") {
  window.addEventListener("storage", (e) => {
    if (e.key === KEY) {
      base = loadDemo();
      emit();
    }
  });
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useDb(): DbState {
  return useSyncExternalStore(subscribe, () => state);
}
export function getDb(): DbState {
  return state;
}
export function useSession(): { status: Session; error: string } {
  const status = useSyncExternalStore(subscribe, () => session);
  const error = useSyncExternalStore(subscribe, () => lastError);
  return { status, error };
}

/* ---------------------------------------------------------------- servidor */

type Auth = { id: string; token: string };
const auth = (): Auth | null => readJson<Auth | null>(AUTH, null);
const headers = (): Record<string, string> => {
  const a = auth();
  return a ? { "x-device-id": a.id, "x-device-key": a.token } : {};
};

async function call<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(API + path, {
    method: body === undefined ? "GET" : "POST",
    headers: { ...headers(), ...(body === undefined ? {} : { "content-type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new OpError(res.status, data.error || "Não deu certo. Tente de novo.");
  return data as T;
}

async function refresh() {
  try {
    const r = await call<{ state?: DbState; needJoin?: boolean; version: number }>("/api/state");
    if (r.needJoin) {
      session = "join";
      emit();
      return;
    }
    serverVersion = r.version;
    session = "ready";
    setBase(r.state!);
  } catch (e) {
    if (e instanceof OpError && e.status === 401) {
      localStorage.removeItem(AUTH);
      session = "login";
    } else session = base.meId ? "ready" : "offline";
    emit();
  }
}

let stream: EventSource | null = null;
let poll: number | undefined;
function connect() {
  const a = auth();
  if (!a) return;
  stream?.close();
  stream = new EventSource(`${API}/api/stream?id=${encodeURIComponent(a.id)}&key=${encodeURIComponent(a.token)}`);
  stream.onmessage = (e) => {
    const v = Number(JSON.parse(e.data).version) || 0;
    if (v > serverVersion) refresh();
  };
  clearInterval(poll);
  // Se o SSE cair, pergunta "o que mudou?" de vez em quando.
  poll = window.setInterval(() => {
    if (!stream || stream.readyState !== 1) refresh();
  }, 4000);
}

if (MODE === "server" && typeof window !== "undefined") {
  if (auth()) {
    refresh().then(connect);
  } else {
    session = "login";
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
  async join(code: string) {
    lastError = "";
    try {
      await call("/api/join", { code });
      await refresh();
    } catch (e) {
      lastError = e instanceof Error ? e.message : "Não deu certo.";
      emit();
    }
  },
  logout() {
    localStorage.removeItem(AUTH);
    localStorage.removeItem(`${KEY}:cache`);
    stream?.close();
    session = "login";
    base = makeEmpty();
    emit();
  },
};

/* ---------------------------------------------------------------- ações */

let toastFn: (msg: string) => void = (m) => console.warn(m);
export function onToast(fn: (msg: string) => void) {
  toastFn = fn;
}

/** Roda uma ação: muda na hora (otimista) e, no servidor, confirma ou desfaz. */
export function run(op: string, args: Record<string, unknown> = {}) {
  const before = base;
  try {
    setBase(runOp(base, base.meId, op, args));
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
        setBase(before);
        toastFn(e instanceof Error ? e.message : "Não deu certo.");
        refresh();
      });
  }
  return true;
}

export const db = {
  setMyStatus: (scheduleId: string, status: SlotStatus) => run("setMyStatus", { scheduleId, status }),
  toggleRehearsed: (scheduleId: string, songId: string) => run("toggleRehearsed", { scheduleId, songId }),
  sendMessage: (channel: string, text: string) => run("sendMessage", { channel, text }),
  markRead: (channel: string) => setLocal({ readAt: { ...local.readAt, [channel]: Date.now() } }),
  congratulate: (personId: string) => run("congratulate", { personId }),
  requestSwap: (scheduleId: string) => run("requestSwap", { scheduleId }),
  assignSlot: (date: string, fnId: string, personId: string) => run("assignSlot", { date, fnId, personId }),
  clearSlot: (scheduleId: string, slotId: string) => run("clearSlot", { scheduleId, slotId }),
  toggleUnavailable: (date: string) => run("toggleUnavailable", { date }),
  setPerMonth: (n: number) => run("setPerMonth", { n }),
  addRole: (name: string) => run("addRole", { name }),
  removeRole: (name: string) => run("removeRole", { name }),
  setMural: (text: string) => run("setMural", { text }),
  setViewAsMember: (on: boolean) => setLocal({ viewAsMember: on }),
  resetDemo() {
    local = { readAt: {}, viewAsMember: false };
    localStorage.setItem(LOCAL, JSON.stringify(local));
    localStorage.removeItem(KEY);
    setBase(loadDemo());
  },
};

/* ---------------------------------------------------------------- arquivos de áudio */

function idb(): Promise<IDBDatabase> {
  return new Promise((ok, err) => {
    const r = indexedDB.open("banda-base-audio", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("files");
    r.onsuccess = () => ok(r.result);
    r.onerror = () => err(r.error);
  });
}

const CHUNK = 8 * 1024 * 1024;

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
    const head = await fetch(`${API}/api/files/${id}/size`, { headers: headers() }).then((r) => r.json()).catch(() => ({ size: 0 }));
    let offset = Number(head.size) || 0;
    while (offset < blob.size) {
      const part = blob.slice(offset, offset + CHUNK);
      let tries = 0;
      for (;;) {
        const res = await fetch(`${API}/api/files/${id}?offset=${offset}&total=${blob.size}`, { method: "PUT", headers: { ...headers(), "content-type": "application/octet-stream" }, body: part }).catch(() => null);
        if (res?.ok) break;
        if (res && res.status < 500 && res.status !== 409) throw new Error((await res.json().catch(() => ({}))).error || "Falha ao enviar.");
        if (++tries > 4) throw new Error("A conexão caiu. Tente de novo: o envio continua de onde parou.");
        await new Promise((r) => setTimeout(r, 1000 * tries));
        const h = await fetch(`${API}/api/files/${id}/size`, { headers: headers() }).then((r) => r.json()).catch(() => ({ size: offset }));
        offset = Number(h.size) || offset;
      }
      offset += part.size;
      onProgress?.(offset);
    }
  },
  async get(id: string): Promise<Blob | null> {
    if (MODE === "demo") {
      const d = await idb();
      return new Promise((ok) => {
        const r = d.transaction("files").objectStore("files").get(id);
        r.onsuccess = () => ok((r.result as Blob) ?? null);
        r.onerror = () => ok(null);
      });
    }
    const res = await fetch(`${API}/api/files/${id}`, { headers: headers() });
    return res.ok ? res.blob() : null;
  },
};
