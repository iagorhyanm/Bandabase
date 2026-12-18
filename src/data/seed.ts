/** Dados de exemplo do modo demonstração (os mesmos nomes dos prints). As datas andam com o dia de hoje. */
import { autoEscala, saturdays } from "../../shared/escala.js";
import { emptyState, nextMonth, token, ymOf } from "../../shared/v2.js";
import type { Month, Person, Rehearsal, Song, State } from "./types";
import { addDays, isoDate } from "../utils/dates";

const P: [string, string, string[], string?][] = [
  ["duda", "Duda Ferreira", ["voz"], "91988881234"], ["mari", "Mariana Lopes", ["voz"], "91988885678"], ["marcos", "Marcos Vinícius", ["bat"]],
  ["matheus", "Matheus Alves", ["bai"]], ["ana", "Ana Clara Souza", ["voz", "tec"]], ["pedro", "Pedro Henrique", ["gui", "bai"]],
  ["julia", "Júlia Martins", ["tec"]], ["lucas", "Lucas Moreira", ["vio", "voz"]], ["rafa", "Rafael Costa", ["som"]],
  ["bia", "Beatriz Rocha", ["mid", "som"]], ["gabriel", "Gabriel Nunes", ["bat", "gui"]], ["sofia", "Sofia Ribeiro", ["voz"]],
  ["davi", "Davi Santana", ["vio"]], ["livia", "Lívia Campos", ["tec", "voz"]],
];

const KIT = ["Guia", "Click", "Voz principal", "Backing", "Violão", "Guitarra", "Baixo", "Teclado", "Bateria"];
const COLOR: Record<string, string> = { Guia: "#9AA4B6", Click: "#9AA4B6", "Voz principal": "#FFB199", Backing: "#FFD3C4", Violão: "#8BE36E", Guitarra: "#FFB547", Baixo: "#B69CFF", Teclado: "#4FD1C5", Bateria: "#FF7A59" };

function song(id: string, name: string, artist: string, key: string, bpm: number, nParts: number, extra: Partial<Song> = {}): Song {
  return {
    id, name, artist, key, bpm, meter: "4/4", lyrics: "", ref: "", chords: null, token: `kit${id}${"x".repeat(20)}`.slice(0, 22), created: 0,
    parts: KIT.slice(0, nParts).map((n, i) => ({ id: `${id}-p${i}`, name: n, color: COLOR[n], file: `demo-${id}-${i}`, fileName: `${String(i + 1).padStart(2, "0")}_${n.replace(/\s/g, "")}.mp3`, durationMs: 40_000, bytes: 0 })),
    ...extra,
  };
}

export function makeSeed(today = new Date()): State {
  const s = emptyState({ id: "staff-duda", name: "Duda Ferreira" });
  s.staff = [{ id: "staff-duda", name: "Duda Ferreira", role: "coordenador" }, { id: "staff-camila", name: "Camila", role: "diretor" }, { id: "staff-iago", name: "Iago", role: "diretor" }];
  s.people = P.map(([id, name, tags, phone]): Person => ({ id, name, phone: phone ?? "", tags, limit: 0, active: true }));
  s.songs = [
    song("firmes", "Firmes na Base", "Base Jovem", "G", 76, 9, {
      lyrics: "[Verso 1]\nNa rocha firme vou ficar\nTua palavra é meu lugar\n\n[Refrão]\nFirmes na Base, firmes na fé\nQuem nos sustenta é quem Ele é",
      ref: "https://www.youtube.com/watch?v=exemplo",
    }),
    song("grande", "Grande é o Senhor", "Adhemar de Campos", "D", 72, 7),
    song("teuamor", "Teu amor não falha", "Nívea Soares", "A", 68, 6),
    song("bondade", "Bondade de Deus", "Isaias Saad", "C", 70, 8),
    song("exaltado", "Ele é exaltado", "Tradicional", "E", 84, 0),
    song("secreto", "Lugar secreto", "Gabriela Rocha", "F", 66, 4),
  ];

  // Mês atual: escala enviada, com confirmações. Próximo mês: coletando a disponibilidade.
  const cur = ymOf(today), nxt = nextMonth(cur);
  const sentGrid = autoEscala({ people: s.people, roles: s.roles, dates: saturdays(cur), unavailable: {}, seed: 3 });
  const answers: Month["answers"] = {};
  saturdays(cur).forEach((d, di) => {
    answers[d] = {};
    Object.values(sentGrid[d]).forEach((pid, i) => {
      if (!pid) return;
      const late = di === saturdays(cur).length - 1 ? i % 2 === 0 : i === 0;
      answers[d][pid] = late ? { status: "pendente", at: 0 } : { status: "confirmou", at: Date.now() - 86_400_000 };
    });
  });
  // um "não posso" para a coordenação trocar
  const firstFuture = saturdays(cur).find((d) => d >= isoDate(today)) ?? saturdays(cur)[0];
  const vio = sentGrid[firstFuture]?.vio;
  if (vio) answers[firstFuture][vio] = { status: "nao_pode", reason: "Viagem com a família", at: Date.now() - 3_600_000 };

  const out: Record<number, string[]> = { 0: ["pedro", "sofia", "rafa"], 1: ["matheus"], 2: ["lucas", "julia", "mari"], 3: ["marcos"], 4: ["ana", "davi"] };
  const unavail: Month["unavail"] = {};
  const sats = saturdays(nxt);
  for (const pid of ["duda", "mari", "marcos", "matheus", "ana", "pedro", "julia", "lucas", "rafa", "sofia", "davi"]) {
    const dates = Object.entries(out).filter(([i, ids]) => sats[Number(i)] && ids.includes(pid)).map(([i]) => sats[Number(i)]);
    unavail[pid] = { dates, reason: pid === "mari" ? "Aniversário da minha vó" : "", at: Date.now() - 7_200_000 };
  }
  s.months = {
    [cur]: { token: "esc" + cur.replace("-", "") + "aaaaaaaaaaaaa", status: "enviada", unavail: {}, grid: sentGrid, answers, sentAt: Date.now() - 5 * 86_400_000 },
    [nxt]: { token: "esc" + nxt.replace("-", "") + "bbbbbbbbbbbbb", status: "coletando", unavail, grid: {}, answers: {}, sentAt: 0 },
  };

  const friday = (d: Date) => addDays(d, (5 - d.getDay() + 7) % 7);
  const f = friday(today);
  const r = (id: string, date: Date, songs: string[], going: string[], opened: number): Rehearsal => ({
    id, date: isoDate(date), time: "19h30", place: "Salão da Base · Comunidade 21", title: "", token: `ens${id}${"y".repeat(20)}`.slice(0, 22),
    songs, opts: { kits: true, cifras: true, presenca: true, soEscala: false }, going, opened: s.people.slice(0, opened).map((p) => p.id), created: 0,
  });
  s.rehearsals = [
    r("e1", f, ["firmes", "grande", "teuamor", "bondade"], ["ana", "lucas", "matheus", "julia", "marcos", "duda"], 9),
    r("e2", addDays(f, -9), ["firmes", "grande", "teuamor", "bondade", "secreto"], [], 12),
    r("e3", addDays(f, -14), ["grande", "teuamor", "bondade", "secreto"], [], 13),
  ];
  s.notices = [{ at: Date.now() - 1_800_000, text: "Mariana marcou 1 sábado" }];
  void token;
  return { ...s, meId: "staff-duda" } as State;
}
