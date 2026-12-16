/* Etapa 6: Administrar a banda. */
import { useState } from "react";
import { Link } from "react-router-dom";
import { Copy, Plus, RefreshCw, RotateCcw, X } from "lucide-react";
import { BackHeader, Switch } from "../components/ui";
import { Avatar } from "../components/Avatar";
import { MODE, run, useDb } from "../data/store";
import { canAdmin, GROUP_LABEL, ROLE_LABEL } from "../data/selectors";
import type { BandFunction, BandRole, Perm, TeamGroup } from "../data/types";
import { uid } from "../../shared/ops.js";
import { DOW_LONG as DOW } from "../utils/dates";

const PERM_LABEL: Record<Perm, string> = { escalas: "Escalas", musicas: "Músicas", audio: "Áudio" };

export function Admin() {
  const db = useDb();
  if (!canAdmin(db)) return <div className="stack"><BackHeader eyebrow="BANDA" title="Sem acesso" fallback="/" /><p className="muted">Só líder e coordenação administram a banda.</p></div>;
  const now = new Date();
  const link = `${location.origin}/?convite=${db.band.inviteCode}`;
  const wa = `https://wa.me/?text=${encodeURIComponent(`Entra na banda ${db.band.name} no Banda Base: ${link} (código ${db.band.inviteCode})`)}`;

  return (
    <div className="stack" style={{ maxWidth: 820 }}>
      <BackHeader eyebrow="ADMINISTRAR" title={db.band.name} fallback="/" />

      <Section title="Convite">
        <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
          <b style={{ fontSize: 24, letterSpacing: 1 }}>{db.band.inviteCode}</b>
          <span className="grow" />
          <a className="btn btn-accent btn-sm pr" href={wa} target="_blank" rel="noreferrer">WhatsApp</a>
          <button className="btn btn-soft btn-sm pr" onClick={() => navigator.clipboard?.writeText(link)}><Copy size={16} /> Copiar link</button>
          <button className="btn btn-soft btn-sm pr" onClick={() => run("newInvite")}><RefreshCw size={16} /> Novo código</button>
        </div>
        <p className="muted small">Quem entrar com o código usa a mesma conta do app da Base Jovem.</p>
      </Section>

      <People />
      <Section title="Permissões por papel">
        {[["Montar escalas", true, true, false], ["Editar músicas", true, true, false], ["Carregar multitrack", true, true, false], ["Separar faixas com IA", true, true, false], ["Administrar a banda", true, true, false]].map(([l, a, b, c]) => (
          <div key={l as string} className="row small" style={{ gap: 8 }}>
            <span className="grow">{l as string}</span>
            {[["Líder", a], ["Coord.", b], ["Membro", c]].map(([n, v]) => <span key={n as string} style={{ width: 64, textAlign: "center", color: v ? "var(--accent)" : "var(--muted)" }}>{v ? "✓" : "—"} {n as string}</span>)}
          </div>
        ))}
        <p className="muted small">Pra dar um acesso a um membro, ligue Escalas, Músicas ou Áudio na pessoa acima. Separar com IA é sempre só de Líder e Coordenação.</p>
      </Section>
      <Functions initial={db.band.functions} />
      <Agenda />

      <Section title="Quadro do mês">
        <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
          <Link className="btn btn-soft btn-sm pr" to="/escalas">Abrir o quadro</Link>
          <button className="btn btn-accent btn-sm pr" onClick={() => { if (confirm("Preencher os buracos do mês com quem toca cada função?")) run("fillMonth", { year: now.getFullYear(), month: now.getMonth() }); }}>Preencher o mês</button>
        </div>
      </Section>

      <Identity />
      <Reports />

      <Section title="Lixeira">
        {db.trash.length === 0 && <p className="muted">Nada apagado.</p>}
        {db.trash.map((t) => (
          <div key={t.id} className="row" style={{ gap: 10 }}>
            <span className="grow ellipsis">{t.kind === "song" ? "Música" : "Escala"}: {t.title}</span>
            <button className="btn btn-soft btn-sm pr" onClick={() => run("restore", { id: t.id })}><RotateCcw size={14} /> Voltar</button>
          </div>
        ))}
        {db.trash.length > 0 && <button className="btn btn-outline-ink btn-sm pr" onClick={() => confirm("Apagar de vez?") && run("emptyTrash")}>Esvaziar</button>}
      </Section>

      {MODE === "demo" && <p className="muted small">Modo demonstração: tudo fica só neste aparelho.</p>}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card stack st" aria-label={title}>
      <h2 className="section-title" style={{ margin: 0 }}>{title}</h2>
      {children}
    </section>
  );
}

