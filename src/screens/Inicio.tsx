/** Início da coordenação: o próximo sábado, a escala do mês que vem, o próximo ensaio e atalhos. */
import { Link, useNavigate } from "react-router-dom";
import { Calendar, ChevronRight, Copy, Eye, ListMusic, Music, Sparkles, Upload, UsersRound } from "lucide-react";
import { useDb, run, getDb } from "../data/store";
import { availStats, confirmStats, first, linkUrl, meStaff, month, monthName, nextYm, personOf, saturdays } from "../data/sel";
import { Avatar, Faces } from "../components/Avatar";
import { Logo } from "../components/Logo";
import { copy } from "../components/bits";
import { DOW_SHORT, MONTH_SHORT, isoDate, longToday, parseIso } from "../utils/dates";
import { useLayout } from "../utils/useLayout";

export function Inicio() {
  const s = useDb();
  const nav = useNavigate();
  const layout = useLayout();
  const today = isoDate(new Date());
  const me = meStaff(s);

  // próximo sábado com escala enviada
  const sats = [...Object.entries(s.months)].filter(([, m]) => m.status === "enviada").flatMap(([ym]) => saturdays(ym).map((d) => ({ ym, d }))).filter((x) => x.d >= today).sort((a, b) => a.d.localeCompare(b.d));
  const next = sats[0];
  const cs = next ? confirmStats(s, next.ym, next.d) : null;
  const missing = next && cs ? cs.ids.filter((id) => month(s, next.ym).answers[next.d]?.[id]?.status !== "confirmou").map((id) => personOf(s, id)).filter(Boolean) : [];

  const ym = nextYm();
  const m = month(s, ym);
  const av = availStats(s, ym);
  const notYet = s.people.filter((p) => p.active && !m.unavail[p.id]);
  const pct = av.total ? Math.round((av.answered / av.total) * 100) : 0;

  const reh = [...s.rehearsals].filter((r) => r.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0];
  const noKit = s.songs.filter((x) => !x.parts.length);
  const dd = (iso: string) => `${Number(iso.slice(8))} ${MONTH_SHORT[Number(iso.slice(5, 7)) - 1].toUpperCase()}`;

  return (
    <div className="stack">
      {layout === "phone" && (
        <div className="row st">
          <Logo />
          <span className="grow" />
          {me && <Avatar p={{ name: me.name, tags: ["voz"] }} size={42} />}
        </div>
      )}
      <header className="st">
        <div className="eyebrow" style={{ fontSize: 11, color: "var(--text-muted)" }}>{longToday().toUpperCase()}</div>
        <h1 className="page-title" style={{ fontSize: 34 }}>
          Oi, {first(me?.name ?? "coordenação")}<span className="dot-g">.</span>
        </h1>
        <p className="muted" style={{ margin: "4px 0 0" }}>Tudo da banda num lugar só. A galera só recebe os links.</p>
      </header>

      <div className="cols c2r" style={{ gap: 14 }}>
        <div className="stack">
          {next && cs ? (
            <section className="hero st" style={{ padding: 20, color: "var(--accent-ink)" }} aria-label="Próximo sábado">
              <div className="row">
                <span className="grow" style={{ fontSize: 12, fontWeight: 900, letterSpacing: 1.4 }}>PRÓXIMO SÁBADO · {dd(next.d)}</span>
                <span className="tag">{s.settings.time} · Classe</span>
              </div>
              <div className="row" style={{ margin: "14px 0 12px", alignItems: "flex-end" }}>
                <span style={{ fontSize: 54, fontWeight: 900, letterSpacing: -2, lineHeight: 0.9 }}>
                  {cs.ok}
                  <span style={{ fontSize: 24 }}>/{cs.total}</span>
                </span>
                <span style={{ fontWeight: 800, fontSize: 15, lineHeight: 1.2 }}>confirmaram<br />a escala</span>
              </div>
              <div className="progress" style={{ background: "rgba(11,14,20,.18)" }}>
                <div style={{ width: `${cs.total ? (cs.ok / cs.total) * 100 : 0}%`, background: "var(--accent-ink)" }} />
              </div>
              <div className="row" style={{ marginTop: 14, flexWrap: "wrap" }}>
                <Faces people={cs.ids.map((id) => personOf(s, id)!).filter(Boolean)} size={30} max={8} />
                <span className="grow" />
                <button type="button" className="btn btn-sm pr" style={{ background: "var(--accent-ink)", color: "var(--text)" }} onClick={() => nav(`/escala/${next.ym}?etapa=3&dia=${next.d}`)}>
                  Ver escala <ChevronRight size={16} aria-hidden="true" />
                </button>
              </div>
              <p style={{ margin: "10px 0 0", fontWeight: 800, fontSize: 13 }}>
                {missing.length ? `Falta${missing.length > 1 ? "m" : ""} ${missing.map((p) => first(p!.name)).join(", ")} responder.` : "Todo mundo confirmou."}
              </p>
            </section>
          ) : (
            <section className="card st">
              <b>Nenhum sábado com escala enviada.</b>
              <p className="muted small">Monte a escala do mês e mande pra banda.</p>
            </section>
          )}

          <section className="card stack st" style={{ gap: 12 }} aria-label={`Escala de ${monthName(ym)}`}>
            <div className="row">
              <span className="icon-btn" aria-hidden="true" style={{ color: "var(--accent)" }}><Calendar size={18} /></span>
              <div className="grow">
                <div style={{ fontWeight: 800, fontSize: 18 }}>Escala de {monthName(ym)}</div>
                <div className="small muted">{saturdays(ym).length} sábados</div>
              </div>
              <span className={`pill ${m.status === "enviada" ? "green" : "amber"}`}>{m.status === "enviada" ? "Enviada" : "Disponibilidade"}</span>
            </div>
            <div className="row">
              <b className="grow small">{av.answered} de {av.total} já responderam</b>
              <b className="small" style={{ color: "var(--accent)" }}>{pct}%</b>
            </div>
            <div className="progress"><div style={{ width: `${pct}%`, background: "linear-gradient(90deg,#D8FA6A,#8BE36E)" }} /></div>
            {notYet.length > 0 && (
              <div className="row" style={{ flexWrap: "wrap", gap: 6 }}>
                <span className="small muted" style={{ fontWeight: 700 }}>Faltam:</span>
                {notYet.slice(0, 6).map((p) => (
                  <span key={p.id} className="nchip"><Avatar p={p} size={22} />{first(p.name)}</span>
                ))}
              </div>
            )}
            <div className="row" style={{ gap: 8 }}>
              <button type="button" className="btn btn-soft pr grow" onClick={() => { const tk = m.token || (run("openMonth", { ym }), month(getDb(), ym).token); copy(linkUrl("e", tk)); }}>
                <Copy size={16} aria-hidden="true" /> Copiar link
              </button>
              <button type="button" className="btn btn-accent pr grow" onClick={() => { if (!m.token) run("openMonth", { ym }); run("generate", { ym, seed: Date.now() % 9973 }); nav(`/escala/${ym}?etapa=2`); }}>
                <Sparkles size={16} aria-hidden="true" /> Gerar escala
              </button>
            </div>
          </section>
        </div>

        <div className="stack">
          {reh && (
            <section className="card stack st" style={{ gap: 8 }} aria-label="Próximo ensaio">
              <div className="row">
                <span className="icon-btn" aria-hidden="true" style={{ color: "var(--teal)" }}><ListMusic size={18} /></span>
                <div className="grow">
                  <div style={{ fontWeight: 800, fontSize: 18 }}>{reh.title || `Ensaio de ${DOW_SHORT[parseIso(reh.date).getDay()] === "SEX" ? "sexta" : "semana"}`}</div>
                  <div className="small muted">{DOW_SHORT[parseIso(reh.date).getDay()].toLowerCase().replace(/^./, (c) => c.toUpperCase())} {Number(reh.date.slice(8))} · {reh.time}</div>
                </div>
                <span className="pill teal"><Eye size={14} aria-hidden="true" /> {reh.opened.length} abriram</span>
              </div>
              {reh.songs.map((id, i) => {
                const x = s.songs.find((y) => y.id === id);
                return x ? (
                  <div key={id} className="row" style={{ background: "var(--bg)", borderRadius: 14, padding: "10px 12px" }}>
                    <span className="muted" style={{ fontWeight: 800, width: 18 }}>{i + 1}</span>
                    <b className="grow ellipsis">{x.name}</b>
                    <span className="pill">Tom {x.key}</span>
                  </div>
                ) : null;
              })}
              <Link to={`/ensaios/${reh.id}`} className="btn btn-soft pr" style={{ marginTop: 4 }}>
                Abrir o ensaio <ChevronRight size={16} aria-hidden="true" />
              </Link>
            </section>
          )}
          <div className="tiles st">
            <Link to="/musicas?nova=1" className="tile pr"><Music size={22} color="var(--accent)" aria-hidden="true" /><b>Nova música</b><span>Tom, BPM e as partes do kit</span></Link>
            <Link to="/ensaios?novo=1" className="tile pr"><ListMusic size={22} color="var(--teal)" aria-hidden="true" /><b>Novo ensaio</b><span>Ordem das músicas e link</span></Link>
            <Link to="/pessoas" className="tile pr"><UsersRound size={22} color="var(--lilac)" aria-hidden="true" /><b>Pessoas e tags</b><span>{s.people.length} na banda · {s.tags.length} tags</span></Link>
            {noKit.length > 0 ? (
              <Link to={`/musicas/${noKit[0].id}`} className="tile warn pr"><Upload size={22} color="var(--coral)" aria-hidden="true" /><b>{noKit.length} música{noKit.length > 1 ? "s" : ""} sem kit</b><span>{noKit.map((x) => x.name).join(", ")}</span></Link>
            ) : (
              <Link to="/escala" className="tile pr"><Calendar size={22} color="var(--amber)" aria-hidden="true" /><b>Escala do mês</b><span>Disponibilidade, montar e confirmações</span></Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
