/**
 * Escala automática do mês (função pura, usada no app e no servidor).
 *
 * Para cada sábado, preenche primeiro as funções com menos candidatos.
 * Candidato: tem a tag da função, não marcou o sábado como "não posso",
 * ainda não está em outra função no mesmo sábado e não passou do limite do mês.
 * Entre os candidatos, vai quem serviu menos no mês; no empate, quem tem a tag como
 * principal (a primeira); por fim, sorteio (para "Gerar de novo" variar).
 * Quem não respondeu a disponibilidade conta como disponível.
 */

/** Gerador pseudoaleatório pequeno (mulberry32), para o sorteio ser repetível pela semente. */
export function rng(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * @param {object} o
 * @param {{id:string, tags:string[], limit?:number, active?:boolean}[]} o.people
 * @param {{id:string, tag:string}[]} o.roles
 * @param {string[]} o.dates  sábados "AAAA-MM-DD"
 * @param {Record<string, string[]>} o.unavailable  pessoa -> datas em que não pode
 * @param {Record<string, Record<string, string>>} [o.keep]  data -> função -> pessoa (vagas já fixadas)
 * @param {number} [o.seed]
 * @returns {Record<string, Record<string, string|null>>} data -> função -> pessoa (ou null)
 */
export function autoEscala({ people, roles, dates, unavailable = {}, keep = {}, seed = 1 }) {
  const rand = rng(seed);
  const active = people.filter((p) => p.active !== false);
  const count = Object.fromEntries(active.map((p) => [p.id, 0]));
  // conta as vagas já fixadas antes de começar
  for (const d of dates) for (const pid of Object.values(keep[d] ?? {})) if (pid && pid in count) count[pid]++;
  const tie = Object.fromEntries(active.map((p) => [p.id, rand()]));
  const out = {};
  for (const date of dates) {
    const day = {};
    const used = new Set(Object.values(keep[date] ?? {}).filter(Boolean));
    const free = (p) => !(unavailable[p.id] ?? []).includes(date);
    const pool = (tag) => active.filter((p) => p.tags.includes(tag) && free(p));
    const order = roles
      .map((r, i) => ({ r, i, n: pool(r.tag).length }))
      .sort((a, b) => a.n - b.n || a.i - b.i);
    for (const { r } of order) {
      const fixed = keep[date]?.[r.id];
      if (fixed) { day[r.id] = fixed; continue; }
      const cand = pool(r.tag)
        .filter((p) => !used.has(p.id) && !(p.limit && count[p.id] >= p.limit))
        .sort((a, b) => count[a.id] - count[b.id] || (a.tags[0] === r.tag ? 0 : 1) - (b.tags[0] === r.tag ? 0 : 1) || tie[a.id] - tie[b.id]);
      const pick = cand[0];
      day[r.id] = pick ? pick.id : null;
      if (pick) { used.add(pick.id); count[pick.id]++; }
    }
    out[date] = Object.fromEntries(roles.map((r) => [r.id, day[r.id] ?? null]));
  }
  return out;
}

/** Candidatos de uma vaga, com quantas vezes cada um já está no mês. */
export function candidates({ people, role, date, unavailable = {}, grid = {} }) {
  const times = {};
  for (const day of Object.values(grid)) for (const pid of Object.values(day)) if (pid) times[pid] = (times[pid] ?? 0) + 1;
  const busy = new Set(Object.entries(grid[date] ?? {}).filter(([rid]) => rid !== role.id).map(([, pid]) => pid));
  return people
    .filter((p) => p.active !== false && p.tags.includes(role.tag) && !(unavailable[p.id] ?? []).includes(date) && !busy.has(p.id))
    .map((p) => ({ person: p, times: times[p.id] ?? 0, main: p.tags[0] === role.tag }))
    .sort((a, b) => a.times - b.times || Number(b.main) - Number(a.main) || a.person.name.localeCompare(b.person.name));
}

/** Sábados de um mês ("AAAA-MM"). */
export function saturdays(ym) {
  const [y, m] = ym.split("-").map(Number);
  const out = [];
  for (let d = 1; d <= 31; d++) {
    const dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCMonth() !== m - 1) break;
    if (dt.getUTCDay() === 6) out.push(`${ym}-${String(d).padStart(2, "0")}`);
  }
  return out;
}

/** Compara nomes sem acento e sem maiúscula: "Ma" acha Mariana, Marcos e "Ana Maria". */
export const fold = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export function matchName(name, q) {
  const f = fold(q).trim();
  if (!f) return null;
  const words = fold(name).split(/\s+/);
  let pos = 0;
  for (const w of words) {
    if (w.startsWith(f)) return { start: pos, end: pos + f.length };
    pos += w.length + 1;
  }
  return fold(name).startsWith(f) ? { start: 0, end: f.length } : null;
}
