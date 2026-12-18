/** Ensaios: data, ordem das músicas, o que o link mostra e quem abriu/vai. */
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowDown, ArrowUp, ChevronLeft, Eye, Plus, Trash2, X } from "lucide-react";
import { useDb, run } from "../data/store";
import { first, linkUrl, personOf } from "../data/sel";
import { uid } from "../../shared/v2.js";
import { LinkCard, PageHead } from "../components/bits";
import { Switch } from "../components/ui";
import { Faces } from "../components/Avatar";
import { useLayout } from "../utils/useLayout";
import { DOW_LONG, MONTH_LONG, addDays, isoDate, parseIso } from "../utils/dates";
import type { Rehearsal, State } from "../data/types";

const label = (r: Rehearsal) => {
  const d = parseIso(r.date);
  return `${DOW_LONG[d.getDay()].replace(/^./, (c) => c.toUpperCase())}, ${d.getDate()} de ${MONTH_LONG[d.getMonth()]}`;
};

export function Ensaios() {
  const s = useDb();
  const { id } = useParams();
  const [q, setQ] = useSearchParams();
  const nav = useNavigate();
  const layout = useLayout();
  const today = isoDate(new Date());

  const create = () => {
    const d = new Date();
    const fri = addDays(d, (5 - d.getDay() + 7) % 7);
    const nid = uid();
    if (run("saveRehearsal", { rehearsal: { id: nid, date: isoDate(fri), time: "19h30", place: "Salão da Base · Comunidade 21", title: "", songs: [] } })) nav(`/ensaios/${nid}`);
  };
  useEffect(() => { if (q.get("novo")) { setQ({}, { replace: true }); create(); } }, [q]);

  const sorted = [...s.rehearsals].sort((a, b) => b.date.localeCompare(a.date));
  const sel = s.rehearsals.find((r) => r.id === id) ?? (layout === "pc" ? sorted.find((r) => r.date >= today) ?? sorted[0] : undefined);

  const list = (
    <div className="stack" style={{ gap: 8 }}>
      {sorted.map((r) => (
        <Link key={r.id} to={`/ensaios/${r.id}`} className={`order pr${sel?.id === r.id && layout === "pc" ? " on" : ""}`}>
          <span className="grow">
            <b style={{ display: "block" }}>{r.title || label(r)}</b>
            <span className="small muted">{r.title ? `${label(r)} · ` : ""}{r.time} · {r.songs.length} músicas</span>
          </span>
          {r.date >= today ? <span className="pill teal">Próximo</span> : <span className="pill"><Eye size={13} aria-hidden="true" /> {r.opened.length}</span>}
        </Link>
      ))}
      {!sorted.length && <p className="muted small">Nenhum ensaio ainda.</p>}
    </div>
  );

  return (
    <div className="stack">
      {layout !== "pc" && sel ? (
        <button type="button" onClick={() => nav("/ensaios")} style={{ all: "unset", cursor: "pointer", display: "flex", gap: 6, color: "var(--text-muted)", fontWeight: 700, minHeight: 44, alignItems: "center" }}>
          <ChevronLeft size={18} aria-hidden="true" /> Ensaios
        </button>
      ) : (
        <PageHead eyebrow="ENSAIOS" title="Ensaios" right={<button type="button" className="btn btn-accent pr" onClick={create}><Plus size={16} aria-hidden="true" /> Novo ensaio</button>} />
      )}
      {layout === "pc" ? (
        <div className="cols c2">{list}{sel ? <Editor key={sel.id} s={s} r={sel} /> : null}</div>
      ) : sel ? (
        <Editor key={sel.id} s={s} r={sel} />
      ) : (
        list
      )}
    </div>
  );
}

