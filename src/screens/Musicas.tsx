/** Músicas + Kit: o repertório, as partes de cada música (o kit) e os materiais (cifra, letra, vídeo). */
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowDown, ArrowUp, ChevronLeft, FileText, Plus, Search, Trash2, Upload } from "lucide-react";
import { useDb, run, files, toast } from "../data/store";
import { linkUrl } from "../data/sel";
import { PART_KINDS, uid } from "../../shared/v2.js";
import { matchName } from "../../shared/escala.js";
import { LinkCard, PageHead } from "../components/bits";
import { KitPlayer } from "../components/KitPlayer";
import { Sheet } from "../components/ui";
import { useLayout } from "../utils/useLayout";
import type { Song, State } from "../data/types";

const KEYS = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B", "Cm", "Dm", "Em", "Fm", "Gm", "Am", "Bm"];

/** Adivinha a parte pelo nome do arquivo ("03_Baixo.mp3" -> Baixo). */
function guessKind(name: string) {
  const n = name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const map: [RegExp, string][] = [[/guia|cue/, "Guia"], [/click|metro/, "Click"], [/back|bv|coro/, "Backing"], [/voz|vocal|lead/, "Voz principal"], [/violao|acoust|ac\b/, "Violão"], [/guit|gtr/, "Guitarra"], [/baixo|bass/, "Baixo"], [/tecl|key|piano|pad|synth/, "Teclado"], [/bat|drum/, "Bateria"]];
  const hit = map.find(([re]) => re.test(n));
  const k = PART_KINDS.find((x) => x[0] === (hit?.[1] ?? "Outro"))!;
  return { name: hit ? k[0] : name.replace(/\.[^.]+$/, "").replace(/^\d+[_\- ]*/, "").slice(0, 30) || "Parte", color: k[2] };
}

async function duration(blob: Blob): Promise<number> {
  try {
    const c = new OfflineAudioContext(1, 1, 22050);
    const b = await c.decodeAudioData(await blob.arrayBuffer());
    return Math.round(b.duration * 1000);
  } catch {
    return 0;
  }
}

export function Musicas() {
  const s = useDb();
  const { id } = useParams();
  const [q, setQ] = useSearchParams();
  const nav = useNavigate();
  const layout = useLayout();
  const [find, setFind] = useState("");
  const [edit, setEdit] = useState<Partial<Song> | null>(q.get("nova") ? {} : null);
  useEffect(() => { if (q.get("nova")) { setEdit({}); setQ({}, { replace: true }); } }, [q]);

  const list = useMemo(() => s.songs.filter((x) => !find || matchName(x.name, find) || matchName(x.artist, find)), [s.songs, find]);
  const sel = s.songs.find((x) => x.id === id) ?? (layout === "pc" ? s.songs[0] : undefined);

  const listView = (
    <div className="stack" style={{ gap: 10 }}>
      <label className="row input" style={{ gap: 8 }}>
        <Search size={16} aria-hidden="true" color="var(--text-muted)" />
        <span className="sr-only">Buscar música</span>
        <input value={find} onChange={(e) => setFind(e.target.value)} placeholder="Buscar música ou artista" style={{ all: "unset", flex: 1, fontSize: 15 }} />
      </label>
      {list.map((x) => (
        <Link key={x.id} to={`/musicas/${x.id}`} className={`order pr${sel?.id === x.id && layout === "pc" ? " on" : ""}`}>
          <span className="keybox" style={{ width: 44, height: 44, fontSize: 17, borderRadius: 13 }}><small>TOM</small>{x.key || "–"}</span>
          <span className="grow" style={{ minWidth: 0 }}>
            <b className="ellipsis" style={{ display: "block" }}>{x.name}</b>
            <span className="small muted">{x.artist}{x.bpm ? ` · ${x.bpm} BPM` : ""}</span>
          </span>
          {x.parts.length ? <span className="pill green">{x.parts.length} partes</span> : <span className="pill coral">sem kit</span>}
        </Link>
      ))}
      {!list.length && <p className="muted small">Nenhuma música{find ? " com esse nome" : " ainda"}.</p>}
    </div>
  );

  return (
    <div className="stack">
      {layout !== "pc" && sel ? (
        <button type="button" className="row pr" onClick={() => nav("/musicas")} style={{ all: "unset", cursor: "pointer", display: "flex", gap: 6, color: "var(--text-muted)", fontWeight: 700, minHeight: 44, alignItems: "center" }}>
          <ChevronLeft size={18} aria-hidden="true" /> Músicas
        </button>
      ) : (
        <PageHead eyebrow={`${s.songs.length} MÚSICAS · ${s.songs.filter((x) => x.parts.length).length} COM KIT`} title="Músicas" right={<button type="button" className="btn btn-accent pr" onClick={() => setEdit({})}><Plus size={16} aria-hidden="true" /> Nova música</button>} />
      )}
      {layout === "pc" ? (
        <div className="cols c2">
          {listView}
          {sel ? <Kit s={s} song={sel} onEdit={() => setEdit(sel)} /> : <p className="muted">Cadastre a primeira música.</p>}
        </div>
      ) : sel ? (
        <Kit s={s} song={sel} onEdit={() => setEdit(sel)} />
      ) : (
        listView
      )}
      <Sheet open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? "Editar música" : "Nova música"}>
        {edit && <SongForm song={edit} onDone={(newId) => { setEdit(null); if (newId) nav(`/musicas/${newId}`); }} />}
      </Sheet>
    </div>
  );
}

