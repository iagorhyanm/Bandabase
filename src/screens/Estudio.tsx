/* Etapa 5: Estúdio. Toca a multitrack com mute/solo, volume, loop por parte, andamento e tom, modo fone e "Minha voz". */
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Headphones, Mic, Pause, Play, Repeat, Square, Split, Upload, Wand2 } from "lucide-react";
import { BackHeader, Sheet, Switch } from "../components/ui";
import { Avatar } from "../components/Avatar";
import { files, run, useDb } from "../data/store";
import { canAdmin, canEditSongs, personById, songById } from "../data/selectors";
import { decodeInfo, INSTRUMENT_COLOR } from "../multitrack/detect";
import { demoStems, Engine } from "../studio/engine";
import type { Instrument, Track } from "../data/types";
import { uid } from "../../shared/ops.js";
import { useLayout } from "../utils/useLayout";

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export function Estudio() {
  const { id } = useParams();
  const db = useDb();
  const nav = useNavigate();
  const song = id ? songById(db, id) : undefined;
  if (!song) {
    const list = db.songs.filter((s) => s.hasMultitrack);
    return (
      <div className="stack">
        <BackHeader eyebrow="ESTÚDIO · MULTITRACK" title="Escolha a música" fallback="/musicas" />
        {canAdmin(db) && (
          <Link className="btn btn-gradient pr" to="/separar" style={{ height: 52 }}><Split size={18} /> Separar faixas com IA <span className="mini-tag" style={{ background: "rgba(0,0,0,.15)" }}>LÍDER</span></Link>
        )}
        {list.length === 0 && <p className="muted">Nenhuma música tem multitrack ainda. Carregue um .zip{canAdmin(db) ? " ou separe um áudio com IA" : ""}.</p>}
        {list.map((s) => <button key={s.id} className="list-card pr" onClick={() => nav(`/estudio/${s.id}`)}><b>{s.title}</b><span className="muted small">{s.artist}</span></button>)}
        <Link className="btn btn-accent pr" to="/multitrack"><Upload size={18} /> Carregar .zip</Link>
      </div>
    );
  }
  return <Studio key={song.id} songId={song.id} />;
}

