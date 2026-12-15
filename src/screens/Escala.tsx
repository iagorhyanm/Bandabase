/**
 * B3 · Escala do sábado (celular) e 3 · Escala (PC e iPad).
 * Horário, local, minha função, cor da roupa, músicas, equipe, roteiro, playlist, Pedir troca e Confirmar.
 */
import { useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { Check, Clock, FileText, MapPin, MessageCircle, MoreHorizontal, Pencil, Play, Youtube } from "lucide-react";
import { Avatar } from "../components/Avatar";
import { BackHeader, BackButton, Sheet, StatusPill, Tabs } from "../components/ui";
import { db, useDb } from "../data/store";
import {
  canEditSchedules, GROUP_COLOR, GROUP_LABEL, KIND_LABEL, mySlot, peopleIn, personById, readiness, rehearsedBy, songById, STATUS_LABEL,
} from "../data/selectors";
import type { DbState, Schedule } from "../data/types";
import { DOW_LONG, MONTH_LONG, parseIso, relTime, shortDay } from "../utils/dates";
import { useLayout } from "../utils/useLayout";

export function Escala() {
  const { id = "" } = useParams();
  const s = useDb();
  const layout = useLayout();
  const sc = s.schedules.find((x) => x.id === id);
  if (!sc) return <Navigate to="/escalas" replace />;
  return layout === "phone" ? <EscalaPhone s={s} sc={sc} /> : <EscalaWide s={s} sc={sc} />;
}

const timeRange = (sc: Schedule) => (sc.endTime ? `${sc.time} – ${sc.endTime}` : sc.time);

/* ---------------------------------------------------------------- celular */

function EscalaPhone({ s, sc }: { s: DbState; sc: Schedule }) {
  const [tab, setTab] = useState<"songs" | "team" | "plan">("songs");
  const msgs = s.messages.filter((m) => m.channel === sc.id).length;
  const mine = mySlot(s, sc);
  const editor = canEditSchedules(s);

  return (
    <div className="stack">
      <BackHeader
        eyebrow={`${KIND_LABEL[sc.kind]} · ${shortDay(sc.date).toUpperCase()}`}
        title={sc.title}
        fallback="/escalas"
        right={
          editor ? (
            <Link to={`/escalas/nova?editar=${sc.id}`} className="icon-btn pr" aria-label="Editar escala">
              <Pencil size={18} aria-hidden="true" />
            </Link>
          ) : undefined
        }
      />
      <div className="row st" style={{ gap: 8, flexWrap: "wrap" }}>
        <span className="info-chip">
          <Clock size={14} aria-hidden="true" />
          {timeRange(sc)}
        </span>
        <span className="info-chip">
          <MapPin size={14} aria-hidden="true" />
          {sc.place}
        </span>
        {mine && (
          <Link to={`/conversa/${sc.id}`} className="info-chip pr" style={{ background: "var(--accent)", color: "var(--accent-ink)", borderColor: "var(--accent)" }}>
            <MessageCircle size={14} aria-hidden="true" />
            Conversa ({msgs})
          </Link>
        )}
      </div>

      {mine && <MyBar s={s} sc={sc} variant="card" />}
      {sc.outfit && <Outfit sc={sc} />}

      <div className="st">
        <Tabs
          label="Partes da escala"
          value={tab}
          onChange={setTab}
          items={[
            { id: "songs", label: "Músicas" },
            { id: "team", label: "Equipe" },
            { id: "plan", label: "Roteiro" },
          ]}
        />
      </div>
      <div className="st">
        {tab === "songs" && <Songs s={s} sc={sc} variant="phone" />}
        {tab === "team" && <Team s={s} sc={sc} />}
        {tab === "plan" && <Plan sc={sc} />}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- PC e iPad */

function EscalaWide({ s, sc }: { s: DbState; sc: Schedule }) {
  const d = parseIso(sc.date);
  const mine = mySlot(s, sc);
  const editor = canEditSchedules(s);
  const layout = useLayout();
  const eyebrow = `${KIND_LABEL[sc.kind]} · ${DOW_LONG[d.getDay()]}, ${d.getDate()} de ${MONTH_LONG[d.getMonth()]} · ${sc.time} · ${sc.place}`.toUpperCase();

  return (
    <div className="stack" style={{ gap: 18 }}>
      <header className="row st" style={{ gap: 14 }}>
        <BackButton fallback="/escalas" />
        <div className="grow">
          <div className="eyebrow" style={{ fontSize: 12 }}>
            {eyebrow}
          </div>
          <h1 className="page-title" style={{ fontSize: 32 }}>
            {sc.title}
          </h1>
        </div>
        {sc.outfit && <Outfit sc={sc} compact />}
        {editor && (
          <Link to={`/escalas/nova?editar=${sc.id}`} className="btn btn-soft pr" style={{ height: 46, borderRadius: 23, fontSize: 14 }}>
            Editar
          </Link>
        )}
      </header>
      {mine && <MyBar s={s} sc={sc} variant="banner" />}
      <div style={{ display: "grid", gridTemplateColumns: layout === "pc" ? "repeat(3, minmax(0, 1fr))" : "repeat(2, minmax(0, 1fr))", gap: 14, alignItems: "start" }}>
        <section className="card st" aria-label="Músicas">
          <Songs s={s} sc={sc} variant="wide" />
        </section>
        <section className="card st" aria-label="Equipe">
          <h2 className="section-title" style={{ marginBottom: 10 }}>
            Equipe
          </h2>
          <Team s={s} sc={sc} compact />
        </section>
        <div className="stack" style={{ gap: 14 }}>
          <section className="card st" aria-label="Roteiro">
            <h2 className="section-title" style={{ marginBottom: 10 }}>
              Roteiro
            </h2>
            <Plan sc={sc} compact />
          </section>
          {mine && <ScheduleChat s={s} sc={sc} />}
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- peças */

function MyBar({ s, sc, variant }: { s: DbState; sc: Schedule; variant: "card" | "banner" }) {
  const slot = mySlot(s, sc);
  if (!slot) return null;
  const ok = slot.status === "confirmado";
  const no = slot.status === "nao";
  const action = ok ? (
    <button type="button" className="btn btn-sm pr" style={{ height: 40, background: variant === "banner" ? "var(--accent-ink)" : "var(--surface-2)", color: "var(--accent)" }} onClick={() => db.requestSwap(sc.id)}>
      Pedir troca
    </button>
  ) : (
    <button
      type="button"
      className="btn btn-sm pr"
      style={{ height: 40, background: variant === "banner" ? "var(--accent-ink)" : "var(--accent)", color: variant === "banner" ? "var(--accent)" : "var(--accent-ink)" }}
      onClick={() => db.setMyStatus(sc.id, "confirmado")}
    >
      {variant === "banner" ? "Confirmar presença" : "Confirmar"}
    </button>
  );

  if (variant === "banner") {
    return (
      <div className="hero st row" style={{ flexDirection: "row", borderRadius: 22, padding: "12px 12px 12px 18px", gap: 12 }} role="status">
        <span className="grow" style={{ fontWeight: 800, fontSize: 16 }}>
          Você está no {slot.role.toLowerCase()} · {STATUS_LABEL[slot.status]}
        </span>
        {no && (
          <button type="button" className="btn btn-sm btn-outline-ink pr" style={{ height: 40 }} onClick={() => db.setMyStatus(sc.id, "pendente")}>
            Desfazer
          </button>
        )}
        {action}
      </div>
    );
  }
  return (
    <div className="card st row" style={{ padding: "10px 10px 10px 14px" }} role="status">
      <span className="grow" style={{ fontWeight: 800, fontSize: 14 }}>
        Você: <span style={{ color: "var(--accent)" }}>{slot.role}</span> · {STATUS_LABEL[slot.status]}
      </span>
      {no && (
        <button type="button" className="btn btn-sm btn-soft pr" style={{ height: 40 }} onClick={() => db.setMyStatus(sc.id, "pendente")}>
          Desfazer
        </button>
      )}
      {!no && !ok && (
        <button type="button" className="btn btn-sm btn-soft pr" style={{ height: 40 }} onClick={() => db.setMyStatus(sc.id, "nao")}>
          Não posso
        </button>
      )}
      {action}
    </div>
  );
}

function Outfit({ sc, compact = false }: { sc: Schedule; compact?: boolean }) {
  if (!sc.outfit) return null;
  return (
    <div className="row st" style={{ gap: 8 }} aria-label={`Cor da roupa: ${sc.outfit.label}`} role="img">
      <span className="muted small" style={{ fontWeight: 700 }}>
        {compact ? "Roupa" : "Cor da roupa"}
      </span>
      {sc.outfit.colors.map((c) => (
        <span key={c} style={{ width: compact ? 20 : 26, height: compact ? 20 : 26, borderRadius: "50%", background: c, border: "2px solid var(--border)" }} />
      ))}
      {!compact && <span style={{ fontWeight: 700, fontSize: 13 }}>{sc.outfit.label}</span>}
    </div>
  );
}

function Songs({ s, sc, variant }: { s: DbState; sc: Schedule; variant: "phone" | "wide" }) {
  const [menu, setMenu] = useState<string | null>(null);
  const ready = readiness(s, sc);
  const total = peopleIn(s, sc).length;
  const label = `banda ${Math.round(ready * 100)}% pronta`;
  const menuSong = menu ? songById(s, menu) : undefined;

  if (!sc.songs.length) {
    return (
      <div className="stack" style={{ gap: 8 }}>
        {variant === "wide" && <h2 className="section-title">Músicas</h2>}
        <p className="muted" style={{ margin: 0 }}>
          Ainda sem músicas nesta escala.
        </p>
      </div>
    );
  }

  return (
    <div className="stack" style={{ gap: 10 }}>
      {variant === "wide" ? (
        <div className="row" style={{ justifyContent: "space-between" }}>
          <h2 className="section-title">Músicas</h2>
          <span aria-live="polite" style={{ fontSize: 12, fontWeight: 800, color: "var(--teal)" }}>
            {label}
          </span>
        </div>
      ) : (
        <div className="row" style={{ gap: 10 }}>
          <div className="progress grow" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(ready * 100)}>
            <div style={{ transform: `scaleX(${ready})` }} />
          </div>
          <span aria-live="polite" style={{ fontSize: 12, fontWeight: 800, color: "var(--teal)" }}>
            {label}
          </span>
        </div>
      )}
      {sc.songs.map((it, i) => {
        const song = songById(s, it.songId);
        const n = rehearsedBy(s, sc.id, it.songId).length;
        return (
          <div key={it.songId} className="row" style={{ padding: 10, borderRadius: 16, background: variant === "wide" ? "var(--bg)" : "var(--surface)", border: "1px solid var(--border)", gap: 10 }}>
            <span style={{ width: 22, textAlign: "center", color: "var(--text-muted)", fontWeight: 800 }} aria-hidden="true">
              {i + 1}
            </span>
            <Link to={`/musicas/${it.songId}`} className="grow" style={{ display: "flex", flexDirection: "column", color: "var(--text)", textDecoration: "none", minWidth: 0 }}>
              <span className="ellipsis" style={{ fontWeight: 700, fontSize: 14 }}>
                {song?.title ?? "Música"}
              </span>
              <span className="small muted">
                <b style={{ color: "var(--accent)" }}>Tom {it.key}</b> · Canta: {it.singer}
              </span>
            </Link>
            <span style={{ fontSize: 11, fontWeight: 800, color: "var(--teal)", background: "rgba(79,209,197,.12)", padding: "3px 7px", borderRadius: 8, whiteSpace: "nowrap" }}>
              {n}/{total} ensaiaram
            </span>
            {variant === "wide" ? (
              <Link
                to={song?.hasMultitrack ? `/estudio/${it.songId}` : `/musicas/${it.songId}`}
                className="mini-btn pr"
                style={{ background: "var(--surface-2)", color: "var(--accent)", border: 0 }}
                aria-label={song?.hasMultitrack ? `Ensaiar ${song.title} no Estúdio` : `Abrir ${song?.title ?? "música"}`}
              >
                <Play size={14} fill="currentColor" aria-hidden="true" />
              </Link>
            ) : (
              <button type="button" className="mini-btn pr" style={{ background: "var(--surface-2)", border: 0 }} aria-label={`Mais opções de ${song?.title ?? "música"}`} onClick={() => setMenu(it.songId)}>
                <MoreHorizontal size={16} aria-hidden="true" />
              </button>
            )}
          </div>
        );
      })}
      {sc.playlist && (
        <a href={sc.playlist} target="_blank" rel="noreferrer" className="btn btn-soft pr" style={{ background: "transparent", border: "1px solid var(--border)", height: 48 }}>
          <Youtube size={18} color="var(--coral)" aria-hidden="true" />
          Playlist no YouTube
        </a>
      )}
      <Sheet open={!!menu} onClose={() => setMenu(null)} title={menuSong?.title ?? ""}>
        {menu && menuSong && (
          <div className="stack" style={{ gap: 8 }}>
            {menuSong.hasMultitrack && (
              <Link to={`/estudio/${menu}`} className="list-card pr" style={{ padding: 14 }}>
                <Play size={18} color="var(--accent)" aria-hidden="true" /> Ensaiar no Estúdio
              </Link>
            )}
            <Link to={`/musicas/${menu}`} className="list-card pr" style={{ padding: 14 }}>
              <FileText size={18} color="var(--accent)" aria-hidden="true" /> Ver a ficha
            </Link>
            <button
              type="button"
              className="list-card pr"
              style={{ padding: 14, textAlign: "left" }}
              onClick={() => {
                db.toggleRehearsed(sc.id, menu);
                setMenu(null);
              }}
            >
              <Check size={18} color="var(--teal)" aria-hidden="true" />
              {rehearsedBy(s, sc.id, menu).includes(s.meId) ? "Desmarcar Ensaiei" : "Marcar Ensaiei"}
            </button>
          </div>
        )}
      </Sheet>
    </div>
  );
}

function Team({ s, sc, compact = false }: { s: DbState; sc: Schedule; compact?: boolean }) {
  const groups = (["louvor", "musicos", "tecnica"] as const).map((g) => ({ g, slots: sc.slots.filter((x) => x.group === g) })).filter((x) => x.slots.length);
  if (!groups.length) return <p className="muted" style={{ margin: 0 }}>Ninguém escalado ainda.</p>;
  return (
    <div className="stack" style={{ gap: compact ? 10 : 14 }}>
      {groups.map(({ g, slots }) => (
        <div key={g} className="stack" style={{ gap: 8 }}>
          <h3 style={{ fontSize: 11, fontWeight: 900, letterSpacing: 1, color: GROUP_COLOR[g] }}>{GROUP_LABEL[g]}</h3>
          {slots.map((sl) => {
            const p = personById(s, sl.personId);
            if (!p) return null;
            return (
              <div key={sl.id} className="row" style={compact ? { gap: 10 } : { padding: 10, borderRadius: 16, background: "var(--surface)", border: "1px solid var(--border)", gap: 10 }}>
                <Avatar p={p} size={compact ? 30 : 36} square />
                <span className="grow" style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                  <span style={{ fontWeight: 700, fontSize: 14 }}>
                    {p.name}
                    {p.id === s.meId ? " (você)" : ""}
                  </span>
                  <span className="small muted ellipsis">{sl.role}</span>
                </span>
                <StatusPill status={sl.status} />
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function Plan({ sc, compact = false }: { sc: Schedule; compact?: boolean }) {
  if (!sc.script.length) return <p className="muted" style={{ margin: 0 }}>Roteiro ainda não montado.</p>;
  return (
    <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: compact ? 4 : 8 }}>
      {sc.script.map((it, i) => (
        <li key={i} className="row" style={compact ? { gap: 12, padding: "6px 0", borderBottom: i < sc.script.length - 1 ? "1px solid var(--surface-2)" : 0 } : { gap: 12, padding: 12, borderRadius: 16, background: "var(--surface)", border: "1px solid var(--border)" }}>
          <span style={{ width: 42, fontWeight: 900, fontSize: 13, color: "var(--accent)" }}>{it.time}</span>
          <span className="grow" style={{ fontWeight: 700, fontSize: 14 }}>
            {it.title}
          </span>
          <span className="small muted">{it.who}</span>
        </li>
      ))}
    </ol>
  );
}

function ScheduleChat({ s, sc }: { s: DbState; sc: Schedule }) {
  const [text, setText] = useState("");
  const last = s.messages.filter((m) => m.channel === sc.id).sort((a, b) => a.at - b.at).slice(-3);
  return (
    <section className="card st" aria-label="Conversa da escala" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <Link to={`/conversa/${sc.id}`} style={{ color: "var(--text)", textDecoration: "none" }}>
        <h2 className="section-title">Conversa da escala</h2>
      </Link>
      {last.map((m) => {
        const p = personById(s, m.personId);
        return (
          <p key={m.id} style={{ margin: 0, fontSize: 13, color: "var(--text-soft)" }}>
            <b style={{ color: p?.color }}>{p?.name}</b> {m.text} <span className="muted" style={{ fontSize: 11 }}>· {relTime(m.at)}</span>
          </p>
        );
      })}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          db.sendMessage(sc.id, text);
          setText("");
        }}
      >
        <label className="sr-only" htmlFor={`chat-${sc.id}`}>
          Escreva pra equipe
        </label>
        <input id={`chat-${sc.id}`} className="input" style={{ height: 44, background: "var(--bg)", fontSize: 13 }} value={text} onChange={(e) => setText(e.target.value)} placeholder={`Escreva pra equipe de ${DOW_LONG[parseIso(sc.date).getDay()]}`} autoComplete="off" />
      </form>
    </section>
  );
}
