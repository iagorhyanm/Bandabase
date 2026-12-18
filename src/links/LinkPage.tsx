/**
 * Os links da banda (sem login): /e/ escala do mês, /k/ kit de uma música, /r/ ensaio.
 * A pessoa digita o nome (autocompleta), opcionalmente os 4 dígitos, e fica lembrada no aparelho.
 */
import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { Check, Clock, Link2, MapPin, X } from "lucide-react";
import { link, who, type Entered, type Info, type Slot } from "../data/link";
import { matchName } from "../../shared/escala.js";
import { Logo } from "../components/Logo";
import { KitPlayer } from "../components/KitPlayer";
import { Sheet } from "../components/ui";
import { DOW_LONG, MONTH_LONG, parseIso } from "../utils/dates";

const errMsg = (e: unknown) => (e instanceof Error ? e.message : "Não deu certo. Tente de novo.");
const monthLabel = (ym: string) => MONTH_LONG[Number(ym.slice(5)) - 1];

export function LinkPage() {
  const { token = "" } = useParams();
  const [info, setInfo] = useState<Info | null>(null);
  const [err, setErr] = useState("");
  const [me, setMe] = useState<Entered | null>(null);
  const [needWho, setNeedWho] = useState(false);

  const load = async () => {
    try {
      const i = await link.info(token);
      setInfo(i);
      if (i.kind === "kit") return;
      const w = who.get();
      if (w && i.people.some((p) => p.id === w.id)) await enter(w.id, w.four);
      else setNeedWho(true);
    } catch (e) {
      setErr(errMsg(e));
    }
  };
  const enter = async (personId: string, four?: string) => {
    try {
      const r = await link.act<Entered>(token, "enter", { personId, four });
      who.set({ id: personId, four });
      setMe(r);
      setNeedWho(false);
      return "";
    } catch (e) {
      setNeedWho(true);
      return errMsg(e);
    }
  };
  const reload = async () => { if (me) await enter(me.me.id, who.get()?.four); setInfo(await link.info(token)); };
  useEffect(() => { load(); }, [token]);

  const swap = () => { who.clear(); setMe(null); setNeedWho(true); };

  return (
    <div className="link-page stack" style={{ gap: 16 }}>
      <div className="link-head st">
        <Logo mark={40} sub="Base Jovem · Comunidade 21" />
        <span className="grow" />
        <span className="link-badge"><Link2 size={13} aria-hidden="true" /> link da banda</span>
      </div>
      {err && <section className="card st"><b>{err}</b></section>}
      {!err && !info && <p className="muted" role="status">Abrindo…</p>}
      {info && needWho && <Entrar info={info} onPick={enter} />}
      {info && info.kind === "kit" && <KitView info={info} token={token} />}
      {info && me && info.kind === "month" && <MonthView info={info} me={me} token={token} onChanged={reload} onSwap={swap} />}
      {info && me && info.kind === "rehearsal" && <RehearsalView info={info} me={me} token={token} onChanged={reload} onSwap={swap} />}
    </div>
  );
}

function Swap({ name, onSwap }: { name: string; onSwap: () => void }) {
  return (
    <p className="small muted" style={{ margin: 0, textAlign: "center" }}>
      Não é {name}?{" "}
      <button type="button" onClick={onSwap} style={{ all: "unset", cursor: "pointer", color: "var(--accent)", fontWeight: 800, padding: "12px 4px" }}>Trocar</button>
    </p>
  );
}

/* ------------------------------------------------------------ quem é você */

