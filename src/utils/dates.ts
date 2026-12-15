/** Datas em "AAAA-MM-DD", sempre no fuso do aparelho. */

export const pad = (n: number) => String(n).padStart(2, "0");

export function isoDate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseIso(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(d: Date, n: number): Date {
  const r = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  r.setDate(r.getDate() + n);
  return r;
}

/** Próximo dia da semana (0 = domingo, 6 = sábado). Se hoje já for esse dia, devolve hoje. */
export function nextWeekday(from: Date, weekday: number): Date {
  const base = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const diff = (weekday - base.getDay() + 7) % 7;
  return addDays(base, diff);
}

export function daysUntil(iso: string, today = new Date()): number {
  const a = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  return Math.round((parseIso(iso).getTime() - a) / 86_400_000);
}

export const DOW_SHORT = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"];
export const DOW_TITLE = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
export const DOW_LONG = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
export const MONTH_SHORT = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export const MONTH_LONG = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/** "Sáb, 20 dez" */
export function shortDay(iso: string): string {
  const d = parseIso(iso);
  return `${DOW_TITLE[d.getDay()]}, ${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`;
}

/** "em 5 dias", "amanhã", "hoje" */
export function relDays(iso: string, today = new Date()): string {
  const n = daysUntil(iso, today);
  if (n === 0) return "hoje";
  if (n === 1) return "amanhã";
  if (n < 0) return n === -1 ? "ontem" : `há ${-n} dias`;
  return `em ${n} dias`;
}

/** "TERÇA, 15 DE DEZEMBRO" */
export function longToday(d = new Date()): string {
  return `${DOW_LONG[d.getDay()]}, ${d.getDate()} de ${MONTH_LONG[d.getMonth()]}`.toUpperCase();
}

export function greeting(d = new Date()): string {
  const h = d.getHours();
  if (h < 5) return "Boa noite";
  if (h < 12) return "Bom dia";
  if (h < 18) return "Boa tarde";
  return "Boa noite";
}

/** "ontem", "14:05", "3 dias" */
export function relTime(ts: number, now = Date.now()): string {
  const d = new Date(ts);
  const today = new Date(now);
  const days = daysUntil(isoDate(today), d);
  if (days === 0) return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  if (days === 1) return "ontem";
  return `há ${days} dias`;
}