function SongForm({ song, onDone }: { song: Partial<Song>; onDone: (id?: string) => void }) {
  const [f, setF] = useState({ name: song.name ?? "", artist: song.artist ?? "", key: song.key ?? "G", bpm: String(song.bpm ?? ""), meter: song.meter ?? "4/4" });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  return (
    <form
      className="stack"
      style={{ gap: 12 }}
      onSubmit={(e) => {
        e.preventDefault();
        const id = song.id ?? uid();
        if (run("saveSong", { song: { ...song, id, ...f, bpm: Number(f.bpm) || 0 } })) onDone(song.id ? undefined : id);
      }}
    >
      <div className="field"><label htmlFor="sn">Nome</label><input id="sn" className="input" required value={f.name} onChange={set("name")} autoFocus /></div>
      <div className="field"><label htmlFor="sa">Artista</label><input id="sa" className="input" value={f.artist} onChange={set("artist")} /></div>
      <div className="row" style={{ gap: 10 }}>
        <div className="field grow"><label htmlFor="sk">Tom</label><select id="sk" className="input" value={f.key} onChange={set("key")}>{KEYS.map((k) => <option key={k}>{k}</option>)}</select></div>
        <div className="field grow"><label htmlFor="sb">BPM</label><input id="sb" className="input" inputMode="numeric" value={f.bpm} onChange={set("bpm")} /></div>
        <div className="field grow"><label htmlFor="sm">Compasso</label><select id="sm" className="input" value={f.meter} onChange={set("meter")}>{["4/4", "3/4", "6/8", "2/4"].map((k) => <option key={k}>{k}</option>)}</select></div>
      </div>
      <button type="submit" className="btn btn-accent pr">Salvar</button>
      {song.id && (
        <button type="button" className="btn btn-soft pr" style={{ color: "var(--coral)" }} onClick={() => { if (confirm(`Apagar "${song.name}"? Sai também dos ensaios.`)) { run("deleteSong", { id: song.id }); onDone(); } }}>
          <Trash2 size={16} aria-hidden="true" /> Apagar música
        </button>
      )}
    </form>
  );
}