function Entrar({ info, onPick }: { info: Info; onPick: (id: string, four?: string) => Promise<string> }) {
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<{ id: string; name: string; ask4: boolean } | null>(null);
  const [four, setFour] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const hits = useMemo(() => (q.trim() ? info.people.map((p) => ({ p, m: matchName(p.name, q) })).filter((x) => x.m).slice(0, 6) : []), [q, info.people]);
  const go = async (id: string, f?: string) => { setBusy(true); setErr(await onPick(id, f)); setBusy(false); };

  if (sel?.ask4)
    return (
      <form className="stack st" style={{ gap: 12 }} onSubmit={(e) => { e.preventDefault(); go(sel.id, four); }}>
        <h1 style={{ fontSize: 32, fontWeight: 900, letterSpacing: -1 }}>Oi, {sel.name.split(" ")[0]}!</h1>
        <p className="muted" style={{ margin: 0 }}>Digita os 4 últimos números do seu celular.</p>
        <input className="input" inputMode="numeric" autoComplete="off" maxLength={4} aria-label="4 últimos dígitos" value={four} onChange={(e) => setFour(e.target.value.replace(/\D/g, ""))} style={{ fontSize: 28, letterSpacing: 12, textAlign: "center", height: 64 }} autoFocus />
        {err && <p role="alert" style={{ color: "var(--coral)", fontWeight: 700, margin: 0 }}>{err}</p>}
        <button type="submit" className="btn btn-accent pr" disabled={four.length !== 4 || busy}>Entrar</button>
        <button type="button" className="btn btn-soft pr" onClick={() => { setSel(null); setErr(""); }}>Não sou eu</button>
      </form>
    );

  return (
    <div className="stack st" style={{ gap: 12 }}>
      <div className="eyebrow" style={{ fontSize: 11 }}>{info.kind === "month" ? `ESCALA DE ${monthLabel(info.ym!).toUpperCase()}` : "ENSAIO"}</div>
      <h1 style={{ fontSize: 34, fontWeight: 900, letterSpacing: -1.2, lineHeight: 1.05 }}>Quem é você<span className="dot-g">?</span></h1>
      <p className="muted" style={{ margin: 0 }}>Começa a digitar seu nome e toca nele.</p>
      <input className="input" aria-label="Seu nome" placeholder="Seu nome" value={q} onChange={(e) => setQ(e.target.value)} autoFocus style={{ height: 56, fontSize: 18 }} autoComplete="off" />
      <div className="ac-list" role="listbox" aria-label="Nomes">
        {hits.map(({ p, m }) => (
          <button key={p.id} type="button" role="option" aria-selected={false} className="ac-item pr" disabled={busy} onClick={() => (p.ask4 ? setSel(p) : go(p.id))}>
            <span>
              {p.name.slice(0, m!.start)}
              <mark>{p.name.slice(m!.start, m!.end)}</mark>
              {p.name.slice(m!.end)}
            </span>
          </button>
        ))}
        {q.trim() && !hits.length && <p className="small muted">Não achei esse nome. Fala com {info.coord}.</p>}
      </div>
      {err && <p role="alert" style={{ color: "var(--coral)", fontWeight: 700, margin: 0 }}>{err}</p>}
    </div>
  );
}

/* ------------------------------------------------------------ escala do mês */

function MonthView({ info, me, token, onChanged, onSwap }: { info: Info; me: Entered; token: string; onChanged: () => Promise<void>; onSwap: () => void }) {
  const ym = info.ym!;
  if (info.status === "enviada") return <MinhaEscala info={info} me={me} token={token} onChanged={onChanged} onSwap={onSwap} />;
  if (info.closed)
    return (
      <section className="stack st" style={{ gap: 10 }}>
        <div className="eyebrow" style={{ fontSize: 11 }}>ESCALA DE {monthLabel(ym).toUpperCase()}</div>
        <h1 style={{ fontSize: 30, fontWeight: 900 }}>O prazo acabou.</h1>
        <p className="muted">{info.coord} já está montando a escala. Quando sair, ela aparece neste mesmo link. Precisa avisar algo? Fala direto com {info.coord}.</p>
        <Swap name={me.me.name} onSwap={onSwap} />
      </section>
    );
  return <Disponibilidade info={info} me={me} token={token} onChanged={onChanged} onSwap={onSwap} />;
}

