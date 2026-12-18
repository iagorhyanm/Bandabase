/** Escala do mês em 3 etapas: Disponibilidade → Montar → Confirmações. */
import { useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { AlertCircle, Check, ChevronLeft, ChevronRight, Clock, RotateCcw, Sparkles, Upload, X } from "lucide-react";
import { useDb, run } from "../data/store";
import { availStats, first, linkUrl, month, monthName, nextMonth, nextYm, personOf, saturdays, tagOf } from "../data/sel";
import { candidates } from "../../shared/escala.js";
import { deadlineOf } from "../../shared/v2.js";
import { Avatar } from "../components/Avatar";
import { LinkCard, PageHead } from "../components/bits";
import { Sheet } from "../components/ui";
import { useLayout } from "../utils/useLayout";
import type { Person, Role, State } from "../data/types";

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const day = (iso: string) => Number(iso.slice(8));

export function Escala() {
  const s = useDb();
  const nav = useNavigate();
  const params = useParams();
  const [q, setQ] = useSearchParams();
  const ym = params.ym && /^\d{4}-\d{2}$/.test(params.ym) ? params.ym : nextYm();
  const m = month(s, ym);
  const step = Number(q.get("etapa")) || (m.status === "enviada" ? 3 : Object.keys(m.grid).length ? 2 : 1);
  const setStep = (n: number) => setQ({ etapa: String(n) }, { replace: true });
  const [pick, setPick] = useState<{ date: string; role: Role } | null>(null);

  const tk = m.token;
  const ensure = () => { if (!tk) run("openMonth", { ym }); };

  return (
    <div className="stack">
      <PageHead
        eyebrow="ESCALA DO MÊS"
        title={cap(monthName(ym))}
        right={
          <div className="row" style={{ gap: 6 }}>
            <button type="button" className="icon-btn pr" aria-label="Mês anterior" onClick={() => nav(`/escala/${nextMonth(ym, -1)}`)}><ChevronLeft size={18} aria-hidden="true" /></button>
            <button type="button" className="icon-btn pr" aria-label="Próximo mês" onClick={() => nav(`/escala/${nextMonth(ym)}`)}><ChevronRight size={18} aria-hidden="true" /></button>
          </div>
        }
      />
      <div className="steps st" role="tablist" aria-label="Etapas">
        {["Disponibilidade", "Montar", "Confirmações"].map((t, i) => (
          <button key={t} type="button" role="tab" aria-selected={step === i + 1} className={`pr${step === i + 1 ? " on" : ""}`} onClick={() => { ensure(); setStep(i + 1); }}>
            <small>ETAPA {i + 1}</small>
            {t}
          </button>
        ))}
      </div>

      {step === 1 && <Disponibilidade s={s} ym={ym} onOpen={ensure} />}
      {step === 2 && <Montar s={s} ym={ym} onPick={(date, role) => setPick({ date, role })} onSent={() => setStep(3)} />}
      {step === 3 && <Confirmacoes s={s} ym={ym} initial={q.get("dia")} onPick={(date, role) => setPick({ date, role })} goMontar={() => setStep(2)} />}

      <Sheet open={!!pick} onClose={() => setPick(null)} title={pick ? `${pick.role.label} · sáb ${day(pick.date)}` : ""}>
        {pick && <Candidatos s={s} ym={ym} date={pick.date} role={pick.role} onDone={() => setPick(null)} />}
      </Sheet>
    </div>
  );
}

/* ------------------------------------------------------------ etapa 1 */

function Disponibilidade({ s, ym, onOpen }: { s: State; ym: string; onOpen: () => void }) {
  const m = month(s, ym);
  const layout = useLayout();
  const sats = saturdays(ym);
  const av = availStats(s, ym);
  const notYet = s.people.filter((p) => p.active && !m.unavail[p.id]);
  const dl = deadlineOf(s, ym);
  if (!m.token)
    return (
      <section className="card stack st" style={{ gap: 10 }}>
        <b style={{ fontSize: 18 }}>Abrir a escala de {monthName(ym)}</b>
        <p className="muted small" style={{ margin: 0 }}>Cria o link da escala. A banda marca os sábados que não pode até o dia {s.settings.deadlineDay}.</p>
        <button type="button" className="btn btn-accent pr" onClick={onOpen}>Criar o link</button>
      </section>
    );
  const url = linkUrl("e", m.token);
  return (
    <div className="cols c2">
      <div className="stack">
        <LinkCard title="Link da escala" sub={m.status === "enviada" ? "Mesmo link: agora mostra a escala" : "A banda marca os sábados que não pode"} url={url} message={`Escala de ${monthName(ym)}: marca até dia ${Number(dl.slice(8))} os sábados que você NÃO pode.`} />
        <section className="card stack st" style={{ gap: 10 }}>
          <div className="row"><b className="grow">Ainda não responderam</b><span className="pill">{av.answered}/{av.total}</span></div>
          <div className="row" style={{ flexWrap: "wrap", gap: 6 }}>
            {notYet.length ? notYet.map((p) => <span key={p.id} className="nchip plain">{first(p.name)}</span>) : <span className="small muted">Todo mundo respondeu.</span>}
          </div>
          <p className="small muted" style={{ margin: 0 }}>Prazo: dia {Number(dl.slice(8))}. Depois o link só mostra a escala. Quem não responder conta como disponível.</p>
        </section>
      </div>
      <section className="card st" aria-label="Respostas">
        <div style={{ fontWeight: 800, fontSize: 18, marginBottom: 10 }}>Quem não pode em cada sábado</div>
        {layout === "phone" ? (
          <div className="stack" style={{ gap: 8 }}>
            {sats.map((d) => {
              const out = s.people.filter((p) => m.unavail[p.id]?.dates.includes(d));
              return (
                <div key={d} className="row" style={{ alignItems: "flex-start", background: "var(--bg)", borderRadius: 14, padding: 10 }}>
                  <b style={{ width: 54 }}>Sáb {day(d)}</b>
                  <div className="grow row" style={{ flexWrap: "wrap", gap: 6 }}>
                    {out.length ? out.map((p) => <Who key={p.id} s={s} p={p} reason={m.unavail[p.id]?.reason} />) : <span className="small muted">Todo mundo pode</span>}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="gridwrap">
            <table className="sgrid">
              <thead>
                <tr><th>PESSOA</th>{sats.map((d) => <th key={d}>SÁB<b>{day(d)}</b></th>)}<th>MOTIVO</th></tr>
              </thead>
              <tbody>
                {s.people.filter((p) => p.active).map((p) => {
                  const u = m.unavail[p.id];
                  return (
                    <tr key={p.id}>
                      <td><span className="row" style={{ gap: 8 }}><Avatar p={p} size={26} /><b className="small">{p.name}</b></span></td>
                      {sats.map((d) => (
                        <td key={d} style={{ textAlign: "center" }}>
                          {!u ? <span className="text-off small" style={{ color: "var(--text-off)" }}>·</span> : u.dates.includes(d) ? <X size={18} color="var(--coral)" aria-label="não pode" /> : <Check size={18} color="var(--accent)" aria-label="pode" />}
                        </td>
                      ))}
                      <td className="small muted">{u ? u.reason || "" : "não respondeu"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function Who({ s, p, reason }: { s: State; p: Person; reason?: string }) {
  void s;
  return (
    <span className="nchip" title={reason || undefined}>
      <Avatar p={p} size={22} />
      {first(p.name)}
      {reason ? <span className="muted small">· {reason}</span> : null}
    </span>
  );
}

/* ------------------------------------------------------------ etapa 2 */

function Slot({ s, pid, status, onClick, label }: { s: State; pid: string | null | undefined; status?: string; onClick: () => void; label: string }) {
  const p = personOf(s, pid);
  return (
    <button type="button" className={`slot pr${!p ? " empty" : ""}${status === "confirmou" ? " ok" : status === "nao_pode" ? " no" : ""}`} onClick={onClick} aria-label={`${label}: ${p ? p.name : "vazio"}. Trocar`}>
      {p ? <Avatar p={p} size={26} /> : null}
      <span className="ellipsis">{p ? first(p.name) : "Escolher"}</span>
      {status === "confirmou" && <Check size={15} className="st-ic" color="var(--teal)" aria-hidden="true" />}
      {status === "nao_pode" && <AlertCircle size={15} className="st-ic" color="var(--coral)" aria-hidden="true" />}
      {status === "pendente" && <Clock size={14} className="st-ic" color="var(--text-muted)" aria-hidden="true" />}
    </button>
  );
}

function Montar({ s, ym, onPick, onSent }: { s: State; ym: string; onPick: (d: string, r: Role) => void; onSent: () => void }) {
  const m = month(s, ym);
  const layout = useLayout();
  const sats = saturdays(ym);
  const [d, setD] = useState(sats[0]);
  const has = Object.keys(m.grid).length > 0;
  const gen = () => run("generate", { ym, seed: Date.now() % 9973 });
  const sent = m.status === "enviada";
  const holes = sats.reduce((n, dt) => n + s.roles.filter((r) => !m.grid[dt]?.[r.id]).length, 0);

  if (!has)
    return (
      <section className="card stack st" style={{ gap: 10, alignItems: "flex-start" }}>
        <b style={{ fontSize: 18 }}>Ainda sem escala</b>
        <p className="muted small" style={{ margin: 0 }}>O sistema monta com quem pode em cada sábado, revezando quem tocou menos e respeitando a tag de cada função.</p>
        <button type="button" className="btn btn-accent pr" onClick={gen}><Sparkles size={16} aria-hidden="true" /> Gerar escala</button>
      </section>
    );

  const actions = (
    <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
      <button type="button" className="btn btn-soft pr" onClick={() => (sent ? confirm("A escala já foi enviada. Gerar de novo troca as pessoas. Continuar?") && gen() : gen())}>
        <Sparkles size={16} aria-hidden="true" /> Gerar de novo
      </button>
      {sent ? (
        <button type="button" className="btn btn-soft pr" onClick={() => run("reopen", { ym })}><RotateCcw size={16} aria-hidden="true" /> Voltar a coletar</button>
      ) : (
        <button type="button" className="btn btn-accent pr" onClick={() => { if (holes && !confirm(`Ainda tem ${holes} função(ões) vazia(s). Enviar assim mesmo?`)) return; if (run("send", { ym })) onSent(); }}>
          <Upload size={16} aria-hidden="true" /> Enviar pra banda
        </button>
      )}
    </div>
  );

  return (
    <div className="cols c2">
      {layout !== "phone" && (
        <div className="stack">
          <LinkCard title="Link da escala" sub="Mesmo link: agora mostra a escala" url={linkUrl("e", m.token)} message={`Escala de ${monthName(ym)} saiu! Abre e confirma seus sábados.`} />
        </div>
      )}
      <section className="card stack st" style={{ gap: 12 }}>
        <div className="row" style={{ flexWrap: "wrap" }}>
          <div className="grow">
            <div style={{ fontWeight: 800, fontSize: 19 }}>{sent ? "Escala enviada" : "Escala sugerida"}</div>
            <div className="small muted">Toque num nome pra trocar por outra pessoa com a mesma tag</div>
          </div>
          {layout !== "phone" && actions}
        </div>
        {layout === "phone" ? (
          <>
            <div className="daytabs" role="tablist" aria-label="Sábados">
              {sats.map((x) => (
                <button key={x} type="button" role="tab" aria-selected={x === d} className={`pr${x === d ? " on" : ""}`} onClick={() => setD(x)}>
                  <small>SÁB</small>{day(x)}
                </button>
              ))}
            </div>
            <div className="stack" style={{ gap: 6 }}>
              {s.roles.map((r) => (
                <div key={r.id} className="row" style={{ gap: 10 }}>
                  <RoleCell s={s} r={r} />
                  <div className="grow"><Slot s={s} pid={m.grid[d]?.[r.id]} status={sent ? m.answers[d]?.[m.grid[d]?.[r.id] ?? ""]?.status : undefined} label={r.label} onClick={() => onPick(d, r)} /></div>
                </div>
              ))}
            </div>
            {actions}
          </>
        ) : (
          <div className="gridwrap">
            <table className="sgrid">
              <thead><tr><th>FUNÇÃO</th>{sats.map((x) => <th key={x}>SÁB<b>{day(x)}</b></th>)}</tr></thead>
              <tbody>
                {s.roles.map((r) => (
                  <tr key={r.id}>
                    <td><RoleCell s={s} r={r} /></td>
                    {sats.map((x) => {
                      const pid = m.grid[x]?.[r.id];
                      return <td key={x}><Slot s={s} pid={pid} status={sent ? m.answers[x]?.[pid ?? ""]?.status : undefined} label={`${r.label}, sábado ${day(x)}`} onClick={() => onPick(x, r)} /></td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function RoleCell({ s, r }: { s: State; r: Role }) {
  const t = tagOf(s, r.tag);
  return (
    <span className="role-cell">
      <i style={{ background: t?.color ?? "var(--border)" }} />
      <span>{r.label}<small>{t?.name ?? ""}</small></span>
    </span>
  );
}

function Candidatos({ s, ym, date, role, onDone }: { s: State; ym: string; date: string; role: Role; onDone: () => void }) {
  const m = month(s, ym);
  const unavailable = Object.fromEntries(Object.entries(m.unavail).map(([k, v]) => [k, v.dates]));
  const list = candidates({ people: s.people, role, date, unavailable, grid: m.grid }) as { person: Person; times: number; main: boolean }[];
  const cur = m.grid[date]?.[role.id];
  const out = s.people.filter((p) => p.active && p.tags.includes(role.tag) && unavailable[p.id]?.includes(date));
  const set = (pid: string | null) => { run("assign", { ym, date, roleId: role.id, personId: pid }); onDone(); };
  return (
    <div className="stack" style={{ gap: 8 }}>
      <p className="small muted" style={{ margin: 0 }}>Quem tem a tag {tagOf(s, role.tag)?.name ?? role.tag} e pode nesse sábado. Os primeiros tocaram menos no mês.</p>
      {list.length === 0 && <p className="small" style={{ color: "var(--coral)", fontWeight: 700 }}>Ninguém livre com essa tag nesse sábado.</p>}
      {list.map(({ person: p, times, main }) => (
        <button key={p.id} type="button" className={`cand pr${p.id === cur ? " sel" : ""}`} onClick={() => set(p.id)}>
          <Avatar p={p} size={36} />
          <span className="grow">
            <b>{p.name}</b>
            <span className="small muted" style={{ display: "block" }}>{times}x no mês{main ? " · tag principal" : ""}{p.limit ? ` · até ${p.limit}x` : ""}</span>
          </span>
          {p.id === cur && <Check size={18} color="var(--accent)" aria-label="escolhido" />}
        </button>
      ))}
      {out.map((p) => (
        <button key={p.id} type="button" className="cand" disabled>
          <Avatar p={p} size={36} />
          <span className="grow"><b>{p.name}</b><span className="small muted" style={{ display: "block" }}>Não pode{m.unavail[p.id]?.reason ? `: ${m.unavail[p.id].reason}` : ""}</span></span>
        </button>
      ))}
      {cur && <button type="button" className="btn btn-soft pr" onClick={() => set(null)}>Deixar vazio</button>}
    </div>
  );
}

/* ------------------------------------------------------------ etapa 3 */

function Confirmacoes({ s, ym, initial, onPick, goMontar }: { s: State; ym: string; initial: string | null; onPick: (d: string, r: Role) => void; goMontar: () => void }) {
  const m = month(s, ym);
  const sats = saturdays(ym);
  const layout = useLayout();
  const [d, setD] = useState(initial && sats.includes(initial) ? initial : sats.find((x) => x >= new Date().toISOString().slice(0, 10)) ?? sats[0]);
  if (m.status !== "enviada")
    return (
      <section className="card stack st" style={{ gap: 10, alignItems: "flex-start" }}>
        <b style={{ fontSize: 18 }}>A escala ainda não foi enviada</b>
        <p className="muted small" style={{ margin: 0 }}>Monte e toque em "Enviar pra banda". Aí cada um confirma pelo mesmo link.</p>
        <button type="button" className="btn btn-accent pr" onClick={goMontar}>Ir pra Montar</button>
      </section>
    );
  const daysToShow = layout === "phone" ? [d] : sats;
  return (
    <div className="stack">
      {layout === "phone" && (
        <div className="daytabs" role="tablist" aria-label="Sábados">
          {sats.map((x) => {
            const a = Object.values(m.answers[x] ?? {});
            const no = a.some((y) => y.status === "nao_pode");
            return (
              <button key={x} type="button" role="tab" aria-selected={x === d} className={`pr${x === d ? " on" : ""}`} onClick={() => setD(x)} style={no && x !== d ? { borderColor: "var(--coral)" } : undefined}>
                <small>SÁB</small>{day(x)}
              </button>
            );
          })}
        </div>
      )}
      <div className="cols" style={{ gridTemplateColumns: layout === "pc" ? "repeat(auto-fill, minmax(300px, 1fr))" : undefined }}>
        {daysToShow.map((x) => {
          const ans = m.answers[x] ?? {};
          const ids = s.roles.map((r) => m.grid[x]?.[r.id]).filter(Boolean) as string[];
          const ok = ids.filter((id) => ans[id]?.status === "confirmou").length;
          return (
            <section key={x} className="card stack st" style={{ gap: 8 }} aria-label={`Sábado ${day(x)}`}>
              <div className="row">
                <b className="grow" style={{ fontSize: 17 }}>Sábado {day(x)}</b>
                <span className={`pill ${ok === ids.length ? "teal" : ""}`}>{ok}/{ids.length} confirmaram</span>
              </div>
              {s.roles.map((r) => {
                const pid = m.grid[x]?.[r.id];
                const p = personOf(s, pid);
                const a = pid ? ans[pid] : undefined;
                return (
                  <div key={r.id} className="row" style={{ gap: 10, background: a?.status === "nao_pode" ? "rgba(255,122,89,.08)" : "var(--bg)", borderRadius: 14, padding: "8px 10px", border: a?.status === "nao_pode" ? "1px solid var(--coral)" : "1px solid transparent" }}>
                    {p ? <Avatar p={p} size={30} /> : <span style={{ width: 30 }} />}
                    <span className="grow" style={{ minWidth: 0 }}>
                      <b className="small">{p ? p.name : "Vazio"}</b>
                      <span className="small muted ellipsis" style={{ display: "block" }}>{r.label}{a?.status === "nao_pode" && a.reason ? ` · ${a.reason}` : ""}</span>
                    </span>
                    {a?.status === "confirmou" && <span className="pill teal"><Check size={13} aria-hidden="true" /> OK</span>}
                    {a?.status === "pendente" && <span className="pill">Pendente</span>}
                    {(a?.status === "nao_pode" || !p) && (
                      <button type="button" className="btn btn-sm pr" style={{ background: "var(--coral)", color: "var(--accent-ink)" }} onClick={() => onPick(x, r)}>Trocar</button>
                    )}
                  </div>
                );
              })}
            </section>
          );
        })}
      </div>
      <LinkCard title="Link da escala" sub="Cada um abre, toca no nome e confirma" url={linkUrl("e", m.token)} message={`Escala de ${monthName(ym)}: abre e confirma seus sábados.`} />
    </div>
  );
}
