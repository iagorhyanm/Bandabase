/* Separar faixas com IA: Áudio → Separando → Ouvir → Pronto. Só Líder e Coordenador(a). */
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AlertTriangle, Check, Cpu, Pause, Play, Shield, Split, Upload } from "lucide-react";
import { BackHeader, Switch } from "../components/ui";
import { files, run, useDb } from "../data/store";
import { canAdmin, songById } from "../data/selectors";
import { decodeInfo, INSTRUMENT_COLOR } from "../multitrack/detect";
import { Engine, wav } from "../studio/engine";
import { Wave } from "./Estudio";
import { idbGet, idbPut, pending, type PendingJob } from "../separar/store";
import type { Instrument, Track } from "../data/types";
import { uid } from "../../shared/ops.js";
import { useLayout } from "../utils/useLayout";

const MODEL_URL = import.meta.env.VITE_MODEL_URL || "https://huggingface.co/timcsy/demucs-web-onnx/resolve/main/htdemucs_embedded.onnx";
const SR = 44100;
const MAX_SEC = 600;
const STEPS = ["Áudio", "Separando", "Ouvir", "Pronto"];
const STEM: Record<string, { name: string; instrument: Instrument }> = {
  vocals: { name: "Voz", instrument: "Vozes" },
  instrumental: { name: "Instrumental", instrument: "Outro" },
  drums: { name: "Bateria", instrument: "Bateria" },
  bass: { name: "Baixo", instrument: "Baixo" },
  other: { name: "Outros", instrument: "Outro" },
};
const PHASES = ["Baixando a IA (só na 1ª vez)", "Lendo a música", "Separando a voz e os instrumentos", "Tom, BPM e preparando as faixas", "Enviando as faixas pra banda"];

type Out = { key: string; name: string; instrument: Instrument; color: string; blob: Blob; peaks: number[]; leak?: number; fone?: boolean };

export function Separar() {
  const { id } = useParams();
  const db = useDb();
  if (!canAdmin(db)) {
    return (
      <div className="stack">
        <BackHeader eyebrow="ESTÚDIO · SEPARAR FAIXAS" title="Só líderes" fallback={`/estudio/${id ?? ""}`} />
        <div className="card stack">
          <b>Só líderes podem separar faixas.</b>
          <span className="muted">Peça pro Líder ou pra Coordenação separar a música.</span>
          <Link className="btn btn-accent pr" to={`/estudio/${id ?? ""}`}>Voltar pro Estúdio</Link>
        </div>
      </div>
    );
  }
  return <Flow key={id ?? "escolher"} songId={id ?? ""} />;
}

