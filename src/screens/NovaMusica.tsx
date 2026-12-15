/**
 * B5b · Nova música (celular) e 8 · Nova música (PC e iPad, com a prévia da ficha ao lado).
 * Também edita uma música: /musicas/nova?editar=<id>.
 */
import { useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Check, Minus, Plus, Upload } from "lucide-react";
import { BackHeader, Switch } from "../components/ui";
import { run, useDb } from "../data/store";
import { canEditSongs } from "../data/selectors";
import { buildParts } from "../data/seed";
import { PART_COLOR } from "../data/music";
import { KEYS, type Meter, type Moment, type PartKind, type Song } from "../data/types";
import { uid } from "../../shared/ops.js";
import { lyricsSync } from "../integrations/lyricsSync";
import { useLayout } from "../utils/useLayout";

const MOMENTS: Moment[] = ["Abertura", "Louvor", "Oração", "Lição", "Final"];
const METERS: Meter[] = ["4/4", "3/4", "6/8", "2/4"];
const ADD: [PartKind, string][] = [
  ["intro", "Intro"],
  ["verso", "Verso"],
  ["pre", "Pré-refrão"],
  ["refrao", "Refrão"],
  ["ponte", "Ponte"],
  ["instrumental", "Instrumental"],
  ["final", "Final"],
];
const COVERS = ["#8BE36E", "#4FD1C5", "#B69CFF", "#FF7A59", "#7FB3FF", "#FFB547", "#F5F0E6"];

/** Tap tempo: média dos intervalos dos últimos até 6 toques; recomeça se passar 2,5 s. */
export function tapTempo(taps: number[], now: number): { taps: number[]; bpm: number | null } {
  const list = taps.length && now - taps[taps.length - 1] > 2500 ? [now] : [...taps, now].slice(-6);
  if (list.length < 2) return { taps: list, bpm: null };
  const gaps = list.slice(1).map((t, i) => t - list[i]);
  const avg = gaps.reduce((a, b) => a + b, 0) / gaps.length;
  return { taps: list, bpm: Math.max(40, Math.min(220, Math.round(60000 / avg))) };
}

