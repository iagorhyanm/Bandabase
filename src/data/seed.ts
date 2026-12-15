/**
 * Dados de exemplo do modo demo (os mesmos das telas do design).
 * As datas são calculadas a partir de hoje: a próxima escala é sempre o próximo sábado.
 */
import type { DbState, Person, Schedule, Song, SongPart, PartKind } from "./types";
import { addDays, isoDate, nextWeekday } from "../utils/dates";

const person = (p: Partial<Person> & Pick<Person, "id" | "name" | "initials" | "color">): Person => ({
  fullName: p.name,
  bandRole: "membro",
  roles: [],
  perMonth: 2,
  unavailable: [],
  perms: [],
  joined: "2026-11",
  ...p,
});

const PART_LABEL: Record<PartKind, string> = {
  intro: "Intro",
  verso: "Verso",
  pre: "Pré-refrão",
  refrao: "Refrão",
  ponte: "Ponte",
  instrumental: "Instrumental",
  final: "Final",
};

/** Monta a estrutura numerando as partes repetidas (Verso 1, Verso 2). */
export function buildParts(kinds: PartKind[]): SongPart[] {
  const total = new Map<PartKind, number>();
  for (const k of kinds) total.set(k, (total.get(k) ?? 0) + 1);
  const seen = new Map<PartKind, number>();
  return kinds.map((kind, i) => {
    const n = (seen.get(kind) ?? 0) + 1;
    seen.set(kind, n);
    const label = (total.get(kind) ?? 0) > 1 ? `${PART_LABEL[kind]} ${n}` : PART_LABEL[kind];
    return { id: `p${i}`, kind, label };
  });
}

