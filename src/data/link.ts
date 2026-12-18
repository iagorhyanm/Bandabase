/** Cliente dos links públicos da banda (sem login). No demo, roda as mesmas regras no estado local. */
import { LINK, OpError } from "../../shared/v2.js";
import { MODE, call, demoCommit, getDb } from "./store";
import type { State } from "./types";

export type LinkPerson = { id: string; name: string; ask4: boolean };
export type PubSong = { id: string; name: string; artist: string; key: string; bpm: number; meter: string; lyrics: string; ref: string; chords: { file: string; name: string } | null; parts: { id: string; name: string; color: string; file: string; durationMs: number }[] };
export type Info = {
  kind: "month" | "kit" | "rehearsal";
  coord: string;
  settings: { time: string; place: string; showMates: boolean };
  people: LinkPerson[];
  ym?: string; status?: "coletando" | "enviada"; deadline?: string; closed?: boolean; saturdays?: string[];
  song?: PubSong;
  rehearsal?: { date: string; time: string; place: string; title: string; opts: { kits: boolean; cifras: boolean; presenca: boolean; soEscala: boolean } };
  songs?: PubSong[];
};
export type Slot = { date: string; roleId: string; role: string; status: "pendente" | "confirmou" | "nao_pode"; reason: string; mates: { name: string; role: string }[] };
export type Entered = { me: { id: string; name: string }; unavail?: string[]; reason?: string; answered?: boolean; schedule?: Slot[]; going?: boolean; canConfirm?: boolean; inScale?: boolean };

type Action = "enter" | "unavailable" | "answer" | "going";

function local<T>(fn: (s: State) => { state?: State; result: T }): T {
  const r = fn(getDb());
  if (r.state) demoCommit(r.state);
  return r.result;
}

export const link = {
  async info(tk: string): Promise<Info> {
    if (MODE === "demo") return local((s) => LINK.info(s, tk)) as Info;
    return call<Info>(`/api/l/${tk}`, undefined, {});
  },
  async act<T = { ok: true }>(tk: string, action: Action, args: Record<string, unknown>): Promise<T> {
    if (MODE === "demo") {
      await new Promise((r) => setTimeout(r, 250));
      return local((s) => LINK[action](s, tk, { ...args, now: Date.now() } as never)) as T;
    }
    return call<T>(`/api/l/${tk}/${action}`, args, {});
  },
};

export const isAuthError = (e: unknown) => e instanceof OpError && (e as OpError & { status: number }).status === 401;

/** Quem a pessoa disse que é, guardado no aparelho (vale pra todos os links). */
const WHO = "banda-base:eu";
export const who = {
  get: (): { id: string; four?: string } | null => {
    try {
      return JSON.parse(localStorage.getItem(WHO) || "null");
    } catch {
      return null;
    }
  },
  set: (v: { id: string; four?: string }) => localStorage.setItem(WHO, JSON.stringify(v)),
  clear: () => localStorage.removeItem(WHO),
};