function Editor({ s, r }: { s: State; r: Rehearsal }) {
  const nav = useNavigate();
  const [f, setF] = useState({ date: r.date, time: r.time, place: r.place, title: r.title });
  const save = (patch: Partial<Rehearsal>) => run("saveRehearsal", { rehearsal: { ...r, ...f, ...patch } });
  const moveSong = (i: number, dir: number) => {
    const a = [...r.songs];
    const j = i + dir;
    if (j < 0 || j >= a.length) return;
    [a[i], a[j]] = [a[j], a[i]];
    save({ songs: a });
  };
  const rest = s.songs.filter((x) => !r.songs.includes(x.id));
  const opened = r.opened.map((id) => personOf(s, id)!).filter(Boolean);
  const going = r.going.map((id) => personOf(s, id)!).filter(Boolean);
  const opt = (k: keyof Rehearsal["opts"], v: boolean) => save({ opts: { ...r.opts, [k]: v } });

  return (
    <div className="cols c2r">
      <div className="stack">
        <section className="card stack st" style={{ gap: 10 }} aria-label="Dados do ensaio">
          <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
            <div className="field grow"><label htmlFor="rd">Data</label><input id="rd" className="input" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} onBlur={() => save({})} /></div>
            <div className="field" style={{ width: 110 }}><label htmlFor="rt">Hora</label><input id="rt" className="input" value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} onBlur={() => save({})} /></div>
          </div>
          <div className="field"><label htmlFor="rp">Lugar</label><input id="rp" className="input" value={f.place} onChange={(e) => setF({ ...f, place: e.target.value })} onBlur={() => save({})} /></div>
          <div className="field"><label htmlFor="rn">Nome (opcional)</label><input id="rn" className="input" placeholder="Ensaio de sexta" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} onBlur={() => save({})} /></div>
        </section>
        <section className="card stack st" style={{ gap: 8 }} aria-label="Ordem do ensaio">
          <b style={{ fontSize: 17 }}>Ordem do ensaio</b>
          {r.songs.map((sid, i) => {
            const x = s.songs.find((y) => y.id === sid);
            if (!x) return null;
            return (
              <div key={sid} className="row" style={{ gap: 8, background: "var(--bg)", borderRadius: 14, padding: "8px 10px" }}>
                <b style={{ width: 18, color: "var(--accent)" }}>{i + 1}</b>
                <span className="grow" style={{ minWidth: 0 }}><b className="ellipsis" style={{ display: "block" }}>{x.name}</b><span className="small muted">Tom {x.key} · {x.bpm} BPM · {x.parts.length ? `${x.parts.length} partes` : "sem kit"}</span></span>
                <button type="button" className="mini-btn pr" aria-label="Subir" disabled={i === 0} onClick={() => moveSong(i, -1)}><ArrowUp size={14} aria-hidden="true" /></button>
                <button type="button" className="mini-btn pr" aria-label="Descer" disabled={i === r.songs.length - 1} onClick={() => moveSong(i, 1)}><ArrowDown size={14} aria-hidden="true" /></button>
                <button type="button" className="mini-btn pr" aria-label={`Tirar ${x.name}`} onClick={() => save({ songs: r.songs.filter((y) => y !== sid) })}><X size={14} aria-hidden="true" /></button>
              </div>
            );
          })}
          {rest.length > 0 && (
            <select className="input" aria-label="Adicionar música" value="" onChange={(e) => e.target.value && save({ songs: [...r.songs, e.target.value] })}>
              <option value="">+ Adicionar música</option>
              {rest.map((x) => <option key={x.id} value={x.id}>{x.name} (Tom {x.key})</option>)}
            </select>
          )}
        </section>
      </div>
      <div className="stack">
        <LinkCard title="Link do ensaio" sub="Ordem, kits, cifras e confirmação" url={linkUrl("r", r.token)} message={`${r.title || "Ensaio"} · ${label(r)} às ${r.time}, ${r.place}. Os kits estão aqui:`} />
        <section className="card st" aria-label="O que o link mostra">
          <b style={{ fontSize: 17 }}>O que o link mostra</b>
          {([
            ["kits", "Kits das músicas", "Partes pra ligar e desligar"],
            ["cifras", "Cifras e letras", ""],
            ["presenca", "Pedir confirmação", "Botão \"Vou\""],
            ["soEscala", "Só quem está na escala confirma", "Do sábado seguinte ao ensaio"],
          ] as const).map(([k, t, sub]) => (
            <div key={k} className="setrow">
              <div className="grow"><b className="small">{t}</b>{sub && <small>{sub}</small>}</div>
              <Switch on={r.opts[k]} onChange={(v) => opt(k, v)} label={t} />
            </div>
          ))}
        </section>
        <section className="card stack st" style={{ gap: 10 }} aria-label="Quem abriu">
          <div className="row"><b className="grow">Abriram o link</b><span className="pill teal">{opened.length}</span></div>
          {opened.length ? <Faces people={opened} size={30} max={10} /> : <span className="small muted">Ninguém ainda.</span>}
          {r.opts.presenca && (
            <>
              <div className="row"><b className="grow">Vão</b><span className="pill green">{going.length}</span></div>
              <div className="small muted">{going.length ? going.map((p) => first(p.name)).join(", ") : "Ninguém confirmou ainda."}</div>
            </>
          )}
        </section>
        <button type="button" className="btn btn-soft pr" style={{ color: "var(--coral)" }} onClick={() => { if (confirm("Apagar esse ensaio? O link para de funcionar.")) { run("deleteRehearsal", { id: r.id }); nav("/ensaios"); } }}>
          <Trash2 size={16} aria-hidden="true" /> Apagar ensaio
        </button>
      </div>
    </div>
  );
}
