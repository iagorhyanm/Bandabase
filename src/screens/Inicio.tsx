/**
 * B1 · Início (celular) e 1 · Início (PC e iPad).
 * Saudação, próxima escala com Confirmar / Não posso, ensaio da semana, mural, aniversário e "Dias que não posso".
 */
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Bell, CalendarX2, Check, ChevronRight, Gift, Plus, ShieldCheck, X } from "lucide-react";
import { BarsIcon, Logo } from "../components/Logo";
import { Avatar, Faces } from "../components/Avatar";
import { db, useDb } from "../data/store";
import {
  birthdaysToday, canAdmin, me, myNextSchedule, mySlot, peopleIn, personById, pinnedPost, readiness, rehearsedBy, ROLE_LABEL, songById, unread, upcoming,
} from "../data/selectors";
import type { DbState, Schedule } from "../data/types";
import { DOW_LONG, DOW_SHORT, greeting, longToday, parseIso, relDays, relTime, shortDay } from "../utils/dates";
import { useLayout } from "../utils/useLayout";

export function Inicio() {
  const s = useDb();
  const layout = useLayout();
  const next = myNextSchedule(s);
  return layout === "phone" ? <InicioPhone s={s} next={next} /> : <InicioWide s={s} next={next} wide={layout === "pc"} />;
}

/* ---------------------------------------------------------------- celular */

function InicioPhone({ s, next }: { s: DbState; next?: Schedule }) {
  const user = me(s);
  const admin = canAdmin(s);
  const n = unread(s);
  const bday = birthdaysToday(s)[0];
  const post = pinnedPost(s);

  return (
    <div className="stack">
      <div className="row" style={{ gap: 10 }}>
        <Logo />
        <span className="grow" />
        {admin && (
          <Link to="/admin" className="icon-btn accent pr" aria-label="Administrar a banda">
            <ShieldCheck size={20} aria-hidden="true" />
          </Link>
        )}
        <BellButton count={n} />
      </div>

      <div className="st" style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 10, marginTop: 4 }}>
        <div>
          <div style={{ fontSize: 14, color: "var(--text-muted)", fontWeight: 600 }}>{greeting()},</div>
          <h1 style={{ fontSize: 34, fontWeight: 900, letterSpacing: -1.2, lineHeight: 1 }}>{user.name}</h1>
        </div>
        {user.bandRole !== "membro" && !s.viewAsMember && <span className="badge-role">{ROLE_LABEL[user.bandRole].toUpperCase()}</span>}
      </div>

      {next ? <NextCard s={s} sc={next} size="phone" /> : <NoSchedule />}
      {next && next.songs.length > 0 && <RehearsalCard s={s} sc={next} size="phone" />}

      <div className="st" style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 12 }}>
        {post && (
          <Link to="/conversa" className="pr" style={{ ...muralStyle, minHeight: 150, borderRadius: 24, padding: 14 }}>
            <span style={muralTag}>MURAL</span>
            <span style={{ fontWeight: 800, fontSize: 16, lineHeight: 1.2 }}>{post.text}</span>
            <span style={muralMeta}>
              {personById(s, post.personId)?.name} · {relTime(post.at)}
            </span>
          </Link>
        )}
        {bday ? (
          <div className="card" style={{ borderRadius: 24, padding: 14, display: "flex", flexDirection: "column", gap: 8, minHeight: 150 }}>
            <span style={giftBox}>
              <Gift size={20} aria-hidden="true" />
            </span>
            <span style={{ fontWeight: 800, fontSize: 15, lineHeight: 1.2 }}>Hoje é aniversário da {bday.name}</span>
            <CongratsButton s={s} personId={bday.id} style={{ marginTop: "auto" }} />
          </div>
        ) : (
          <Link to="/escalas" className="card pr" style={{ borderRadius: 24, padding: 14, display: "flex", flexDirection: "column", gap: 8, minHeight: 150, color: "var(--text)", textDecoration: "none" }}>
            <span style={{ ...giftBox, background: "var(--surface-2)", color: "var(--accent)" }}>
              <BarsIcon size={20} stroke={2.2} />
            </span>
            <span style={{ fontWeight: 800, fontSize: 15, lineHeight: 1.2 }}>{upcoming(s).length} datas marcadas</span>
            <span className="muted small" style={{ marginTop: "auto" }}>Ver as escalas</span>
          </Link>
        )}
      </div>

      <Link to="/eu" className="card pr st row" style={{ padding: 14, color: "var(--text)", textDecoration: "none" }}>
        <span className="key-box">
          <CalendarX2 size={20} aria-hidden="true" />
        </span>
        <span className="grow" style={{ display: "flex", flexDirection: "column" }}>
          <span style={{ fontWeight: 700, fontSize: 15 }}>Dias que não posso</span>
          <span className="muted small">Quem monta a escala já vê</span>
        </span>
        <ChevronRight size={18} color="var(--text-muted)" aria-hidden="true" />
      </Link>
    </div>
  );
}

