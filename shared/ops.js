/**
 * Banda Base: todas as ações que mudam os dados.
 * O mesmo arquivo roda no navegador (modo demo) e no servidor (server/index.js).
 * Cada ação recebe o estado, o id de quem pede e os argumentos, e devolve o estado novo.
 * `need` diz quem pode: member, songs (músicas), schedules (escalas), audio, admin.
 */

export class OpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const fail = (status, msg) => {
  throw new OpError(status, msg);
};

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const clip = (v, n) => String(v ?? "").slice(0, n);
const me = (s, id) => s.people.find((p) => p.id === id);
const mapPeople = (s, id, fn) => ({ ...s, people: s.people.map((p) => (p.id === id ? fn(p) : p)) });
const mapSchedule = (s, id, fn) => ({ ...s, schedules: s.schedules.map((x) => (x.id === id ? fn(x) : x)) });
const mapSong = (s, id, fn) => ({ ...s, songs: s.songs.map((x) => (x.id === id ? fn(x) : x)) });
const say = (s, channel, personId, text) => ({ ...s, messages: [...s.messages, { id: uid(), channel, personId, text: clip(text, 2000), at: Date.now() }].slice(-3000) });

/** Quem pode o quê. */
export function can(s, personId, need) {
  const p = me(s, personId);
  if (!p) return false;
  const lead = p.bandRole !== "membro";
  if (need === "member") return true;
  if (need === "admin") return lead;
  if (need === "schedules") return lead || p.perms.includes("escalas");
  if (need === "songs") return lead || p.perms.includes("musicas");
  if (need === "audio") return lead || p.perms.includes("musicas") || p.perms.includes("audio");
  return false;
}

const INITIALS = (name) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase() || "?";
const COLORS = ["#8BE36E", "#4FD1C5", "#B69CFF", "#FF7A59", "#F5F0E6", "#C6F432", "#7FB3FF", "#FFB547"];

/** Pessoa nova a partir da conta da Base Jovem. */
export function newPerson(id, fullName, bandRole, i) {
  const d = new Date();
  return {
    id, name: fullName.split(/\s+/)[0] || fullName, fullName, initials: INITIALS(fullName), color: COLORS[i % COLORS.length],
    bandRole, roles: [], perMonth: 2, unavailable: [], perms: [], joined: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
  };
}

