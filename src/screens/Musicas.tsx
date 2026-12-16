/**
 * B5 · Músicas e B6 · Ficha da música (celular); 4 · Músicas + ficha lado a lado (PC e iPad).
 * Busca, filtros (Das próximas escalas, Com multitrack, Mais tocadas, Faz tempo) e os atalhos
 * Nova música, Planilha e Enviar pasta.
 */
import { useMemo, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { AudioLines, ChevronRight, FolderUp, Music2, Play, Plus, Search, Sheet as SheetIcon, Split, Upload } from "lucide-react";
import { BackHeader, BellButton, Tabs, TopBar } from "../components/ui";
import { useDb } from "../data/store";
import { canAdmin, canEditSongs, me, personById, unread, upcoming } from "../data/selectors";
import { keyLabel, lyricBlocks, PART_COLOR } from "../data/music";
import type { DbState, Song } from "../data/types";
import { DOW_LONG, MONTH_SHORT, parseIso, daysUntil, isoDate } from "../utils/dates";
import { useLayout } from "../utils/useLayout";

type Filter = "all" | "next" | "mt" | "top" | "old";

const OLD_DAYS = 60;

const normalize = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

/** Em qual próxima escala a música está (para o selo "SÁBADO"). */
function nextUse(s: DbState, songId: string) {
  return upcoming(s).find((sc) => sc.songs.some((x) => x.songId === songId));
}

function ago(song: Song) {
  if (!song.lastPlayed) return "nunca tocada";
  const days = -daysUntil(song.lastPlayed);
  return days > OLD_DAYS ? `há ${Math.round(days / 30)} meses` : `tocada ${song.timesPlayed}×`;
}

export function Musicas() {
  const s = useDb();
  const layout = useLayout();
  const { id } = useParams();
  const nav = useNavigate();
  const [q, setQ] = useState("");
  const [f, setF] = useState<Filter>("all");

  const songs = useMemo(() => {
    const t = normalize(q.trim());
    let list = s.songs.filter((x) => !t || normalize(`${x.title} ${x.artist} ${keyLabel(x)}`).includes(t) || normalize(x.key) === t);
    const today = new Date();
    if (f === "next") list = list.filter((x) => nextUse(s, x.id));
    if (f === "mt") list = list.filter((x) => x.hasMultitrack);
    if (f === "top") list = [...list].sort((a, b) => b.timesPlayed - a.timesPlayed).slice(0, 10);
    if (f === "old") list = list.filter((x) => !x.lastPlayed || -daysUntil(x.lastPlayed, today) > OLD_DAYS).sort((a, b) => a.lastPlayed.localeCompare(b.lastPlayed));
    if (f === "all" || f === "next" || f === "mt") list = [...list].sort((a, b) => a.title.replace(/^\[/, "").localeCompare(b.title.replace(/^\[/, ""), "pt-BR"));
    return list;
  }, [s, q, f]);

  const filters = [
    { id: "all" as const, label: "Todas" },
    { id: "next" as const, label: "Das próximas escalas" },
    { id: "mt" as const, label: "Com multitrack" },
    { id: "top" as const, label: "Mais tocadas" },
    { id: "old" as const, label: "Faz tempo" },
  ];

  // Celular: a ficha é uma tela só dela.
  if (layout === "phone" && id) {
    const song = s.songs.find((x) => x.id === id);
    return song ? <Ficha s={s} song={song} /> : <Navigate to="/musicas" replace />;
  }

  const search = (
    <div style={{ position: "relative" }}>
      <Search size={16} color="var(--text-muted)" aria-hidden="true" style={{ position: "absolute", left: 14, top: 16 }} />
      <label htmlFor="busca" className="sr-only">
        Buscar música
      </label>
      <input id="busca" type="search" className="input" style={{ paddingLeft: 38 }} placeholder="Buscar por nome, artista ou tom" value={q} onChange={(e) => setQ(e.target.value)} />
    </div>
  );

  const rows = (selected?: string) => (
    <div className="stack" style={{ gap: 8 }} aria-live="polite">
      {songs.map((x) => (
        <SongRow key={x.id} s={s} song={x} selected={selected === x.id} onPick={selected !== undefined ? () => nav(`/musicas/${x.id}`, { replace: true }) : undefined} />
      ))}
      {!songs.length && (
        <div className="card muted" style={{ textAlign: "center" }}>
          Nenhuma música encontrada.
        </div>
      )}
    </div>
  );

  if (layout === "phone") {
    return (
      <div className="stack">
        <TopBar />
        <div className="row st" style={{ justifyContent: "space-between", alignItems: "baseline", marginTop: 4 }}>
          <h1 style={{ fontSize: 30, fontWeight: 900, letterSpacing: -1 }}>Músicas</h1>
          <span className="muted small" style={{ fontWeight: 700 }}>
            {s.songs.length} no repertório
          </span>
        </div>
        <div className="st">{search}</div>
        <div className="st">
          <Tabs items={filters} value={f} onChange={setF} label="Filtrar músicas" />
        </div>
        <Shortcuts s={s} />
        <div className="st">{rows()}</div>
      </div>
    );
  }

  const selected = songs.find((x) => x.id === id) ?? s.songs.find((x) => x.id === id) ?? songs[0];
  return (
    <div className="stack" style={{ gap: 18 }}>
      <header className="page-head st">
        <div className="grow">
          <div className="eyebrow">{s.songs.length} NO REPERTÓRIO</div>
          <h1 className="page-title">Músicas</h1>
        </div>
        <Shortcuts s={s} wide />
        <BellButton count={unread(s)} size={46} />
      </header>
      <div className="st" style={{ display: "grid", gridTemplateColumns: layout === "pc" ? "minmax(0, 1fr) minmax(0, 1.45fr)" : "minmax(0, 1fr) minmax(0, 1.2fr)", gap: 14, alignItems: "start" }}>
        <div className="stack" style={{ gap: 12 }}>
          {search}
          <Tabs items={filters} value={f} onChange={setF} label="Filtrar músicas" />
          {rows(selected?.id ?? "")}
        </div>
        {selected ? <SongPanel s={s} song={selected} /> : <div />}
      </div>
    </div>
  );
}

function Shortcuts({ s, wide = false }: { s: DbState; wide?: boolean }) {
  const editor = canEditSongs(s);
  const download = () => downloadCsv(s);
  if (wide) {
    return (
      <>
        <button type="button" className="btn btn-soft pr" style={{ height: 46, borderRadius: 23, fontSize: 14 }} onClick={download}>
          Planilha
        </button>
        {editor && (
          <Link to="/multitrack" className="btn btn-soft pr" style={{ height: 46, borderRadius: 23, fontSize: 14 }}>
            Enviar pasta
          </Link>
        )}
        {editor && (
          <Link to="/musicas/nova" className="btn btn-accent pr" style={{ height: 46, borderRadius: 23, fontSize: 14 }}>
            <Plus size={16} strokeWidth={2.6} aria-hidden="true" />
            Nova música
          </Link>
        )}
      </>
    );
  }
  const tile = { height: 64, borderRadius: 18, flexDirection: "column", gap: 4, fontSize: 12, fontWeight: 800, padding: 0 } as const;
  return (
    <div className="st" style={{ display: "grid", gridTemplateColumns: editor ? "repeat(3, minmax(0, 1fr))" : "minmax(0, 1fr)", gap: 8 }}>
      {editor && (
        <Link to="/musicas/nova" className="btn btn-accent pr" style={tile}>
          <Plus size={18} strokeWidth={2.6} aria-hidden="true" />
          Nova música
        </Link>
      )}
      <button type="button" className="btn pr" style={{ ...tile, background: "var(--surface)", border: "1px solid var(--border)", color: "var(--text)" }} onClick={download}>
        <SheetIcon size={18} color="var(--teal)" aria-hidden="true" />
        Planilha
      </button>
      {editor && (
        <Link to="/multitrack" className="btn pr" style={{ ...tile, background: "var(--surface)", border: "1px solid var(--border)", color: "var(--text)" }}>
          <FolderUp size={18} color="var(--lilac)" aria-hidden="true" />
          Enviar pasta
        </Link>
      )}
    </div>
  );
}

/** Baixa o repertório como planilha (CSV que abre no Excel e no Google Planilhas). */
function downloadCsv(s: DbState) {
  const head = ["Música", "Artista", "Tom", "Tom original", "BPM", "Compasso", "Momento", "Tocada (vezes)", "Última vez", "Multitrack", "YouTube"];
  const cell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const lines = s.songs.map((x) =>
    [x.title, x.artist, keyLabel(x), x.originalKey, x.bpm, x.meter, x.moment, x.timesPlayed, x.lastPlayed, x.hasMultitrack ? "sim" : "não", x.youtube].map(cell).join(";"),
  );
  const blob = new Blob(["﻿" + [head.map(cell).join(";"), ...lines].join("\r\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `repertorio-banda-base-${isoDate(new Date())}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function SongRow({ s, song, selected, onPick }: { s: DbState; song: Song; selected?: boolean; onPick?: () => void }) {
  const next = nextUse(s, song.id);
  const content = (
    <>
      <span className="key-box" style={{ background: song.cover, color: "var(--accent-ink)", width: 44, height: 44, fontSize: 15 }} aria-hidden="true">
        {keyLabel(song)}
      </span>
      <span className="grow" style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
        <span className="ellipsis" style={{ fontWeight: 700, fontSize: 15 }}>
          {song.title}
        </span>
        <span className="small muted ellipsis">
          {song.artist} · {song.bpm} BPM · {ago(song)}
        </span>
        {(song.hasMultitrack || next) && (
          <span className="row" style={{ gap: 6 }}>
            {song.hasMultitrack && (
              <span className="mini-tag" style={{ background: "rgba(79,209,197,.14)", color: "var(--teal)" }}>
                <AudioLines size={11} aria-hidden="true" /> MULTITRACK
              </span>
            )}
            {next && (
              <span className="mini-tag" style={{ background: "var(--accent)", color: "var(--accent-ink)" }}>
                {DOW_LONG[parseIso(next.date).getDay()].toUpperCase()}
              </span>
            )}
          </span>
        )}
      </span>
      <ChevronRight size={18} color="var(--text-muted)" aria-hidden="true" />
    </>
  );
  const style = { padding: 10, borderColor: selected ? "var(--accent)" : undefined, background: selected ? "var(--surface-2)" : undefined };
  return onPick ? (
    <button type="button" className="list-card pr" style={{ ...style, textAlign: "left", width: "100%" }} aria-current={selected ? "true" : undefined} onClick={onPick}>
      {content}
    </button>
  ) : (
    <Link to={`/musicas/${song.id}`} className="list-card pr" style={style}>
      {content}
    </Link>
  );
}

/* ---------------------------------------------------------------- ficha */

function Stats({ song }: { song: Song }) {
  const items: [string, string, string][] = [
    [keyLabel(song), "Tom banda", "var(--accent)"],
    [song.originalKey, "Original", "var(--text-soft)"],
    [String(song.bpm), "BPM", "var(--teal)"],
    [song.meter, "Compasso", "var(--lilac)"],
  ];
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 8 }}>
      {items.map(([v, l, c]) => (
        <div key={l} style={{ borderRadius: 16, background: "var(--surface)", border: "1px solid var(--border)", padding: "10px 4px", textAlign: "center" }}>
          <div style={{ fontSize: 20, fontWeight: 900, color: c }}>{v}</div>
          <div className="muted" style={{ fontSize: 11, fontWeight: 700 }}>
            {l}
          </div>
        </div>
      ))}
    </div>
  );
}

function Links({ song }: { song: Song }) {
  const links = [
    ["YouTube", song.youtube],
    ["Cifra", song.chords],
    ["Spotify", song.spotify],
  ].filter(([, url]) => url);
  if (!links.length) return null;
  return (
    <>
      {links.map(([label, url]) => (
        <a key={label} href={url} target="_blank" rel="noreferrer" className="btn btn-soft pr" style={{ height: 44, borderRadius: 14, fontSize: 13, background: "var(--surface)", border: "1px solid var(--border)" }}>
          {label}
        </a>
      ))}
    </>
  );
}

function Note({ song }: { song: Song }) {
  if (!song.note) return null;
  return (
    <div style={{ borderRadius: 18, background: "var(--cream)", color: "var(--accent-ink)", padding: "12px 14px" }}>
      <div style={{ fontSize: 10, fontWeight: 900, letterSpacing: 1, color: "var(--accent-deep)" }}>RECADO PRA BANDA</div>
      <div style={{ fontWeight: 800, fontSize: 14, marginTop: 2 }}>{song.note}</div>
    </div>
  );
}

function Lyrics({ song, columns = 1 }: { song: Song; columns?: number }) {
  const blocks = lyricBlocks(song.lyrics);
  if (!blocks.length) return <p className="muted small" style={{ margin: 0 }}>Sem letra ainda.</p>;
  return (
    <div style={{ display: "grid", gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gap: 14 }}>
      {blocks.map((b, i) => (
        <div key={i}>
          <span className="mini-tag" style={{ background: PART_COLOR[b.kind], color: "var(--accent-ink)" }}>
            {b.tag.toUpperCase()}
          </span>
          <p style={{ margin: "6px 0 0", whiteSpace: "pre-line", fontSize: 14, lineHeight: 1.5, color: "var(--text-soft)" }}>{b.text}</p>
        </div>
      ))}
    </div>
  );
}

function played(song: Song) {
  if (!song.timesPlayed) return "Ainda não foi tocada";
  const d = song.lastPlayed ? parseIso(song.lastPlayed) : null;
  return `Tocada ${song.timesPlayed} ${song.timesPlayed === 1 ? "vez" : "vezes"}${d ? ` · última em ${d.getDate()} ${MONTH_SHORT[d.getMonth()]}` : ""}`;
}

function canUpload(s: DbState) {
  return canEditSongs(s) || me(s).perms.includes("audio");
}

/** B6 · Ficha da música (celular). */
function Ficha({ s, song }: { s: DbState; song: Song }) {
  const leads = song.leads.map((id) => personById(s, id)?.name).filter(Boolean);
  return (
    <div className="stack">
      <BackHeader eyebrow="FICHA DA MÚSICA" title={song.title} fallback="/musicas" />
      <div className="hero st" style={{ minHeight: 120, justifyContent: "flex-end", borderRadius: 24 }}>
        <Music2 aria-hidden="true" size={150} color="rgba(11,14,20,.1)" style={{ position: "absolute", right: -16, top: -10 }} />
        <div style={{ position: "relative" }}>
          <div style={{ fontSize: 24, fontWeight: 900, letterSpacing: -0.6, lineHeight: 1.05 }}>{song.title}</div>
          <div style={{ fontSize: 13, fontWeight: 700 }}>
            {song.artist} · {song.originalKey === song.key ? "tom original" : "original"}
            {leads.length ? ` · voz: ${leads.join(", ")}` : ""}
          </div>
        </div>
      </div>
      <div className="st">
        <Stats song={song} />
      </div>
      {song.hasMultitrack && (
        <Link to={`/estudio/${song.id}`} className="btn btn-gradient pr st" style={{ height: 52, borderRadius: 18 }}>
          <Play size={16} fill="currentColor" aria-hidden="true" />
          Ouvir com multitrack
        </Link>
      )}
      {canAdmin(s) && (
        <Link to={`/estudio/${song.id}/separar`} className="btn btn-soft pr st" style={{ height: 48, borderRadius: 18 }}>
          <Split size={16} aria-hidden="true" /> Separar faixas com IA
        </Link>
      )}
      {canUpload(s) && (
        <Link to={`/musicas/${song.id}/multitrack`} className="btn pr st" style={{ height: 48, borderRadius: 18, border: "1.5px dashed var(--accent)", color: "var(--accent)", fontSize: 14 }}>
          <Upload size={16} aria-hidden="true" />
          Carregar multitrack (.zip)
        </Link>
      )}
      <div className="st" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 }}>
        <Links song={song} />
      </div>
      <div className="st">
        <Note song={song} />
      </div>
      <section className="card st" aria-label="Letra" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <h2 className="section-title">Letra</h2>
        <Lyrics song={song} />
      </section>
      <p className="muted small st" style={{ margin: 0, textAlign: "center" }}>
        {played(song)}
      </p>
    </div>
  );
}

/** Ficha ao lado da lista (PC e iPad). */
function SongPanel({ s, song }: { s: DbState; song: Song }) {
  const layout = useLayout();
  return (
    <section className="card" aria-label={`Ficha de ${song.title}`} style={{ borderRadius: 26, padding: 18, display: "flex", flexDirection: "column", gap: 14 }} key={song.id}>
      <div className="row st" style={{ gap: 18, alignItems: "flex-start" }}>
        <span
          aria-hidden="true"
          style={{ width: 96, height: 96, borderRadius: 24, flexShrink: 0, background: `linear-gradient(135deg, ${song.cover}, #FFB547)`, color: "var(--accent-ink)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 34, fontWeight: 900 }}
        >
          {keyLabel(song)}
        </span>
        <div className="grow" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div>
            <h2 style={{ fontSize: 26, fontWeight: 900, letterSpacing: -0.8, lineHeight: 1.05 }}>{song.title}</h2>
            <div className="muted small" style={{ marginTop: 2 }}>
              {song.artist} · {played(song).toLowerCase().replace(" · última em", ", última em")}
            </div>
          </div>
          <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
            {song.hasMultitrack && (
              <Link to={`/estudio/${song.id}`} className="btn btn-accent pr" style={{ height: 44, borderRadius: 14, fontSize: 13 }}>
                <Play size={14} fill="currentColor" aria-hidden="true" />
                Ouvir com multitrack
              </Link>
            )}
            {canAdmin(s) && (
              <Link to={`/estudio/${song.id}/separar`} className="btn btn-soft pr" style={{ height: 44, borderRadius: 14, fontSize: 13 }}>
                <Split size={14} aria-hidden="true" /> Separar com IA
              </Link>
            )}
            {canUpload(s) && (
              <Link to={`/musicas/${song.id}/multitrack`} className="btn pr" style={{ height: 44, borderRadius: 14, fontSize: 13, border: "1px solid var(--border)", color: "var(--accent)" }}>
                <Upload size={14} aria-hidden="true" />
                Carregar multitrack
              </Link>
            )}
            <Links song={song} />
          </div>
        </div>
      </div>
      <div className="st">
        <Stats song={song} />
      </div>
      <div className="st">
        <Note song={song} />
      </div>
      <div className="st">
        <Lyrics song={song} columns={layout === "pc" ? 3 : 2} />
      </div>
    </section>
  );
}