function People() {
  const db = useDb();
  return (
    <Section title={`Pessoas (${db.people.length}/${db.band.plan.maxPeople})`}>
      {db.people.map((p) => (
        <div key={p.id} className="stack" style={{ gap: 8, paddingBottom: 10, borderBottom: "1px solid var(--border)" }}>
          <div className="row" style={{ gap: 10 }}>
            <Avatar p={p} size={36} />
            <div className="grow">
              <b>{p.name}</b>
              <div className="muted small ellipsis">{p.roles.join(", ") || "Sem função ainda"}</div>
            </div>
            <select className="input" style={{ width: 150, height: 40 }} aria-label={`Papel de ${p.name}`} value={p.bandRole} onChange={(e) => run("setPerson", { id: p.id, bandRole: e.target.value as BandRole })}>
              {(Object.keys(ROLE_LABEL) as BandRole[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
            </select>
            {p.id !== db.meId && <button className="icon-btn" aria-label={`Tirar ${p.name} da banda`} onClick={() => confirm(`Tirar ${p.name} da banda?`) && run("removePerson", { id: p.id })}><X size={18} /></button>}
          </div>
          {p.bandRole === "membro" && (
            <div className="row" style={{ gap: 14, flexWrap: "wrap" }}>
              {(Object.keys(PERM_LABEL) as Perm[]).map((k) => (
                <span key={k} className="row" style={{ gap: 6 }}>
                  <Switch on={p.perms.includes(k)} label={`${PERM_LABEL[k]} para ${p.name}`} onChange={(v) => run("setPerson", { id: p.id, perms: v ? [...p.perms, k] : p.perms.filter((x) => x !== k) })} />
                  <span className="small">{PERM_LABEL[k]}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      ))}
    </Section>
  );
}

function Functions({ initial }: { initial: BandFunction[] }) {
  const [list, setList] = useState(initial);
  const [name, setName] = useState("");
  const [group, setGroup] = useState<TeamGroup>("musicos");
  const save = (l: BandFunction[]) => { setList(l); run("setFunctions", { functions: l }); };
  return (
    <Section title="Funções">
      {(["louvor", "musicos", "tecnica"] as TeamGroup[]).map((g) => (
        <div key={g}>
          <div className="eyebrow">{GROUP_LABEL[g]}</div>
          <div className="chips" style={{ marginTop: 6 }}>
            {list.filter((f) => f.group === g).map((f) => (
              <span key={f.id} className="role-chip">{f.name}<button className="role-x" aria-label={`Tirar ${f.name}`} onClick={() => save(list.filter((x) => x.id !== f.id))}><X size={14} /></button></span>
            ))}
          </div>
        </div>
      ))}
      <form className="row" style={{ gap: 8 }} onSubmit={(e) => { e.preventDefault(); if (name.trim()) { save([...list, { id: uid(), name: name.trim(), group }]); setName(""); } }}>
        <input className="input grow" placeholder="Nova função" value={name} onChange={(e) => setName(e.target.value)} />
        <select className="input" style={{ width: 130 }} value={group} onChange={(e) => setGroup(e.target.value as TeamGroup)} aria-label="Grupo">
          <option value="louvor">Louvor</option><option value="musicos">Músicos</option><option value="tecnica">Técnica</option>
        </select>
        <button className="icon-btn" aria-label="Adicionar função"><Plus size={18} /></button>
      </form>
    </Section>
  );
}

function Agenda() {
  const db = useDb();
  const [a, setA] = useState(db.agenda);
  return (
    <Section title="Agenda fixa">
      <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
        <select className="input" style={{ width: 130 }} value={a.weekday} onChange={(e) => setA({ ...a, weekday: Number(e.target.value) })} aria-label="Dia">
          {DOW.map((d, i) => <option key={i} value={i}>{d}</option>)}
        </select>
        <input className="input" style={{ width: 90 }} value={a.time} onChange={(e) => setA({ ...a, time: e.target.value })} aria-label="Começa" />
        <input className="input" style={{ width: 90 }} value={a.endTime} onChange={(e) => setA({ ...a, endTime: e.target.value })} aria-label="Termina" />
        <input className="input grow" value={a.place} onChange={(e) => setA({ ...a, place: e.target.value })} aria-label="Local" />
        <input className="input grow" value={a.title} onChange={(e) => setA({ ...a, title: e.target.value })} aria-label="Nome" />
      </div>
      <button className="btn btn-accent btn-sm pr" style={{ alignSelf: "flex-start" }} onClick={() => run("setAgenda", { agenda: a })}>Salvar agenda</button>
    </Section>
  );
}

function Identity() {
  const db = useDb();
  const [name, setName] = useState(db.band.name);
  const [mural, setMural] = useState("");
  return (
    <Section title="Identidade e mural">
      <div className="row" style={{ gap: 8 }}>
        <input className="input grow" value={name} onChange={(e) => setName(e.target.value)} aria-label="Nome da banda" />
        <button className="btn btn-soft btn-sm pr" onClick={() => run("setBand", { name, logoText: db.band.logoText ?? "" })}>Salvar</button>
      </div>
      <div className="row" style={{ gap: 8 }}>
        <input className="input grow" placeholder="Recado fixado no mural" value={mural} onChange={(e) => setMural(e.target.value)} />
        <button className="btn btn-soft btn-sm pr" onClick={() => { if (mural.trim()) { run("setMural", { text: mural.trim() }); setMural(""); } }}>Fixar</button>
      </div>
    </Section>
  );
}

function Reports() {
  const db = useDb();
  const count = new Map<string, number>();
  db.schedules.forEach((s) => s.slots.forEach((x) => count.set(x.personId, (count.get(x.personId) ?? 0) + 1)));
  const top = [...db.songs].sort((a, b) => b.timesPlayed - a.timesPlayed).slice(0, 5);
  return (
    <Section title="Relatórios">
      <div className="eyebrow">QUEM MAIS SERVIU</div>
      {db.people.map((p) => ({ p, n: count.get(p.id) ?? 0 })).sort((a, b) => b.n - a.n).map(({ p, n }) => (
        <div key={p.id} className="row" style={{ gap: 8 }}><Avatar p={p} size={24} /><span className="grow">{p.name}</span><b>{n}</b></div>
      ))}
      <div className="eyebrow" style={{ marginTop: 8 }}>MAIS TOCADAS</div>
      {top.map((s) => <div key={s.id} className="row"><span className="grow">{s.title}</span><b>{s.timesPlayed}×</b></div>)}
      <p className="muted small">Espaço usado: {db.band.plan.usedGB} de {db.band.plan.maxGB} GB</p>
    </Section>
  );
}