function Studio({ songId }: { songId: string }) {
  const db = useDb();
  const layout = useLayout();
  const song = songById(db, songId)!;
  const audioEditor = canEditSongs(db) || db.people.find((p) => p.id === db.meId)?.perms.includes("audio");
  const tracks = db.tracks
    .filter((t) => t.songId === songId && t.enabled && (!t.by || t.approved || t.by === db.meId))
    .sort((a, b) => a.order - b.order);
  const pending = db.tracks.filter((t) => t.songId === songId && t.by && !t.approved);
  const key = tracks.map((t) => t.id).join(",");

  const eng = useRef<Engine | null>(null);
  const [state, setState] = useState<"empty" | "loading" | "ready" | "error">(tracks.length ? "loading" : "empty");
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  const [mix, setMix] = useState<Record<string, { gain: number; mute: boolean; solo: boolean }>>({});
  const [loopPart, setLoopPart] = useState<string | null>(null);
  const [loopOn, setLoopOn] = useState(false);
  const [tempo, setTempo] = useState(1);
  const [semis, setSemis] = useState(0);
  const [fone, setFone] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [rec, setRec] = useState<MediaRecorder | null>(null);
  const [busy, setBusy] = useState("");
  const [waves, setWaves] = useState<number[][]>([]);

  useEffect(() => {
    if (!tracks.length) { setState("empty"); return; }
    const e = new Engine();
    eng.current = e;
    setState("loading");
    let dead = false;
    Promise.all(tracks.map((tr) => files.get(tr.file)))
      .then(async (blobs) => {
        if (blobs.some((b) => !b)) throw new Error("faltou arquivo");
        await e.load(blobs as Blob[]);
        if (dead) return;
        tracks.forEach((tr, i) => (e.chans[i].fone = tr.headphonesOnly));
        e.onEnd = () => setPlaying(false);
        setWaves(e.peaks(layout === "phone" ? 60 : 90));
        setState("ready");
      })
      .catch(() => !dead && setState("error"));
    const iv = setInterval(() => setT(e.time), 200);
    return () => { dead = true; clearInterval(iv); e.close(); setPlaying(false); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // aplica mixer, tempo, tom e modo fone
  useEffect(() => {
    const e = eng.current;
    if (!e || state !== "ready") return;
    tracks.forEach((tr, i) => {
      const m = mix[tr.id] ?? { gain: 0.8, mute: false, solo: false };
      Object.assign(e.chans[i], m, { fone: tr.headphonesOnly });
    });
    e.tempo = tempo;
    e.semis = semis;
    e.foneMode = fone;
  });

  const dur = eng.current?.duration || (song.durationMs ?? 0) / 1000 || 1;
  const starts = song.parts.map((p, i) => song.partStarts?.[p.id] ?? (dur * i) / song.parts.length);
  const partAt = (sec: number) => { let k = 0; starts.forEach((s, i) => { if (sec >= s) k = i; }); return k; };
  const cur = partAt(t);

  useEffect(() => {
    const e = eng.current;
    if (!e) return;
    if (loopOn && loopPart) {
      const i = song.parts.findIndex((p) => p.id === loopPart);
      e.loop = [Math.round(starts[i] * e.rate), Math.round((starts[i + 1] ?? dur) * e.rate)];
    } else e.loop = null;
  });

  const toggle = () => {
    const e = eng.current;
    if (!e || state !== "ready") return;
    if (e.playing) { e.stop(); setPlaying(false); } else { e.play(); setPlaying(true); }
  };
  const seek = (sec: number) => { eng.current?.seek(sec); setT(sec); };
  const setM = (id: string, p: Partial<{ gain: number; mute: boolean; solo: boolean }>) =>
    setMix((m) => {
      const base = m[id] ?? { gain: 0.8, mute: false, solo: false };
      const next = { ...m, [id]: { ...base, ...p } };
      if (p.solo) for (const k of Object.keys(next)) if (k !== id) next[k] = { ...next[k], solo: false };
      return next;
    });

  const genDemo = async () => {
    setBusy("Gerando faixas de exemplo…");
    const stems = await demoStems(song.bpm || 80);
    const list: Track[] = [];
    for (const [i, s] of stems.entries()) {
      const fid = uid();
      await files.put(fid, s.blob);
      const ins = s.name as Instrument;
      list.push({ id: uid(), songId, name: s.name, instrument: ins, color: INSTRUMENT_COLOR[ins], file: fid, fileName: `${s.name}.wav`, durationMs: 40000, headphonesOnly: ins === "Click", order: i, enabled: true, bytes: s.blob.size });
    }
    const info = await decodeInfo(stems[2].blob, true);
    run("saveTracks", { songId, tracks: list, peaks: info.peaks, durationMs: info.durationMs });
    setBusy("");
  };

  const record = async () => {
    if (rec) { rec.stop(); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(stream);
      const parts: Blob[] = [];
      r.ondataavailable = (ev) => parts.push(ev.data);
      r.onstop = async () => {
        stream.getTracks().forEach((x) => x.stop());
        eng.current?.stop(); setPlaying(false); setRec(null);
        const blob = new Blob(parts, { type: r.mimeType });
        setBusy("Enviando sua voz…");
        const fid = uid();
        await files.put(fid, blob);
        const me = personById(db, db.meId);
        run("addRecording", { track: { id: uid(), songId, name: `Voz · ${me?.name ?? "eu"}`, instrument: "Vozes", color: "#D6F26E", file: fid, fileName: "voz.webm", durationMs: Math.round(dur * 1000), order: 99, bytes: blob.size } });
        setBusy("");
      };
      seek(starts[cur] ?? 0);
      r.start();
      setRec(r);
      eng.current?.play(); setPlaying(true);
    } catch {
      setBusy("Não consegui usar o microfone. Libere o acesso nas configurações.");
    }
  };

  const anySolo = Object.values(mix).some((x) => x.solo);
  const peaks = song.peaks ?? Array.from({ length: 120 }, (_, i) => 0.3 + 0.5 * Math.abs(Math.sin(i * 0.37)));
  const wide = layout !== "phone";

  const main = (
    <div className="stack">
      <div className="card stack" style={{ gap: 12 }}>
        <div className="row small muted"><span className="grow">{fmt(t)} · {song.parts[cur]?.label ?? ""}</span>{fmt(dur)}</div>
        <div role="slider" aria-label="Posição" aria-valuemin={0} aria-valuemax={Math.round(dur)} aria-valuenow={Math.round(t)} tabIndex={0}
          style={{ display: "flex", alignItems: "center", gap: 2, height: 70, cursor: "pointer" }}
          onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); seek(((e.clientX - r.left) / r.width) * dur); }}
          onKeyDown={(e) => { if (e.key === "ArrowRight") seek(t + 5); if (e.key === "ArrowLeft") seek(t - 5); }}>
          {peaks.filter((_, i) => i % Math.ceil(peaks.length / 90) === 0).map((p, i, arr) => (
            <i key={i} style={{ flex: 1, height: `${Math.max(8, p * 100)}%`, borderRadius: 2, background: i / arr.length < t / dur ? "var(--accent)" : "var(--surface-2)" }} />
          ))}
        </div>
        <div className="chips">
          {song.parts.map((p, i) => (
            <button key={p.id} className={`chip${(loopOn ? loopPart === p.id : cur === i) ? " on" : ""}`} onClick={() => { setLoopPart(p.id); seek(starts[i]); }}>{p.label}</button>
          ))}
        </div>
        {audioEditor && song.parts[cur] && (
          <button className="btn btn-soft btn-sm pr" style={{ alignSelf: "flex-start" }} onClick={() => run("setPartStart", { songId, partId: song.parts[partAt(t)].id, sec: Math.round(t * 10) / 10 })}>
            Marcar início de "{song.parts[cur].label}" aqui
          </button>
        )}
      </div>

      <div className="row" style={{ gap: 10 }}>
        <button className={`icon-btn${loopOn ? " on" : ""}`} aria-pressed={loopOn} aria-label="Repetir a parte" style={loopOn ? { background: "var(--accent)", color: "#0B0E14" } : undefined} onClick={() => { setLoopOn(!loopOn); if (!loopPart) setLoopPart(song.parts[cur]?.id ?? null); }}><Repeat size={20} /></button>
        <button className="btn btn-accent grow pr" style={{ height: 52 }} disabled={state !== "ready"} onClick={toggle}>
          {playing ? <><Pause size={18} /> Pausar</> : <><Play size={18} /> {state === "loading" ? "Carregando…" : "Tocar"}</>}
        </button>
      </div>

      {state === "error" && <p style={{ color: "var(--coral)" }}>Não consegui abrir as faixas. Tente carregar o .zip de novo.</p>}
      {state === "empty" && (
        <div className="card stack">
          <b>Essa música ainda não tem faixas.</b>
          <Link className="btn btn-accent pr" to={`/musicas/${songId}/multitrack`}><Upload size={18} /> Carregar .zip</Link>
          {canAdmin(db) && <Link className="btn btn-gradient pr" to={`/estudio/${songId}/separar`}><Split size={18} /> Separar um áudio com IA</Link>}
          <button className="btn btn-soft pr" onClick={genDemo}><Wand2 size={18} /> Gerar faixas de exemplo</button>
        </div>
      )}

      {tracks.length > 0 && (
        <div className="card" style={{ padding: 8 }}>
          {tracks.map((tr, i) => {
            const m = mix[tr.id] ?? { gain: 0.8, mute: false, solo: false };
            const on = (b: boolean, c: string) => (b ? { background: c, color: "#0B0E14" } : undefined);
            return (
              <div key={tr.id} className="row" style={{ gap: 8, padding: "8px 6px", flexWrap: wide ? "nowrap" : "wrap" }}>
                <i style={{ width: 4, height: 26, borderRadius: 2, background: tr.color }} />
                <b className="ellipsis" style={{ width: wide ? 130 : 90, fontSize: 14 }}>{tr.name}{tr.by && !tr.approved ? " (só você)" : ""}</b>
                {tr.headphonesOnly && <Headphones size={14} aria-label="Só fone" className="muted" />}
                <button className="mini-btn" aria-pressed={m.mute} aria-label={`Mudo ${tr.name}`} style={on(m.mute, "var(--coral)")} onClick={() => setM(tr.id, { mute: !m.mute })}>M</button>
                <button className="mini-btn" aria-pressed={m.solo} aria-label={`Solo ${tr.name}`} style={on(m.solo, "var(--accent)")} onClick={() => setM(tr.id, { solo: !m.solo })}>S</button>
                <input type="range" min={0} max={1} step={0.01} value={m.gain} aria-label={`Volume ${tr.name}`} className={wide ? "" : "grow"} style={{ accentColor: tr.color, width: wide ? 90 : undefined }} onChange={(e) => setM(tr.id, { gain: Number(e.target.value) })} />
                <Wave full={!wide} peaks={waves[i]} color={tr.color} dim={m.mute || (anySolo && !m.solo)} at={t / dur} onSeek={(f) => seek(f * dur)} />
                {tr.by === db.meId && <button className="mini-btn" aria-label="Apagar minha gravação" onClick={() => run("deleteRecording", { id: tr.id })}>×</button>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  const side = (
    <div className="stack">
      <div className="card stack">
        <div className="row"><span className="grow"><b>Modo fone</b><div className="muted small">Click e guia só no lado esquerdo do fone</div></span><Switch on={fone} onChange={setFone} label="Modo fone" /></div>
      </div>
      {audioEditor && pending.length > 0 && (
        <div className="card stack">
          <b>Vozes pra aprovar <span className="count-pill">{pending.length}</span></b>
          {pending.map((tr) => {
            const p = personById(db, tr.by!);
            return (
              <div key={tr.id} className="stack" style={{ gap: 8 }}>
                <div className="row" style={{ gap: 8 }}>{p && <Avatar p={p} size={28} />}<b>{p?.name ?? "Alguém"}</b></div>
                <div className="row" style={{ gap: 8 }}>
                  <button className="btn btn-accent btn-sm pr" onClick={() => run("approveRecording", { id: tr.id, approved: true })}>Aprovar</button>
                  <button className="btn btn-outline-ink btn-sm pr" onClick={() => run("deleteRecording", { id: tr.id })}>Pedir pra refazer</button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <div className="card small muted">Sua gravação só aparece pra banda depois que o líder aprovar.</div>
    </div>
  );

  return (
    <div className="stack">
      <BackHeader eyebrow="ESTÚDIO · MULTITRACK" title={song.title} fallback={`/musicas/${songId}`} />
      <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
        {audioEditor && <Link className="btn btn-soft btn-sm pr" to={`/musicas/${songId}/multitrack`}><Upload size={16} /> Carregar .zip</Link>}
        {canAdmin(db) && <Link className="btn btn-soft btn-sm pr" to={`/estudio/${songId}/separar`}><Split size={16} /> Separar faixas <span className="mini-tag" style={{ background: "rgba(255,181,71,.15)", color: "#FFB547" }}>LÍDER</span></Link>}
        <button className="btn btn-soft btn-sm pr" onClick={() => setSheet(true)}>Tom e andamento</button>
        <button className="btn btn-soft btn-sm pr" style={{ color: "var(--coral)" }} disabled={state !== "ready"} onClick={record}>
          {rec ? <><Square size={16} /> Parar gravação</> : <><Mic size={16} /> Gravar minha voz</>}
        </button>
      </div>
      {busy && <p className="muted" aria-live="polite">{busy}</p>}
      {wide ? <div style={{ display: "grid", gridTemplateColumns: "1fr 300px", gap: 16 }}>{main}{side}</div> : <>{main}{side}</>}

      <Sheet open={sheet} onClose={() => setSheet(false)} title="Tom e andamento">
        <div className="stack">
          <div>
            <div className="muted small">Andamento: {Math.round(tempo * 100)}%{song.bpm ? ` · ${Math.round(song.bpm * tempo)} BPM` : ""}</div>
            <input type="range" min={0.6} max={1.25} step={0.05} value={tempo} onChange={(e) => setTempo(Number(e.target.value))} style={{ width: "100%" }} aria-label="Andamento" />
          </div>
          <div className="row" style={{ gap: 10 }}>
            <span className="grow">Tom: {semis > 0 ? `+${semis}` : semis} semitom(s)</span>
            <button className="mini-btn" aria-label="Descer meio tom" onClick={() => setSemis(Math.max(-6, semis - 1))}>−</button>
            <button className="mini-btn" aria-label="Subir meio tom" onClick={() => setSemis(Math.min(6, semis + 1))}>+</button>
          </div>
          <button className="btn btn-outline-ink pr" onClick={() => { setTempo(1); setSemis(0); }}>Voltar ao original</button>
        </div>
      </Sheet>
    </div>
  );
}

export function Wave({ full, peaks, color, dim, at, onSeek }: { full: boolean; peaks?: number[]; color: string; dim: boolean; at: number; onSeek: (f: number) => void }) {
  if (!peaks) return <span className="grow" />;
  return (
    <div className="grow" aria-hidden onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); onSeek((e.clientX - r.left) / r.width); }}
      style={{ display: "flex", alignItems: "center", gap: 1, height: 30, minWidth: 0, flexBasis: full ? "100%" : undefined, cursor: "pointer", opacity: dim ? 0.3 : 1 }}>
      {peaks.map((p, i) => (
        <i key={i} style={{ flex: 1, minWidth: 1, height: `${Math.max(6, p * 100)}%`, borderRadius: 1, background: color, opacity: i / peaks.length < at ? 1 : 0.45 }} />
      ))}
    </div>
  );
}