function Kit({ s, song, onEdit }: { s: State; song: Song; onEdit: () => void }) {
  const [up, setUp] = useState<{ name: string; pct: number }[]>([]);
  const [lyrics, setLyrics] = useState(song.lyrics);
  const [ref, setRef] = useState(song.ref);
  useEffect(() => { setLyrics(song.lyrics); setRef(song.ref); }, [song.id]);
  void s;

  async function addParts(list: FileList | null) {
    if (!list?.length) return;
    const arr = [...list];
    setUp(arr.map((f) => ({ name: f.name, pct: 0 })));
    for (const [i, f] of arr.entries()) {
      const fid = uid() + uid();
      try {
        await files.put(fid, f, (sent) => setUp((u) => u.map((x, j) => (j === i ? { ...x, pct: Math.round((sent / f.size) * 100) } : x))));
        const k = guessKind(f.name);
        run("addPart", { songId: song.id, part: { ...k, file: fid, fileName: f.name, durationMs: await duration(f), bytes: f.size } });
      } catch (e) {
        toast(e instanceof Error ? e.message : "Falha ao enviar.");
      }
    }
    setUp([]);
  }
  async function addChords(f: File | undefined) {
    if (!f) return;
    const fid = uid() + uid();
    try {
      await files.put(fid, f);
      run("setChords", { songId: song.id, chords: { file: fid, name: f.name } });
    } catch (e) {
      toast(e instanceof Error ? e.message : "Falha ao enviar.");
    }
  }
  const [idx, setIdx] = useState(0);

  return (
    <div className="stack">
      <div className="row st">
        <div className="grow">
          <div className="eyebrow" style={{ fontSize: 11, color: "var(--text-muted)" }}>KIT DA MÚSICA</div>
          <h1 style={{ fontSize: 30, fontWeight: 900, letterSpacing: -1 }}>{song.name}<span className="dot-g">.</span></h1>
          <div className="small muted">{song.artist} · Tom {song.key}{song.bpm ? ` · ${song.bpm} BPM` : ""} · {song.meter}</div>
        </div>
        <button type="button" className="btn btn-soft btn-sm pr" onClick={onEdit}>Editar</button>
      </div>
      <div className="cols c2r">
        <div className="stack">
          {song.parts.length > 0 && <KitPlayer songs={[song]} index={idx} onIndex={setIdx} showMaterials={false} />}
          <section className="card stack" style={{ gap: 8 }} aria-label="Partes do kit">
            <div className="row">
              <div className="grow"><b style={{ fontSize: 17 }}>Partes do kit</b><div className="small muted">MP3 ou WAV, uma faixa por parte. O nome do arquivo já diz qual é.</div></div>
            </div>
            {song.parts.map((p, i) => (
              <div key={p.id} className="row" style={{ gap: 8, background: "var(--bg)", borderRadius: 14, padding: "6px 8px" }}>
                <span className="tagdot" style={{ background: p.color }} aria-hidden="true" />
                <select className="input" aria-label={`Parte ${i + 1}`} value={PART_KINDS.some((k) => k[0] === p.name) ? p.name : "Outro"} style={{ height: 40, maxWidth: 150 }}
                  onChange={(e) => { const k = PART_KINDS.find((x) => x[0] === e.target.value)!; run("updatePart", { songId: song.id, partId: p.id, patch: { name: k[0], color: k[2] } }); }}>
                  {PART_KINDS.map((k) => <option key={k[0]}>{k[0]}</option>)}
                </select>
                <span className="grow small muted ellipsis">{p.fileName}</span>
                <button type="button" className="mini-btn pr" aria-label="Subir" disabled={i === 0} onClick={() => run("movePart", { songId: song.id, partId: p.id, dir: -1 })}><ArrowUp size={14} aria-hidden="true" /></button>
                <button type="button" className="mini-btn pr" aria-label="Descer" disabled={i === song.parts.length - 1} onClick={() => run("movePart", { songId: song.id, partId: p.id, dir: 1 })}><ArrowDown size={14} aria-hidden="true" /></button>
                <button type="button" className="mini-btn pr" aria-label={`Tirar ${p.name}`} onClick={() => run("removePart", { songId: song.id, partId: p.id })}><Trash2 size={14} aria-hidden="true" /></button>
              </div>
            ))}
            {up.map((u) => (
              <div key={u.name} className="small"><b>{u.name}</b> · {u.pct}%<div className="progress" style={{ height: 6 }}><div style={{ width: `${u.pct}%`, height: 6 }} /></div></div>
            ))}
            <label className="btn btn-soft pr" style={{ cursor: "pointer" }}>
              <Upload size={16} aria-hidden="true" /> Adicionar partes
              <input type="file" accept="audio/*" multiple className="sr-only" onChange={(e) => { addParts(e.target.files); e.target.value = ""; }} />
            </label>
          </section>
        </div>
        <div className="stack">
          <section className="card stack" style={{ gap: 10 }} aria-label="Materiais">
            <b style={{ fontSize: 17 }}>Materiais</b>
            <div className="row" style={{ gap: 8 }}>
              <FileText size={18} aria-hidden="true" color="var(--amber)" />
              <span className="grow small ellipsis">{song.chords ? song.chords.name : "Sem cifra"}</span>
              {song.chords && <button type="button" className="btn btn-soft btn-sm pr" onClick={() => files.open(song.chords!.file)}>Ver</button>}
              <label className="btn btn-soft btn-sm pr" style={{ cursor: "pointer" }}>
                {song.chords ? "Trocar" : "Enviar PDF"}
                <input type="file" accept="application/pdf" className="sr-only" onChange={(e) => { addChords(e.target.files?.[0]); e.target.value = ""; }} />
              </label>
            </div>
            <div className="field"><label htmlFor="ly">Letra</label><textarea id="ly" className="input textarea" value={lyrics} onChange={(e) => setLyrics(e.target.value)} onBlur={() => lyrics !== song.lyrics && run("saveSong", { song: { ...song, lyrics } })} /></div>
            <div className="field"><label htmlFor="rf">Vídeo de referência</label><input id="rf" className="input" type="url" placeholder="https://youtube.com/…" value={ref} onChange={(e) => setRef(e.target.value)} onBlur={() => ref !== song.ref && run("saveSong", { song: { ...song, ref } })} /></div>
          </section>
          <LinkCard title="Link do kit" sub="Qualquer um da banda abre e ensaia" url={linkUrl("k", song.token)} message={`Kit de "${song.name}" pra ensaiar:`} />
        </div>
      </div>
    </div>
  );
}
