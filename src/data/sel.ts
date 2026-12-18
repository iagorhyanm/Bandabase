/** Pequenas leituras do estado usadas por várias telas. */
import type { Person, State, Tag } from "./types";
import { month, nextMonth, ymOf } from "../../shared/v2.js";
import { saturdays } from "../../shared/escala.js";
import { MONTH_LONG } from "../utils/dates";

export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
export const first = (name: string) => name.split(" ")[0];
export const tagOf = (s: State, id: string): Tag | undefined => s.tags.find((t) => t.id === id);
export const colorOf = (s: State, p: { tags: string[] }) => tagOf(s, p.tags[0])?.color ?? "#C7CEDB";
export const personOf = (s: State, id?: string | null): Person | undefined => (id ? s.people.find((p) => p.id === id) : undefined);
export const meStaff = (s: State) => s.staff.find((x) => x.id === s.meId);
export const ROLE_LABEL = { diretor: "Direção da banda", coordenador: "Coordenação da banda" } as const;
export const monthName = (ym: string) => MONTH_LONG[Number(ym.slice(5)) - 1];
export const ymNow = () => ymOf(new Date());
export { month, nextMonth, saturdays };

/** O mês que a coordenação está montando (o próximo) e o que está rodando (o atual). */
export const curYm = () => ymNow();
export const nextYm = () => nextMonth(ymNow());

export const linkUrl = (kind: "e" | "k" | "r", tk: string) => `${location.origin}/${kind}/${tk}`;
export const whatsapp = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;

/** Respostas da escala de um mês: quantas pessoas responderam a disponibilidade. */
export function availStats(s: State, ym: string) {
  const m = month(s, ym);
  const active = s.people.filter((p) => p.active);
  const answered = active.filter((p) => m.unavail[p.id]).length;
  return { answered, total: active.length };
}
export function confirmStats(s: State, ym: string, date: string) {
  const m = month(s, ym);
  const ids = Object.values(m.grid[date] ?? {}).filter(Boolean) as string[];
  const ok = ids.filter((id) => m.answers[date]?.[id]?.status === "confirmou").length;
  const no = ids.filter((id) => m.answers[date]?.[id]?.status === "nao_pode").length;
  return { ok, no, total: ids.length, ids };
}
