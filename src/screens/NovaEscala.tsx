/* Etapa 6: Nova escala, um passo de cada vez. Também edita (?editar=id) e já abre num dia (?data=). */
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { AlertTriangle, Check, Trash2, X } from "lucide-react";
import { BackHeader, Switch } from "../components/ui";
import { Avatar } from "../components/Avatar";
import { getDb, run, useDb } from "../data/store";
import { canEditSchedules, GROUP_LABEL, personById, songById } from "../data/selectors";
import type { Schedule, ScheduleKind, TeamGroup } from "../data/types";
import { uid, DEFAULT_SCRIPT } from "../../shared/ops.js";
import { isoDate, nextWeekday, parseIso } from "../utils/dates";

const STEPS = ["Quando e onde", "Músicas", "Ministro(a)", "Músicos", "Técnica e mídia", "Revisar"];
const STEP_GROUP: (TeamGroup | null)[] = [null, null, "louvor", "musicos", "tecnica", null];

function blank(date?: string): Schedule {
  const s = getDb();
  return {
    id: "", kind: "culto", title: s.agenda.title, date: date || isoDate(nextWeekday(new Date(), s.agenda.weekday)),
    time: s.agenda.time, endTime: s.agenda.endTime, place: s.agenda.place, outfit: null,
    songs: [], slots: [], script: DEFAULT_SCRIPT.map((x: { time: string; title: string; who: string }) => ({ ...x })), playlist: "",
  };
}

