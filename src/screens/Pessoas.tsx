/** Pessoas, tags e as configurações do link (e quem é da coordenação). */
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Check, LogOut, Plus, Search, Trash2 } from "lucide-react";
import { useDb, run, MODE, account, resetDemo } from "../data/store";
import { first, ROLE_LABEL, tagOf } from "../data/sel";
import { uid } from "../../shared/v2.js";
import { matchName } from "../../shared/escala.js";
import { Avatar } from "../components/Avatar";
import { PageHead } from "../components/bits";
import { Sheet, Switch, Tabs } from "../components/ui";
import type { Person, State, Tag } from "../data/types";

type Aba = "pessoas" | "tags" | "link";
const COLORS = ["#FFB199", "#8BE36E", "#FFB547", "#B69CFF", "#4FD1C5", "#FF7A59", "#7FB3FF", "#C7CEDB", "#F5F0E6", "#D8FA6A"];

export function Pessoas() {
  const s = useDb();
  const [q, setQ] = useSearchParams();
  const aba = (q.get("aba") as Aba) || "pessoas";
  return (
    <div className="stack">
      <PageHead eyebrow={`${s.people.filter((p) => p.active).length} NA BANDA · ${s.tags.length} TAGS`} title="Pessoas" />
      <Tabs<Aba> label="Seções" value={aba} onChange={(v) => setQ({ aba: v }, { replace: true })} items={[{ id: "pessoas", label: "Pessoas" }, { id: "tags", label: "Tags" }, { id: "link", label: "Config. do link" }]} />
      {aba === "pessoas" && <Lista s={s} />}
      {aba === "tags" && <Tags s={s} />}
      {aba === "link" && <Config s={s} />}
    </div>
  );
}

function Lista({ s }: { s: State }) {
  const [find, setFind] = useState("");
  const [edit, setEdit] = useState<Partial<Person> | null>(null);
  const list = s.people.filter((p) => !find || matchName(p.name, find)).sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name));
  return (
    <>
      <div className="row" style={{ gap: 8 }}>
        <label className="row input grow" style={{ gap: 8 }}>
          <Search size={16} aria-hidden="true" color="var(--text-muted)" />
          <span className="sr-only">Buscar pessoa</span>
          <input value={find} onChange={(e) => setFind(e.target.value)} placeholder="Buscar pelo nome" style={{ all: "unset", flex: 1, fontSize: 15 }} />
        </label>
        <button type="button" className="btn btn-accent pr" onClick={() => setEdit({ tags: [], active: true })}><Plus size={16} aria-hidden="true" /> Pessoa</button>
      </div>
      <div className="cols" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 8 }}>
        {list.map((p) => (
          <button key={p.id} type="button" className="order pr" style={p.active ? undefined : { opacity: 0.5 }} onClick={() => setEdit(p)}>
            <Avatar p={p} size={40} />
            <span className="grow" style={{ minWidth: 0 }}>
              <b className="ellipsis" style={{ display: "block" }}>{p.name}</b>
              <span className="row" style={{ gap: 4, flexWrap: "wrap", marginTop: 4 }}>
                {p.tags.map((t, i) => {
                  const tg = tagOf(s, t);
                  return tg ? <span key={t} className="mini-tag" style={{ background: `${tg.color}22`, color: tg.color, fontWeight: i ? 700 : 900 }}>{tg.name}</span> : null;
                })}
                {!p.active && <span className="mini-tag">fora</span>}
              </span>
            </span>
            {p.limit ? <span className="pill">até {p.limit}x</span> : null}
          </button>
        ))}
      </div>
      <Sheet open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? first(edit.name ?? "") : "Nova pessoa"}>
        {edit && <PersonForm s={s} p={edit} onDone={() => setEdit(null)} />}
      </Sheet>
    </>
  );
}