export function makeSeed(today = new Date()): DbState {
  const year = today.getFullYear();
  const mmdd = `${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const sat1 = nextWeekday(today, 6);
  const sat2 = addDays(sat1, 7);
  const fri = addDays(sat1, -1);
  const off1 = addDays(sat2, -3);
  const off2 = addDays(sat2, -2);

  const people: Person[] = [
    person({ id: "IA", name: "Iago", fullName: "Iago Rhyan", initials: "IR", color: "#8BE36E", bandRole: "lider", roles: ["Violão", "Coordenador(a)", "Projeção"], unavailable: [isoDate(off1), isoDate(off2)] }),
    person({ id: "AC", name: "Ana Clara", initials: "AC", color: "#4FD1C5", bandRole: "coordenador", roles: ["Ministra", "Backing"], perms: ["escalas", "musicas"] }),
    person({ id: "PE", name: "Pedro", initials: "PE", color: "#B69CFF", roles: ["Backing", "Bateria"], perms: ["musicas"] }),
    person({ id: "JU", name: "Ju", initials: "JU", color: "#FF7A59", roles: ["Backing"], birthday: mmdd }),
    person({ id: "LM", name: "Lucas M.", initials: "LM", color: "#F5F0E6", roles: ["Baixo"] }),
    person({ id: "RA", name: "Rafa", initials: "RA", color: "#C6F432", roles: ["Bateria", "Violão"], unavailable: [isoDate(sat1)] }),
    person({ id: "BI", name: "Bia", initials: "BI", color: "#9AA4B6", roles: ["Projeção", "Teclado"], perms: ["audio"] }),
  ];

  const song = (s: Partial<Song> & Pick<Song, "id" | "title" | "key" | "bpm">): Song => ({
    artist: "[Artista]",
    minor: false,
    originalKey: s.key,
    meter: "4/4",
    moment: "Louvor",
    leads: [],
    parts: buildParts(["intro", "verso", "refrao", "verso", "refrao", "ponte", "refrao", "final"]),
    youtube: "",
    spotify: "",
    chords: "",
    lyrics: "",
    note: "",
    timesPlayed: 0,
    lastPlayed: "",
    hasMultitrack: false,
    cover: "#C7CEDB",
    created: 0,
    ...s,
  });

  const monthsAgo = (n: number) => {
    const d = new Date(today);
    d.setMonth(d.getMonth() - n);
    return isoDate(d);
  };

  const songs: Song[] = [
    song({
      id: "firmes", title: "Firmes na Base", artist: "Base Jovem", key: "G", originalKey: "A", bpm: 76, moment: "Abertura", leads: ["AC"],
      parts: buildParts(["intro", "verso", "refrao", "verso", "refrao", "ponte", "refrao", "instrumental", "final"]),
      youtube: "https://youtube.com/", spotify: "https://open.spotify.com/", chords: "https://example.com/cifra.pdf",
      note: "Na ponte, só violão e voz. A banda volta forte no último refrão.",
      lyrics: "[Verso 1]\nQuando o sábado amanhece\na gente volta pra casa\ncada história, cada prece\ncabe aqui na mesma sala\n\n[Refrão]\nFirmes na Base, firmes na Palavra\num só caminho, uma só esperança\n\n[Ponte]\nAbre o livro, ergue a voz\no que Ele fez, faz em nós",
      timesPlayed: 6, lastPlayed: isoDate(addDays(today, -10)), hasMultitrack: true, cover: "#8BE36E",
    }),
    song({ id: "abertura", title: "[Louvor de abertura]", key: "D", bpm: 120, leads: ["PE"], timesPlayed: 9, lastPlayed: isoDate(addDays(today, -3)), hasMultitrack: true, cover: "#4FD1C5", moment: "Abertura" }),
    song({ id: "licao", title: "[Louvor da lição]", key: "A", bpm: 92, leads: ["AC"], timesPlayed: 2, lastPlayed: isoDate(addDays(today, -24)), cover: "#B69CFF", moment: "Lição" }),
    song({ id: "oracao", title: "[Louvor de oração]", key: "E", bpm: 68, leads: ["JU"], timesPlayed: 11, lastPlayed: isoDate(addDays(today, -3)), hasMultitrack: true, cover: "#FF7A59", moment: "Oração" }),
    song({ id: "hino", title: "[Hino do hinário]", artist: "Hinário", key: "F", bpm: 80, timesPlayed: 1, lastPlayed: monthsAgo(4), cover: "#F5F0E6", moment: "Final" }),
    song({ id: "encerramento", title: "[Louvor de encerramento]", key: "C", bpm: 128, timesPlayed: 3, lastPlayed: monthsAgo(3), hasMultitrack: true, cover: "#C7CEDB", moment: "Final" }),
  ];

  const script = [
    { time: "8h30", title: "Abertura", who: "Ana Clara" },
    { time: "8h35", title: "Oração", who: "Pedro" },
    { time: "8h40", title: "Louvor (2 músicas)", who: "Banda" },
    { time: "8h55", title: "Lição da semana", who: "Professor" },
    { time: "9h40", title: "Louvor de oração", who: "Banda" },
    { time: "9h50", title: "Avisos e encerramento", who: "Iago" },
  ];

  const schedules: Schedule[] = [
    {
      id: "sab1", kind: "culto", title: "Classe de sábado", date: isoDate(sat1), time: "8h30", endTime: "10h", place: "Templo", outfit: { label: "bege e preto", colors: ["#EADBC0", "#0B0E14"] },
      songs: [
        { songId: "firmes", key: "G", singer: "Ana Clara" },
        { songId: "abertura", key: "D", singer: "Pedro" },
        { songId: "licao", key: "A", singer: "Ana Clara" },
        { songId: "oracao", key: "E", singer: "Ju" },
      ],
      slots: [
        { id: "s1", group: "louvor", fn: "ministro", role: "Ministra", personId: "AC", status: "confirmado" },
        { id: "s2", group: "louvor", fn: "backing", role: "Backing vocal", personId: "JU", status: "confirmado" },
        { id: "s3", group: "louvor", fn: "backing", role: "Backing vocal", personId: "PE", status: "pendente" },
        { id: "s4", group: "musicos", fn: "violao", role: "Violão", personId: "IA", status: "pendente" },
        { id: "s5", group: "musicos", fn: "baixo", role: "Baixo", personId: "LM", status: "confirmado" },
        { id: "s6", group: "musicos", fn: "bateria", role: "Bateria", personId: "RA", status: "nao" },
        { id: "s7", group: "tecnica", fn: "projecao", role: "Projeção · Base Lyrics", personId: "BI", status: "confirmado" },
      ],
      script,
      playlist: "https://youtube.com/playlist",
    },
    {
      id: "ensaio1", kind: "ensaio", title: "Ensaio geral", date: isoDate(fri), time: "19h", endTime: "21h", place: "Sala 2", outfit: null,
      songs: [], script: [], playlist: "",
      slots: [
        { id: "e1", group: "louvor", fn: "ministro", role: "Ministra", personId: "AC", status: "confirmado" },
        { id: "e2", group: "louvor", fn: "backing", role: "Backing vocal", personId: "PE", status: "confirmado" },
        { id: "e3", group: "musicos", fn: "violao", role: "Violão", personId: "IA", status: "confirmado" },
      ],
    },
    {
      id: "sab2", kind: "culto", title: "Classe de sábado", date: isoDate(sat2), time: "8h30", endTime: "10h", place: "Templo", outfit: null,
      songs: [], script, playlist: "",
      slots: [
        { id: "t1", group: "musicos", fn: "bateria", role: "Bateria", personId: "RA", status: "pendente" },
        { id: "t2", group: "musicos", fn: "baixo", role: "Baixo", personId: "LM", status: "pendente" },
        { id: "t3", group: "tecnica", fn: "projecao", role: "Projeção", personId: "BI", status: "pendente" },
      ],
    },
  ];

  const virada = new Date(year, 11, 31);
  if (virada > today) {
    schedules.push({
      id: "virada", kind: "evento", title: "Virada da Base", date: isoDate(virada), time: "21h", endTime: "", place: "Salão", outfit: null,
      songs: [], script: [], playlist: "",
      slots: [
        { id: "v1", group: "louvor", fn: "ministro", role: "Ministra", personId: "AC", status: "confirmado" },
        { id: "v2", group: "louvor", fn: "backing", role: "Backing vocal", personId: "JU", status: "confirmado" },
        { id: "v3", group: "musicos", fn: "bateria", role: "Bateria", personId: "RA", status: "confirmado" },
        { id: "v4", group: "musicos", fn: "backing", role: "Backing", personId: "PE", status: "confirmado" },
        { id: "v5", group: "tecnica", fn: "som", role: "Som", personId: "IA", status: "confirmado" },
      ],
    });
  }

  const t0 = today.getTime();
  const min = 60_000;
  const at = (h: number, m: number) => new Date(today.getFullYear(), today.getMonth(), today.getDate(), h, m).getTime();
  const msg = (channel: string, personId: string, text: string, time: number, i: number) => ({ id: `m-${channel}-${i}`, channel, personId, text, at: time });

  return {
    version: 3,
    band: { id: "banda-base", name: "Banda Base", inviteCode: "BB-4821", plan: { name: "Grátis", maxPeople: 8, usedGB: 3.2, maxGB: 5 },
      functions: [
        { id: "ministro", name: "Ministro(a)", group: "louvor" },
        { id: "backing", name: "Backing", group: "louvor" },
        { id: "violao", name: "Violão", group: "musicos" },
        { id: "guitarra", name: "Guitarra", group: "musicos" },
        { id: "baixo", name: "Baixo", group: "musicos" },
        { id: "teclado", name: "Teclado", group: "musicos" },
        { id: "bateria", name: "Bateria", group: "musicos" },
        { id: "projecao", name: "Projeção", group: "tecnica" },
        { id: "som", name: "Som", group: "tecnica" },
      ],
    },
    meId: "IA",
    viewAsMember: false,
    people,
    songs,
    schedules,
    rehearsed: {
      sab1: {
        firmes: ["IA", "AC", "JU", "LM", "BI"],
        abertura: ["AC", "PE", "JU", "LM"],
        licao: ["AC", "JU", "BI"],
        oracao: ["AC", "PE", "JU", "LM", "RA", "BI"],
      },
    },
    messages: [
      msg("banda", "AC", "Gente, sábado a gente abre com Firmes na Base?", Math.min(at(14, 2), t0 - 40 * min), 1),
      msg("banda", "IA", "Isso! Tom G. Já tá na escala.", Math.min(at(14, 5), t0 - 37 * min), 2),
      msg("banda", "PE", "Fechou. Levo o cajón pro ensaio de sexta", Math.min(at(14, 11), t0 - 31 * min), 3),
      msg("banda", "JU", "Ensaiei as vozes ontem no estúdio, ficou lindo", Math.min(at(14, 20), t0 - 22 * min), 4),
      msg("banda", "IA", "Ju, aprovei sua gravação, já liberei pra banda ouvir", Math.min(at(14, 23), t0 - 19 * min), 5),
      msg("sab1", "BI", "Já carreguei a letra no Base Lyrics", Math.min(at(9, 10), t0 - 300 * min), 1),
      msg("sab1", "AC", "Valeu Bia! Coloca o fundo verde", Math.min(at(9, 12), t0 - 298 * min), 2),
      msg("sab1", "IA", "Combinado. Roupa bege e preto, hein", Math.min(at(9, 15), t0 - 295 * min), 3),
      msg("sab1", "RA", "Não consigo nesse sábado, pedi troca", Math.min(at(9, 30), t0 - 280 * min), 4),
    ],
    posts: [{ id: "mural1", text: "Ensaio geral sexta, 19h, na sala 2", personId: "IA", at: t0 - 24 * 60 * min }],
    readAt: { banda: Math.min(at(14, 8), t0 - 34 * min), sab1: t0 },
    congrats: [],
    tracks: [],
    trash: [],
    agenda: { weekday: 6, time: "8h30", endTime: "10h", place: "Templo", title: "Classe de sábado" },
    teams: [],
  };
}
