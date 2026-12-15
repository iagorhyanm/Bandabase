/** Leituras derivadas do estado, usadas por várias telas. */
import type { DbState, Person, Schedule, Song } from "./types";
import { isoDate, shortDay } from "../utils/dates";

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

/** Pode montar e mexer nas escalas: líder, coordenador(a) ou quem tem o acesso "Escalas". */
export const canEditSchedules = (s: DbState): boolean => canAdmin(s) || (!s.viewAsMember && me(s).perms.includes("escalas"));

/** Pode mexer nas músicas e no repertório. */
export const canEditSongs = (s: DbState): boolean => canAdmin(s) || (!s.viewAsMember && me(s).perms.includes("musicas"));

/** Conversas que eu vejo: a da banda toda e a de cada escala em que estou. */
export const myChannels = (s: DbState, today = new Date()): { id: string; label: string; schedule?: Schedule }[] => [
  { id: "banda", label: "Banda toda" },
  ...upcoming(s, today)
    .filter((sc) => sc.slots.some((sl) => sl.personId === s.meId))
    .map((sc) => ({ id: sc.id, label: `${sc.kind === "ensaio" ? "Ensaio" : "Escala"} · ${shortDay(sc.date).replace(/ \w+$/, "")}`, schedule: sc })),
];

export const KIND_LABEL = { culto: "CULTO", ensaio: "ENSAIO", evento: "EVENTO" } as const;
export const KIND_COLOR = { culto: "var(--accent)", ensaio: "var(--teal)", evento: "var(--lilac)" } as const;
export const STATUS_LABEL = { confirmado: "confirmado", pendente: "pendente", nao: "não pode" } as const;
export const STATUS_COLOR = { confirmado: "var(--teal)", pendente: "var(--accent)", nao: "var(--coral)" } as const;
export const GROUP_LABEL = { louvor: "LOUVOR", musicos: "MÚSICOS", tecnica: "TÉCNICA E MÍDIA" } as const;
export const GROUP_COLOR = { louvor: "var(--teal)", musicos: "var(--accent)", tecnica: "var(--lilac)" } as const;