/* ---------------------------------------------------------------- PC e iPad */

function InicioWide({ s, next, wide }: { s: DbState; next?: Schedule; wide: boolean }) {
  const user = me(s);
  const admin = canAdmin(s);
  const bday = birthdaysToday(s)[0];
  const post = pinnedPost(s);

  return (
    <div className="stack" style={{ gap: 18 }}>
      <header className="page-head st">
        <div className="grow">
          <div className="eyebrow">{longToday()}</div>
          <h1 className="page-title">
            {greeting()}, {user.name}
          </h1>
        </div>
        {admin && (
          <Link to="/escalas/nova" className="btn btn-gradient pr">
            <Plus size={18} strokeWidth={2.6} aria-hidden="true" />
            Nova escala
          </Link>
        )}
        <BellButton count={unread(s)} size={46} />
      </header>

      <div style={{ display: "grid", gridTemplateColumns: wide ? "minmax(0, 1.75fr) minmax(0, 1fr)" : "minmax(0, 1.4fr) minmax(0, 1fr)", gap: 18, alignItems: "start" }}>
        <div className="stack" style={{ gap: 18, minWidth: 0 }}>
          {next ? <NextCard s={s} sc={next} size="wide" /> : <NoSchedule />}
          {next && next.songs.length > 0 && <RehearsalCard s={s} sc={next} size={wide ? "pc" : "tablet"} />}
        </div>

        <div className="stack" style={{ gap: 14, minWidth: 0 }}>
          {post && (
            <Link to="/conversa" className="st pr" style={{ ...muralStyle, borderRadius: 22, padding: 16, gap: 6 }}>
              <span style={muralTag}>MURAL</span>
              <span style={{ fontWeight: 800, fontSize: 18, lineHeight: 1.2 }}>{post.text}</span>
              <span style={muralMeta}>
                {personById(s, post.personId)?.name} · {relTime(post.at)}
              </span>
            </Link>
          )}
          {bday && (
            <div className="card st row" style={{ padding: 12 }}>
              <span style={{ ...giftBox, width: 36, height: 36, borderRadius: 12 }}>
                <Gift size={18} aria-hidden="true" />
              </span>
              <span className="grow" style={{ fontWeight: 800, fontSize: 14 }}>
                Hoje é aniversário da {bday.name}
              </span>
              <CongratsButton s={s} personId={bday.id} />
            </div>
          )}
          <ChatPreview s={s} />
          <NextDates s={s} />
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- peças */

function BellButton({ count, size = 44 }: { count: number; size?: number }) {
  return (
    <Link to="/conversa" className="icon-btn pr" style={{ width: size, height: size }} aria-label={count ? `Avisos, ${count} ${count === 1 ? "novo" : "novos"}` : "Avisos"}>
      <Bell size={20} aria-hidden="true" />
      {count > 0 && (
        <span className="count" aria-hidden="true">
          {count}
        </span>
      )}
    </Link>
  );
}

function NoSchedule() {
  return (
    <div className="hero st">
      <span className="tag" style={{ alignSelf: "flex-start" }}>
        PRÓXIMA ESCALA
      </span>
      <div style={{ fontSize: 26, fontWeight: 900, letterSpacing: -0.8, lineHeight: 1.05 }}>Você não está em nenhuma escala</div>
      <Link to="/escalas" className="btn btn-ink pr" style={{ alignSelf: "flex-start" }}>
        Ver as escalas
      </Link>
    </div>
  );
}

function NextCard({ s, sc, size }: { s: DbState; sc: Schedule; size: "phone" | "wide" }) {
  const nav = useNavigate();
  const slot = mySlot(s, sc);
  const people = peopleIn(s, sc);
  const others = people.filter((p) => p.id !== s.meId);
  const confirmed = sc.slots.filter((x) => x.status === "confirmado").length;
  const status = slot?.status ?? "pendente";
  const role = slot?.role ?? "";
  const wide = size === "wide";

  const answered =
    status !== "pendente" ? (
      <div className="pop row" role="status" style={{ gap: 10, padding: wide ? "0 8px 0 16px" : "10px 12px", height: wide ? 50 : undefined, borderRadius: 16, background: "rgba(11,14,20,.12)" }}>
        <span style={{ width: 28, height: 28, borderRadius: 14, background: "var(--accent-ink)", color: "var(--accent)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
          {status === "confirmado" ? <Check size={14} strokeWidth={3} aria-hidden="true" /> : <X size={14} strokeWidth={3} aria-hidden="true" />}
        </span>
        <span className="grow" style={{ fontWeight: 800, fontSize: 14 }}>
          {status === "confirmado" ? "Presença confirmada" : "Você avisou que não pode"}
        </span>
        {status === "confirmado" ? (
          <button type="button" className="btn btn-sm pr" style={{ background: "var(--accent-ink)", color: "var(--text)", fontWeight: 700 }} onClick={() => nav(`/escalas/${sc.id}`)}>
            Pedir troca
          </button>
        ) : (
          <button type="button" className="btn btn-sm pr" style={{ background: "var(--accent-ink)", color: "var(--text)", fontWeight: 700 }} onClick={() => db.setMyStatus(sc.id, "pendente")}>
            Desfazer
          </button>
        )}
      </div>
    ) : null;

  const buttons = (
    <>
      <button type="button" className="btn btn-ink pr" style={wide ? { padding: "0 22px" } : { flex: 1.3 }} onClick={() => db.setMyStatus(sc.id, "confirmado")}>
        {wide ? "Confirmar presença" : "Confirmar"}
      </button>
      <button type="button" className="btn btn-outline-ink pr" style={wide ? undefined : { flex: 1 }} onClick={() => db.setMyStatus(sc.id, "nao")}>
        Não posso
      </button>
    </>
  );

  return (
    <section className="hero st" aria-label="Próxima escala" style={wide ? { borderRadius: 32, padding: 24, gap: 14 } : undefined}>
      <svg className="hero-bars" aria-hidden="true" width={wide ? 300 : 220} height={wide ? 300 : 220} viewBox="0 0 24 24" fill="none" stroke="rgba(11,14,20,.09)" strokeWidth={1.4}>
        <path d="M4 10v4M8 6v12M12 3v18M16 7v10M20 10v4" />
      </svg>
      <div className="row" style={{ gap: 8 }}>
        <span className="tag" style={wide ? { fontSize: 12, padding: "5px 10px" } : undefined}>
          PRÓXIMA ESCALA
        </span>
        <span style={{ fontSize: wide ? 14 : 13, fontWeight: 700 }}>{relDays(sc.date)}</span>
      </div>
      <Link to={`/escalas/${sc.id}`} style={{ position: "relative" }}>
        <div style={{ fontSize: wide ? 44 : 30, fontWeight: 900, letterSpacing: wide ? -1.6 : -1, lineHeight: 1 }}>{sc.title}</div>
        <div style={{ fontSize: wide ? 18 : 15, fontWeight: 700, marginTop: wide ? 6 : 4 }}>
          {shortDay(sc.date)} · {sc.time} · {sc.place}
          {wide && role ? ` · Você no ${role.toLowerCase()}` : ""}
        </div>
      </Link>

      {wide ? (
        <div className="row" style={{ gap: 14, flexWrap: "wrap", position: "relative" }}>
          <Faces people={others} size={38} />
          <span style={{ fontSize: 14, fontWeight: 700 }}>
            {people.length} pessoas · {confirmed} {confirmed === 1 ? "confirmou" : "confirmaram"}
          </span>
          <span className="grow" />
          {answered ?? (
            <span className="row" style={{ gap: 8 }}>
              {buttons}
            </span>
          )}
        </div>
      ) : (
        <>
          <div className="row" style={{ gap: 10, position: "relative" }}>
            <Faces people={others} size={32} max={5} />
            {role && (
              <span style={{ fontSize: 13, fontWeight: 700 }}>
                Você: <b>{role}</b>
              </span>
            )}
          </div>
          {answered ?? (
            <div className="row" style={{ gap: 8, position: "relative" }}>
              {buttons}
            </div>
          )}
        </>
      )}
    </section>
  );
}

function RehearsalCard({ s, sc, size }: { s: DbState; sc: Schedule; size: "phone" | "tablet" | "pc" }) {
  const ready = readiness(s, sc);
  const people = peopleIn(s, sc).length;
  const dow = parseIso(sc.date).getDay();
  const title = `Ensaio pra ${DOW_LONG[dow]}`;
  const label = `banda ${Math.round(ready * 100)}% pronta`;
  const phone = size === "phone";

  const rows = sc.songs.map((item) => {
    const song = songById(s, item.songId);
    const by = rehearsedBy(s, sc.id, item.songId);
    const on = by.includes(s.meId);
    const meta = phone
      ? `Canta: ${item.singer} · ${song?.hasMultitrack ? "com multitrack" : `${song?.parts.length ?? 0} partes`}`
      : `Canta: ${item.singer} · ${by.length}/${people} ensaiaram`;
    return (
      <div
        key={item.songId}
        className="row"
        style={phone ? undefined : { padding: 10, borderRadius: 16, background: "var(--bg)", border: "1px solid var(--surface-2)" }}
      >
        <span className="key-box">{item.key}</span>
        <Link to={`/musicas/${item.songId}`} className="grow" style={{ display: "flex", flexDirection: "column", color: "var(--text)", textDecoration: "none" }}>
          <span className="ellipsis" style={{ fontWeight: 700, fontSize: 15 }}>
            {song?.title ?? "Música"}
          </span>
          <span className="muted small">{meta}</span>
        </Link>
        <button
          type="button"
          className="btn btn-sm pr"
          aria-pressed={on}
          aria-label={`Ensaiei ${song?.title ?? ""}`}
          onClick={() => db.toggleRehearsed(sc.id, item.songId)}
          style={{ border: `1px solid ${on ? "var(--teal)" : "var(--border)"}`, background: on ? "var(--teal)" : "transparent", color: on ? "var(--accent-ink)" : "var(--text-soft)" }}
        >
          Ensaiei
          {on && <Check size={13} strokeWidth={3} aria-hidden="true" />}
        </button>
      </div>
    );
  });

  return (
    <section className="card st" aria-label={title} style={{ borderRadius: 26, padding: phone ? 16 : 20, display: "flex", flexDirection: "column", gap: phone ? 12 : 14 }}>
      {phone ? (
        <>
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
            <h2 style={{ fontWeight: 800, fontSize: 17 }}>{title}</h2>
            <span aria-live="polite" style={{ fontSize: 13, fontWeight: 800, color: "var(--teal)" }}>
              {label}
            </span>
          </div>
          <Bar value={ready} label={label} />
        </>
      ) : (
        <div className="row" style={{ gap: 14 }}>
          <h2 style={{ fontWeight: 800, fontSize: 20 }}>{title}</h2>
          <span className="grow">
            <Bar value={ready} label={label} />
          </span>
          <span aria-live="polite" style={{ fontSize: 13, fontWeight: 800, color: "var(--teal)" }}>
            {label}
          </span>
        </div>
      )}
      <div style={size === "pc" ? { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10 } : { display: "flex", flexDirection: "column", gap: phone ? 12 : 10 }}>
        {rows}
      </div>
    </section>
  );
}

function Bar({ value, label }: { value: number; label: string }) {
  return (
    <div className="progress" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)}>
      <div style={{ transform: `scaleX(${value})` }} />
    </div>
  );
}

function CongratsButton({ s, personId, style }: { s: DbState; personId: string; style?: React.CSSProperties }) {
  const done = s.congrats.includes(`${personId}:${new Date().getFullYear()}`);
  return (
    <button
      type="button"
      className="btn btn-sm pr"
      disabled={done}
      onClick={() => db.congratulate(personId)}
      style={{ ...style, background: done ? "var(--surface-2)" : "var(--coral)", color: done ? "var(--coral)" : "var(--accent-ink)", cursor: done ? "default" : "pointer" }}
    >
      {done ? (
        <>
          Parabéns enviado <Check size={13} strokeWidth={3} aria-hidden="true" />
        </>
      ) : (
        "Mandar parabéns"
      )}
    </button>
  );
}

function ChatPreview({ s }: { s: DbState }) {
  const [text, setText] = useState("");
  const msgs = s.messages.filter((m) => m.channel === "banda").sort((a, b) => a.at - b.at);
  const last = msgs.filter((m) => m.personId !== s.meId).slice(-3);
  const n = unread(s, "banda");
  return (
    <section className="card st" aria-label="Conversa da banda" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <Link to="/conversa" style={{ color: "var(--text)", textDecoration: "none" }}>
          <h2 style={{ fontWeight: 800, fontSize: 16 }}>Conversa da banda</h2>
        </Link>
        {n > 0 && <span style={{ fontSize: 12, fontWeight: 800, color: "var(--accent)" }}>{n} {n === 1 ? "nova" : "novas"}</span>}
      </div>
      {last.map((m) => {
        const p = personById(s, m.personId);
        if (!p) return null;
        return (
          <div key={m.id} className="row" style={{ gap: 10, alignItems: "flex-start" }}>
            <Avatar p={p} size={28} square />
            <span className="grow" style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: 12, fontWeight: 800, color: p.color }}>{p.name}</span>
              <span style={{ fontSize: 13, color: "var(--text-soft)" }}>{m.text}</span>
            </span>
          </div>
        );
      })}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          db.sendMessage("banda", text);
          setText("");
        }}
      >
        <label className="sr-only" htmlFor="chat-quick">
          Escreva pra banda
        </label>
        <input
          id="chat-quick"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Escreva pra banda"
          autoComplete="off"
          style={{ width: "100%", height: 44, borderRadius: 14, border: "1px solid var(--border)", background: "var(--bg)", padding: "0 12px", fontSize: 13 }}
        />
      </form>
    </section>
  );
}