function PersonForm({ s, p, onDone }: { s: State; p: Partial<Person>; onDone: () => void }) {
  const [f, setF] = useState({ name: p.name ?? "", phone: p.phone ?? "", tags: p.tags ?? [], limit: p.limit ?? 0, active: p.active !== false });
  const toggle = (id: string) => setF({ ...f, tags: f.tags.includes(id) ? f.tags.filter((t) => t !== id) : [...f.tags, id] });
  return (
    <form className="stack" style={{ gap: 12 }} onSubmit={(e) => { e.preventDefault(); if (run("savePerson", { person: { ...p, id: p.id ?? uid(), ...f } })) onDone(); }}>
      <div className="field"><label htmlFor="pn">Nome completo</label><input id="pn" className="input" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
      <div className="field"><label htmlFor="pp">Celular (só a coordenação vê)</label><input id="pp" className="input" inputMode="tel" placeholder="(94) 9 9999-9999" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></div>
      <div className="field">
        <span className="lbl">Tags · a primeira é a principal</span>
        <div className="row" style={{ flexWrap: "wrap", gap: 6 }}>
          {s.tags.map((t) => {
            const i = f.tags.indexOf(t.id);
            return (
              <button key={t.id} type="button" aria-pressed={i >= 0} className="nchip plain pr" style={{ minHeight: 40, border: `1.5px solid ${i >= 0 ? t.color : "transparent"}`, color: i >= 0 ? t.color : "var(--text)" }} onClick={() => toggle(t.id)}>
                {i === 0 && <Check size={14} aria-hidden="true" />} {t.name}
              </button>
            );
          })}
        </div>
      </div>
      <div className="field">
        <label htmlFor="pl">Máximo de sábados por mês</label>
        <select id="pl" className="input" value={f.limit} onChange={(e) => setF({ ...f, limit: Number(e.target.value) })}>
          <option value={0}>Sem limite</option>
          {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
      </div>
      <div className="setrow"><div className="grow"><b className="small">Está tocando</b><small>Desligado: não entra na escala nem aparece nos links</small></div><Switch on={f.active} onChange={(v) => setF({ ...f, active: v })} label="Está tocando" /></div>
      <button type="submit" className="btn btn-accent pr">Salvar</button>
      {p.id && <button type="button" className="btn btn-soft pr" style={{ color: "var(--coral)" }} onClick={() => { if (confirm(`Tirar ${p.name} da banda?`)) { run("removePerson", { id: p.id }); onDone(); } }}><Trash2 size={16} aria-hidden="true" /> Tirar da banda</button>}
    </form>
  );
}

function Tags({ s }: { s: State }) {
  const [edit, setEdit] = useState<Partial<Tag> | null>(null);
  return (
    <>
      <p className="small muted" style={{ margin: 0 }}>A tag diz o que a pessoa faz. Cada função da escala pede uma tag.</p>
      <div className="cols" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 8 }}>
        {s.tags.map((t) => {
          const n = s.people.filter((p) => p.tags.includes(t.id)).length;
          const roles = s.roles.filter((r) => r.tag === t.id).map((r) => r.label);
          return (
            <button key={t.id} type="button" className="order pr" onClick={() => setEdit(t)}>
              <span className="tagdot" style={{ background: t.color, width: 14, height: 14, borderRadius: 7 }} aria-hidden="true" />
              <span className="grow"><b style={{ display: "block" }}>{t.name}</b><span className="small muted">{n} pessoa{n === 1 ? "" : "s"}{roles.length ? ` · ${roles.join(", ")}` : ""}</span></span>
            </button>
          );
        })}
        <button type="button" className="order pr" style={{ borderStyle: "dashed" }} onClick={() => setEdit({ color: COLORS[s.tags.length % COLORS.length] })}><Plus size={16} aria-hidden="true" /> <b>Nova tag</b></button>
      </div>
      <Sheet open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? "Editar tag" : "Nova tag"}>
        {edit && <TagForm t={edit} onDone={() => setEdit(null)} />}
      </Sheet>
    </>
  );
}

function TagForm({ t, onDone }: { t: Partial<Tag>; onDone: () => void }) {
  const [name, setName] = useState(t.name ?? "");
  const [color, setColor] = useState(t.color ?? COLORS[0]);
  return (
    <form className="stack" style={{ gap: 12 }} onSubmit={(e) => { e.preventDefault(); if (run("saveTag", { tag: { id: t.id, name, color } })) onDone(); }}>
      <div className="field"><label htmlFor="tn">Nome</label><input id="tn" className="input" required value={name} onChange={(e) => setName(e.target.value)} /></div>
      <div className="field">
        <span className="lbl">Cor</span>
        <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
          {COLORS.map((c) => (
            <button key={c} type="button" aria-label={`Cor ${c}`} aria-pressed={c === color} className="pr" onClick={() => setColor(c)} style={{ width: 44, height: 44, borderRadius: 14, background: c, border: c === color ? "3px solid var(--text)" : "0", cursor: "pointer" }} />
          ))}
        </div>
      </div>
      <button type="submit" className="btn btn-accent pr">Salvar</button>
      {t.id && <button type="button" className="btn btn-soft pr" style={{ color: "var(--coral)" }} onClick={() => { if (run("removeTag", { id: t.id })) onDone(); }}><Trash2 size={16} aria-hidden="true" /> Apagar tag</button>}
    </form>
  );
}