export function NovaEscala() {
  const db = useDb();
  const nav = useNavigate();
  const [q] = useSearchParams();
  const editId = q.get("editar");
  const [sc, setSc] = useState<Schedule>(() => {
    const ex = editId && getDb().schedules.find((x) => x.id === editId);
    return ex ? structuredClone(ex) : blank(q.get("data") ?? undefined);
  });
  const [step, setStep] = useState(0);
  const [notify, setNotify] = useState(true);
  const [err, setErr] = useState("");
  const set = (p: Partial<Schedule>) => setSc((x) => ({ ...x, ...p }));

  if (!canEditSchedules(db)) return <div className="stack"><BackHeader eyebrow="ESCALAS" title="Sem acesso" fallback="/escalas" /><p className="muted">Só quem tem permissão de escalas monta escala.</p></div>;

  const group = STEP_GROUP[step];
  const off = (pid: string) => personById(db, pid)?.unavailable.includes(sc.date);

  const publish = () => {
    if (!sc.date) return setErr("Escolha a data.");
    run("saveSchedule", { schedule: { ...sc, id: sc.id || uid() }, notify });
    nav(`/escalas`, { replace: true });
  };

  return (
    <div className="stack" style={{ maxWidth: 760 }}>
      <BackHeader eyebrow={editId ? "EDITAR ESCALA" : "NOVA ESCALA"} title={STEPS[step]} fallback="/escalas" />
      <div className="progress" aria-label={`Passo ${step + 1} de ${STEPS.length}`}><div style={{ transform: `scaleX(${(step + 1) / STEPS.length})` }} /></div>
      <div className="chips" role="tablist">
        {STEPS.map((s, i) => (
          <button key={s} role="tab" aria-selected={i === step} className={`chip${i === step ? " on" : ""}`} onClick={() => setStep(i)}>{i + 1}. {s}</button>
        ))}
      </div>

      {step === 0 && (
        <div className="card stack">
          <div className="chips">
            {(["culto", "ensaio", "evento"] as ScheduleKind[]).map((k) => (
              <button key={k} className={`chip${sc.kind === k ? " on" : ""}`} onClick={() => set({ kind: k })}>{k === "culto" ? "Culto" : k === "ensaio" ? "Ensaio" : "Evento"}</button>
            ))}
          </div>
          <Field label="Nome"><input className="input" value={sc.title} onChange={(e) => set({ title: e.target.value })} /></Field>
          <div className="row" style={{ gap: 10 }}>
            <Field label="Data"><input className="input" type="date" value={sc.date} onChange={(e) => set({ date: e.target.value })} /></Field>
            <Field label="Começa"><input className="input" value={sc.time} onChange={(e) => set({ time: e.target.value })} /></Field>
            <Field label="Termina"><input className="input" value={sc.endTime} onChange={(e) => set({ endTime: e.target.value })} /></Field>
          </div>
          <Field label="Local"><input className="input" value={sc.place} onChange={(e) => set({ place: e.target.value })} /></Field>
          <Field label="Roupa (opcional)"><input className="input" placeholder="Ex.: preto e verde" value={sc.outfit?.label ?? ""} onChange={(e) => set({ outfit: e.target.value ? { label: e.target.value, colors: sc.outfit?.colors ?? [] } : null })} /></Field>
          <Field label="Playlist (link)"><input className="input" value={sc.playlist} onChange={(e) => set({ playlist: e.target.value })} /></Field>
        </div>
      )}

      {step === 1 && (
        <div className="card stack">
          {sc.songs.map((it, i) => {
            const song = songById(db, it.songId);
            return (
              <div key={i} className="row" style={{ gap: 10 }}>
                <b className="grow ellipsis">{i + 1}. {song?.title ?? "Música apagada"}</b>
                <input className="input" style={{ width: 70 }} aria-label="Tom" value={it.key} onChange={(e) => set({ songs: sc.songs.map((x, j) => (j === i ? { ...x, key: e.target.value } : x)) })} />
                <button className="icon-btn" aria-label="Tirar" onClick={() => set({ songs: sc.songs.filter((_, j) => j !== i) })}><X size={18} /></button>
              </div>
            );
          })}
          <select className="input" value="" aria-label="Adicionar música" onChange={(e) => { const s = songById(db, e.target.value); if (s) set({ songs: [...sc.songs, { songId: s.id, key: s.key, singer: "" }] }); }}>
            <option value="">+ Adicionar música do repertório</option>
            {db.songs.filter((s) => !sc.songs.some((x) => x.songId === s.id)).map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
          </select>
        </div>
      )}

      {group && (
        <div className="card stack">
          {db.band.functions.filter((f) => f.group === group).map((f) => {
            const slot = sc.slots.find((x) => x.fn === f.id);
            return (
              <div key={f.id} className="row" style={{ gap: 10 }}>
                <b style={{ width: 120 }}>{f.name}</b>
                <select className="input grow" aria-label={f.name} value={slot?.personId ?? ""} onChange={(e) => {
                  const pid = e.target.value;
                  const rest = sc.slots.filter((x) => x.fn !== f.id);
                  set({ slots: pid ? [...rest, { id: slot?.id ?? uid(), fn: f.id, group, role: f.name, personId: pid, status: slot?.personId === pid ? slot.status : "pendente" }] : rest });
                }}>
                  <option value="">Ninguém</option>
                  {db.people.map((p) => <option key={p.id} value={p.id}>{p.name}{p.roles.includes(f.name) ? " ★" : ""}{p.unavailable.includes(sc.date) ? " (não pode)" : ""}</option>)}
                </select>
                {slot && off(slot.personId) && <AlertTriangle size={18} color="var(--coral)" aria-label="Não pode nesse dia" />}
              </div>
            );
          })}
          <p className="muted small">★ já toca essa função. Quem marcou o dia como "não posso" aparece com aviso.</p>
        </div>
      )}

      {step === 5 && (
        <div className="card stack">
          <b style={{ fontSize: 20 }}>{sc.title}</b>
          <span className="muted">{parseIso(sc.date).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })} · {sc.time}{sc.endTime ? `–${sc.endTime}` : ""} · {sc.place}</span>
          <span>{sc.songs.length} música(s)</span>
          {(["louvor", "musicos", "tecnica"] as TeamGroup[]).map((g) => (
            <div key={g}>
              <div className="eyebrow">{GROUP_LABEL[g]}</div>
              {sc.slots.filter((x) => x.group === g).map((x) => {
                const p = personById(db, x.personId);
                return p ? <div key={x.id} className="row" style={{ gap: 8, marginTop: 6 }}><Avatar p={p} size={26} /> {p.name} · <span className="muted">{x.role}</span>{off(p.id) && <span style={{ color: "var(--coral)" }}> · não pode nesse dia</span>}</div> : null;
              })}
            </div>
          ))}
          <div className="row"><span className="grow">Avisar a banda na Conversa</span><Switch on={notify} onChange={setNotify} label="Avisar a banda" /></div>
          {err && <p style={{ color: "var(--coral)" }}>{err}</p>}
        </div>
      )}

      <div className="row" style={{ gap: 10 }}>
        {editId && (
          <button className="btn btn-soft pr" onClick={() => { if (confirm("Apagar esta escala? Ela vai pra Lixeira.")) { run("deleteSchedule", { id: editId }); nav("/escalas", { replace: true }); } }}>
            <Trash2 size={16} /> Apagar
          </button>
        )}
        <span className="grow" />
        {step > 0 && <button className="btn btn-outline-ink pr" onClick={() => setStep(step - 1)}>Voltar</button>}
        {step < 5 ? (
          <button className="btn btn-accent pr" onClick={() => setStep(step + 1)}>Próximo</button>
        ) : (
          <button className="btn btn-gradient pr" onClick={publish}><Check size={18} /> {editId ? "Salvar" : "Publicar escala"}</button>
        )}
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="stack grow" style={{ gap: 6 }}>
      <span className="muted small">{label}</span>
      {children}
    </label>
  );
}


