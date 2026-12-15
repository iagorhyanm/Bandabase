/**
 * O estado do app. As telas leem com useDb() e mudam com as ações de `db`.
 * Modo demo (sem VITE_API_URL): tudo fica no localStorage deste navegador.
 * Modo servidor: entra na etapa 7 (mesma interface, dados vindos de api-banda).
 */
import { useSyncExternalStore } from "react";
import type { DbState, SlotStatus } from "./types";
import { makeSeed } from "./seed";

export const MODE: "demo" | "server" = import.meta.env.VITE_API_URL ? "server" : "demo";
const KEY = "banda-base:demo:v1";

function load(): DbState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as DbState;
      if (s && s.version === 1) return s;
    }
  } catch {
    /* começa do zero */
  }
  return makeSeed();
}

let state: DbState = load();
const listeners = new Set<() => void>();

function commit(next: DbState) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* sem espaço: segue só na memória */
  }
  for (const l of listeners) l();
}

function update(fn: (s: DbState) => DbState) {
  commit(fn(state));
}

// Outra aba mudou os dados: atualiza esta também.
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key === KEY) {
      state = load();
      for (const l of listeners) l();
    }
  });
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useDb(): DbState {
  return useSyncExternalStore(subscribe, () => state);
}

export function getDb(): DbState {
  return state;
}

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export const db = {
  /** Confirma, recusa ou volta a pendente a minha vaga na escala. */
  setMyStatus(scheduleId: string, status: SlotStatus) {
    update((s) => ({
      ...s,
      schedules: s.schedules.map((sc) =>
        sc.id !== scheduleId ? sc : { ...sc, slots: sc.slots.map((sl) => (sl.personId === s.meId ? { ...sl, status } : sl)) },
      ),
    }));
  },

  /** Marca ou desmarca "Ensaiei" numa música da escala. */
  toggleRehearsed(scheduleId: string, songId: string) {
    update((s) => {
      const bySong = { ...(s.rehearsed[scheduleId] ?? {}) };
      const list = bySong[songId] ?? [];
      bySong[songId] = list.includes(s.meId) ? list.filter((p) => p !== s.meId) : [...list, s.meId];
      return { ...s, rehearsed: { ...s.rehearsed, [scheduleId]: bySong } };
    });
  },

  sendMessage(channel: string, text: string) {
    const t = text.trim();
    if (!t) return;
    update((s) => ({ ...s, messages: [...s.messages, { id: uid(), channel, personId: s.meId, text: t.slice(0, 2000), at: Date.now() }] }));
  },

  markRead(channel: string) {
    update((s) => ({ ...s, readAt: { ...s.readAt, [channel]: Date.now() } }));
  },

  congratulate(personId: string) {
    const tag = `${personId}:${new Date().getFullYear()}`;
    update((s) => {
      if (s.congrats.includes(tag)) return s;
      const p = s.people.find((x) => x.id === personId);
      return {
        ...s,
        congrats: [...s.congrats, tag],
        messages: [...s.messages, { id: uid(), channel: "banda", personId: s.meId, text: `Parabéns, ${p?.name ?? ""}! Feliz aniversário!`, at: Date.now() }],
      };
    });
  },

  setViewAsMember(on: boolean) {
    update((s) => ({ ...s, viewAsMember: on }));
  },

  /** Volta os dados de exemplo (só no modo demo). */
  resetDemo() {
    commit(makeSeed());
  },
};
