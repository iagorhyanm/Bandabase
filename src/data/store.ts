/**
 * O estado do app. As telas leem com useDb() e mudam com as ações de `db`.
 * Modo demo (sem VITE_API_URL): tudo fica no localStorage deste navegador.
 * Modo servidor: entra na etapa 7 (mesma interface, dados vindos de api-banda).
 */
import { useSyncExternalStore } from "react";
import type { DbState, Schedule, SlotStatus } from "./types";
import { makeSeed } from "./seed";

export const MODE: "demo" | "server" = import.meta.env.VITE_API_URL ? "server" : "demo";
const KEY = "banda-base:demo:v2";

function load(): DbState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as DbState;
      if (s && s.version === 2) return s;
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

  /** Pede troca: a vaga volta a pendente e a equipe da escala fica sabendo na conversa. */
  requestSwap(scheduleId: string) {
    update((s) => {
      const sc = s.schedules.find((x) => x.id === scheduleId);
      if (!sc) return s;
      return {
        ...s,
        schedules: s.schedules.map((x) =>
          x.id !== scheduleId ? x : { ...x, slots: x.slots.map((sl) => (sl.personId === s.meId ? { ...sl, status: "pendente" as const } : sl)) },
        ),
        messages: [...s.messages, { id: uid(), channel: scheduleId, personId: s.meId, text: "Não vou conseguir nessa data. Pedi troca: alguém pode ficar no meu lugar?", at: Date.now() }],
      };
    });
  },

  /**
   * Escala alguém numa função, numa data (Quadro do mês).
   * Se não houver escala nessa data, cria uma "Classe de sábado" com o horário fixo.
   */
  assignSlot(date: string, fnId: string, personId: string) {
    update((s) => {
      const fn = s.band.functions.find((f) => f.id === fnId);
      if (!fn) return s;
      const slot = { id: uid(), fn: fn.id, group: fn.group, role: fn.name, personId, status: "pendente" as const };
      const sc = s.schedules.find((x) => x.date === date && x.kind === "culto");
      if (sc) {
        return { ...s, schedules: s.schedules.map((x) => (x.id === sc.id ? { ...x, slots: [...x.slots.filter((o) => o.fn !== fnId), slot] } : x)) };
      }
      const created: Schedule = {
        id: uid(), kind: "culto", title: "Classe de sábado", date, time: "8h30", endTime: "10h", place: "Templo", outfit: null,
        songs: [], slots: [slot], script: [], playlist: "",
      };
      return { ...s, schedules: [...s.schedules, created] };
    });
  },

  /** Tira alguém de uma função numa data. */
  clearSlot(scheduleId: string, slotId: string) {
    update((s) => ({ ...s, schedules: s.schedules.map((x) => (x.id === scheduleId ? { ...x, slots: x.slots.filter((o) => o.id !== slotId) } : x)) }));
  },

  toggleUnavailable(date: string) {
    update((s) => ({
      ...s,
      people: s.people.map((p) =>
        p.id !== s.meId ? p : { ...p, unavailable: p.unavailable.includes(date) ? p.unavailable.filter((d) => d !== date) : [...p.unavailable, date].sort() },
      ),
    }));
  },

  setPerMonth(n: number) {
    update((s) => ({ ...s, people: s.people.map((p) => (p.id === s.meId ? { ...p, perMonth: n } : p)) }));
  },

  addRole(name: string) {
    update((s) => ({ ...s, people: s.people.map((p) => (p.id === s.meId && !p.roles.includes(name) ? { ...p, roles: [...p.roles, name] } : p)) }));
  },

  removeRole(name: string) {
    update((s) => ({ ...s, people: s.people.map((p) => (p.id === s.meId ? { ...p, roles: p.roles.filter((r) => r !== name) } : p)) }));
  },

  /** Troca o recado fixado no mural. */
  setMural(text: string) {
    const t = text.trim();
    if (!t) return;
    update((s) => ({ ...s, posts: [{ id: uid(), text: t.slice(0, 280), personId: s.meId, at: Date.now() }] }));
  },

  setViewAsMember(on: boolean) {
    update((s) => ({ ...s, viewAsMember: on }));
  },

  /** Volta os dados de exemplo (só no modo demo). */
  resetDemo() {
    commit(makeSeed());
  },
};
