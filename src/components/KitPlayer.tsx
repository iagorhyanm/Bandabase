/**
 * Tocador do kit: todas as partes da música começam juntas no mesmo AudioContext,
 * cada uma com seu GainNode. Ligar/desligar uma parte só mexe no ganho (fica sempre em sincronia).
 */
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, FileText, Pause, Play, Youtube } from "lucide-react";
import { files } from "../data/store";
import type { PubSong } from "../data/link";
import { Sheet } from "./ui";

const fmt = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;

export function KitPlayer({ songs, tk, index, onIndex, showMaterials = true }: { songs: PubSong[]; tk?: string; index: number; onIndex: (i: number) => void; showMaterials?: boolean }) {
  const song = songs[index];
  const ctx = useRef<AudioContext | null>(null);
  const bufs = useRef<Record<string, AudioBuffer>>({});
  const gains = useRef<Record<string, GainNode>>({});
  const srcs = useRef<AudioBufferSourceNode[]>([]);
  const startAt = useRef(0);
  const offset = useRef(0);
  const [on, setOn] = useState<Record<string, boolean>>({});
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(0);
  const [dur, setDur] = useState(0);
  const [loading, setLoading] = useState(false);
  const [lyrics, setLyrics] = useState(false);

  const stopSources = () => {
    srcs.current.forEach((x) => { try { x.stop(); } catch { /* já parou */ } });
    srcs.current = [];
  };

  // troca de música: para, zera e carrega as partes
  useEffect(() => {
    stopSources();
    setPlaying(false);
    offset.current = 0;
    setPos(0);
    bufs.current = {};
    gains.current = {};
    setOn(Object.fromEntries((song?.parts ?? []).map((p) => [p.id, true])));
    setDur((song?.parts[0]?.durationMs ?? 0) / 1000);
    return stopSources;
  }, [song?.id]);

  async function load() {
    if (!song) return false;
    const c = (ctx.current ??= new AudioContext());
    if (c.state === "suspended") await c.resume();
    const need = song.parts.filter((p) => !bufs.current[p.id]);
    if (!need.length) return true;
    setLoading(true);
    await Promise.all(
      need.map(async (p) => {
        const b = await files.get(p.file, tk);
        if (!b) return;
        try {
          bufs.current[p.id] = await c.decodeAudioData(await b.arrayBuffer());
        } catch { /* arquivo inválido */ }
      }),
    );
    setLoading(false);
    setDur(Math.max(0, ...Object.values(bufs.current).map((b) => b.duration)));
    return Object.keys(bufs.current).length > 0;
  }

  async function play() {
    if (!(await load())) return;
    const c = ctx.current!;
    stopSources();
    const t0 = c.currentTime + 0.08;
    for (const p of song.parts) {
      const b = bufs.current[p.id];
      if (!b) continue;
      const g = (gains.current[p.id] ??= (() => { const x = c.createGain(); x.connect(c.destination); return x; })());
      g.gain.value = on[p.id] === false ? 0 : 1;
      const src = c.createBufferSource();
      src.buffer = b;
      src.connect(g);
      if (offset.current < b.duration) src.start(t0, offset.current);
      srcs.current.push(src);
    }
    startAt.current = t0 - offset.current;
    setPlaying(true);
  }
  function pause() {
    if (ctx.current) offset.current = Math.max(0, ctx.current.currentTime - startAt.current);
    stopSources();
    setPlaying(false);
  }

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const tick = () => {
      const c = ctx.current;
      if (c) {
        const t = c.currentTime - startAt.current;
        if (dur && t >= dur) {
          stopSources();
          offset.current = 0;
          setPos(0);
          setPlaying(false);
          return;
        }
        setPos(Math.max(0, t));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, dur]);

  const toggle = (id: string) => {
    const v = !(on[id] !== false);
    setOn((o) => ({ ...o, [id]: v }));
    const g = gains.current[id];
    if (g && ctx.current) g.gain.setTargetAtTime(v ? 1 : 0, ctx.current.currentTime, 0.015);
  };
  const all = () => {
    const allOn = song.parts.every((p) => on[p.id] !== false);
    const next = Object.fromEntries(song.parts.map((p) => [p.id, !allOn]));
    setOn(next);
    for (const p of song.parts) gains.current[p.id]?.gain.setTargetAtTime(allOn ? 0 : 1, ctx.current!.currentTime, 0.015);
  };
  const seek = (f: number) => {
    const was = playing;
    if (was) pause();
    offset.current = f * dur;
    setPos(offset.current);
    if (was) play();
  };

  if (!song) return null;
  return (
    <div className="stack" style={{ gap: 12 }}>
      <section className="card stack" style={{ gap: 12, padding: 18 }} aria-label="Tocador">
        <div className="row">
          <span className="keybox" aria-label={`Tom ${song.key}`}><small>TOM</small>{song.key || "–"}</span>
          <div className="grow" style={{ minWidth: 0 }}>
            {songs.length > 1 && <div className="small muted" style={{ fontWeight: 700 }}>Música {index + 1} de {songs.length}</div>}
            <div className="ellipsis" style={{ fontWeight: 800, fontSize: 21 }}>{song.name}</div>
            <div className="small muted">{song.bpm ? `${song.bpm} BPM · ` : ""}{song.artist}</div>
          </div>
        </div>
        {song.parts.length > 0 ? (
          <>
            <div
              className="progress"
              role="slider"
              tabIndex={0}
              aria-label="Posição"
              aria-valuemin={0}
              aria-valuemax={Math.round(dur)}
              aria-valuenow={Math.round(pos)}
              style={{ height: 8, cursor: "pointer" }}
              onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); seek((e.clientX - r.left) / r.width); }}
              onKeyDown={(e) => { if (e.key === "ArrowRight") seek(Math.min(1, (pos + 5) / (dur || 1))); if (e.key === "ArrowLeft") seek(Math.max(0, (pos - 5) / (dur || 1))); }}
            >
              <div style={{ height: 8, width: `${dur ? (pos / dur) * 100 : 0}%`, background: "linear-gradient(90deg,#D8FA6A,#8BE36E)" }} />
            </div>
            <div className="row small muted" style={{ fontWeight: 700 }}><span className="grow">{fmt(pos)}</span><span>{fmt(dur)}</span></div>
            <div className="row" style={{ justifyContent: "center", gap: 24 }}>
              <button type="button" className="icon-btn pr" aria-label="Música anterior" disabled={index === 0} onClick={() => onIndex(index - 1)}><ChevronLeft size={20} aria-hidden="true" /></button>
              <button type="button" className="play pr" aria-label={playing ? "Pausar" : "Tocar"} onClick={() => (playing ? pause() : play())} disabled={loading}>
                {loading ? <span className="small" style={{ fontWeight: 800 }}>…</span> : playing ? <Pause size={28} aria-hidden="true" /> : <Play size={28} aria-hidden="true" />}
              </button>
              <button type="button" className="icon-btn pr" aria-label="Próxima música" disabled={index >= songs.length - 1} onClick={() => onIndex(index + 1)}><ChevronRight size={20} aria-hidden="true" /></button>
            </div>
          </>
        ) : (
          <p className="small muted" style={{ margin: 0 }}>Essa música ainda não tem kit.</p>
        )}
      </section>

      {(song.parts.length > 0 || showMaterials) && (
        <section className="card stack" style={{ gap: 12 }} aria-label="Partes">
          {song.parts.length > 0 && (
            <>
              <div className="row">
                <div className="grow"><b style={{ fontSize: 17 }}>Partes</b><div className="small muted">Toca pra ligar ou desligar</div></div>
                <button type="button" className="btn btn-soft btn-sm pr" onClick={all}>Todas</button>
              </div>
              <div className="parts">
                {song.parts.map((p) => (
                  <button key={p.id} type="button" aria-pressed={on[p.id] !== false} className={`part pr${on[p.id] === false ? " off" : ""}`} style={{ ["--c" as string]: p.color }} onClick={() => toggle(p.id)}>
                    <i aria-hidden="true" />
                    <span className="ellipsis">{p.name}</span>
                  </button>
                ))}
              </div>
            </>
          )}
          {showMaterials && (
            <div className="parts">
              <button type="button" className="btn btn-soft pr" disabled={!song.chords} onClick={() => song.chords && files.open(song.chords.file, tk)}><FileText size={16} aria-hidden="true" /> Cifra</button>
              <button type="button" className="btn btn-soft pr" disabled={!song.lyrics} onClick={() => setLyrics(true)}><FileText size={16} aria-hidden="true" /> Letra</button>
              <a className="btn btn-soft pr" aria-disabled={!song.ref} href={song.ref || undefined} target="_blank" rel="noreferrer" style={!song.ref ? { opacity: 0.4, pointerEvents: "none" } : undefined}><Youtube size={16} aria-hidden="true" /> Vídeo</a>
            </div>
          )}
        </section>
      )}
      <Sheet open={lyrics} onClose={() => setLyrics(false)} title={`Letra · ${song.name}`}>
        <pre style={{ whiteSpace: "pre-wrap", fontFamily: "inherit", fontSize: 16, lineHeight: 1.6, margin: 0 }}>{song.lyrics}</pre>
      </Sheet>
    </div>
  );
}
