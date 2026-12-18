/**
 * BANDA BASE v2: só a coordenação entra no sistema; a banda responde por links públicos.
 * Regras compartilhadas pelo app (modo demonstração) e pelo servidor.
 *
 *   OPS[op](state, staffId, args) -> state       ações da coordenação
 *   LINK[acao](state, token, args) -> { state?, result }   o que os links públicos podem fazer
 */
import { autoEscala, saturdays } from "./escala.js";

export class OpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const fail = (status, msg) => { throw new OpError(status, msg); };

const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
/** Token aleatório e longo (22 caracteres) para links e arquivos. */
export function token(n = 22) {
  const b = new Uint8Array(n);
  globalThis.crypto.getRandomValues(b);
  return Array.from(b, (x) => ALPHA[x % ALPHA.length]).join("");
}
export const uid = () => token(12);
const clip = (s, n) => String(s ?? "").trim().slice(0, n);
const digits = (s) => String(s ?? "").replace(/\D/g, "");

export const PART_KINDS = [
  ["Guia", "Contagem e partes faladas", "#9AA4B6"], ["Click", "", "#9AA4B6"], ["Voz principal", "Melodia", "#FFB199"],
  ["Backing", "Vozes de apoio", "#FFD3C4"], ["Violão", "", "#8BE36E"], ["Guitarra", "", "#FFB547"], ["Baixo", "", "#B69CFF"],
  ["Teclado", "Pad e piano", "#4FD1C5"], ["Bateria", "", "#FF7A59"], ["Outro", "", "#C7CEDB"],
];

export function defaultSettings() {
  return { ask4: false, notify: true, showMates: true, deadlineDay: 20, time: "9h", place: "Classe de sábado · Comunidade 21" };
}
export function defaultTags() {
  return [
    ["voz", "Voz", "#FFB199"], ["vio", "Violão", "#8BE36E"], ["gui", "Guitarra", "#FFB547"], ["bai", "Baixo", "#B69CFF"],
    ["tec", "Teclado", "#4FD1C5"], ["bat", "Bateria", "#FF7A59"], ["som", "Som", "#7FB3FF"], ["mid", "Mídia", "#C7CEDB"],
  ].map(([id, name, color]) => ({ id, name, color }));
}
export function defaultRoles() {
  return [["v1", "Voz 1", "voz"], ["v2", "Voz 2", "voz"], ["vio", "Violão", "vio"], ["gui", "Guitarra", "gui"], ["bai", "Baixo", "bai"], ["tec", "Teclado", "tec"], ["bat", "Bateria", "bat"], ["som", "Som", "som"]]
    .map(([id, label, tag]) => ({ id, label, tag }));
}

/** Banda nova: quem entra primeiro vira diretor(a). */
export function emptyState(first) {
  return {
    schema: 2, staff: first ? [{ id: first.id, name: first.name, role: "diretor" }] : [], requests: [],
    settings: defaultSettings(), tags: defaultTags(), roles: defaultRoles(),
    people: [], months: {}, songs: [], rehearsals: [], notices: [],
  };
}

/* ---------------------------------------------------------------- ajudas */

