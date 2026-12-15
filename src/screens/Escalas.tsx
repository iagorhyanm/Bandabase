/**
 * B2 · Escalas (celular) e 2 · Escalas (PC e iPad).
 * Abas Próximas, Minhas, Calendário e Quadro do mês (funções × sábados).
 * No quadro, quem monta escala toca num quadrinho vazio para escalar alguém.
 */
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, ChevronRight, Plus, Settings2 } from "lucide-react";
import { Avatar, Faces } from "../components/Avatar";
import { BellButton, MonthGrid, MonthNav, Sheet, Tabs, TopBar } from "../components/ui";
import { db, useDb } from "../data/store";
import {
  canAdmin, canEditSchedules, KIND_COLOR, KIND_LABEL, mySlot, peopleIn, personById, STATUS_COLOR, STATUS_LABEL, unread, upcoming,
} from "../data/selectors";
import type { BandFunction, DbState, Person, Schedule } from "../data/types";
import { DOW_SHORT, isoDate, MONTH_LONG, MONTH_SHORT, parseIso, pad } from "../utils/dates";
import { useLayout } from "../utils/useLayout";

type Tab = "prox" | "minhas" | "cal" | "board";

export function Escalas() {
  const s = useDb();
  const layout = useLayout();
  const [tab, setTab] = useState<Tab>("prox");
  const today = new Date();
  const [ym, setYm] = useState({ y: today.getFullYear(), m: today.getMonth() });
  const [day, setDay] = useState(today.getDate());
  const editor = canEditSchedules(s);
  const wide = layout !== "phone";

  const moveMonth = (delta: number) => {
    const d = new Date(ym.y, ym.m + delta, 1);
    setYm({ y: d.getFullYear(), m: d.getMonth() });
    setDay(1);
  };

  const list = upcoming(s).filter((sc) => tab !== "minhas" || sc.slots.some((x) => x.personId === s.meId));
  const tabs = [
    { id: "prox" as const, label: "Próximas" },
    { id: "minhas" as const, label: "Minhas" },
    ...(layout === "pc" ? [] : [{ id: "cal" as const, label: "Calendário" }]),
    { id: "board" as const, label: "Quadro do mês" },
  ];
  const current = layout === "pc" && tab === "cal" ? "prox" : tab;

  const calendar = (
    <CalendarCard s={s} y={ym.y} m={ym.m} day={day} onDay={setDay} onMove={moveMonth} editor={editor} />
  );

  const body =
    current === "board" ? (
      <Board s={s} y={ym.y} m={ym.m} editor={editor} onMove={moveMonth} />
    ) : current === "cal" ? (
      calendar
    ) : (
      <div style={{ display: "grid", gridTemplateColumns: layout === "pc" ? "repeat(2, minmax(0, 1fr))" : "minmax(0, 1fr)", gap: 12, alignContent: "start" }}>
        {list.map((sc) => (
          <ScheduleCard key={sc.id} s={s} sc={sc} />
        ))}
        {!list.length && (
          <div className="card muted" style={{ textAlign: "center" }}>
            {tab === "minhas" ? "Você não está em nenhuma escala marcada." : "Nenhuma escala marcada."}
          </div>
        )}
        {!wide && canAdmin(s) && (
          <Link to="/admin" className="list-card pr" style={{ padding: 14 }}>
            <span className="key-box">
              <Settings2 size={20} aria-hidden="true" />
            </span>
            <span className="grow" style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontWeight: 700, fontSize: 15 }}>Gerenciar escalas</span>
              <span className="muted small">Agenda fixa, preencher o mês, relatórios</span>
            </span>
            <ChevronRight size={18} color="var(--text-muted)" aria-hidden="true" />
          </Link>
        )}
      </div>
    );

  if (!wide) {
    return (
      <div className="stack">
        <TopBar />
        <div className="row st" style={{ justifyContent: "space-between", marginTop: 4 }}>
          <h1 style={{ fontSize: 30, fontWeight: 900, letterSpacing: -1 }}>Escalas</h1>
          {editor && (
            <Link to="/escalas/nova" className="btn btn-gradient pr" style={{ height: 40, padding: "0 14px", fontSize: 14 }}>
              <Plus size={16} strokeWidth={2.6} aria-hidden="true" />
              Nova
            </Link>
          )}
        </div>
        <div className="st">
          <Tabs items={tabs} value={current} onChange={setTab} label="Ver escalas" />
        </div>
        <div className="st">{body}</div>
      </div>
    );
  }

  return (
    <div className="stack" style={{ gap: 18 }}>
      <header className="page-head st">
        <div className="grow">
          <div className="eyebrow">
            {MONTH_LONG[ym.m].toUpperCase()} {ym.y}
          </div>
          <h1 className="page-title">Escalas</h1>
        </div>
        {canAdmin(s) && (
          <Link to="/admin" className="btn btn-soft pr" style={{ height: 46, borderRadius: 23, fontSize: 14 }}>
            Gerenciar
          </Link>
        )}
        {editor && (
          <Link to="/escalas/nova" className="btn btn-gradient pr">
            <Plus size={18} strokeWidth={2.6} aria-hidden="true" />
            Nova escala
          </Link>
        )}
        <BellButton count={unread(s)} size={46} />
      </header>
      <div className="st">
        <Tabs items={tabs} value={current} onChange={setTab} label="Ver escalas" />
      </div>
      {layout === "pc" && current !== "board" ? (
        <div className="st" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 340px", gap: 18, alignItems: "start" }}>
          {body}
          {calendar}
        </div>
      ) : (
        <div className="st">{body}</div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- cartão de escala */

export function ScheduleCard({ s, sc }: { s: DbState; sc: Schedule }) {
  const d = parseIso(sc.date);
  const slot = mySlot(s, sc);
  const mine = !!slot;
  const people = peopleIn(s, sc);
  return (
    <Link
      to={`/escalas/${sc.id}`}
      className="list-card pr"
      style={{ padding: 10, alignItems: "stretch", boxShadow: mine ? "inset 4px 0 0 var(--accent)" : "none" }}
      aria-label={`${sc.title}, ${d.getDate()} de ${MONTH_LONG[d.getMonth()]}, ${sc.time}${slot ? `. Você: ${slot.role}, ${STATUS_LABEL[slot.status]}` : ""}`}
    >
      <span
        aria-hidden="true"
        style={{
          width: 52, flexShrink: 0, borderRadius: 14, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", lineHeight: 1.05,
          background: mine ? "var(--accent)" : "var(--surface-2)", color: mine ? "var(--accent-ink)" : "var(--text)", marginLeft: mine ? 4 : 0,
        }}
      >
        <span style={{ fontSize: 10, fontWeight: 900 }}>{DOW_SHORT[d.getDay()]}</span>
        <span style={{ fontSize: 22, fontWeight: 900 }}>{d.getDate()}</span>
        <span style={{ fontSize: 10, fontWeight: 900 }}>{MONTH_SHORT[d.getMonth()].toUpperCase()}</span>
      </span>
      <span className="grow" style={{ display: "flex", flexDirection: "column", gap: 4, padding: "2px 0" }}>
        <span className="row" style={{ gap: 6 }}>
          <span style={{ fontSize: 10, fontWeight: 900, letterSpacing: 0.5, padding: "2px 6px", borderRadius: 6, background: KIND_COLOR[sc.kind], color: "var(--accent-ink)" }}>
            {KIND_LABEL[sc.kind]}
          </span>
          <span className="muted small" style={{ fontWeight: 700 }}>
            {sc.time} · {sc.place}
          </span>
        </span>
        <span style={{ fontWeight: 800, fontSize: 16 }}>{sc.title}</span>
        <span className="row" style={{ gap: 8 }}>
          <Faces people={people} size={24} max={5} />
          <span className="muted small">{people.length} pessoas</span>
        </span>
        {slot && (
          <span className="row" style={{ gap: 6, fontSize: 12, fontWeight: 800, color: STATUS_COLOR[slot.status] }}>
            <span style={{ width: 6, height: 6, borderRadius: 3, background: "currentColor" }} aria-hidden="true" />
            Você: {slot.role.toLowerCase()} · {STATUS_LABEL[slot.status]}
          </span>
        )}
      </span>
    </Link>
  );
}

/* ---------------------------------------------------------------- calendário */

function CalendarCard({
  s, y, m, day, onDay, onMove, editor,
}: { s: DbState; y: number; m: number; day: number; onDay: (d: number) => void; onMove: (n: number) => void; editor: boolean }) {
  const todayIso = isoDate(new Date());
  const byDate = useMemo(() => {
    const map = new Map<string, Schedule[]>();
    for (const sc of s.schedules) map.set(sc.date, [...(map.get(sc.date) ?? []), sc]);
    return map;
  }, [s.schedules]);
  const selIso = `${y}-${pad(m + 1)}-${pad(day)}`;
  const sel = byDate.get(selIso) ?? [];

  return (
    <section className="card" aria-label="Calendário" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h2 className="section-title">
          {MONTH_LONG[m][0].toUpperCase() + MONTH_LONG[m].slice(1)} {y}
        </h2>
        <MonthNav label={MONTH_SHORT[m]} onPrev={() => onMove(-1)} onNext={() => onMove(1)} />
      </div>
      <MonthGrid
        year={y}
        month={m}
        cell={(d) => {
          const iso = `${y}-${pad(m + 1)}-${pad(d)}`;
          const has = byDate.get(iso);
          const on = d === day;
          return (
            <button
              type="button"
              className="day pr"
              aria-pressed={on}
              aria-label={`${d} de ${MONTH_LONG[m]}${has ? `: ${has.map((x) => x.title).join(", ")}` : ""}`}
              onClick={() => onDay(d)}
              style={{ background: on ? "var(--cream)" : "transparent", color: on ? "var(--accent-ink)" : "var(--text)", outline: iso === todayIso && !on ? "1px solid var(--border)" : undefined }}
            >
              {d}
              <span className="ev" style={{ background: has ? (on ? "var(--accent-ink)" : "var(--accent)") : "transparent" }} />
            </button>
          );
        }}
      />
      <div style={{ borderRadius: 14, background: "var(--bg)", padding: 12 }} aria-live="polite">
        <div style={{ fontWeight: 800, fontSize: 14 }}>
          {day} de {MONTH_LONG[m]}
        </div>
        {sel.length ? (
          sel.map((sc) => (
            <Link key={sc.id} to={`/escalas/${sc.id}`} className="small" style={{ display: "block", marginTop: 4, fontWeight: 700 }}>
              {sc.title} · {sc.time} · abrir
            </Link>
          ))
        ) : (
          <div className="small muted" style={{ marginTop: 4 }}>
            Nada marcado neste dia
            {editor && selIso >= todayIso && (
              <>
                {" · "}
                <Link to={`/escalas/nova?data=${selIso}`} style={{ fontWeight: 700 }}>
                  Nova escala neste dia
                </Link>
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- quadro do mês */

const norm = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .slice(0, 5);

/** A pessoa tem essa função no perfil? ("Ministra" conta como "Ministro(a)") */
export const playsFunction = (p: Person, fn: BandFunction) => p.roles.some((r) => norm(r) === norm(fn.name));

function Board({ s, y, m, editor, onMove }: { s: DbState; y: number; m: number; editor: boolean; onMove: (n: number) => void }) {
  const [pick, setPick] = useState<{ date: string; fn: BandFunction } | null>(null);
  const sats: string[] = [];
  for (let d = 1; d <= new Date(y, m + 1, 0).getDate(); d++) if (new Date(y, m, d).getDay() === 6) sats.push(`${y}-${pad(m + 1)}-${pad(d)}`);
  const todayIso = isoDate(new Date());
  const slotAt = (date: string, fnId: string) => {
    const sc = s.schedules.find((x) => x.date === date && x.kind === "culto");
    const sl = sc?.slots.find((x) => x.fn === fnId);
    return sc && sl ? { sc, sl } : null;
  };

  return (
    <section className="card" aria-label="Quadro do mês" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h2 className="section-title">Sábados de {MONTH_LONG[m]}</h2>
        <MonthNav label={MONTH_SHORT[m]} onPrev={() => onMove(-1)} onNext={() => onMove(1)} />
      </div>
      <div style={{ overflowX: "auto" }}>
        <table style={{ borderCollapse: "separate", borderSpacing: "6px", width: "100%", minWidth: 300 }}>
          <thead>
            <tr>
              <th scope="col" className="sr-only">
                Função
              </th>
              {sats.map((d) => (
                <th key={d} scope="col" style={{ fontSize: 12, fontWeight: 800, color: d < todayIso ? "var(--text-off)" : "var(--text-muted)" }}>
                  <abbr title={`Sábado, ${Number(d.slice(8))} de ${MONTH_LONG[m]}`} style={{ textDecoration: "none" }}>
                    {Number(d.slice(8))}
                  </abbr>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {s.band.functions.map((fn) => (
              <tr key={fn.id}>
                <th scope="row" style={{ textAlign: "left", fontSize: 13, fontWeight: 700, whiteSpace: "nowrap", paddingRight: 4 }}>
                  {fn.name}
                </th>
                {sats.map((d) => {
                  const hit = slotAt(d, fn.id);
                  const p = hit ? personById(s, hit.sl.personId) : undefined;
                  const past = d < todayIso;
                  const label = `${fn.name}, sábado ${Number(d.slice(8))}: ${p ? p.name : "ninguém"}`;
                  const style = {
                    width: "100%", minWidth: 40, height: 40, borderRadius: 12, fontSize: 11, fontWeight: 900,
                    display: "flex", alignItems: "center", justifyContent: "center",
                    background: p ? p.color : "transparent", color: p ? "var(--accent-ink)" : "var(--text-muted)",
                    border: p ? 0 : "1px dashed var(--border)", opacity: past ? 0.45 : 1,
                  } as const;
                  return (
                    <td key={d} style={{ padding: 0 }}>
                      {editor && !past ? (
                        <button type="button" className="pr" style={style} aria-label={`${label}. ${p ? "Trocar" : "Escalar alguém"}`} onClick={() => setPick({ date: d, fn })}>
                          {p ? p.initials : "+"}
                        </button>
                      ) : (
                        <span style={style} role="img" aria-label={label}>
                          {p ? p.initials : ""}
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editor ? (
        <p className="muted small" style={{ margin: 0 }}>
          Toque num quadrinho para escalar alguém. Quem marcou que não pode aparece com aviso.
        </p>
      ) : null}
      <PickPerson s={s} pick={pick} onClose={() => setPick(null)} current={pick ? slotAt(pick.date, pick.fn.id) : null} />
    </section>
  );
}

function PickPerson({
  s, pick, onClose, current,
}: { s: DbState; pick: { date: string; fn: BandFunction } | null; onClose: () => void; current: { sc: Schedule; sl: { id: string; personId: string } } | null }) {
  const people = pick ? [...s.people].sort((a, b) => Number(playsFunction(b, pick.fn)) - Number(playsFunction(a, pick.fn)) || a.name.localeCompare(b.name)) : [];
  const d = pick ? parseIso(pick.date) : null;
  return (
    <Sheet open={!!pick} onClose={onClose} title={pick && d ? `${pick.fn.name} · sábado ${d.getDate()}` : ""}>
      {pick && (
        <div className="stack" style={{ gap: 8 }}>
          {people.map((p) => {
            const off = p.unavailable.includes(pick.date);
            const plays = playsFunction(p, pick.fn);
            const chosen = current?.sl.personId === p.id;
            return (
              <button
                key={p.id}
                type="button"
                className="list-card pr"
                style={{ textAlign: "left", borderColor: chosen ? "var(--accent)" : undefined }}
                aria-pressed={chosen}
                onClick={() => {
                  db.assignSlot(pick.date, pick.fn.id, p.id);
                  onClose();
                }}
              >
                <Avatar p={p} size={36} square />
                <span className="grow" style={{ display: "flex", flexDirection: "column" }}>
                  <span style={{ fontWeight: 700 }}>{p.fullName}</span>
                  <span className="small" style={{ color: off ? "var(--coral)" : "var(--text-muted)", fontWeight: off ? 800 : 400 }}>
                    {off ? "Marcou que não pode nesse dia" : plays ? p.roles.join(" · ") : "Não tem essa função no perfil"}
                  </span>
                </span>
                {off && <AlertTriangle size={18} color="var(--coral)" aria-hidden="true" />}
              </button>
            );
          })}
          {current && (
            <button
              type="button"
              className="btn btn-soft pr"
              style={{ marginTop: 6, color: "var(--coral)" }}
              onClick={() => {
                db.clearSlot(current.sc.id, current.sl.id);
                onClose();
              }}
            >
              Deixar vago
            </button>
          )}
        </div>
      )}
    </Sheet>
  );
}
