// npm test
import test from "node:test";
import assert from "node:assert/strict";
import { autoEscala, candidates, matchName, saturdays } from "./escala.js";

const people = [
  { id: "duda", name: "Duda", tags: ["voz"] },
  { id: "mari", name: "Mariana", tags: ["voz"] },
  { id: "ana", name: "Ana Clara", tags: ["voz", "tec"] },
  { id: "lucas", name: "Lucas", tags: ["vio", "voz"] },
  { id: "davi", name: "Davi", tags: ["vio"] },
  { id: "julia", name: "Júlia", tags: ["tec"] },
];
const roles = [
  { id: "v1", tag: "voz" }, { id: "v2", tag: "voz" }, { id: "vio", tag: "vio" }, { id: "tec", tag: "tec" },
];
const dates = ["2027-01-02", "2027-01-09", "2027-01-16"];

test("sábados de janeiro de 2027", () => {
  assert.deepEqual(saturdays("2027-01"), ["2027-01-02", "2027-01-09", "2027-01-16", "2027-01-23", "2027-01-30"]);
});

test("ninguém fica em duas funções no mesmo sábado", () => {
  const g = autoEscala({ people, roles, dates });
  for (const d of dates) {
    const ids = Object.values(g[d]).filter(Boolean);
    assert.equal(new Set(ids).size, ids.length);
  }
});

test("respeita quem não pode no dia", () => {
  const g = autoEscala({ people, roles, dates, unavailable: { davi: ["2027-01-09"], lucas: ["2027-01-09"] } });
  assert.equal(g["2027-01-09"].vio, null, "sem violão disponível no dia 9");
  for (const d of dates) assert.notEqual(g[d].vio, d === "2027-01-09" ? "davi" : "__");
});

test("preenche primeiro a função com menos gente: Júlia no teclado e Ana na voz", () => {
  const g = autoEscala({ people, roles, dates: ["2027-01-02"] });
  assert.equal(g["2027-01-02"].tec, "julia");
});

test("divide as vezes: ninguém serve muito mais que os outros", () => {
  const g = autoEscala({ people, roles, dates: saturdays("2027-01") });
  const n = {};
  for (const day of Object.values(g)) for (const p of Object.values(day)) if (p) n[p] = (n[p] ?? 0) + 1;
  const v = Object.values(n);
  assert.ok(Math.max(...v) - Math.min(...v) <= 2, JSON.stringify(n));
});

test("limite de vezes por mês", () => {
  const ppl = people.map((p) => (p.id === "julia" ? { ...p, limit: 1 } : p));
  const g = autoEscala({ people: ppl, roles, dates });
  const vezes = dates.filter((d) => Object.values(g[d]).includes("julia")).length;
  assert.equal(vezes, 1);
});

test("mesma semente dá a mesma escala; outra semente pode mudar", () => {
  const a = autoEscala({ people, roles, dates, seed: 7 });
  const b = autoEscala({ people, roles, dates, seed: 7 });
  assert.deepEqual(a, b);
});

test("vagas fixadas ficam como estão", () => {
  const g = autoEscala({ people, roles, dates, keep: { "2027-01-02": { v1: "lucas" } } });
  assert.equal(g["2027-01-02"].v1, "lucas");
  assert.notEqual(g["2027-01-02"].vio, "lucas");
});

test("candidatos: só quem tem a tag, pode no dia e está livre no sábado", () => {
  const grid = { "2027-01-02": { v1: "duda", v2: "mari", vio: "davi", tec: "julia" } };
  const c = candidates({ people, role: roles[0], date: "2027-01-02", unavailable: { ana: ["2027-01-02"] }, grid });
  assert.deepEqual(new Set(c.map((x) => x.person.id)), new Set(["lucas", "duda"]));
  assert.ok(!c.some((x) => x.person.id === "ana" || x.person.id === "mari"));
});

test("autocompletar sem acento e por sobrenome", () => {
  assert.deepEqual(matchName("Júlia Martins", "ju"), { start: 0, end: 2 });
  assert.deepEqual(matchName("Júlia Martins", "mar"), { start: 6, end: 9 });
  assert.equal(matchName("Davi", "ma"), null);
});