/** Banda vazia (primeiro acesso no servidor). */
export function emptyState(leader) {
  return {
    version: 3,
    band: {
      id: "banda-base", name: "Banda Base", inviteCode: newCode(),
      plan: { name: "Hostinger", maxPeople: 60, usedGB: 0, maxGB: 50 },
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
    meId: leader.id, viewAsMember: false, people: [leader], songs: [], schedules: [], rehearsed: {}, messages: [], posts: [],
    readAt: {}, congrats: [], tracks: [], trash: [],
    agenda: { weekday: 6, time: "8h30", endTime: "10h", place: "Templo", title: "Classe de sábado" }, teams: [],
  };
}

export const newCode = () => `BB-${1000 + Math.floor(Math.random() * 9000)}`;

/** Monta o roteiro padrão ("Classe de sábado"). */
export const DEFAULT_SCRIPT = [
  { time: "8h30", title: "Abertura", who: "" },
  { time: "8h35", title: "Oração", who: "" },
  { time: "8h40", title: "Louvor", who: "Banda" },
  { time: "8h55", title: "Lição da semana", who: "Professor" },
  { time: "9h40", title: "Louvor de oração", who: "Banda" },
  { time: "9h50", title: "Avisos e encerramento", who: "" },
];

function newSchedule(s, date, extra = {}) {
  const a = s.agenda;
  return { id: uid(), kind: "culto", title: a.title, date, time: a.time, endTime: a.endTime, place: a.place, outfit: null, songs: [], slots: [], script: DEFAULT_SCRIPT, playlist: "", ...extra };
}

const norm = (t) => String(t).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().slice(0, 5);
const plays = (p, fn) => p.roles.some((r) => norm(r) === norm(fn.name));

export const OPS = {
  /* ---------- todos ---------- */
  setMyStatus: { need: "member", run: (s, m, { scheduleId, status }) => {
    if (!["confirmado", "pendente", "nao"].includes(status)) fail(400, "Status inválido.");
    return mapSchedule(s, scheduleId, (sc) => ({ ...sc, slots: sc.slots.map((sl) => (sl.personId === m ? { ...sl, status } : sl)) }));
  } },
  toggleRehearsed: { need: "member", run: (s, m, { scheduleId, songId }) => {
    const bySong = { ...(s.rehearsed[scheduleId] ?? {}) };
    const list = bySong[songId] ?? [];
    bySong[songId] = list.includes(m) ? list.filter((p) => p !== m) : [...list, m];
    return { ...s, rehearsed: { ...s.rehearsed, [scheduleId]: bySong } };
  } },
  sendMessage: { need: "member", run: (s, m, { channel, text }) => {
    const t = String(text ?? "").trim();
    if (!t) return s;
    if (channel !== "banda" && !s.schedules.some((sc) => sc.id === channel && sc.slots.some((x) => x.personId === m)) && !can(s, m, "schedules")) fail(403, "Só quem está na escala escreve aqui.");
    return say(s, channel, m, t);
  } },
  markRead: { need: "member", run: (s, m, { channel }) => s }, // lido fica no aparelho (readAt local)
  congratulate: { need: "member", run: (s, m, { personId }) => {
    const tag = `${personId}:${new Date().getFullYear()}`;
    if (s.congrats.includes(tag)) return s;
    const p = me(s, personId);
    return say({ ...s, congrats: [...s.congrats, tag] }, "banda", m, `Parabéns, ${p?.name ?? ""}! Feliz aniversário!`);
  } },
  requestSwap: { need: "member", run: (s, m, { scheduleId }) => {
    const next = mapSchedule(s, scheduleId, (sc) => ({ ...sc, slots: sc.slots.map((sl) => (sl.personId === m ? { ...sl, status: "pendente" } : sl)) }));
    return say(next, scheduleId, m, "Não vou conseguir nessa data. Pedi troca: alguém pode ficar no meu lugar?");
  } },
  toggleUnavailable: { need: "member", run: (s, m, { date }) =>
    mapPeople(s, m, (p) => ({ ...p, unavailable: p.unavailable.includes(date) ? p.unavailable.filter((d) => d !== date) : [...p.unavailable, clip(date, 10)].sort() })) },
  setPerMonth: { need: "member", run: (s, m, { n }) => mapPeople(s, m, (p) => ({ ...p, perMonth: Math.max(0, Math.min(8, Number(n) || 0)) })) },
  addRole: { need: "member", run: (s, m, { name }) => mapPeople(s, m, (p) => (p.roles.includes(name) ? p : { ...p, roles: [...p.roles, clip(name, 40)] })) },
  removeRole: { need: "member", run: (s, m, { name }) => mapPeople(s, m, (p) => ({ ...p, roles: p.roles.filter((r) => r !== name) })) },

  /* ---------- músicas ---------- */
  saveSong: { need: "songs", run: (s, m, { song }) => {
    if (!String(song?.title ?? "").trim()) fail(400, "Dá um nome pra música antes de salvar.");
    const clean = { ...song, title: clip(song.title, 120).trim(), bpm: Math.max(40, Math.min(220, Number(song.bpm) || 80)) };
    if (s.songs.some((x) => x.id === clean.id)) return mapSong(s, clean.id, (old) => ({ ...old, ...clean }));
    return { ...s, songs: [...s.songs, { ...clean, id: clean.id || uid(), created: Date.now() }] };
  } },
  deleteSong: { need: "songs", run: (s, m, { id }) => {
    const song = s.songs.find((x) => x.id === id);
    if (!song) return s;
    return { ...s, songs: s.songs.filter((x) => x.id !== id), trash: [{ id: uid(), kind: "song", title: song.title, at: Date.now(), data: song }, ...s.trash].slice(0, 100) };
  } },
  setPartStart: { need: "audio", run: (s, m, { songId, partId, sec }) =>
    mapSong(s, songId, (x) => ({ ...x, partStarts: { ...(x.partStarts ?? {}), [partId]: Math.max(0, Number(sec) || 0) } })) },

  /** Salva as faixas de uma multitrack (o áudio já foi enviado). */
  saveTracks: { need: "audio", run: (s, m, { songId, tracks, peaks, durationMs, key, bpm, announce }) => {
    const song = s.songs.find((x) => x.id === songId);
    if (!song) fail(404, "Música não encontrada.");
    if (tracks.some((t) => t.source === "ai_split") && !can(s, m, "admin")) fail(403, "Só líderes podem separar faixas.");
    const kept = s.tracks.filter((t) => t.songId !== songId || t.by);
    const list = tracks.map((t, i) => ({ ...t, songId, order: i }));
    let next = {
      ...s, tracks: [...kept, ...list],
      songs: s.songs.map((x) => (x.id === songId ? { ...x, hasMultitrack: list.length > 0, peaks: peaks ?? x.peaks, durationMs: durationMs ?? x.durationMs, key: x.key || key || x.key, bpm: x.bpm || bpm || 0 } : x)),
    };
    const bytes = next.tracks.reduce((n, t) => n + (t.bytes || 0), 0);
    next = { ...next, band: { ...next.band, plan: { ...next.band.plan, usedGB: Math.round((bytes / 1e9) * 10) / 10 } } };
    if (announce) {
      const fone = list.filter((t) => t.headphonesOnly).map((t) => t.name);
      next = say(next, "banda", m, `Multitrack de ${song.title} no Estúdio: ${list.length} faixas${fone.length ? ` (${fone.join(" e ")} só no fone)` : ""}. Bora ensaiar!`);
    }
    return next;
  } },
  updateTrack: { need: "audio", run: (s, m, { id, patch }) => {
    const allowed = ["name", "instrument", "color", "headphonesOnly", "enabled"];
    const p = Object.fromEntries(Object.entries(patch ?? {}).filter(([k]) => allowed.includes(k)));
    return { ...s, tracks: s.tracks.map((t) => (t.id === id ? { ...t, ...p } : t)) };
  } },
  /** "Gravar minha voz": qualquer membro grava; só aparece para a banda depois de aprovada. */
  addRecording: { need: "member", run: (s, m, { track }) => ({ ...s, tracks: [...s.tracks, { ...track, by: m, approved: false, headphonesOnly: false, enabled: true }] }) },
  approveRecording: { need: "audio", run: (s, m, { id, approved }) => {
    const t = s.tracks.find((x) => x.id === id);
    let next = { ...s, tracks: s.tracks.map((x) => (x.id === id ? { ...x, approved: !!approved } : x)) };
    if (t && approved && t.by) next = say(next, "banda", m, `${me(s, t.by)?.name ?? "Alguém"}, aprovei sua gravação, já liberei pra banda ouvir`);
    return next;
  } },
  deleteRecording: { need: "member", run: (s, m, { id }) => {
    const t = s.tracks.find((x) => x.id === id);
    if (!t || (t.by !== m && !can(s, m, "audio"))) fail(403, "Só quem gravou ou o líder apaga.");
    return { ...s, tracks: s.tracks.filter((x) => x.id !== id) };
  } },

  /* ---------- escalas ---------- */
  saveSchedule: { need: "schedules", run: (s, m, { schedule, notify }) => {
    if (!schedule?.date) fail(400, "Escolha a data.");
    const exists = s.schedules.some((x) => x.id === schedule.id);
    const sc = { ...schedule, id: schedule.id || uid(), title: clip(schedule.title || s.agenda.title, 80) };
    let next = exists ? mapSchedule(s, sc.id, () => sc) : { ...s, schedules: [...s.schedules, sc] };
    if (notify) next = say(next, "banda", m, `Escala publicada: ${sc.title}, ${sc.date.split("-").reverse().slice(0, 2).join("/")}. Confirma lá!`);
    return next;
  } },
  deleteSchedule: { need: "schedules", run: (s, m, { id }) => {
    const sc = s.schedules.find((x) => x.id === id);
    if (!sc) return s;
    return { ...s, schedules: s.schedules.filter((x) => x.id !== id), trash: [{ id: uid(), kind: "schedule", title: `${sc.title} ${sc.date}`, at: Date.now(), data: sc }, ...s.trash].slice(0, 100) };
  } },
  assignSlot: { need: "schedules", run: (s, m, { date, fnId, personId }) => {
    const fn = s.band.functions.find((f) => f.id === fnId);
    if (!fn) return s;
    const slot = { id: uid(), fn: fn.id, group: fn.group, role: fn.name, personId, status: "pendente" };
    const sc = s.schedules.find((x) => x.date === date && x.kind === "culto");
    if (sc) return mapSchedule(s, sc.id, (x) => ({ ...x, slots: [...x.slots.filter((o) => o.fn !== fnId), slot] }));
    return { ...s, schedules: [...s.schedules, newSchedule(s, date, { slots: [slot] })] };
  } },
  clearSlot: { need: "schedules", run: (s, m, { scheduleId, slotId }) => mapSchedule(s, scheduleId, (x) => ({ ...x, slots: x.slots.filter((o) => o.id !== slotId) })) },
  /** Preencher o mês: completa as vagas vazias dos sábados, respeitando funções, dias que não pode e vezes por mês. */
  fillMonth: { need: "schedules", run: (s, m, { year, month }) => {
    let next = s;
    const sats = [];
    for (let d = 1; d <= new Date(year, month + 1, 0).getDate(); d++) if (new Date(year, month, d).getDay() === s.agenda.weekday) sats.push(`${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
    const count = new Map();
    const today = new Date().toISOString().slice(0, 10);
    for (const date of sats) {
      if (date < today) continue;
      for (const fn of next.band.functions) {
        const sc = next.schedules.find((x) => x.date === date && x.kind === "culto");
        if (sc?.slots.some((o) => o.fn === fn.id)) continue;
        const busy = new Set(sc?.slots.map((o) => o.personId) ?? []);
        const cand = next.people
          .filter((p) => plays(p, fn) && !p.unavailable.includes(date) && !busy.has(p.id) && (!p.perMonth || (count.get(p.id) ?? 0) < p.perMonth))
          .sort((a, b) => (count.get(a.id) ?? 0) - (count.get(b.id) ?? 0));
        if (!cand.length) continue;
        count.set(cand[0].id, (count.get(cand[0].id) ?? 0) + 1);
        next = OPS.assignSlot.run(next, m, { date, fnId: fn.id, personId: cand[0].id });
      }
    }
    return next;
  } },

  /* ---------- administrar ---------- */
  setMural: { need: "admin", run: (s, m, { text }) => {
    const t = String(text ?? "").trim();
    if (!t) return s;
    return { ...s, posts: [{ id: uid(), text: clip(t, 280), personId: m, at: Date.now() }] };
  } },
  setFunctions: { need: "admin", run: (s, m, { functions }) => ({ ...s, band: { ...s.band, functions: functions.map((f) => ({ id: f.id || uid(), name: clip(f.name, 40), group: f.group })) } }) },
  setPerson: { need: "admin", run: (s, m, { id, bandRole, perms }) => {
    if (id === m && bandRole && bandRole !== "lider" && !s.people.some((p) => p.id !== m && p.bandRole === "lider")) fail(400, "A banda precisa de pelo menos um líder.");
    return mapPeople(s, id, (p) => ({ ...p, ...(bandRole ? { bandRole } : {}), ...(perms ? { perms } : {}) }));
  } },
  removePerson: { need: "admin", run: (s, m, { id }) => {
    if (id === m) fail(400, "Você não pode se tirar da banda.");
    return { ...s, people: s.people.filter((p) => p.id !== id) };
  } },
  newInvite: { need: "admin", run: (s) => ({ ...s, band: { ...s.band, inviteCode: newCode() } }) },
  setBand: { need: "admin", run: (s, m, { name, logoText }) => ({ ...s, band: { ...s.band, name: clip(name, 40) || s.band.name, logoText: clip(logoText, 20) } }) },
  setAgenda: { need: "admin", run: (s, m, { agenda }) => ({ ...s, agenda: { ...s.agenda, ...agenda } }) },
  setTeams: { need: "admin", run: (s, m, { teams }) => ({ ...s, teams }) },
  restore: { need: "admin", run: (s, m, { id }) => {
    const t = s.trash.find((x) => x.id === id);
    if (!t) return s;
    const rest = s.trash.filter((x) => x.id !== id);
    if (t.kind === "song") return { ...s, trash: rest, songs: [...s.songs, t.data] };
    return { ...s, trash: rest, schedules: [...s.schedules, t.data] };
  } },
  emptyTrash: { need: "admin", run: (s) => ({ ...s, trash: [] }) },
};

/** Roda uma ação conferindo a permissão. */
export function runOp(s, personId, op, args) {
  const def = OPS[op];
  if (!def) fail(404, "Ação desconhecida.");
  if (!can(s, personId, def.need)) fail(403, "Você não tem permissão para isso.");
  return def.run(s, personId, args ?? {});
}
