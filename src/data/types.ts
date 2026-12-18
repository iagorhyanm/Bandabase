/** Os dados do Banda Base v2 (o mesmo formato de shared/v2.js). Datas em "AAAA-MM-DD". */

export type Tag = { id: string; name: string; color: string };
export type Role = { id: string; label: string; tag: string };

/** Alguém da banda. Não entra no sistema: responde pelos links. */
export type Person = { id: string; name: string; phone: string; tags: string[]; limit: number; active: boolean };

export type Staff = { id: string; name: string; role: "diretor" | "coordenador" };

export type AnswerStatus = "pendente" | "confirmou" | "nao_pode";
export type Month = {
  token: string;
  status: "coletando" | "enviada";
  /** pessoa -> sábados que não pode */
  unavail: Record<string, { dates: string[]; reason: string; at: number }>;
  /** sábado -> função -> pessoa */
  grid: Record<string, Record<string, string | null>>;
  /** sábado -> pessoa -> resposta */
  answers: Record<string, Record<string, { status: AnswerStatus; reason?: string; at: number }>>;
  sentAt: number;
};

export type Part = { id: string; name: string; color: string; file: string; fileName: string; durationMs: number; bytes: number };
export type Song = {
  id: string; name: string; artist: string; key: string; bpm: number; meter: string;
  lyrics: string; ref: string; chords: { file: string; name: string } | null;
  token: string; parts: Part[]; created: number;
};

export type Rehearsal = {
  id: string; date: string; time: string; place: string; title: string; token: string;
  songs: string[];
  opts: { kits: boolean; cifras: boolean; presenca: boolean; soEscala: boolean };
  going: string[]; opened: string[]; created: number;
};

export type Settings = { ask4: boolean; notify: boolean; showMates: boolean; deadlineDay: number; time: string; place: string };

export type State = {
  schema: 2;
  staff: Staff[];
  requests: { id: string; name: string; at: number }[];
  settings: Settings;
  tags: Tag[];
  roles: Role[];
  people: Person[];
  months: Record<string, Month>;
  songs: Song[];
  rehearsals: Rehearsal[];
  notices: { at: number; text: string }[];
  /** quem está usando (coordenação) */
  meId: string;
};