function Disponibilidade({ info, me, token, onChanged, onSwap }: { info: Info; me: Entered; token: string; onChanged: () => Promise<void>; onSwap: () => void }) {
  const ym = info.ym!;
  const [off, setOff] = useState<string[]>(me.unavail ?? []);
  const [reason, setReason] = useState(me.reason ?? "");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [y, mo] = ym.split("-").map(Number);
  const firstDow = new Date(y, mo - 1, 1).getDay();
  const days = new Date(y, mo, 0).getDate();
  const sats = new Set(info.saturdays);

  const send = async () => {
    setBusy(true);
    setErr("");
    try {
      await link.act(token, "unavailable", { personId: me.me.id, four: who.get()?.four, dates: off, reason });
      await onChanged();
      setDone(true);
    } catch (e) {
      setErr(errMsg(e));
    }
    setBusy(false);
  };

  if (done)
    return (
      <section className="stack st" style={{ gap: 12, textAlign: "center", alignItems: "center", paddingTop: 30 }}>
        <span className="play pop" aria-hidden="true"><Check size={34} /></span>
        <h1 style={{ fontSize: 30, fontWeight: 900 }}>Pronto, {info.coord} recebeu!</h1>
        <p className="muted" style={{ margin: 0 }}>{off.length ? `Você não pode em ${off.length} sábado${off.length > 1 ? "s" : ""}: ${off.map((d) => Number(d.slice(8))).join(", ")}.` : "Você pode em todos os sábados."} Quando a escala sair, ela aparece neste mesmo link.</p>
        <button type="button" className="btn btn-soft pr" onClick={() => setDone(false)}>Mudar minha resposta</button>
        <Swap name={me.me.name} onSwap={onSwap} />
      </section>
    );

  return (
    <div className="stack st" style={{ gap: 14 }}>
      <div>
        <div className="eyebrow" style={{ fontSize: 11 }}>ESCALA DE {monthLabel(ym).toUpperCase()}</div>
        <h1 style={{ fontSize: 30, fontWeight: 900, letterSpacing: -1, lineHeight: 1.05, marginTop: 6 }}>
          Oi, {me.me.name}!<br />
          <span style={{ color: "#FFB199" }}>Quais sábados você não pode?</span>
        </h1>
        <p className="muted" style={{ margin: "8px 0 0" }}>Toca nos dias que você <b style={{ color: "var(--text)" }}>não pode</b>. O resto {info.coord} conta que você pode. Responde até dia {Number(info.deadline!.slice(8))}.</p>
      </div>
      <section className="card" aria-label="Calendário">
        <div className="row" style={{ marginBottom: 10 }}>
          <b className="grow" style={{ fontSize: 17 }}>{monthLabel(ym).replace(/^./, (c) => c.toUpperCase())} {y}</b>
          <span className="small muted" style={{ fontWeight: 700 }}>{off.length} sábado{off.length === 1 ? "" : "s"} marcado{off.length === 1 ? "" : "s"}</span>
        </div>
        <div className="cal">
          {["D", "S", "T", "Q", "Q", "S", "S"].map((l, i) => <span key={i} className="dow" style={i === 6 ? { color: "var(--accent)" } : undefined}>{l}</span>)}
          {Array.from({ length: firstDow }, (_, i) => <span key={`e${i}`} />)}
          {Array.from({ length: days }, (_, i) => {
            const iso = `${ym}-${String(i + 1).padStart(2, "0")}`;
            if (!sats.has(iso)) return <span key={iso}>{i + 1}</span>;
            const isOff = off.includes(iso);
            return (
              <button key={iso} type="button" aria-pressed={isOff} aria-label={`Sábado ${i + 1}: ${isOff ? "não posso" : "posso"}`} className={`pr${isOff ? " off" : ""}`} onClick={() => setOff(isOff ? off.filter((d) => d !== iso) : [...off, iso])}>
                {i + 1}
              </button>
            );
          })}
        </div>
        <div className="row small muted" style={{ marginTop: 12, gap: 14, fontWeight: 700 }}>
          <span className="row" style={{ gap: 6 }}><span style={{ width: 12, height: 12, borderRadius: 3, border: "1.5px solid var(--accent)" }} /> Posso</span>
          <span className="row" style={{ gap: 6 }}><span style={{ width: 12, height: 12, borderRadius: 3, background: "var(--coral)" }} /> Não posso</span>
        </div>
      </section>
      <div className="field">
        <label htmlFor="mt">Quer contar o motivo? (opcional)</label>
        <input id="mt" className="input" maxLength={140} value={reason} onChange={(e) => setReason(e.target.value)} style={{ height: 52 }} />
      </div>
      {err && <p role="alert" style={{ color: "var(--coral)", fontWeight: 700, margin: 0 }}>{err}</p>}
      <button type="button" className="btn btn-accent pr" style={{ height: 58, fontSize: 17 }} disabled={busy} onClick={send}>
        <Check size={18} aria-hidden="true" /> {off.length ? `Enviar: não posso em ${off.length}` : "Enviar: posso em todos"}
      </button>
      <Swap name={me.me.name} onSwap={onSwap} />
    </div>
  );
}

