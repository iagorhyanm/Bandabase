/**
 * B8 · Conversa. Abas "Banda toda" e uma por escala em que estou (só quem está na escala vê),
 * com o mural fixado no topo. No PC e no iPad, a lista de conversas fica ao lado.
 */
import { Fragment, useEffect, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { Pencil, Pin, Send } from "lucide-react";
import { Avatar } from "../components/Avatar";
import { BellButton, Sheet, Tabs, TopBar } from "../components/ui";
import { db, useDb } from "../data/store";
import { canAdmin, myChannels, personById, pinnedPost, unread } from "../data/selectors";
import type { DbState } from "../data/types";
import { DOW_LONG, isoDate, MONTH_LONG, pad, parseIso } from "../utils/dates";
import { useLayout } from "../utils/useLayout";

export function Conversa() {
  const s = useDb();
  const layout = useLayout();
  const { canal = "banda" } = useParams();
  const channels = myChannels(s);
  const ch = channels.find((c) => c.id === canal);
  const [editMural, setEditMural] = useState(false);

  // Marca como lido ao abrir e quando chega mensagem nova neste canal.
  const count = s.messages.filter((m) => m.channel === canal).length;
  const exists = !!ch;
  useEffect(() => {
    if (exists) db.markRead(canal);
  }, [canal, count, exists]);

  if (!ch) return <Navigate to="/conversa" replace />;

  const post = pinnedPost(s);
  const pinned =
    canal === "banda" ? (
      post ? (
        <div className="row" style={{ gap: 10, padding: "10px 12px", borderRadius: 16, background: "var(--cream)", color: "var(--accent-ink)" }}>
          <Pin size={16} color="var(--accent-deep)" aria-hidden="true" />
          <span className="grow" style={{ fontWeight: 800, fontSize: 13 }}>
            Mural: {post.text}
          </span>
          {canAdmin(s) && (
            <button type="button" className="mini-btn pr" style={{ borderColor: "rgba(11,14,20,.2)", color: "var(--accent-ink)" }} aria-label="Trocar o recado do mural" onClick={() => setEditMural(true)}>
              <Pencil size={14} aria-hidden="true" />
            </button>
          )}
        </div>
      ) : null
    ) : (
      <div className="row" style={{ gap: 10, padding: "10px 12px", borderRadius: 16, background: "var(--surface)", border: "1px solid var(--border)" }}>
        <Pin size={16} color="var(--accent)" aria-hidden="true" />
        <span className="grow" style={{ fontWeight: 700, fontSize: 13 }}>
          Só quem está na escala de {DOW_LONG[parseIso(ch.schedule!.date).getDay()]} vê esta conversa ·{" "}
          <Link to={`/escalas/${canal}`}>ver a escala</Link>
        </span>
      </div>
    );

  const tabs = channels.map((c) => ({ id: c.id, label: c.label }));
  const muralSheet = <MuralSheet open={editMural} onClose={() => setEditMural(false)} current={post?.text ?? ""} />;

  if (layout === "phone") {
    return (
      <div className="stack chat-page">
        <TopBar />
        <h1 className="st" style={{ fontSize: 30, fontWeight: 900, letterSpacing: -1, marginTop: 4 }}>
          Conversa
        </h1>
        <div className="st">
          <ChannelTabs tabs={tabs} value={canal} />
        </div>
        <div className="st">{pinned}</div>
        <Messages s={s} channel={canal} />
        <Composer channel={canal} label={canal === "banda" ? "Escreva pra banda" : "Escreva pra equipe"} sticky />
        {muralSheet}
      </div>
    );
  }

  return (
    <div className="stack" style={{ gap: 18 }}>
      <header className="page-head st">
        <div className="grow">
          <div className="eyebrow">{unread(s) ? `${unread(s)} NÃO LIDAS` : "TUDO LIDO"}</div>
          <h1 className="page-title">Conversa</h1>
        </div>
        <BellButton count={unread(s)} size={46} />
      </header>
      <div className="st" style={{ display: "grid", gridTemplateColumns: "280px minmax(0, 1fr)", gap: 14, alignItems: "start" }}>
        <nav className="card" aria-label="Conversas" style={{ padding: 8, display: "flex", flexDirection: "column", gap: 4 }}>
          {channels.map((c) => {
            const n = unread(s, c.id);
            const on = c.id === canal;
            const last = s.messages.filter((m) => m.channel === c.id).sort((a, b) => b.at - a.at)[0];
            return (
              <Link
                key={c.id}
                to={c.id === "banda" ? "/conversa" : `/conversa/${c.id}`}
                className="pr"
                aria-current={on ? "page" : undefined}
                style={{ display: "flex", flexDirection: "column", gap: 2, padding: "10px 12px", borderRadius: 14, textDecoration: "none", background: on ? "var(--surface-2)" : "transparent", color: "var(--text)" }}
              >
                <span className="row" style={{ gap: 8 }}>
                  <span className="grow" style={{ fontWeight: 800, fontSize: 14 }}>
                    {c.label}
                  </span>
                  {n > 0 && <span className="count-pill">{n}</span>}
                </span>
                {last && (
                  <span className="small muted ellipsis">
                    {personById(s, last.personId)?.name}: {last.text}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
        <section className="card" aria-label={ch.label} style={{ display: "flex", flexDirection: "column", gap: 12, height: "calc(100dvh - 150px)", minHeight: 420 }}>
          {pinned}
          <div style={{ flex: 1, overflowY: "auto", minHeight: 0 }} className="chat-scroll">
            <Messages s={s} channel={canal} />
          </div>
          <Composer channel={canal} label={canal === "banda" ? "Escreva pra banda" : "Escreva pra equipe"} />
        </section>
      </div>
      {muralSheet}
    </div>
  );
}

function ChannelTabs({ tabs, value }: { tabs: { id: string; label: string }[]; value: string }) {
  const nav = useNavigate();
  return <Tabs items={tabs} value={value} label="Conversas" onChange={(id) => nav(id === "banda" ? "/conversa" : `/conversa/${id}`, { replace: true })} />;
}

function dayLabel(ts: number) {
  const d = new Date(ts);
  const today = isoDate(new Date());
  const iso = isoDate(d);
  if (iso === today) return "Hoje";
  const y = new Date();
  y.setDate(y.getDate() - 1);
  if (iso === isoDate(y)) return "Ontem";
  return `${DOW_LONG[d.getDay()]}, ${d.getDate()} de ${MONTH_LONG[d.getMonth()]}`;
}

function Messages({ s, channel }: { s: DbState; channel: string }) {
  const list = s.messages.filter((m) => m.channel === channel).sort((a, b) => a.at - b.at);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [list.length, channel]);

  if (!list.length) return <p className="muted" style={{ textAlign: "center" }}>Ninguém escreveu ainda. Puxa o assunto!</p>;

  return (
    <div role="log" aria-label="Mensagens" aria-live="polite" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      {list.map((m, i) => {
        const prev = list[i - 1];
        const mine = m.personId === s.meId;
        const p = personById(s, m.personId);
        const newDay = !prev || isoDate(new Date(prev.at)) !== isoDate(new Date(m.at));
        const showName = !mine && (newDay || prev.personId !== m.personId);
        const t = new Date(m.at);
        return (
          <Fragment key={m.id}>
            {newDay && (
              <div style={{ textAlign: "center", fontSize: 11, fontWeight: 800, color: "var(--text-muted)", margin: "8px 0 4px" }}>{dayLabel(m.at)}</div>
            )}
            <div style={{ display: "flex", flexDirection: "column", alignItems: mine ? "flex-end" : "flex-start", marginTop: showName ? 6 : 0 }}>
              {showName && p && (
                <span className="row" style={{ gap: 6, margin: "0 0 3px 4px" }}>
                  <Avatar p={p} size={18} />
                  <span style={{ fontSize: 11, fontWeight: 800, color: p.color }}>{p.name}</span>
                </span>
              )}
              <div
                style={{
                  maxWidth: "78%", padding: "9px 12px", fontSize: 14, lineHeight: 1.35, whiteSpace: "pre-wrap", overflowWrap: "anywhere",
                  background: mine ? "var(--accent)" : "var(--surface)", color: mine ? "var(--accent-ink)" : "var(--text)",
                  border: mine ? 0 : "1px solid var(--border)", borderRadius: mine ? "20px 20px 6px 20px" : "20px 20px 20px 6px",
                }}
              >
                {mine && <span className="sr-only">Você: </span>}
                {m.text}
              </div>
              <span style={{ fontSize: 10, color: "var(--text-muted)", margin: "2px 6px 0" }}>
                {pad(t.getHours())}:{pad(t.getMinutes())}
              </span>
            </div>
          </Fragment>
        );
      })}
      <div ref={end} />
    </div>
  );
}

function Composer({ channel, label, sticky = false }: { channel: string; label: string; sticky?: boolean }) {
  const [text, setText] = useState("");
  return (
    <form
      className={sticky ? "composer sticky" : "composer"}
      onSubmit={(e) => {
        e.preventDefault();
        db.sendMessage(channel, text);
        setText("");
      }}
    >
      <label className="sr-only" htmlFor={`msg-${channel}`}>
        {label}
      </label>
      <input id={`msg-${channel}`} className="input grow" style={{ borderRadius: 22, height: 48 }} placeholder={label} value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" maxLength={2000} />
      <button type="submit" className="pr" aria-label="Enviar" disabled={!text.trim()} style={{ width: 48, height: 48, borderRadius: 24, border: 0, background: "var(--accent)", color: "var(--accent-ink)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, opacity: text.trim() ? 1 : 0.6 }}>
        <Send size={18} aria-hidden="true" />
      </button>
    </form>
  );
}

function MuralSheet({ open, onClose, current }: { open: boolean; onClose: () => void; current: string }) {
  const [text, setText] = useState(current);
  useEffect(() => {
    if (open) setText(current);
  }, [open, current]);
  return (
    <Sheet open={open} onClose={onClose} title="Recado do mural">
      <form
        className="stack"
        style={{ gap: 12 }}
        onSubmit={(e) => {
          e.preventDefault();
          db.setMural(text);
          onClose();
        }}
      >
        <label htmlFor="mural-text" className="muted small">
          Aparece fixado no topo da conversa e no Início de todo mundo.
        </label>
        <textarea id="mural-text" className="input" style={{ height: 110, padding: 12, resize: "vertical" }} maxLength={280} value={text} onChange={(e) => setText(e.target.value)} />
        <button type="submit" className="btn btn-accent pr" disabled={!text.trim()}>
          Fixar no mural
        </button>
      </form>
    </Sheet>
  );
}
