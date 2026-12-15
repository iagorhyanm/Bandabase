/**
 * B7b · Carregar multitrack (.zip) — PC 7 / iPad 7.
 * 1. Zip → 2. Separando → 3. Conferir → 4. Pronto.
 */
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AlertTriangle, Check, FileArchive, HardDrive, Link2, Plus, Upload } from "lucide-react";
import { BackHeader, Sheet, Switch } from "../components/ui";
import { files, MODE, run, useDb } from "../data/store";
import { decodeInfo, detectInstrument, detectKeyBpm, INSTRUMENT_COLOR, INSTRUMENTS, wavDurationMs } from "../multitrack/detect";
import type { Instrument, Track } from "../data/types";
import { uid } from "../../shared/ops.js";
import { useLayout } from "../utils/useLayout";

type Item = {
  id: string;
  fileName: string;
  blob: Blob;
  instrument: Instrument;
  name: string;
  badge: string;
  changed: boolean;
  headphonesOnly: boolean;
  enabled: boolean;
  durationMs: number;
};

const PHASES = ["Enviando o zip", "Abrindo o zip", "Separando as faixas", "Lendo tom e andamento"];
const STEPS = ["Zip", "Separando", "Conferir", "Pronto"];
const fmt = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.round((ms % 60000) / 1000)).padStart(2, "0")}`;

export function Multitrack() {
  const s = useDb();
  const nav = useNavigate();
  const layout = useLayout();
  const { id: routeId } = useParams();
  const [songId, setSongId] = useState(routeId ?? s.songs[0]?.id ?? "");
  const [step, setStep] = useState(0);
  const [zip, setZip] = useState<File | null>(null);
  const [phase, setPhase] = useState(0);
  const [pct, setPct] = useState(0);
  const [items, setItems] = useState<Item[]>([]);
  const [ignored, setIgnored] = useState<string[]>([]);
  const [found, setFound] = useState<{ key: string | null; bpm: number | null; peaks?: number[] }>({ key: null, bpm: null });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState<{ sent: number; total: number } | null>(null);
  const [announce, setAnnounce] = useState(true);
  const [pick, setPick] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const fast = useRef(false);
  const song = s.songs.find((x) => x.id === songId);
  const wide = layout !== "phone";

  useEffect(() => {
    if (routeId) setSongId(routeId);
  }, [routeId]);

  const start = (f: File) => {
    if (!/\.zip$/i.test(f.name)) {
      setError("Escolha um arquivo .zip.");
      return;
    }
    if (f.size > 2 * 1024 ** 3) {
      setError("O zip passa de 2 GB. Divida em dois.");
      return;
    }
    setError("");
    setZip(f);
    setItems([]);
    setIgnored([]);
    setStep(1);
    setPhase(0);
    setPct(0);
    fast.current = false;
    const w = new Worker(new URL("../multitrack/unzip.worker.ts", import.meta.url), { type: "module" });
    const got: Item[] = [];
    const queue: Promise<void>[] = [];
    w.onmessage = (e) => {
      const m = e.data;
      if (m.type === "progress") {
        setPhase(m.read < m.total ? 1 : 2);
        setPct(Math.round((m.read / m.total) * 70));
      }
      if (m.type === "ignored") setIgnored((l) => (l.includes(m.name) ? l : [...l, m.name]));
      if (m.type === "file") {
        setPhase(2);
        const d = detectInstrument(m.name);
        const base = m.name.split("/").pop();
        const it: Item = {
          id: uid(), fileName: base, blob: m.blob, instrument: d.instrument, name: d.name,
          badge: d.matched && d.matched.toLowerCase() !== d.instrument.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "") ? `${d.matched.toUpperCase()} → ${d.instrument}` : "auto",
          changed: false, headphonesOnly: d.instrument === "Click" || d.instrument === "Guia", enabled: true, durationMs: 0,
        };
        got.push(it);
        queue.push(
          (async () => {
            const wav = await wavDurationMs(it.blob).catch(() => null);
            it.durationMs = wav ?? (await decodeInfo(it.blob, false).catch(() => ({ durationMs: 0 }))).durationMs;
            if (!fast.current) await new Promise((r) => setTimeout(r, 120));
            setItems((l) => [...l, it]);
          })(),
        );
      }
      if (m.type === "error") {
        setError(m.message);
        setStep(0);
        w.terminate();
      }
      if (m.type === "done") {
        w.terminate();
        (async () => {
          await Promise.all(queue);
          setPhase(3);
          setPct(85);
          if (!got.length) {
            setError("Não achei nenhum áudio (WAV, MP3, M4A, AIFF) no zip.");
            setStep(0);
            return;
          }
          got.sort((a, b) => a.fileName.localeCompare(b.fileName, "pt-BR", { numeric: true }));
          setItems([...got]);
          const kb = detectKeyBpm([f.name, ...got.map((x) => x.fileName)]);
          // Forma de onda: a faixa mais "cheia" que não seja click/guia.
          const ref = got.find((x) => !["Click", "Guia"].includes(x.instrument)) ?? got[0];
          const info = ref.blob.size < 400e6 ? await decodeInfo(ref.blob, true).catch(() => ({ peaks: undefined })) : { peaks: undefined };
          setFound({ ...kb, peaks: info.peaks });
          setPct(100);
          if (!fast.current) await new Promise((r) => setTimeout(r, 400));
          setStep(2);
        })();
      }
    };
    w.postMessage(f);
  };

  const active = items.filter((x) => x.enabled);
  const longest = Math.max(0, ...active.map((x) => x.durationMs));
  const shorter = active.filter((x) => x.durationMs && longest - x.durationMs > 1000);
  const totalBytes = active.reduce((n, x) => n + x.blob.size, 0);

  const save = async () => {
    if (!song || !active.length) return;
    setSaving({ sent: 0, total: totalBytes });
    try {
      let done = 0;
      for (const it of active) {
        await files.put(it.id, it.blob, (sent) => setSaving({ sent: done + sent, total: totalBytes }));
        done += it.blob.size;
      }
      const tracks: Track[] = active.map((it, i) => ({
        id: it.id, songId: song.id, name: it.name, instrument: it.instrument, color: INSTRUMENT_COLOR[it.instrument], file: it.id, fileName: it.fileName,
        durationMs: it.durationMs, headphonesOnly: it.headphonesOnly, order: i, enabled: true, bytes: it.blob.size,
      }));
      run("saveTracks", { songId: song.id, tracks, peaks: found.peaks, durationMs: longest, bpm: found.bpm ?? undefined, key: found.key ?? undefined, announce: false });
      setSaving(null);
      setStep(3);
    } catch (e) {
      setSaving(null);
      setError(e instanceof Error ? e.message : "Não consegui salvar.");
    }
  };

  const finish = (to: string) => {
    if (announce && song) {
      const fone = active.filter((x) => x.headphonesOnly).map((x) => x.name);
      run("sendMessage", { channel: "banda", text: `Multitrack de ${song.title} no Estúdio: ${active.length} faixas${fone.length ? ` (${fone.join(" e ")} só no fone)` : ""}. Bora ensaiar!` });
    }
    nav(to);
  };

  const stepper = (
    <ol className="row" style={{ gap: 6, listStyle: "none", margin: 0, padding: 0 }} aria-label="Etapas">
      {STEPS.map((t, i) => (
        <li key={t} className="grow" aria-current={i === step ? "step" : undefined} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <span style={{ height: 6, borderRadius: 3, background: i <= step ? "var(--accent)" : "var(--surface-2)" }} />
          <span style={{ fontSize: 11, fontWeight: 800, color: i === step ? "var(--accent)" : "var(--text-muted)" }}>
            {i + 1}. {t}
          </span>
        </li>
      ))}
    </ol>
  );

  return (
    <div className="stack" style={{ gap: 14, maxWidth: wide ? 900 : undefined }}>
      <BackHeader eyebrow="CARREGAR MULTITRACK (.ZIP)" title={song?.title ?? "Escolha a música"} fallback={song ? `/musicas/${song.id}` : "/musicas"} />
      <div className="st">{stepper}</div>
      {error && (
        <p role="alert" className="card" style={{ margin: 0, color: "var(--coral)", fontWeight: 700, borderColor: "var(--coral)" }}>
          {error}
        </p>
      )}

      {step === 0 && (
        <div className="stack st" style={{ gap: 12 }}>
          <section className="card stack" style={{ gap: 10 }}>
            <label htmlFor="mt-song" style={{ fontWeight: 800 }}>Música</label>
            <div className="row" style={{ gap: 8 }}>
              <select id="mt-song" className="input grow" value={songId} onChange={(e) => setSongId(e.target.value)}>
                {!s.songs.length && <option value="">Nenhuma música ainda</option>}
                {s.songs.map((x) => (
                  <option key={x.id} value={x.id}>{x.title}</option>
                ))}
              </select>
              <Link to="/musicas/nova" className="btn btn-soft pr" style={{ height: 48, borderRadius: 16, fontSize: 13 }}>
                <Plus size={16} aria-hidden="true" /> Nova música
              </Link>
            </div>
          </section>
          <section className="card stack" style={{ gap: 8 }} aria-label="De onde vem o zip">
            <span style={{ fontWeight: 800 }}>De onde vem o zip</span>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 }}>
              <span className="list-card" style={{ flexDirection: "column", gap: 4, padding: 12, borderColor: "var(--accent)", fontSize: 12, fontWeight: 800, textAlign: "center" }}>
                <HardDrive size={18} color="var(--accent)" aria-hidden="true" />Arquivos do aparelho
              </span>
              <span className="list-card" aria-disabled="true" style={{ flexDirection: "column", gap: 4, padding: 12, opacity: 0.5, fontSize: 12, fontWeight: 800, textAlign: "center" }}>
                <FileArchive size={18} aria-hidden="true" />Google Drive · em breve
              </span>
              <span className="list-card" aria-disabled="true" style={{ flexDirection: "column", gap: 4, padding: 12, opacity: 0.5, fontSize: 12, fontWeight: 800, textAlign: "center" }}>
                <Link2 size={18} aria-hidden="true" />Dropbox / WeTransfer · em breve
              </span>
            </div>
          </section>
          <label
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f && song) start(f); }}
            className="pr"
            style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, padding: wide ? 36 : 24, borderRadius: 22, border: `2px dashed ${drag ? "var(--accent)" : "var(--border)"}`, background: drag ? "rgba(139,227,110,.06)" : "var(--surface)", cursor: song ? "pointer" : "not-allowed", textAlign: "center" }}
          >
            <Upload size={28} color="var(--accent)" aria-hidden="true" />
            <span style={{ fontWeight: 900, fontSize: 17 }}>{wide ? "Arraste o .zip aqui ou escolha" : "Escolher o .zip"}</span>
            <span className="muted small">O nome do arquivo vira o nome da faixa · WAV, MP3, M4A e AIFF · até 2 GB</span>
            <input type="file" accept=".zip,application/zip" className="sr-only" disabled={!song} onChange={(e) => { const f = e.target.files?.[0]; if (f) start(f); e.target.value = ""; }} />
          </label>
          {!wide && <p className="muted small" style={{ margin: 0 }}>Zip acima de 1 GB pode demorar no celular. Se der, use o PC.</p>}
          <p className="muted small" style={{ margin: 0 }}>
            Espaço da banda: {s.band.plan.usedGB.toLocaleString("pt-BR")} de {s.band.plan.maxGB} GB{MODE === "demo" ? " · no demo o áudio fica neste navegador" : ""}
          </p>
        </div>
      )}

      {step === 1 && (
        <section className="card stack st" style={{ gap: 12 }} aria-label="Separando">
          <div className="row" style={{ justifyContent: "space-between" }}>
            <span style={{ fontWeight: 900, fontSize: 18 }} aria-live="polite">{PHASES[phase]}…</span>
            <span style={{ fontWeight: 800, color: "var(--teal)" }}>{pct}%</span>
          </div>
          <div className="progress" role="progressbar" aria-label="Progresso" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
            <div style={{ transform: `scaleX(${pct / 100})` }} />
          </div>
          <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 4 }}>
            {PHASES.map((p, i) => (
              <li key={p} className="row small" style={{ gap: 8, color: i < phase ? "var(--teal)" : i === phase ? "var(--text)" : "var(--text-off)", fontWeight: 700 }}>
                {i < phase ? <Check size={14} aria-hidden="true" /> : <span style={{ width: 14 }} />} {p}
              </li>
            ))}
          </ol>
          <ul aria-live="polite" style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 6 }}>
            {items.map((it) => (
              <li key={it.id} className="row pop" style={{ gap: 10 }}>
                <span style={{ width: 10, height: 28, borderRadius: 4, background: INSTRUMENT_COLOR[it.instrument] }} />
                <span className="grow" style={{ fontWeight: 700 }}>{it.name}</span>
                <span className="muted small">{it.fileName}</span>
              </li>
            ))}
          </ul>
          <button type="button" className="btn btn-soft pr" onClick={() => { fast.current = true; }}>
            Pular a animação
          </button>
        </section>
      )}

      {step === 2 && (
        <div className="stack st" style={{ gap: 12 }}>
          <div className="hero" style={{ flexDirection: "row", alignItems: "center", gap: 16, padding: 18 }}>
            <div className="grow">
              <div style={{ fontSize: 26, fontWeight: 900, letterSpacing: -0.6 }}>{items.length} faixas separadas</div>
              <div style={{ fontWeight: 800, fontSize: 14 }}>
                Tom {found.key ?? song?.key ?? "?"} · {found.bpm ?? song?.bpm ?? "?"} BPM · {fmt(longest)}
                {found.key || found.bpm ? " · lido pelo nome" : ""}
              </div>
            </div>
          </div>
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gridTemplateColumns: wide ? "repeat(2, minmax(0, 1fr))" : "minmax(0, 1fr)", gap: 8 }}>
            {items.map((it) => (
              <li key={it.id} className="list-card" style={{ padding: 10, opacity: it.enabled ? 1 : 0.5 }}>
                <span style={{ width: 8, alignSelf: "stretch", borderRadius: 4, background: INSTRUMENT_COLOR[it.instrument] }} aria-hidden="true" />
                <span className="grow" style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
                  <span className="row" style={{ gap: 6 }}>
                    <button type="button" className="pr" style={{ border: 0, background: "transparent", padding: 0, fontWeight: 800, fontSize: 15, color: "var(--text)", textDecoration: "underline dotted", textUnderlineOffset: 3 }} aria-label={`Instrumento: ${it.name}. Trocar`} onClick={() => setPick(it.id)}>
                      {it.name}
                    </button>
                    <span className="mini-tag" style={{ background: it.changed ? "var(--lilac)" : "var(--surface-2)", color: it.changed ? "var(--accent-ink)" : "var(--text-soft)" }}>
                      {it.changed ? "você trocou" : it.badge}
                    </span>
                  </span>
                  <span className="muted small ellipsis">{it.fileName} · {fmt(it.durationMs)}</span>
                </span>
                <button
                  type="button"
                  className="btn btn-sm pr"
                  aria-pressed={it.headphonesOnly}
                  onClick={() => setItems((l) => l.map((x) => (x.id === it.id ? { ...x, headphonesOnly: !x.headphonesOnly } : x)))}
                  style={{ height: 34, background: it.headphonesOnly ? "rgba(79,209,197,.15)" : "var(--surface-2)", color: it.headphonesOnly ? "var(--teal)" : "var(--text-soft)" }}
                >
                  {it.headphonesOnly ? "Só fone" : "Todos"}
                </button>
                <Switch on={it.enabled} onChange={(v) => setItems((l) => l.map((x) => (x.id === it.id ? { ...x, enabled: v } : x)))} label={`Incluir ${it.name}`} />
              </li>
            ))}
          </ul>
          {shorter.map((x) => (
            <p key={x.id} className="row small" style={{ margin: 0, gap: 8, color: "var(--amber)", fontWeight: 700 }}>
              <AlertTriangle size={16} aria-hidden="true" /> {x.fileName} é {Math.round((longest - x.durationMs) / 1000)} s mais curta que as outras. Alinhei pelo começo.
            </p>
          ))}
          {ignored.length > 0 && <p className="muted small" style={{ margin: 0 }}>Ficou de fora: {ignored.join(", ")}.</p>}
          {saving && (
            <div className="stack" style={{ gap: 6 }}>
              <span className="small" style={{ fontWeight: 800 }} aria-live="polite">
                Enviando {Math.round((saving.sent / Math.max(1, saving.total)) * 100)}% ({(saving.sent / 1e6).toFixed(0)} de {(saving.total / 1e6).toFixed(0)} MB)
              </span>
              <div className="progress" role="progressbar" aria-label="Envio" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((saving.sent / Math.max(1, saving.total)) * 100)}>
                <div style={{ transform: `scaleX(${saving.sent / Math.max(1, saving.total)})` }} />
              </div>
            </div>
          )}
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn btn-soft pr" disabled={!!saving} onClick={() => setStep(0)}>Trocar zip</button>
            <button type="button" className="btn btn-gradient pr grow" style={{ height: 50, borderRadius: 18 }} disabled={!!saving || !active.length} onClick={save}>
              Salvar {active.length} faixas
            </button>
          </div>
        </div>
      )}

      {step === 3 && song && (
        <div className="stack st" style={{ gap: 12 }}>
          <div className="hero pop" role="status" style={{ gap: 10, padding: 22 }}>
            <span style={{ width: 44, height: 44, borderRadius: 14, background: "var(--accent-ink)", color: "var(--accent)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Check size={24} strokeWidth={3} aria-hidden="true" />
            </span>
            <div style={{ fontSize: 28, fontWeight: 900, letterSpacing: -0.8 }}>{active.length} faixas no Estúdio</div>
            <div style={{ fontWeight: 700 }}>
              {active.filter((x) => x.headphonesOnly).length
                ? `${active.filter((x) => x.headphonesOnly).map((x) => x.name).join(" e ")} tocam só no fone.`
                : "Todas tocam para todo mundo."}
            </div>
          </div>
          <div className="stack" style={{ gap: 6 }}>
            {active.map((x) => (
              <div key={x.id} className="row" style={{ gap: 10 }}>
                <span style={{ flex: 1, height: 26, borderRadius: 8, background: INSTRUMENT_COLOR[x.instrument], color: "var(--accent-ink)", fontSize: 12, fontWeight: 900, display: "flex", alignItems: "center", padding: "0 10px" }}>
                  {x.name}
                </span>
              </div>
            ))}
          </div>
          <div className="list-card" style={{ padding: 12 }}>
            <span className="grow" style={{ fontWeight: 700 }}>Avisar a banda na Conversa</span>
            <Switch on={announce} onChange={setAnnounce} label="Avisar a banda na Conversa" />
          </div>
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn btn-soft pr" onClick={() => { if (announce) finish(`/musicas/${song.id}/multitrack`); setStep(0); setItems([]); setZip(null); }}>Outro zip</button>
            <button type="button" className="btn btn-gradient pr grow" style={{ height: 50, borderRadius: 18 }} onClick={() => finish(`/estudio/${song.id}`)}>
              Abrir no Estúdio
            </button>
          </div>
        </div>
      )}

      <Sheet open={!!pick} onClose={() => setPick(null)} title="Qual instrumento?">
        <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
          {INSTRUMENTS.map((inst) => (
            <button
              key={inst}
              type="button"
              className="chip pr"
              style={{ borderColor: INSTRUMENT_COLOR[inst] }}
              onClick={() => {
                setItems((l) => l.map((x) => (x.id === pick ? { ...x, instrument: inst, name: inst === "Outro" ? x.name : inst, changed: true, headphonesOnly: inst === "Click" || inst === "Guia" ? true : x.headphonesOnly } : x)));
                setPick(null);
              }}
            >
              {inst}
            </button>
          ))}
        </div>
      </Sheet>
      {zip && step === 1 && <span className="sr-only">{zip.name}</span>}
    </div>
  );
}