function MinhaEscala({ info, me, token, onChanged, onSwap }: { info: Info; me: Entered; token: string; onChanged: () => Promise<void>; onSwap: () => void }) {
  const mine = me.schedule ?? [];
  const [no, setNo] = useState<Slot | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const answer = async (date: string | undefined, ok: boolean, r = "") => {
    setBusy(true);
    setErr("");
    try {
      await link.act(token, "answer", { personId: me.me.id, four: who.get()?.four, date, ok, reason: r });
      await onChanged();
      setNo(null);
      setReason("");
    } catch (e) {
      setErr(errMsg(e));
    }
    setBusy(false);
  };
  const pending = mine.filter((x) => x.status === "pendente").length;

  return (
    <div className="stack st" style={{ gap: 14 }}>
      <div>
        <div className="eyebrow" style={{ fontSize: 11 }}>ESCALA DE {monthLabel(info.ym!).toUpperCase()}</div>
        <h1 style={{ fontSize: 32, fontWeight: 900, letterSpacing: -1, marginTop: 6 }}>Oi, {me.me.name}<span className="dot-g">.</span></h1>
        <p className="muted" style={{ margin: "6px 0 0" }}>{mine.length ? `Você está em ${mine.length} sábado${mine.length > 1 ? "s" : ""}. ${info.settings.time} · ${info.settings.place}.` : "Você não está na escala desse mês. Valeu!"}</p>
      </div>
      {mine.map((x) => {
        const d = parseIso(x.date);
        return (
          <section key={x.date} className="card stack" style={{ gap: 10, borderColor: x.status === "confirmou" ? "rgba(79,209,197,.5)" : x.status === "nao_pode" ? "var(--coral)" : undefined }} aria-label={`Sábado ${d.getDate()}`}>
            <div className="row">
              <span className="keybox" style={{ background: "var(--surface-2)", color: "var(--text)" }}><small>SÁB</small>{d.getDate()}</span>
              <div className="grow">
                <b style={{ fontSize: 18 }}>{x.role}</b>
                <div className="small muted">{d.getDate()} de {MONTH_LONG[d.getMonth()]}</div>
              </div>
              {x.status === "confirmou" && <span className="pill teal"><Check size={13} aria-hidden="true" /> Vou</span>}
              {x.status === "nao_pode" && <span className="pill coral">Não posso</span>}
            </div>
            {x.mates.length > 0 && <div className="small muted">Com {x.mates.map((m) => `${m.name} (${m.role})`).join(", ")}</div>}
            {x.status === "nao_pode" && x.reason && <div className="small" style={{ color: "var(--coral)" }}>“{x.reason}”</div>}
            <div className="row" style={{ gap: 8 }}>
              <button type="button" className={`btn pr grow ${x.status === "confirmou" ? "btn-soft" : "btn-accent"}`} disabled={busy || x.status === "confirmou"} onClick={() => answer(x.date, true)}><Check size={16} aria-hidden="true" /> OK, vou</button>
              <button type="button" className="btn btn-soft pr grow" disabled={busy || x.status === "nao_pode"} onClick={() => setNo(x)}><X size={16} aria-hidden="true" /> Não posso</button>
            </div>
          </section>
        );
      })}
      {pending > 1 && <button type="button" className="btn btn-accent pr" style={{ height: 56 }} disabled={busy} onClick={() => answer(undefined, true)}><Check size={18} aria-hidden="true" /> Confirmar todos</button>}
      {err && <p role="alert" style={{ color: "var(--coral)", fontWeight: 700, margin: 0 }}>{err}</p>}
      <Swap name={me.me.name} onSwap={onSwap} />
      <Sheet open={!!no} onClose={() => setNo(null)} title="Não pode? Conta o motivo">
        <form className="stack" style={{ gap: 12 }} onSubmit={(e) => { e.preventDefault(); answer(no!.date, false, reason); }}>
          <p className="small muted" style={{ margin: 0 }}>{info.coord} vai procurar alguém pra trocar com você.</p>
          <input className="input" aria-label="Motivo" required maxLength={140} placeholder="Ex.: viagem com a família" value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />
          <button type="submit" className="btn pr" style={{ background: "var(--coral)", color: "var(--accent-ink)" }} disabled={busy}>Avisar que não posso</button>
        </form>
      </Sheet>
    </div>
  );
}