export const isStaff = (s, id) => s.staff.some((x) => x.id === id);
export const nextMonth = (ym, n = 1) => { const [y, m] = ym.split("-").map(Number); const d = new Date(Date.UTC(y, m - 1 + n, 1)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`; };
export const ymOf = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
/** Prazo da disponibilidade: dia X do mês anterior à escala ("AAAA-MM-DD", inclusivo). */
export const deadlineOf = (s, ym) => `${nextMonth(ym, -1)}-${String(s.settings.deadlineDay).padStart(2, "0")}`;
const todayIso = (now) => { const d = new Date(now); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

export function month(s, ym) {
  return s.months[ym] ?? { token: "", status: "coletando", unavail: {}, grid: {}, answers: {}, sentAt: 0 };
}
const withMonth = (s, ym, fn) => {
  const m = s.months[ym] ?? { token: token(), status: "coletando", unavail: {}, grid: {}, answers: {}, sentAt: 0 };
  return { ...s, months: { ...s.months, [ym]: fn({ ...m, token: m.token || token() }) } };
};
const unavailMap = (m) => Object.fromEntries(Object.entries(m.unavail).map(([pid, u]) => [pid, u.dates]));
const notice = (s, text, now) => (s.settings.notify ? { ...s, notices: [{ at: now, text }, ...s.notices].slice(0, 60) } : s);

/* ---------------------------------------------------------------- ações da coordenação */

export const OPS = {
  // pessoas e tags
  savePerson: (s, me, { person }) => {
    const name = clip(person?.name, 60);
    if (!name) fail(400, "Escreva o nome completo.");
    const p = { id: person.id || uid(), name, phone: digits(person.phone).slice(-11), tags: (person.tags ?? []).filter((t) => s.tags.some((x) => x.id === t)), limit: Math.max(0, Math.min(5, Number(person.limit) || 0)), active: person.active !== false };
    const exists = s.people.some((x) => x.id === p.id);
    return { ...s, people: exists ? s.people.map((x) => (x.id === p.id ? p : x)) : [...s.people, p] };
  },
  removePerson: (s, me, { id }) => ({ ...s, people: s.people.filter((p) => p.id !== id) }),
  saveTag: (s, me, { tag }) => {
    const name = clip(tag?.name, 24);
    if (!name) fail(400, "Dá um nome pra tag.");
    const t = { id: tag.id || uid(), name, color: /^#[0-9a-f]{6}$/i.test(tag.color) ? tag.color : "#C7CEDB" };
    const exists = s.tags.some((x) => x.id === t.id);
    return { ...s, tags: exists ? s.tags.map((x) => (x.id === t.id ? t : x)) : [...s.tags, t] };
  },
  removeTag: (s, me, { id }) => {
    if (s.roles.some((r) => r.tag === id)) fail(400, "Essa tag está numa função da escala.");
    return { ...s, tags: s.tags.filter((t) => t.id !== id), people: s.people.map((p) => ({ ...p, tags: p.tags.filter((t) => t !== id) })) };
  },
  setSettings: (s, me, { settings }) => ({ ...s, settings: { ...s.settings, ...settings, deadlineDay: Math.max(1, Math.min(28, Number(settings?.deadlineDay ?? s.settings.deadlineDay))) } }),

  // escala do mês
  openMonth: (s, me, { ym }) => withMonth(s, ym, (m) => m),
  generate: (s, me, { ym, seed }) => withMonth(s, ym, (m) => ({
    ...m,
    grid: autoEscala({ people: s.people, roles: s.roles, dates: saturdays(ym), unavailable: unavailMap(m), seed: Number(seed) || 1 }),
  })),
  assign: (s, me, { ym, date, roleId, personId }) => withMonth(s, ym, (m) => {
    const prev = m.grid[date]?.[roleId];
    const day = { ...(m.grid[date] ?? {}) };
    if (personId) for (const [rid, pid] of Object.entries(day)) if (pid === personId && rid !== roleId) day[rid] = null;
    day[roleId] = personId || null;
    const answers = { ...m.answers, [date]: { ...(m.answers[date] ?? {}) } };
    if (prev && prev !== personId) delete answers[date][prev];
    if (personId && m.status === "enviada") answers[date][personId] = { status: "pendente", at: 0 };
    return { ...m, grid: { ...m.grid, [date]: day }, answers };
  }),
  send: (s, me, { ym }) => withMonth(s, ym, (m) => {
    if (!Object.keys(m.grid).length) fail(400, "Gere a escala antes de enviar.");
    const answers = { ...m.answers };
    for (const [date, day] of Object.entries(m.grid)) {
      answers[date] = { ...(answers[date] ?? {}) };
      for (const pid of Object.values(day)) if (pid && !answers[date][pid]) answers[date][pid] = { status: "pendente", at: 0 };
    }
    return { ...m, status: "enviada", sentAt: Date.now(), answers };
  }),
  reopen: (s, me, { ym }) => withMonth(s, ym, (m) => ({ ...m, status: "coletando" })),

  // músicas e kit
  saveSong: (s, me, { song }) => {
    const name = clip(song?.name, 80);
    if (!name) fail(400, "Dá um nome pra música antes de salvar.");
    const old = s.songs.find((x) => x.id === song.id);
    const x = {
      parts: [], chords: null, token: token(), created: Date.now(), ...old,
      id: song.id || uid(), name, artist: clip(song.artist, 60), key: clip(song.key, 4), bpm: Math.max(0, Math.min(300, Number(song.bpm) || 0)),
      meter: clip(song.meter || "4/4", 5), lyrics: clip(song.lyrics ?? old?.lyrics, 8000), ref: clip(song.ref ?? old?.ref, 300),
    };
    return { ...s, songs: old ? s.songs.map((y) => (y.id === x.id ? x : y)) : [...s.songs, x] };
  },
  deleteSong: (s, me, { id }) => ({ ...s, songs: s.songs.filter((x) => x.id !== id), rehearsals: s.rehearsals.map((r) => ({ ...r, songs: r.songs.filter((sid) => sid !== id) })) }),
  addPart: (s, me, { songId, part }) => mapSong(s, songId, (x) => ({
    ...x, parts: [...x.parts, { id: uid(), name: clip(part.name, 30), color: part.color || "#C7CEDB", file: String(part.file), fileName: clip(part.fileName, 80), durationMs: Number(part.durationMs) || 0, bytes: Number(part.bytes) || 0 }],
  })),
  updatePart: (s, me, { songId, partId, patch }) => mapSong(s, songId, (x) => ({ ...x, parts: x.parts.map((p) => (p.id === partId ? { ...p, ...(patch.name ? { name: clip(patch.name, 30) } : {}), ...(patch.color ? { color: patch.color } : {}) } : p)) })),
  movePart: (s, me, { songId, partId, dir }) => mapSong(s, songId, (x) => ({ ...x, parts: move(x.parts, x.parts.findIndex((p) => p.id === partId), dir) })),
  removePart: (s, me, { songId, partId }) => mapSong(s, songId, (x) => ({ ...x, parts: x.parts.filter((p) => p.id !== partId) })),
  setChords: (s, me, { songId, chords }) => mapSong(s, songId, (x) => ({ ...x, chords: chords ? { file: String(chords.file), name: clip(chords.name, 80) } : null })),

  // ensaios
  saveRehearsal: (s, me, { rehearsal: r }) => {
    if (!r?.date) fail(400, "Escolha a data do ensaio.");
    const old = s.rehearsals.find((x) => x.id === r.id);
    const x = {
      token: token(), going: [], opened: [], created: Date.now(), ...old,
      id: r.id || uid(), date: String(r.date), time: clip(r.time, 8), place: clip(r.place, 80), title: clip(r.title, 60),
      songs: (r.songs ?? []).filter((id) => s.songs.some((y) => y.id === id)),
      opts: { kits: true, cifras: true, presenca: true, soEscala: false, ...(r.opts ?? {}) },
    };
    return { ...s, rehearsals: old ? s.rehearsals.map((y) => (y.id === x.id ? x : y)) : [...s.rehearsals, x] };
  },
  deleteRehearsal: (s, me, { id }) => ({ ...s, rehearsals: s.rehearsals.filter((r) => r.id !== id) }),

  // coordenação
  approveStaff: (s, me, { id, role }) => {
    const req = s.requests.find((r) => r.id === id);
    if (!req) return s;
    return { ...s, requests: s.requests.filter((r) => r.id !== id), staff: [...s.staff, { id, name: req.name, role: role === "diretor" ? "diretor" : "coordenador" }] };
  },
  denyStaff: (s, me, { id }) => ({ ...s, requests: s.requests.filter((r) => r.id !== id) }),
  removeStaff: (s, me, { id }) => {
    if (id === me) fail(400, "Você não pode se tirar.");
    return { ...s, staff: s.staff.filter((x) => x.id !== id) };
  },
  clearNotices: (s) => ({ ...s, notices: [] }),
};

const mapSong = (s, id, fn) => {
  if (!s.songs.some((x) => x.id === id)) fail(404, "Música não encontrada.");
  return { ...s, songs: s.songs.map((x) => (x.id === id ? fn(x) : x)) };
};
const move = (arr, i, dir) => {
  const j = i + (dir < 0 ? -1 : 1);
  if (i < 0 || j < 0 || j >= arr.length) return arr;
  const a = [...arr];
  [a[i], a[j]] = [a[j], a[i]];
  return a;
};

export function runOp(s, staffId, op, args = {}) {
  const fn = OPS[op];
  if (!fn) fail(404, "Ação desconhecida.");
  if (!isStaff(s, staffId)) fail(403, "Só a coordenação da banda mexe aqui.");
  return fn(s, staffId, args);
}

/* ---------------------------------------------------------------- links públicos */

/** Acha o que um token abre: o mês da escala, o kit de uma música ou um ensaio. */
export function findLink(s, tk) {
  if (!tk || tk.length < 16) return null;
  for (const [ym, m] of Object.entries(s.months)) if (m.token === tk) return { kind: "month", ym, m };
  const song = s.songs.find((x) => x.token === tk);
  if (song) return { kind: "kit", song };
  const r = s.rehearsals.find((x) => x.token === tk);
  if (r) return { kind: "rehearsal", r };
  return null;
}

const publicSong = (x) => ({
  id: x.id, name: x.name, artist: x.artist, key: x.key, bpm: x.bpm, meter: x.meter, lyrics: x.lyrics, ref: x.ref,
  chords: x.chords, parts: x.parts.map((p) => ({ id: p.id, name: p.name, color: p.color, file: p.file, durationMs: p.durationMs })),
});
const coordName = (s) => (s.staff.find((x) => x.role === "coordenador") ?? s.staff[0])?.name?.split(" ")[0] ?? "a coordenação";

/** Confere a pessoa (e os 4 dígitos, se a coordenação ligou). */
function checkPerson(s, personId, four) {
  const p = s.people.find((x) => x.id === personId && x.active !== false);
  if (!p) fail(404, "Não achei esse nome. Fala com a coordenação.");
  if (s.settings.ask4 && p.phone && p.phone.length >= 4 && digits(four) !== p.phone.slice(-4)) fail(401, "Os 4 dígitos não batem com o celular cadastrado.");
  return p;
}

function scheduleFor(s, ym, m, pid) {
  const out = [];
  for (const date of saturdays(ym)) {
    const day = m.grid[date] ?? {};
    const roleId = Object.keys(day).find((rid) => day[rid] === pid);
    if (!roleId) continue;
    const role = s.roles.find((r) => r.id === roleId);
    const a = m.answers[date]?.[pid];
    const mates = s.settings.showMates
      ? Object.entries(day).filter(([rid, x]) => x && x !== pid).map(([rid, x]) => ({ name: s.people.find((p) => p.id === x)?.name.split(" ")[0] ?? "", role: s.roles.find((r) => r.id === rid)?.label ?? "" }))
      : [];
    out.push({ date, roleId, role: role?.label ?? "", status: a?.status ?? "pendente", reason: a?.reason ?? "", mates });
  }
  return out;
}

export const LINK = {
  /** O que o link mostra antes de saber quem é. Nunca devolve o celular. */
  info: (s, tk, { now = Date.now() } = {}) => {
    const l = findLink(s, tk);
    if (!l) fail(404, "Esse link não existe mais. Peça um novo pra coordenação.");
    const people = s.people.filter((p) => p.active !== false).map((p) => ({ id: p.id, name: p.name, ask4: !!(s.settings.ask4 && p.phone && p.phone.length >= 4) }));
    const base = { kind: l.kind, coord: coordName(s), settings: { time: s.settings.time, place: s.settings.place, showMates: s.settings.showMates } };
    if (l.kind === "month") {
      const dl = deadlineOf(s, l.ym);
      return { result: { ...base, ym: l.ym, status: l.m.status, deadline: dl, closed: todayIso(now) > dl, saturdays: saturdays(l.ym), people } };
    }
    if (l.kind === "kit") return { result: { ...base, song: publicSong(l.song), people } };
    const r = l.r;
    const songs = r.songs.map((id) => s.songs.find((x) => x.id === id)).filter(Boolean).map((x) => ({ ...publicSong(x), parts: r.opts.kits ? publicSong(x).parts : [], chords: r.opts.cifras ? x.chords : null, lyrics: r.opts.cifras ? x.lyrics : "" }));
    return { result: { ...base, rehearsal: { date: r.date, time: r.time, place: r.place, title: r.title, opts: r.opts }, songs, people } };
  },

  /** A pessoa tocou no nome: devolve o que é dela nesse link. */
  enter: (s, tk, { personId, four, now = Date.now() }) => {
    const l = findLink(s, tk);
    if (!l) fail(404, "Esse link não existe mais.");
    const p = checkPerson(s, personId, four);
    const me = { id: p.id, name: p.name.split(" ")[0] };
    if (l.kind === "month") {
      const u = l.m.unavail[p.id];
      return { result: { me, unavail: u?.dates ?? [], reason: u?.reason ?? "", answered: !!u, schedule: l.m.status === "enviada" ? scheduleFor(s, l.ym, l.m, p.id) : [] } };
    }
    if (l.kind === "rehearsal") {
      const r = l.r;
      const inScale = isInScaleNear(s, r.date, p.id);
      let next = s;
      if (!r.opened.includes(p.id)) next = { ...s, rehearsals: s.rehearsals.map((x) => (x.id === r.id ? { ...x, opened: [...x.opened, p.id] } : x)) };
      return { state: next === s ? undefined : next, result: { me, going: r.going.includes(p.id), canConfirm: r.opts.presenca && (!r.opts.soEscala || inScale), inScale } };
    }
    return { result: { me } };
  },

  /** "Quais sábados você não pode?" (até o prazo, e só enquanto a escala não foi enviada). */
  unavailable: (s, tk, { personId, four, dates, reason, now = Date.now() }) => {
    const l = findLink(s, tk);
    if (!l || l.kind !== "month") fail(404, "Esse link não existe mais.");
    const p = checkPerson(s, personId, four);
    if (l.m.status === "enviada") fail(409, "A escala já foi enviada. Agora é só confirmar.");
    if (todayIso(now) > deadlineOf(s, l.ym)) fail(409, "O prazo pra responder acabou. Fala direto com a coordenação.");
    const valid = (dates ?? []).filter((d) => saturdays(l.ym).includes(d));
    const next = withMonth(s, l.ym, (m) => ({ ...m, unavail: { ...m.unavail, [p.id]: { dates: valid, reason: clip(reason, 140), at: now } } }));
    return { state: notice(next, `${p.name.split(" ")[0]} ${valid.length ? `marcou ${valid.length} sábado${valid.length > 1 ? "s" : ""}` : "pode em todos os sábados"}`, now), result: { ok: true } };
  },

  /** "OK, vou" ou "Não posso" num sábado da escala (date omitido = confirmar todos). */
  answer: (s, tk, { personId, four, date, ok, reason, now = Date.now() }) => {
    const l = findLink(s, tk);
    if (!l || l.kind !== "month") fail(404, "Esse link não existe mais.");
    const p = checkPerson(s, personId, four);
    if (l.m.status !== "enviada") fail(409, "A escala ainda não foi enviada.");
    const mine = scheduleFor(s, l.ym, l.m, p.id).map((x) => x.date);
    const targets = date ? mine.filter((d) => d === date) : mine;
    if (!targets.length) fail(404, "Você não está nesse sábado.");
    const next = withMonth(s, l.ym, (m) => {
      const answers = { ...m.answers };
      for (const d of targets) answers[d] = { ...(answers[d] ?? {}), [p.id]: { status: ok ? "confirmou" : "nao_pode", reason: ok ? "" : clip(reason, 140), at: now } };
      return { ...m, answers };
    });
    const txt = ok ? `${p.name.split(" ")[0]} confirmou ${targets.length > 1 ? `${targets.length} sábados` : `o sábado ${Number(targets[0].slice(8))}`}` : `${p.name.split(" ")[0]} não pode no sábado ${Number(targets[0].slice(8))}`;
    return { state: notice(next, txt, now), result: { ok: true } };
  },

  /** "Vou" no ensaio. */
  going: (s, tk, { personId, four, going, now = Date.now() }) => {
    const l = findLink(s, tk);
    if (!l || l.kind !== "rehearsal") fail(404, "Esse link não existe mais.");
    const p = checkPerson(s, personId, four);
    if (!l.r.opts.presenca) fail(409, "Esse ensaio não pede confirmação.");
    if (l.r.opts.soEscala && !isInScaleNear(s, l.r.date, p.id)) fail(403, "A confirmação é só pra quem está na escala.");
    const set = new Set(l.r.going);
    going ? set.add(p.id) : set.delete(p.id);
    const next = { ...s, rehearsals: s.rehearsals.map((x) => (x.id === l.r.id ? { ...x, going: [...set] } : x)) };
    return { state: going ? notice(next, `${p.name.split(" ")[0]} vai no ensaio`, now) : next, result: { ok: true } };
  },
};

/** A pessoa está na escala do sábado seguinte ao ensaio (ou do próprio dia)? */
export function isInScaleNear(s, date, pid) {
  const d = new Date(`${date}T12:00:00Z`);
  const add = (6 - d.getUTCDay() + 7) % 7;
  d.setUTCDate(d.getUTCDate() + add);
  const sat = d.toISOString().slice(0, 10);
  const m = s.months[sat.slice(0, 7)];
  return !!m && Object.values(m.grid[sat] ?? {}).includes(pid);
}

/** Os arquivos que um link pode tocar (partes dos kits e cifras). */
export function linkFiles(s, tk) {
  const l = findLink(s, tk);
  if (!l) return new Set();
  const songs = l.kind === "kit" ? [l.song] : l.kind === "rehearsal" ? l.r.songs.map((id) => s.songs.find((x) => x.id === id)).filter(Boolean) : [];
  const out = new Set();
  for (const x of songs) {
    if (l.kind !== "rehearsal" || l.r.opts.kits) x.parts.forEach((p) => out.add(p.file));
    if (x.chords && (l.kind !== "rehearsal" || l.r.opts.cifras)) out.add(x.chords.file);
  }
  return out;
}
