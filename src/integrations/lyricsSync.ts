/**
 * Manda a letra para a biblioteca do Base Lyrics (servidor da Base Jovem),
 * separando os slides pelas linhas em branco. No modo demo não envia nada.
 */
import { API, MODE } from "../data/store";
import { lyricBlocks } from "../data/music";

export type LyricsSong = { title: string; artist: string; key: string; lyrics: string };

export const lyricsSync = {
  async send(song: LyricsSong): Promise<{ ok: boolean; message: string }> {
    const parts = lyricBlocks(song.lyrics).map((b) => ({ tag: b.tag.toUpperCase().slice(0, 20), text: b.text.slice(0, 600) }));
    if (!parts.length) return { ok: false, message: "Sem letra para mandar." };
    if (MODE === "demo") return { ok: true, message: "No modo demo a letra não sai daqui." };
    const auth = JSON.parse(localStorage.getItem("banda-base:auth") || "null");
    const res = await fetch(`${API}/api/lyrics`, {
      method: "POST",
      headers: { "content-type": "application/json", ...(auth ? { "x-device-id": auth.id, "x-device-key": auth.token } : {}) },
      body: JSON.stringify({ type: "musica", title: song.title.slice(0, 80), author: song.artist.slice(0, 80), key: song.key.slice(0, 8), parts: parts.slice(0, 80) }),
    }).catch(() => null);
    if (!res) return { ok: false, message: "Sem conexão com o Base Lyrics." };
    const data = await res.json().catch(() => ({}));
    return res.ok ? { ok: true, message: "Letra no Base Lyrics." } : { ok: false, message: data.error || "O Base Lyrics não aceitou a letra." };
  },
};