function Flow({ songId }: { songId: string }) {
  const db = useDb();
  const nav = useNavigate();
  const layout = useLayout();
  const song = songById(db, songId);
  const [step, setStep] = useState(0);
  const [file, setFile] = useState<File | Blob | null>(null);
  const [fileName, setFileName] = useState("");
  const [stems, setStems] = useState<2 | 4>(4);
  const [alta, setAlta] = useState(false);
  const [click, setClick] = useState(true);
  const [drag, setDrag] = useState(false);
  const [err, setErr] = useState("");
  const [phase, setPhase] = useState(0);
  const [frac, setFrac] = useState(0);
  const [eta, setEta] = useState("");
  const [mode, setMode] = useState("");
  const [live, setLive] = useState<Record<string, number[]>>({});
  const [outs, setOuts] = useState<Out[]>([]);
  const [info, setInfo] = useState<{ bpm: number; key: string; dur: number } | null>(null);
  const [saving, setSaving] = useState(0);
  const resume = pending.get();
  const canResume = resume && resume.songId === songId && step === 0;
  const worker = useRef<Worker | null>(null);
  const wake = useRef<{ release(): Promise<void> } | null>(null);
  const t0 = useRef(0);
  const jobRef = useRef<PendingJob | null>(null);

  useEffect(() => () => { worker.current?.terminate(); void wake.current?.release(); }, []);

  if (!song) return <div className="stack"><BackHeader eyebrow="ESTÚDIO · SEPARAR FAIXAS" title="Escolha a música" fallback="/estudio" /><p className="muted">Pra qual música é o áudio?</p>{db.songs.map((s) => <button key={s.id} className="list-card pr" onClick={() => nav(`/estudio/${s.id}/separar`)}><b>{s.title}</b><span className="muted small">{s.artist}</span></button>)}<Link className="btn btn-soft pr" to="/musicas/nova">+ Nova música</Link></div>;

  const pick = (f: File | undefined) => {
    if (!f) return;
    if (!/^audio\//.test(f.type) && !/\.(mp3|wav|m4a|aac|flac|ogg|aif+)$/i.test(f.name)) return setErr("Escolha um áudio (MP3, WAV ou M4A).");
    setErr(""); setFile(f); setFileName(f.name);
  };

  const keepAwake = async () => {
    try { wake.current = await (navigator as unknown as { wakeLock: { request(t: string): Promise<{ release(): Promise<void> }> } }).wakeLock.request("screen"); } catch { /* sem suporte */ }
  };
  useEffect(() => {
    const on = () => { if (document.visibilityState === "visible" && step === 1) void keepAwake(); };
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, [step]);

  const start = async (job?: PendingJob) => {
    let src: Blob | null = file;
    let opts = { stems, alta, click };
    if (job) {
      src = (await idbGet(`${job.job}:file`)) as Blob | null;
      if (!src) { pending.set(null); return setErr("Não achei o áudio guardado. Escolha de novo."); }
      opts = { stems: job.stems, alta: job.alta, click: job.click };
      setStems(job.stems); setAlta(job.alta); setClick(job.click); setFileName(job.fileName);
    }
    if (!src) return;
    setErr(""); setStep(1); setPhase(1); setFrac(0); setLive({}); setOuts([]);
    void keepAwake();
    let buf: AudioBuffer;
    try {
      buf = await new OfflineAudioContext(2, 1, SR).decodeAudioData(await src.arrayBuffer());
    } catch {
      setStep(0); return setErr("Não consegui ler esse áudio. Tente MP3 ou WAV.");
    }
    if (buf.duration > MAX_SEC) { setStep(0); return setErr("A música passa de 10 minutos. Corte o áudio e tente de novo."); }
    const j: PendingJob = job ?? { job: uid(), songId, fileName, ...opts, at: Date.now() };
    if (!job) await idbPut(`${j.job}:file`, src);
    pending.set(j);
    jobRef.current = j;
    const left = buf.getChannelData(0).slice();
    const right = (buf.numberOfChannels > 1 ? buf.getChannelData(1) : buf.getChannelData(0)).slice();
    const length = left.length;
    const dur = buf.duration;

    worker.current?.terminate();
    const w = new Worker(new URL("../separar/separar.worker.ts", import.meta.url), { type: "module" });
    worker.current = w;
    t0.current = 0;
    const got: Out[] = [];
    w.onmessage = async (e) => {
      const m = e.data;
      if (m.type === "download") { setPhase(0); setFrac(m.got / m.total); setEta(`${Math.round(m.got / 1e6)} de ${Math.round(m.total / 1e6)} MB`); }
      else if (m.type === "mode") setMode(m.mode);
      else if (m.type === "progress") {
        setPhase(2); setFrac(m.frac);
        if (!m.resumed) {
          if (!t0.current) t0.current = performance.now() - 1;
          const el = (performance.now() - t0.current) / 1000, done = m.frac - (t0.current ? 0 : 0);
          if (done > 0.02) { const left = (el / done) * (1 - done); setEta(left > 90 ? `Falta cerca de ${Math.round(left / 60)} min neste aparelho` : `Falta menos de ${Math.max(1, Math.ceil(left / 10) * 10)} s`); }
        } else setEta("Continuando de onde parou…");
        if (m.peaks) setLive((l) => { const n = { ...l }; for (const k of Object.keys(m.peaks)) n[k] = [...(n[k] ?? []), m.peaks[k]]; return n; });
      } else if (m.type === "separated") {
        setPhase(3); setFrac(0); setEta("");
        setInfo({ bpm: m.bpm, key: m.key, dur });
        (w as Worker & { leak?: number[] }).leak = m.leak;
        (w as Worker & { beat?: [number, number] }).beat = [m.bpm, m.beatOffset];
        w.postMessage({ type: "encode", job: j.job, length, stems: opts.stems });
      } else if (m.type === "encoding") setFrac(m.frac);
      else if (m.type === "file") {
        const leakArr = (w as Worker & { leak?: number[] }).leak ?? [];
        const idx = ["drums", "bass", "other", "vocals"].indexOf(m.name);
        const meta = STEM[m.name];
        got.push({ key: m.name, ...meta, color: INSTRUMENT_COLOR[meta.instrument] === INSTRUMENT_COLOR.Outro && m.name === "other" ? "#7FB3FF" : INSTRUMENT_COLOR[meta.instrument], blob: m.blob, peaks: m.peaks, leak: idx >= 0 ? leakArr[idx] : Math.max(...leakArr, 0) });
      } else if (m.type === "encoded") {
        if (opts.click) {
          const [bpm, off] = (w as Worker & { beat?: [number, number] }).beat ?? [0, 0];
          if (bpm) {
            const c = await makeClick(bpm, off, dur, song.partStarts ? Object.values(song.partStarts) : []);
            got.push({ key: "click", name: "Click", instrument: "Click", color: INSTRUMENT_COLOR.Click, blob: c.blob, peaks: c.peaks, fone: true });
          }
        }
        setOuts([...got]);
        setStep(2);
        void wake.current?.release();
      } else if (m.type === "error") {
        setErr(m.message); setStep(0); void wake.current?.release();
      }
    };
    w.onerror = () => { setErr("A separação parou. Toque em Continuar de onde parou."); setStep(0); };
    w.postMessage({ type: "run", job: j.job, left, right, alta: opts.alta, modelUrl: MODEL_URL }, [left.buffer, right.buffer]);
  };

  const save = async () => {
    const j = jobRef.current;
    setStep(1); setPhase(4); setFrac(0); setEta("");
    try {
      const total = outs.reduce((n, o) => n + o.blob.size, 0);
      let sent = 0;
      const list: Track[] = [];
      for (const [i, o] of outs.entries()) {
        const fid = uid();
        await files.put(fid, o.blob, (s) => { setFrac((sent + s) / total); setSaving(Math.round(((sent + s) / total) * 100)); });
        sent += o.blob.size;
        list.push({ id: uid(), songId, name: o.name, instrument: o.instrument, color: o.color, file: fid, fileName: `${o.name}.${o.key === "click" ? "wav" : "mp3"}`, durationMs: Math.round((info?.dur ?? 0) * 1000), headphonesOnly: !!o.fone, order: i, enabled: true, bytes: o.blob.size, source: "ai_split" });
      }
      const main = await decodeInfo(outs[0].blob, true).catch(() => ({ peaks: undefined, durationMs: undefined }));
      run("saveTracks", { songId, tracks: list, peaks: main.peaks, durationMs: Math.round((info?.dur ?? 0) * 1000), bpm: info?.bpm, key: info?.key, announce: true });
      if (j) worker.current?.postMessage({ type: "clear", job: j.job, blocks: Math.ceil(((info?.dur ?? 0) * SR) / (30 * SR)) });
      pending.set(null);
      setStep(3);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Não consegui enviar. Tente de novo."); setStep(2);
    }
  };

  const wide = layout !== "phone";
  return (
    <div className="stack">
      <BackHeader eyebrow="ESTÚDIO · SEPARAR FAIXAS" title={song.title} fallback={`/estudio/${songId}`}
        right={<span className="badge-role" style={{ background: "rgba(255,181,71,.15)", color: "#FFB547" }}><Shield size={12} /> SÓ LÍDERES</span>} />
      <ol className="row" style={{ gap: 6, listStyle: "none", padding: 0, margin: 0 }} aria-label="Etapas">
        {STEPS.map((s, i) => (
          <li key={s} className="grow" aria-current={i === step ? "step" : undefined}>
            <div style={{ height: 4, borderRadius: 2, background: i <= step ? "var(--accent)" : "var(--surface-2)" }} />
            <span className="small" style={{ color: i <= step ? "var(--accent)" : "var(--muted)", fontWeight: i === step ? 800 : 500 }}>{i + 1}. {s}</span>
          </li>
        ))}
      </ol>
      {layout === "phone" && <div className="card row" style={{ gap: 10, borderColor: "var(--coral)", color: "var(--coral)" }}><AlertTriangle size={18} /> Melhor no iPad ou no computador. No celular pode ficar lento ou faltar memória.</div>}
      {err && <div className="card" role="alert" style={{ color: "var(--coral)" }}>{err}</div>}

      {step === 0 && (
        <div style={{ display: "grid", gridTemplateColumns: wide ? "1fr 1fr" : "1fr", gap: 14 }}>
          <div className="stack">
            {canResume && (
              <div className="card stack" style={{ borderColor: "var(--accent)" }}>
                <b>Tem uma separação pela metade</b>
                <span className="muted small">{resume!.fileName}</span>
                <div className="row" style={{ gap: 8 }}>
                  <button className="btn btn-accent btn-sm pr" onClick={() => start(resume!)}>Continuar de onde parou</button>
                  <button className="btn btn-soft btn-sm pr" onClick={() => { worker.current?.postMessage({ type: "clear", job: resume!.job, blocks: 40 }); pending.set(null); setErr(""); setFile((f) => f); setStep(0); }}>Descartar</button>
                </div>
              </div>
            )}
            <label className="card stack" style={{ alignItems: "center", textAlign: "center", padding: 28, border: `2px dashed ${drag ? "var(--accent)" : "rgba(141,226,111,.5)"}`, cursor: "pointer" }}
              onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
              onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files[0]); }}>
              <span style={{ width: 52, height: 52, borderRadius: 16, display: "grid", placeItems: "center", background: "var(--grad, var(--accent))", color: "#0B0E14" }}><Split size={26} /></span>
              <b style={{ fontSize: 20 }}>{fileName || "Arraste a música aqui ou clique para escolher"}</b>
              <span className="muted small">Um áudio só, já mixado (MP3, WAV ou M4A). A IA separa a voz e cada instrumento em faixas.</span>
              <span className="btn btn-accent btn-sm"><Upload size={16} /> {file ? "Trocar áudio" : "Escolher áudio"}</span>
              <input type="file" accept="audio/*,.mp3,.wav,.m4a" hidden onChange={(e) => pick(e.target.files?.[0])} />
            </label>
            <div className="card row" style={{ gap: 10 }}>
              <Cpu size={20} color="var(--accent)" />
              <div><b>A IA roda aqui no aparelho</b><div className="muted small">Sem servidor e sem custo. A música só sai do aparelho quando você salvar as faixas pra banda.</div></div>
            </div>
            <div className="card stack">
              <b>Pra qual música?</b>
              <div className="chips">
                {db.songs.slice(0, 12).map((s) => <button key={s.id} className={`chip${s.id === songId ? " on" : ""}`} onClick={() => nav(`/estudio/${s.id}/separar`, { replace: true })}>{s.title}</button>)}
                <Link className="chip" to="/musicas/nova" style={{ color: "var(--accent)", borderStyle: "dashed", textDecoration: "none" }}>+ Nova música</Link>
              </div>
              {db.tracks.some((t) => t.songId === songId && !t.by) && <span className="small" style={{ color: "#FFB547" }}>Essa música já tem faixas: as separadas vão substituir.</span>}
            </div>
          </div>
          <div className="stack">
            <div className="card stack">
              <b>Separar em</b>
              {([[2, "2 faixas", "Voz e instrumental. Rápido, bom pra ensaiar a voz."], [4, "4 faixas", "Voz, bateria, baixo e o resto junto."], [6, "6 faixas · em breve", "Voz, bateria, baixo, guitarra, teclado e outros."]] as const).map(([n, l, sub]) => (
                <button key={n} className="list-card pr" disabled={n === 6} aria-pressed={stems === n} onClick={() => n !== 6 && setStems(n)}
                  style={{ flexDirection: "column", alignItems: "flex-start", gap: 2, opacity: n === 6 ? 0.5 : 1, borderColor: stems === n ? "var(--accent)" : undefined }}>
                  <b style={{ color: stems === n ? "var(--accent)" : undefined }}>{l}</b><span className="muted small">{sub}</span>
                </button>
              ))}
            </div>
            <div className="card stack">
              <b>Extras</b>
              <div className="row" style={{ gap: 10, opacity: 0.5 }}><Switch on={false} onChange={() => {}} label="Separar voz principal e backing (em breve)" /><div><b>Separar voz principal e backing</b><div className="muted small">Em breve</div></div></div>
              <div className="row" style={{ gap: 10 }}><Switch on={click} onChange={setClick} label="Criar click" /><div><b>Criar click{song.partStarts ? " e guia" : ""}</b><div className="muted small">No BPM que a IA encontrar na música</div></div></div>
              <div className="row" style={{ gap: 8 }}>
                {([[false, "Rápida", "Termina antes"], [true, "Alta qualidade", "Som melhor, demora o dobro"]] as const).map(([v, l, sub]) => (
                  <button key={l} className="list-card grow pr" aria-pressed={alta === v} onClick={() => setAlta(v)} style={{ flexDirection: "column", alignItems: "flex-start", gap: 2, borderColor: alta === v ? "var(--accent)" : undefined }}>
                    <b style={{ color: alta === v ? "var(--accent)" : undefined }}>{l}</b><span className="muted small">{sub}</span>
                  </button>
                ))}
              </div>
            </div>
            <button className="btn btn-gradient pr" style={{ height: 52 }} disabled={!file} onClick={() => start()}><Split size={18} /> Separar faixas</button>
            <p className="muted small">Só Líder/Diretor e Coordenador podem separar. Use para ensaio da banda: as faixas ficam no espaço da banda e não são publicadas.</p>
          </div>
        </div>
      )}

      {step === 1 && (
        <div style={{ display: "grid", gridTemplateColumns: wide ? "1fr 1fr" : "1fr", gap: 14 }}>
          <div className="card stack" aria-live="polite">
            <div className="row"><b className="grow">{PHASES[phase]}…</b><b style={{ color: "var(--accent)" }}>{Math.round(frac * 100)}%</b></div>
            <div className="progress"><div style={{ transform: `scaleX(${frac})` }} /></div>
            <span className="muted small">{phase === 4 ? `Enviando ${saving}%` : eta}{mode ? ` · ${mode}` : ""}</span>
            <div className="row" style={{ gap: 10, padding: 10, borderRadius: 14, border: "1px solid #FFB547", color: "#FFB547" }}>
              <AlertTriangle size={18} /><span className="small">Deixe esta tela aberta e o aparelho na tomada. Quem está separando é o próprio aparelho: se fechar o app, a separação para (e dá pra continuar depois).</span>
            </div>
            <ol className="stack" style={{ listStyle: "none", padding: 0, margin: 0, gap: 8 }}>
              {PHASES.map((p, i) => (
                <li key={p} className="row" style={{ gap: 10, opacity: i > phase ? 0.4 : 1 }}>
                  <span style={{ width: 22, height: 22, borderRadius: 11, display: "grid", placeItems: "center", fontSize: 12, fontWeight: 800, background: i < phase ? "var(--accent)" : i === phase ? "var(--text)" : "var(--surface-2)", color: "#0B0E14" }}>{i < phase ? <Check size={14} /> : i + 1}</span>
                  <span className="small" style={{ fontWeight: i === phase ? 800 : 500 }}>{p}</span>
                </li>
              ))}
            </ol>
          </div>
          <div className="card stack" style={{ gap: 10 }}>
            {(stems === 2 ? ["vocals", "instrumental"] : ["vocals", "drums", "bass", "other"]).map((k) => {
              const meta = STEM[k];
              const peaks = k === "instrumental" ? (live.drums ?? []).map((_, i) => Math.min(1, (live.drums[i] + (live.bass?.[i] ?? 0) + (live.other?.[i] ?? 0)) / 1.5)) : live[k] ?? [];
              return (
                <div key={k} className="row" style={{ gap: 10 }}>
                  <b className="small" style={{ width: 90, color: INSTRUMENT_COLOR[meta.instrument] }}>{meta.name}</b>
                  <div className="grow" style={{ display: "flex", alignItems: "center", gap: 2, height: 18 }}>
                    {peaks.map((p, i) => <i key={i} style={{ width: 6, height: `${Math.max(15, p * 100)}%`, borderRadius: 2, background: INSTRUMENT_COLOR[meta.instrument] }} />)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {step === 2 && <Listen original={file ?? null} jobFile={jobRef.current} outs={outs} info={info} onSave={save} onAgain={() => { setAlta(true); setStep(0); }} />}

      {step === 3 && (
        <div className="card stack" style={{ alignItems: "center", textAlign: "center", padding: 28 }}>
          <span style={{ width: 56, height: 56, borderRadius: 28, display: "grid", placeItems: "center", background: "var(--accent)", color: "#0B0E14" }}><Check size={30} /></span>
          <b style={{ fontSize: 22 }}>{outs.length} faixas no Estúdio</b>
          <span className="muted">A banda já pode ensaiar {song.title}. Avisei na Conversa.{outs.some((o) => o.fone) ? " O click já vem como só fone." : ""}</span>
          <div className="chips" style={{ justifyContent: "center" }}>{outs.map((o) => <span key={o.key} className="chip" style={{ borderColor: o.color, color: o.color }}>{o.name}</span>)}</div>
          <div className="row" style={{ gap: 10 }}>
            <button className="btn btn-soft pr" onClick={() => { setFile(null); setFileName(""); setOuts([]); setStep(0); }}>Outra música</button>
            <Link className="btn btn-accent pr" to={`/estudio/${songId}`}>Abrir no Estúdio</Link>
          </div>
        </div>
      )}
    </div>
  );
}

function Listen({ original, jobFile, outs, info, onSave, onAgain }: { original: Blob | null; jobFile: PendingJob | null; outs: Out[]; info: { bpm: number; key: string; dur: number } | null; onSave: () => void; onAgain: () => void }) {
  const eng = useRef<Engine | null>(null);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  const [orig, setOrig] = useState(false);
  const [mix, setMix] = useState<Record<string, { mute: boolean; solo: boolean }>>({});

  useEffect(() => {
    const e = new Engine();
    eng.current = e;
    (async () => {
      const src = original ?? (jobFile ? ((await idbGet(`${jobFile.job}:file`)) as Blob) : null);
      await e.load([...(src ? [src] : []), ...outs.map((o) => o.blob)]);
      setReady(true);
    })().catch(() => setReady(false));
    e.onEnd = () => setPlaying(false);
    const iv = setInterval(() => setT(e.time), 200);
    return () => { clearInterval(iv); e.close(); };
  }, [original, jobFile, outs]);

  useEffect(() => {
    const e = eng.current;
    if (!e || !ready) return;
    const off = e.chans.length - outs.length; // 1 se tem o original
    if (off) Object.assign(e.chans[0], { mute: !orig, solo: false, gain: 0.9 });
    const anySolo = Object.values(mix).some((m) => m.solo);
    outs.forEach((o, i) => { const m = mix[o.key] ?? { mute: false, solo: false }; Object.assign(e.chans[i + off], { gain: 0.9, mute: orig || m.mute || (anySolo && !m.solo), solo: false }); });
  });

  const dur = info?.dur || 1;
  const toggle = () => { const e = eng.current; if (!e || !ready) return; if (e.playing) { e.stop(); setPlaying(false); } else { e.play(); setPlaying(true); } };
  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  const anySolo = Object.values(mix).some((m) => m.solo);

  return (
    <div className="stack">
      <div className="row" style={{ gap: 12, padding: 12, borderRadius: 22, background: "linear-gradient(90deg,#D6F26E,#6DC06E)", color: "#0B0E14" }}>
        <button className="icon-btn" aria-label={playing ? "Pausar" : "Tocar"} style={{ background: "#0B0E14", color: "#D6F26E", borderRadius: 22 }} disabled={!ready} onClick={toggle}>{playing ? <Pause size={18} /> : <Play size={18} />}</button>
        <div className="grow"><b style={{ fontSize: 18 }}>{outs.length} faixas separadas</b><div className="small">{fmt(t)} de {fmt(dur)}</div></div>
        {info?.key && <span className="mini-tag" style={{ background: "rgba(0,0,0,.12)" }}>Tom {info.key}</span>}
        {info?.bpm ? <span className="mini-tag" style={{ background: "rgba(0,0,0,.12)" }}>{info.bpm} BPM</span> : null}
      </div>
      <div className="chips" role="radiogroup" aria-label="Comparar">
        <button role="radio" aria-checked={orig} className={`chip${orig ? " on" : ""}`} onClick={() => setOrig(true)}>Original</button>
        <button role="radio" aria-checked={!orig} className={`chip${!orig ? " on" : ""}`} onClick={() => setOrig(false)}>Separado</button>
      </div>
      <div className="card" style={{ padding: 8 }}>
        {outs.map((o) => {
          const m = mix[o.key] ?? { mute: false, solo: false };
          const leak = (o.leak ?? 0) > 0.2;
          const set = (p: Partial<typeof m>) => setMix((x) => { const n = { ...x, [o.key]: { ...m, ...p } }; if (p.solo) for (const k of Object.keys(n)) if (k !== o.key) n[k] = { ...n[k], solo: false }; return n; });
          return (
            <div key={o.key} className="row" style={{ gap: 10, padding: "8px 6px" }}>
              <i style={{ width: 4, height: 28, borderRadius: 2, background: o.color }} />
              <div style={{ width: 96 }}><b className="small">{o.name}</b><div className="small" style={{ color: o.fone ? "var(--muted)" : leak ? "#FFB547" : "var(--accent)" }}>{o.fone ? "só fone" : leak ? "com vazamento" : "limpa"}</div></div>
              <Wave full={false} peaks={o.peaks} color={o.color} dim={orig || m.mute || (anySolo && !m.solo)} at={t / dur} onSeek={(f) => { eng.current?.seek(f * dur); setT(f * dur); }} />
              <button className="mini-btn" aria-pressed={m.mute} aria-label={`Silenciar ${o.name}`} style={m.mute ? { background: "var(--coral)", color: "#0B0E14" } : undefined} onClick={() => set({ mute: !m.mute })}>M</button>
              <button className="mini-btn" aria-pressed={m.solo} aria-label={`Ouvir só ${o.name}`} style={m.solo ? { background: "var(--accent)", color: "#0B0E14" } : undefined} onClick={() => set({ solo: !m.solo })}>S</button>
            </div>
          );
        })}
      </div>
      <p className="muted small">Qualidade: <b style={{ color: "var(--accent)" }}>limpa</b> quando quase não vaza outro instrumento; <b style={{ color: "#FFB547" }}>com vazamento</b> quando dá pra ouvir um pouco de outro.</p>
      <div className="row" style={{ gap: 10 }}>
        <button className="btn btn-soft pr" onClick={onAgain}>Separar de novo</button>
        <button className="btn btn-gradient grow pr" onClick={onSave}>Salvar {outs.length} faixas no Estúdio</button>
      </div>
    </div>
  );
}

/** Click nas batidas encontradas (e contagem antes de cada parte, se a estrutura tiver os inícios marcados). */
async function makeClick(bpm: number, offset: number, dur: number, partStarts: number[]) {
  const rate = 22050, beat = 60 / bpm;
  const c = new OfflineAudioContext(1, Math.ceil(rate * dur), rate);
  const tone = (f: number, t: number, v: number) => {
    const o = c.createOscillator(), g = c.createGain();
    o.type = "square"; o.frequency.value = f;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + 0.06);
  };
  for (let t = offset, i = 0; t < dur; t += beat, i++) tone(i % 4 ? 1000 : 1600, t, 0.35);
  for (const s of partStarts) for (let k = 1; k <= 4; k++) if (s - k * beat > 0) tone(2200, s - k * beat, 0.25);
  const buf = await c.startRendering();
  const d = buf.getChannelData(0), per = Math.max(1, Math.floor(d.length / 120)), peaks: number[] = [];
  for (let i = 0; i < d.length; i += per) { let m = 0; for (let j = i; j < Math.min(d.length, i + per); j += 8) m = Math.max(m, Math.abs(d[j])); peaks.push(m); }
  return { blob: wav(buf), peaks };
}