export function NovaMusica() {
  const s = useDb();
  const nav = useNavigate();
  const layout = useLayout();
  const [params] = useSearchParams();
  const editing = s.songs.find((x) => x.id === params.get("editar"));
  const [f, setF] = useState(() => ({
    title: editing?.title ?? "",
    artist: editing?.artist ?? "",
    leads: editing?.leads ?? ([] as string[]),
    moment: (editing?.moment ?? "") as Moment | "",
    key: editing?.key ?? "G",
    minor: editing?.minor ?? false,
    bpm: editing?.bpm ?? 80,
    meter: (editing?.meter ?? "4/4") as Meter,
    kinds: editing?.parts.map((p) => p.kind) ?? (["intro", "verso", "refrao"] as PartKind[]),
    youtube: editing?.youtube ?? "",
    lyrics: editing?.lyrics ?? "",
    chords: editing?.chords ?? "",
    note: editing?.note ?? "",
    toLyrics: false,
  }));
  const [taps, setTaps] = useState<number[]>([]);
  const [tried, setTried] = useState(false);
  const [saved, setSaved] = useState<Song | null>(null);
  const [lyricsMsg, setLyricsMsg] = useState("");
  const titleRef = useRef<HTMLInputElement>(null);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((o) => ({ ...o, [k]: v }));
  const parts = buildParts(f.kinds);
  const wide = layout !== "phone";

  if (!canEditSongs(s)) {
    return (
      <div className="stack">
        <BackHeader eyebrow="MÚSICAS" title="Nova música" fallback="/musicas" />
        <p className="muted">Só quem cuida das músicas pode criar ou editar. Peça ao líder.</p>
      </div>
    );
  }

  const save = async () => {
    setTried(true);
    if (!f.title.trim()) {
      titleRef.current?.focus();
      return;
    }
    const song: Song = {
      ...(editing ?? {
        id: uid(), originalKey: f.key, spotify: "", timesPlayed: 0, lastPlayed: "", hasMultitrack: false, cover: COVERS[s.songs.length % COVERS.length], created: Date.now(),
      }),
      title: f.title.trim(), artist: f.artist.trim(), leads: f.leads, moment: f.moment, key: f.key, minor: f.minor, bpm: f.bpm, meter: f.meter,
      parts, youtube: f.youtube.trim(), lyrics: f.lyrics, chords: f.chords.trim(), note: f.note.trim(),
    } as Song;
    if (!run("saveSong", { song })) return;
    setSaved(song);
    if (f.toLyrics && f.lyrics.trim()) {
      setLyricsMsg("Mandando a letra pro Base Lyrics…");
      const r = await lyricsSync.send({ title: song.title, artist: song.artist, key: `${song.key}${song.minor ? "m" : ""}`, lyrics: song.lyrics });
      setLyricsMsg(r.message);
    }
  };

  if (saved) {
    return (
      <div className="stack" style={{ maxWidth: 560, margin: wide ? "40px auto" : undefined }}>
        <div className="hero pop" style={{ alignItems: "flex-start", gap: 14, padding: 24 }} role="status">
          <span style={{ width: 48, height: 48, borderRadius: 16, background: "var(--accent-ink)", color: "var(--accent)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Check size={26} strokeWidth={3} aria-hidden="true" />
          </span>
          <div style={{ fontSize: 28, fontWeight: 900, letterSpacing: -0.8, lineHeight: 1.05 }}>{saved.title} tá no repertório</div>
          <div style={{ fontWeight: 800 }}>
            Tom {saved.key}
            {saved.minor ? "m" : ""} · {saved.bpm} BPM · {saved.meter}
          </div>
          {lyricsMsg && <div style={{ fontWeight: 700, fontSize: 13 }}>{lyricsMsg}</div>}
        </div>
        <Link to={`/musicas/${saved.id}/multitrack`} className="btn btn-accent pr">
          <Upload size={16} aria-hidden="true" /> Carregar multitrack (.zip)
        </Link>
        <Link to={`/musicas/${saved.id}`} className="btn btn-soft pr">
          Ver a ficha
        </Link>
        <button
          type="button"
          className="btn btn-soft pr"
          style={{ background: "transparent", border: "1px solid var(--border)" }}
          onClick={() => {
            setSaved(null);
            setTried(false);
            setLyricsMsg("");
            setF((o) => ({ ...o, title: "", artist: "", leads: [], lyrics: "", youtube: "", chords: "", note: "", kinds: ["intro", "verso", "refrao"] }));
            nav("/musicas/nova", { replace: true });
          }}
        >
          Outra música
        </button>
      </div>
    );
  }

  const missing = tried && !f.title.trim();
  const chip = (on: boolean) => ({
    height: 40, padding: "0 12px", borderRadius: 13, fontSize: 13, fontWeight: 800,
    border: `1px solid ${on ? "var(--accent)" : "var(--border)"}`, background: on ? "var(--accent)" : "transparent", color: on ? "var(--accent-ink)" : "var(--text-soft)",
  });

  const form = (
    <form className="stack" style={{ gap: 14 }} onSubmit={(e) => { e.preventDefault(); save(); }} noValidate>
      <section className="card stack" style={{ gap: 10 }} aria-label="Dados da música">
        <label htmlFor="nm-title" style={{ fontWeight: 800, fontSize: 14 }}>Nome da música *</label>
        <input
          id="nm-title" ref={titleRef} className="input" value={f.title} maxLength={120} onChange={(e) => set("title", e.target.value)}
          aria-invalid={missing} aria-describedby={missing ? "nm-title-err" : undefined}
          style={missing ? { borderColor: "var(--coral)", boxShadow: "0 0 0 1px var(--coral)" } : undefined}
        />
        {missing && <span id="nm-title-err" role="alert" style={{ color: "var(--coral)", fontWeight: 700, fontSize: 13 }}>Dá um nome pra música antes de salvar</span>}
        <label htmlFor="nm-artist" style={{ fontWeight: 800, fontSize: 14 }}>Artista ou versão</label>
        <input id="nm-artist" className="input" value={f.artist} maxLength={80} onChange={(e) => set("artist", e.target.value)} />
        <span style={{ fontWeight: 800, fontSize: 14 }} id="nm-leads">Quem puxa a voz</span>
        <div className="row" style={{ gap: 6, flexWrap: "wrap" }} role="group" aria-labelledby="nm-leads">
          {s.people.map((p) => {
            const on = f.leads.includes(p.id);
            return (
              <button key={p.id} type="button" className="pr" aria-pressed={on} style={chip(on)} onClick={() => set("leads", on ? f.leads.filter((x) => x !== p.id) : [...f.leads, p.id])}>
                {p.name}
              </button>
            );
          })}
        </div>
        <span style={{ fontWeight: 800, fontSize: 14 }} id="nm-moment">Momento do culto</span>
        <div className="row" style={{ gap: 6, flexWrap: "wrap" }} role="radiogroup" aria-labelledby="nm-moment">
          {MOMENTS.map((m) => (
            <button key={m} type="button" role="radio" aria-checked={f.moment === m} className="pr" style={chip(f.moment === m)} onClick={() => set("moment", f.moment === m ? "" : m)}>
              {m}
            </button>
          ))}
        </div>
      </section>

      <section className="card stack" style={{ gap: 10 }} aria-label="Tom, andamento e compasso">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <span style={{ fontWeight: 800, fontSize: 14 }} id="nm-key">Tom da banda</span>
          <span className="row small" style={{ gap: 8, fontWeight: 700 }}>
            Tom menor <Switch on={f.minor} onChange={(v) => set("minor", v)} label="Tom menor" />
          </span>
        </div>
        <div role="radiogroup" aria-labelledby="nm-key" style={{ display: "grid", gridTemplateColumns: "repeat(6, minmax(0, 1fr))", gap: 6 }}>
          {KEYS.map((k) => (
            <button key={k} type="button" role="radio" aria-checked={f.key === k} className="pr" onClick={() => set("key", k)}
              style={{ height: 44, borderRadius: 13, fontWeight: 900, fontSize: 15, border: `1px solid ${f.key === k ? "transparent" : "var(--border)"}`, background: f.key === k ? "var(--gradient)" : "var(--bg)", color: f.key === k ? "var(--accent-ink)" : "var(--text)" }}>
              {k}
              {f.minor && f.key === k ? "m" : ""}
            </button>
          ))}
        </div>
        <span style={{ fontWeight: 800, fontSize: 14 }}>BPM</span>
        <div className="row" style={{ gap: 8 }}>
          <button type="button" className="icon-btn pr" aria-label="Diminuir BPM" onClick={() => set("bpm", Math.max(40, f.bpm - 1))}><Minus size={18} aria-hidden="true" /></button>
          <output aria-live="polite" style={{ minWidth: 70, textAlign: "center", fontSize: 30, fontWeight: 900, color: "var(--teal)" }}>{f.bpm}</output>
          <button type="button" className="icon-btn pr" aria-label="Aumentar BPM" onClick={() => set("bpm", Math.min(220, f.bpm + 1))}><Plus size={18} aria-hidden="true" /></button>
          <span className="grow" />
          <button type="button" className="btn btn-soft pr" style={{ height: 44, color: "var(--teal)" }}
            onClick={() => {
              const r = tapTempo(taps, performance.now());
              setTaps(r.taps);
              if (r.bpm) set("bpm", r.bpm);
            }}>
            Bater {taps.length > 1 ? `(${taps.length})` : ""}
          </button>
        </div>
        <span style={{ fontWeight: 800, fontSize: 14 }} id="nm-meter">Compasso</span>
        <div className="row" style={{ gap: 6 }} role="radiogroup" aria-labelledby="nm-meter">
          {METERS.map((m) => (
            <button key={m} type="button" role="radio" aria-checked={f.meter === m} className="pr" style={chip(f.meter === m)} onClick={() => set("meter", m)}>{m}</button>
          ))}
        </div>
      </section>

      <section className="card stack" style={{ gap: 10 }} aria-label="Estrutura">
        <span style={{ fontWeight: 800, fontSize: 14 }}>Estrutura</span>
        <div className="row" style={{ gap: 6, flexWrap: "wrap", minHeight: 36 }} aria-live="polite">
          {parts.length ? parts.map((p, i) => (
            <button key={i} type="button" className="pr" aria-label={`Tirar ${p.label}`} onClick={() => set("kinds", f.kinds.filter((_, j) => j !== i))}
              style={{ height: 34, padding: "0 10px", borderRadius: 10, border: 0, background: PART_COLOR[p.kind], color: "var(--accent-ink)", fontWeight: 800, fontSize: 12 }}>
              {p.label}
            </button>
          )) : <span className="muted small">Toque nos botões abaixo para montar a estrutura.</span>}
        </div>
        <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
          {ADD.map(([k, label]) => (
            <button key={k} type="button" className="pr" onClick={() => set("kinds", [...f.kinds, k].slice(0, 40))}
              style={{ height: 36, padding: "0 10px", borderRadius: 11, border: `1px dashed ${PART_COLOR[k]}`, background: "transparent", color: PART_COLOR[k], fontWeight: 800, fontSize: 12 }}>
              + {label}
            </button>
          ))}
        </div>
        <span className="muted small">Toque numa parte para tirar.</span>
      </section>

      <section className="card stack" style={{ gap: 10 }} aria-label="Materiais">
        <label htmlFor="nm-yt" style={{ fontWeight: 800, fontSize: 14 }}>Link do YouTube</label>
        <input id="nm-yt" className="input" type="url" inputMode="url" value={f.youtube} onChange={(e) => set("youtube", e.target.value)} placeholder="https://youtube.com/..." />
        <label htmlFor="nm-lyrics" style={{ fontWeight: 800, fontSize: 14 }}>Letra</label>
        <textarea id="nm-lyrics" className="input" style={{ height: 180, padding: 12, resize: "vertical", lineHeight: 1.45 }} value={f.lyrics} onChange={(e) => set("lyrics", e.target.value)} placeholder={"Separe as partes com uma linha em branco.\nOpcional: comece a parte com [Refrão]."} />
        <label htmlFor="nm-chords" style={{ fontWeight: 800, fontSize: 14 }}>Link da cifra ou PDF</label>
        <input id="nm-chords" className="input" type="url" inputMode="url" value={f.chords} onChange={(e) => set("chords", e.target.value)} />
        <label htmlFor="nm-note" style={{ fontWeight: 800, fontSize: 14 }}>Recado pra banda</label>
        <input id="nm-note" className="input" value={f.note} maxLength={200} onChange={(e) => set("note", e.target.value)} />
        <div className="row" style={{ gap: 10 }}>
          <span className="grow" style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontWeight: 700 }}>Mandar a letra pro Base Lyrics</span>
            <span className="muted small">Cria a música na biblioteca, um slide por parte</span>
          </span>
          <Switch on={f.toLyrics} onChange={(v) => set("toLyrics", v)} label="Mandar a letra pro Base Lyrics" />
        </div>
      </section>

      <button type="submit" className="btn btn-gradient pr" style={{ height: 54, borderRadius: 18, fontSize: 16 }}>
        {editing ? "Salvar mudanças" : "Salvar música"}
      </button>
      {editing && (
        <button type="button" className="btn btn-soft pr" style={{ color: "var(--coral)" }} onClick={() => { if (confirm(`Apagar ${editing.title}? Ela vai para a Lixeira.`)) { run("deleteSong", { id: editing.id }); nav("/musicas"); } }}>
          Apagar música
        </button>
      )}
    </form>
  );

  const preview = (
    <aside className="card" aria-label="Prévia da ficha" style={{ position: "sticky", top: 24, display: "flex", flexDirection: "column", gap: 12 }}>
      <span className="eyebrow" style={{ fontSize: 11 }}>PRÉVIA DA FICHA</span>
      <div className="row" style={{ gap: 14 }}>
        <span style={{ width: 72, height: 72, borderRadius: 20, background: "var(--gradient)", color: "var(--accent-ink)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 26, fontWeight: 900 }}>
          {f.key}{f.minor ? "m" : ""}
        </span>
        <div className="grow" style={{ minWidth: 0 }}>
          <div className="ellipsis" style={{ fontSize: 22, fontWeight: 900, letterSpacing: -0.6, color: f.title ? "var(--text)" : "var(--text-off)" }}>{f.title || "Nome da música"}</div>
          <div className="muted small ellipsis">{f.artist || "Artista"}{f.moment ? ` · ${f.moment}` : ""}</div>
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 }}>
        {[[String(f.bpm), "BPM", "var(--teal)"], [f.meter, "Compasso", "var(--lilac)"], [String(parts.length), "Partes", "var(--accent)"]].map(([v, l, c]) => (
          <div key={l} style={{ borderRadius: 14, background: "var(--bg)", padding: "8px 4px", textAlign: "center" }}>
            <div style={{ fontSize: 20, fontWeight: 900, color: c }}>{v}</div>
            <div className="muted" style={{ fontSize: 11, fontWeight: 700 }}>{l}</div>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", height: 14, borderRadius: 7, overflow: "hidden", gap: 2 }} role="img" aria-label={`Estrutura: ${parts.map((p) => p.label).join(", ") || "vazia"}`}>
        {parts.map((p, i) => <span key={i} style={{ flex: 1, background: PART_COLOR[p.kind] }} />)}
        {!parts.length && <span style={{ flex: 1, background: "var(--surface-2)" }} />}
      </div>
    </aside>
  );

  return (
    <div className="stack" style={{ gap: wide ? 18 : 14 }}>
      <BackHeader eyebrow={editing ? "EDITAR MÚSICA" : "REPERTÓRIO"} title={editing ? editing.title : "Nova música"} fallback="/musicas" />
      {wide ? (
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.3fr) minmax(0, 1fr)", gap: 18, alignItems: "start" }}>
          {form}
          {preview}
        </div>
      ) : (
        form
      )}
    </div>
  );
}
