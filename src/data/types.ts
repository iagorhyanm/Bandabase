/** Modelos do Banda Base. As telas só conhecem estes tipos (nunca a origem dos dados). */

export type BandRole = "lider" | "coordenador" | "membro";

export type Person = {
  id: string;
  name: string;
  fullName: string;
  initials: string;
  color: string;
  /** "MM-DD" */
  birthday?: string;
  bandRole: BandRole;
  /** Funções na banda: Violão, Projeção... */
  roles: string[];
  /** Vezes por mês que quer servir (0 = tanto faz). */
  perMonth: number;
  /** Datas "AAAA-MM-DD" em que não pode. */
  unavailable: string[];
  /** Acessos extras dados pelo líder. */
  perms: Perm[];
  /** "AAAA-MM": desde quando está na banda. */
  joined: string;
};

export type Perm = "escalas" | "musicas" | "audio";

export type Key = "C" | "C#" | "D" | "Eb" | "E" | "F" | "F#" | "G" | "Ab" | "A" | "Bb" | "B";
export const KEYS: Key[] = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];

export type Meter = "4/4" | "3/4" | "6/8" | "2/4";
export type Moment = "Abertura" | "Louvor" | "Oração" | "Lição" | "Final";

export type PartKind = "intro" | "verso" | "pre" | "refrao" | "ponte" | "instrumental" | "final";

export type SongPart = { id: string; kind: PartKind; label: string };

export type Song = {
  id: string;
  title: string;
  artist: string;
  key: string;
  minor: boolean;
  originalKey: string;
  bpm: number;
  meter: Meter;
  moment: Moment | "";
  leads: string[];
  parts: SongPart[];
  youtube: string;
  spotify: string;
  chords: string;
  lyrics: string;
  note: string;
  timesPlayed: number;
  /** "AAAA-MM-DD" da última vez que foi tocada. */
  lastPlayed: string;
  hasMultitrack: boolean;
  cover: string;
  created: number;
  /** Início de cada parte no áudio, em segundos (Estúdio). */
  partStarts?: Record<string, number>;
  /** Forma de onda (0 a 1) para o Estúdio. */
  peaks?: number[];
  durationMs?: number;
};

export type Instrument = "Click" | "Guia" | "Bateria" | "Percussão" | "Baixo" | "Violão" | "Guitarra" | "Teclado" | "Pad" | "Vozes" | "Outro";

export type Track = {
  id: string;
  songId: string;
  name: string;
  instrument: Instrument;
  color: string;
  /** id do arquivo (IndexedDB no demo, /api/files no servidor) */
  file: string;
  fileName: string;
  durationMs: number;
  headphonesOnly: boolean;
  order: number;
  enabled: boolean;
  bytes: number;
  /** Gravação "Minha voz": de quem é e se o líder liberou para a banda. */
  by?: string;
  approved?: boolean;
  /** De onde veio: zip carregado ou separação com IA. */
  source?: "zip" | "ai_split";
};

export type SlotStatus = "confirmado" | "pendente" | "nao";
export type TeamGroup = "louvor" | "musicos" | "tecnica";

/** Uma função da banda (Violão, Projeção...). */
export type BandFunction = { id: string; name: string; group: TeamGroup };

export type Slot = {
  id: string;
  /** id da função (BandFunction) */
  fn: string;
  group: TeamGroup;
  /** Como aparece na escala: "Ministra", "Projeção · Base Lyrics" */
  role: string;
  personId: string;
  status: SlotStatus;
};

export type ScheduleKind = "culto" | "ensaio" | "evento";

export type Schedule = {
  id: string;
  kind: ScheduleKind;
  title: string;
  /** "AAAA-MM-DD" */
  date: string;
  /** "8h30" */
  time: string;
  /** "10h" (opcional) */
  endTime: string;
  place: string;
  outfit: { label: string; colors: string[] } | null;
  songs: { songId: string; key: string; singer: string }[];
  slots: Slot[];
  script: { time: string; title: string; who: string }[];
  playlist: string;
};

export type Message = { id: string; channel: string; personId: string; text: string; at: number };

export type Post = { id: string; text: string; personId: string; at: number };

export type Band = {
  id: string;
  name: string;
  inviteCode: string;
  plan: { name: string; maxPeople: number; usedGB: number; maxGB: number };
  functions: BandFunction[];
  /** Cor de destaque da identidade da banda (opcional). */
  logoText?: string;
};

export type DbState = {
  version: number;
  band: Band;
  meId: string;
  /** "Ver como membro" (só muda a tela, não as permissões reais). */
  viewAsMember: boolean;
  people: Person[];
  songs: Song[];
  schedules: Schedule[];
  /** scheduleId -> songId -> ids de quem ensaiou */
  rehearsed: Record<string, Record<string, string[]>>;
  messages: Message[];
  posts: Post[];
  /** Até quando li cada canal da Conversa. */
  readAt: Record<string, number>;
  /** aniversários já parabenizados: "personId:AAAA" */
  congrats: string[];
  tracks: Track[];
  /** Coisas apagadas (voltam pela Lixeira). */
  trash: { id: string; kind: "song" | "schedule"; title: string; at: number; data: unknown }[];
  /** Agenda fixa: o horário padrão da classe. */
  agenda: { weekday: number; time: string; endTime: string; place: string; title: string };
  teams: { id: string; name: string; members: { fn: string; personId: string }[] }[];
};