/* ------------------------------------------------------------ ensaio e kit */

function RehearsalView({ info, me, token, onChanged, onSwap }: { info: Info; me: Entered; token: string; onChanged: () => Promise<void>; onSwap: () => void }) {
  const r = info.rehearsal!;
  const songs = info.songs ?? [];
  const [i, setI] = useState(0);
  const [busy, setBusy] = useState(false);
  const d = parseIso(r.date);
  const dow = DOW_LONG[d.getDay()];
  const go = async (v: boolean) => {
    setBusy(true);
    try {
      await link.act(token, "going", { personId: me.me.id, four: who.get()?.four, going: v });
      await onChanged();
    } catch { /* toast não existe aqui; o botão volta */ }
    setBusy(false);
  };
  return (
    <div className="stack st" style={{ gap: 14 }}>
      <div>
        <div className="eyebrow" style={{ fontSize: 11, color: "var(--teal)" }}>{(r.title || `Ensaio de ${dow.replace("-feira", "")}`).toUpperCase()}</div>
        <h1 style={{ fontSize: 32, fontWeight: 900, letterSpacing: -1, marginTop: 6 }}>{d.getDate()} de {MONTH_LONG[d.getMonth()]}<span className="dot-g">.</span></h1>
        <div className="row" style={{ gap: 6, flexWrap: "wrap", marginTop: 8 }}>
          <span className="pill"><Clock size={13} aria-hidden="true" /> {r.time}</span>
          {r.place && <span className="pill"><MapPin size={13} aria-hidden="true" /> {r.place.split("·")[0].trim()}</span>}
          <span className="pill">{songs.length} música{songs.length === 1 ? "" : "s"}</span>
        </div>
      </div>
      {me.canConfirm && (
        <button type="button" className={`btn pr ${me.going ? "btn-soft" : "btn-accent"}`} style={{ height: 54 }} disabled={busy} onClick={() => go(!me.going)}>
          {me.going ? <><Check size={18} aria-hidden="true" /> Você vai · tocar pra desmarcar</> : <>Vou no ensaio</>}
        </button>
      )}
      {songs.length > 0 && <KitPlayer songs={songs} tk={token} index={i} onIndex={setI} showMaterials={r.opts.cifras} />}
      {songs.length > 0 && (
        <section className="stack" style={{ gap: 8 }} aria-label="Ordem do ensaio">
          <div className="eyebrow" style={{ fontSize: 11, color: "var(--text-muted)" }}>ORDEM DO ENSAIO</div>
          {songs.map((x, j) => (
            <button key={x.id} type="button" className={`order pr${i === j ? " on" : ""}`} aria-current={i === j} onClick={() => setI(j)}>
              <span className="n">{j + 1}</span>
              <span className="grow"><b style={{ display: "block" }}>{x.name}</b><span className="small muted">Tom {x.key}{x.bpm ? ` · ${x.bpm} BPM` : ""}{r.opts.kits ? ` · ${x.parts.length} partes` : ""}</span></span>
            </button>
          ))}
        </section>
      )}
      <Swap name={me.me.name} onSwap={onSwap} />
    </div>
  );
}

function KitView({ info, token }: { info: Info; token: string }) {
  const [i, setI] = useState(0);
  return (
    <div className="stack st" style={{ gap: 14 }}>
      <div className="eyebrow" style={{ fontSize: 11 }}>KIT DA MÚSICA</div>
      <KitPlayer songs={[info.song!]} tk={token} index={i} onIndex={setI} />
    </div>
  );
}