function Config({ s }: { s: State }) {
  const st = s.settings;
  const set = (patch: Partial<State["settings"]>) => run("setSettings", { settings: patch });
  const me = s.staff.find((x) => x.id === s.meId);
  const director = me?.role === "diretor";
  return (
    <div className="cols" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", alignItems: "start" }}>
      <section className="card" aria-label="Como os links funcionam">
        <b style={{ fontSize: 17 }}>Como os links funcionam</b>
        <div className="setrow"><div className="grow"><b className="small">Pedir os 4 últimos dígitos do celular</b><small>Pra ninguém responder no nome de outro</small></div><Switch on={st.ask4} onChange={(v) => set({ ask4: v })} label="Pedir 4 dígitos" /></div>
        <div className="setrow"><div className="grow"><b className="small">Me avisar quando alguém responder</b><small>Aparece no início</small></div><Switch on={st.notify} onChange={(v) => set({ notify: v })} label="Avisar respostas" /></div>
        <div className="setrow"><div className="grow"><b className="small">Mostrar quem toca junto</b><small>Na escala de cada um</small></div><Switch on={st.showMates} onChange={(v) => set({ showMates: v })} label="Mostrar quem toca junto" /></div>
        <div className="setrow">
          <div className="grow"><b className="small">Prazo da disponibilidade</b><small>Dia do mês anterior à escala</small></div>
          <select className="input" aria-label="Dia do prazo" style={{ width: 96 }} value={st.deadlineDay} onChange={(e) => set({ deadlineDay: Number(e.target.value) })}>
            {Array.from({ length: 28 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>dia {n}</option>)}
          </select>
        </div>
        <div className="setrow"><div className="grow"><b className="small">Horário da banda</b></div><input className="input" aria-label="Horário" style={{ width: 96 }} defaultValue={st.time} onBlur={(e) => e.target.value !== st.time && set({ time: e.target.value })} /></div>
        <div className="setrow"><div className="grow"><b className="small">Lugar</b></div><input className="input" aria-label="Lugar" style={{ width: 210 }} defaultValue={st.place} onBlur={(e) => e.target.value !== st.place && set({ place: e.target.value })} /></div>
      </section>

      <section className="card stack" style={{ gap: 8 }} aria-label="Coordenação">
        <b style={{ fontSize: 17 }}>Coordenação</b>
        <p className="small muted" style={{ margin: 0 }}>Só essas pessoas entram aqui, com a conta da Base Jovem.</p>
        {s.staff.map((x) => (
          <div key={x.id} className="row" style={{ gap: 10, background: "var(--bg)", borderRadius: 14, padding: "8px 10px" }}>
            <Avatar p={{ name: x.name, tags: ["voz"] }} size={34} />
            <span className="grow"><b className="small">{x.name}{x.id === s.meId ? " (você)" : ""}</b><span className="small muted" style={{ display: "block" }}>{ROLE_LABEL[x.role]}</span></span>
            {director && x.id !== s.meId && <button type="button" className="mini-btn pr" aria-label={`Tirar ${x.name}`} onClick={() => confirm(`Tirar ${x.name} da coordenação?`) && run("removeStaff", { id: x.id })}><Trash2 size={14} aria-hidden="true" /></button>}
          </div>
        ))}
        {s.requests.length > 0 && <b className="small" style={{ marginTop: 6 }}>Pedidos de acesso</b>}
        {s.requests.map((r) => (
          <div key={r.id} className="row" style={{ gap: 8, flexWrap: "wrap", background: "var(--bg)", borderRadius: 14, padding: "8px 10px", border: "1px solid var(--amber)" }}>
            <b className="grow small">{r.name}</b>
            <button type="button" className="btn btn-accent btn-sm pr" onClick={() => run("approveStaff", { id: r.id, role: "coordenador" })}>Coordenação</button>
            <button type="button" className="btn btn-soft btn-sm pr" onClick={() => run("approveStaff", { id: r.id, role: "diretor" })}>Direção</button>
            <button type="button" className="btn btn-soft btn-sm pr" onClick={() => run("denyStaff", { id: r.id })}>Recusar</button>
          </div>
        ))}
        {MODE === "server" ? (
          <button type="button" className="btn btn-soft pr" style={{ marginTop: 8 }} onClick={() => account.logout()}><LogOut size={16} aria-hidden="true" /> Sair</button>
        ) : (
          <button type="button" className="btn btn-soft pr" style={{ marginTop: 8 }} onClick={() => confirm("Voltar os dados de exemplo?") && resetDemo()}>Recomeçar o exemplo</button>
        )}
      </section>
    </div>
  );
}
