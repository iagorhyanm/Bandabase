/** Leituras derivadas do estado, usadas por várias telas. */
import type { DbState, Person, Schedule, Song } from "./types";
import { isoDate } from "../utils/dates";

export const me = (s: DbState): Person => s.people.find((p) => p.id === s.meId) ?? s.people[0];

export const personById = (s: DbState, id: string): Person | undefined => s.people.find((p) => p.id === id);

export const songById = (s: DbState, id: string): Song | undefined => s.songs.find((x) => x.id === id);

/** Líder ou coordenador(a), a não ser que esteja em "Ver como membro". */
export const canAdmin = (s: DbState): boolean => !s.viewAsMember && me(s).bandRole !== "membro";

export const ROLE_LABEL = { lider: "Líder", coordenador: "Coordenador(a)", membro: "Membro" } as const;

/** Escalas de hoje em diante, em ordem. */
export const upcoming = (s: DbState, today = new Date()): Schedule[] => {
  const t = isoDate(today);
  return s.schedules.filter((x) => x.date >= t).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
};

/** Próximo culto ou evento em que estou escalado (ensaio não conta como "escala"). */
export const myNextSchedule = (s: DbState, today = new Date()): Schedule | undefined =>
  upcoming(s, today).find((x) => x.kind !== "ensaio" && x.slots.some((sl) => sl.personId === s.meId));

export const mySlot = (s: DbState, sc: Schedule) => sc.slots.find((sl) => sl.personId === s.meId);

export const peopleIn = (s: DbState, sc: Schedule): Person[] => {
  const ids = [...new Set(sc.slots.map((sl) => sl.personId))];
  return ids.map((id) => personById(s, id)).filter((p): p is Person => !!p);
};

/** Fração da banda que ensaiou as músicas da escala (0 a 1). */
export const readiness = (s: DbState, sc: Schedule): number => {
  const people = peopleIn(s, sc).length;
  if (!people || !sc.songs.length) return 0;
  const done = sc.songs.reduce((n, x) => n + (s.rehearsed[sc.id]?.[x.songId]?.length ?? 0), 0);
  return Math.min(1, done / (people * sc.songs.length));
};

export const rehearsedBy = (s: DbState, scId: string, songId: string): string[] => s.rehearsed[scId]?.[songId] ?? [];

/** Quem faz aniversário hoje (sem contar eu). */
export const birthdaysToday = (s: DbState, today = new Date()): Person[] => {
  const md = isoDate(today).slice(5);
  return s.people.filter((p) => p.birthday === md && p.id !== s.meId);
};

/** Mensagens de outras pessoas que ainda não li, num canal ou em todos. */
export const unread = (s: DbState, channel?: string): number =>
  s.messages.filter((m) => (!channel || m.channel === channel) && m.personId !== s.meId && m.at > (s.readAt[m.channel] ?? 0)).length;

/** O mural fixado mais recente. */
export const pinnedPost = (s: DbState) => [...s.posts].sort((a, b) => b.at - a.at)[0];