function NextDates({ s }: { s: DbState }) {
  const list = upcoming(s).slice(0, 5);
  if (!list.length) return null;
  return (
    <section className="card st" aria-label="Próximas datas" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
      <h2 style={{ fontWeight: 800, fontSize: 16 }}>Próximas datas</h2>
      {list.map((sc) => {
        const d = parseIso(sc.date);
        const mine = sc.slots.some((x) => x.personId === s.meId);
        return (
          <Link key={sc.id} to={`/escalas/${sc.id}`} className="row pr" style={{ gap: 10, color: "var(--text)", textDecoration: "none" }}>
            <span
              style={{
                width: 38, height: 38, borderRadius: 11, flexShrink: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", lineHeight: 1,
                background: mine ? "var(--accent)" : "var(--surface-2)", color: mine ? "var(--accent-ink)" : "var(--text)",
              }}
              aria-hidden="true"
            >
              <span style={{ fontWeight: 900, fontSize: 15 }}>{d.getDate()}</span>
              <span style={{ fontWeight: 800, fontSize: 8, marginTop: 1 }}>{DOW_SHORT[d.getDay()]}</span>
            </span>
            <span className="grow ellipsis" style={{ fontWeight: 700, fontSize: 13 }}>
              <span className="sr-only">{shortDay(sc.date)}: </span>
              {sc.title}
            </span>
            <span className="muted small">{sc.time}</span>
          </Link>
        );
      })}
    </section>
  );
}

const muralStyle: React.CSSProperties = {
  background: "var(--cream)",
  color: "var(--accent-ink)",
  textDecoration: "none",
  display: "flex",
  flexDirection: "column",
  gap: 8,
};
const muralTag: React.CSSProperties = { fontSize: 11, fontWeight: 900, letterSpacing: 1, color: "var(--accent-deep)" };
const muralMeta: React.CSSProperties = { marginTop: "auto", fontSize: 12, fontWeight: 700, color: "#5B6275" };
const giftBox: React.CSSProperties = {
  width: 40,
  height: 40,
  borderRadius: 13,
  background: "var(--coral)",
  color: "var(--accent-ink)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  flexShrink: 0,
};
