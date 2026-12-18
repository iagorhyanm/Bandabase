/**
 * SERVIDOR DO BANDA BASE v2 (Node, sem framework). Roda na Hostinger em api-banda.bylab21.com.
 *
 * Só a coordenação entra (conta da Base Jovem, repassada para BASE_API_URL). A primeira conta vira
 * diretor(a); as outras pedem acesso e um diretor libera. A banda usa links públicos (/api/l/:token).
 *
 * Variáveis de ambiente:
 *   DB_HOST (127.0.0.1), DB_PORT (3306), DB_USER, DB_PASSWORD, DB_NAME   MySQL da banda
 *   BASE_API_URL     servidor da Base Jovem (padrão https://api-base.bylab21.com)
 *   ALLOWED_ORIGINS  endereços do app (padrão https://banda.bylab21.com)
 *   FILES_DIR        pasta dos kits (padrão ~/banda-arquivos, fora do public_html)
 *   PORT             a Hostinger define sozinha
 *
 * Rotas:
 *   GET  /api/health
 *   POST /api/login                 { email, password } -> { id, token, name }
 *   GET  /api/state                 estado (coordenação) ou { pending }
 *   POST /api/op/:op                ações de shared/v2.js
 *   GET  /api/stream                tempo real (SSE): avisa a versão nova
 *   GET  /api/l/:token              o que um link público mostra
 *   POST /api/l/:token/:acao        enter | unavailable | answer | going
 *   PUT  /api/files/:id?offset=N    envio em pedaços, retomável (coordenação)
 *   GET  /api/files/:id/size        quanto já chegou
 *   GET  /api/files/:id[?t=token]   o áudio ou PDF (coordenação, ou o link que usa esse arquivo)
 */
import { createServer } from "node:http";
import { createReadStream, promises as fs } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import mysql from "mysql2/promise";
import { runOp, OpError, emptyState, isStaff, LINK, linkFiles } from "../shared/v2.js";

const env = process.env;
const BASE = (env.BASE_API_URL || "https://api-base.bylab21.com").replace(/\/$/, "");
const ORIGINS = (env.ALLOWED_ORIGINS || "https://banda.bylab21.com,http://localhost:5173,http://localhost:4173").split(",").map((s) => s.trim());
const FILES = env.FILES_DIR || join(homedir(), "banda-arquivos");
const MAX_FILE = 300 * 1024 * 1024;

// Sem "await" no topo: a Hostinger (LiteSpeed) pode carregar este arquivo com require().
let pool;
const ready = (async () => {
  pool = mysql.createPool({
    host: env.DB_HOST || "127.0.0.1", port: Number(env.DB_PORT || 3306), user: env.DB_USER, password: env.DB_PASSWORD, database: env.DB_NAME,
    connectionLimit: 5, charset: "utf8mb4",
  });
  await pool.query(`CREATE TABLE IF NOT EXISTS banda_state (
    id INT NOT NULL PRIMARY KEY, data LONGTEXT NOT NULL, version BIGINT NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  await fs.mkdir(FILES, { recursive: true });
  // Versão 2 começa do zero: a coordenação pediu para apagar os dados de teste da versão 1.
  const cur = await load();
  if (cur && cur.state.schema !== 2) {
    await mutate(() => emptyState(null));
    for (const f of await fs.readdir(FILES)) await fs.rm(join(FILES, f), { force: true, recursive: true });
    console.log("Banda Base: dados da versão 1 apagados; versão 2 começando vazia.");
  }
})();
ready.catch((e) => console.error("Falha ao abrir o banco:", e.message));

/* ---------------------------------------------------------------- estado */

async function load(conn = pool, lock = false) {
  const [rows] = await conn.query(`SELECT data, version FROM banda_state WHERE id = 1${lock ? " FOR UPDATE" : ""}`);
  return rows[0] ? { state: JSON.parse(rows[0].data), version: Number(rows[0].version) } : null;
}

/** Muda o estado numa transação (dois pedidos ao mesmo tempo não se atropelam). */
async function mutate(fn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const cur = await load(conn, true);
    const next = await fn(cur?.state ?? null);
    if (cur && next === cur.state) { await conn.commit(); return cur.version; }
    const version = (cur?.version ?? 0) + 1;
    if (cur) await conn.query("UPDATE banda_state SET data = ?, version = ? WHERE id = 1", [JSON.stringify(next), version]);
    else await conn.query("INSERT INTO banda_state (id, data, version) VALUES (1, ?, ?)", [JSON.stringify(next), version]);
    await conn.commit();
    return version;
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}

/* ---------------------------------------------------------------- conta (Base Jovem) */

const sessions = new Map(); // "id:token" -> { acc, exp }

async function baseRpc(op, body, headers = {}) {
  const res = await fetch(`${BASE}/api/rpc/${op}`, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body ?? {}) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new OpError(res.status === 401 ? 401 : res.status, data.error || "A conta da Base não respondeu.");
  return data.result;
}

async function who(req, url) {
  const id = String(req.headers["x-device-id"] || url.searchParams.get("id") || "");
  const token = String(req.headers["x-device-key"] || url.searchParams.get("key") || "");
  if (!id || !token) throw new OpError(401, "Entre com sua conta da Base Jovem.");
  const k = `${id}:${token}`;
  const hit = sessions.get(k);
  if (hit && hit.exp > Date.now()) return hit.acc;
  const acc = await baseRpc("me", {}, { "x-device-id": id, "x-device-key": token }).catch((e) => {
    throw e.status === 401 || e.status === 403 ? new OpError(401, "Sua sessão acabou. Entre de novo.") : e;
  });
  if (!acc?.id || acc.id !== id) throw new OpError(401, "Sua sessão acabou. Entre de novo.");
  sessions.set(k, { acc, exp: Date.now() + 5 * 60_000 });
  if (sessions.size > 2000) sessions.clear();
  return acc;
}

/** Só a coordenação passa daqui. */
async function staff(req, url) {
  const acc = await who(req, url);
  const cur = await load();
  if (!cur || !isStaff(cur.state, acc.id)) throw new OpError(403, "Só a coordenação da banda entra aqui.");
  return { acc, cur };
}

/* tentativas erradas dos 4 dígitos (por IP e link) */
const tries = new Map();
function guard(req, tk) {
  const k = `${req.headers["x-forwarded-for"] || req.socket.remoteAddress}:${tk}`;
  const t = tries.get(k);
  if (t && t.n >= 8 && t.exp > Date.now()) throw new OpError(429, "Muitas tentativas. Espere 10 minutos.");
  return () => {
    const x = tries.get(k);
    tries.set(k, { n: (x && x.exp > Date.now() ? x.n : 0) + 1, exp: Date.now() + 10 * 60_000 });
    if (tries.size > 5000) tries.clear();
  };
}

/* ---------------------------------------------------------------- http */

function cors(req, res) {
  const origin = req.headers.origin;
  if (origin && ORIGINS.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Headers", "content-type, x-device-id, x-device-key, range");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, OPTIONS");
    res.setHeader("Access-Control-Expose-Headers", "content-length, content-range, accept-ranges");
    res.setHeader("Access-Control-Max-Age", "86400");
  }
}

function send(res, status, body) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(JSON.stringify(body));
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (c) => {
      size += c.length;
      if (size > limit) {
        reject(new OpError(413, "Grande demais."));
        req.destroy();
      } else chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

const json = async (req) => {
  const raw = await readBody(req, 2_000_000);
  return raw.length ? JSON.parse(raw.toString("utf8")) : {};
};

const fileId = (s) => {
  if (!/^[a-z0-9]{12,40}$/i.test(s)) throw new OpError(400, "Arquivo inválido.");
  return join(FILES, s);
};

/* tempo real: cada processo confere a versão a cada segundo */
const streams = new Set();
let lastVersion = 0;
setInterval(async () => {
  if (!streams.size || !pool) return;
  try {
    const [rows] = await pool.query("SELECT version FROM banda_state WHERE id = 1");
    const v = Number(rows[0]?.version ?? 0);
    if (v !== lastVersion) {
      lastVersion = v;
      for (const r of streams) r.write(`data: ${JSON.stringify({ version: v })}\n\n`);
    }
  } catch {
    /* tenta de novo */
  }
}, 1000);
setInterval(() => {
  for (const r of streams) r.write(`: ping\n\n`);
}, 15_000);

const server = createServer(async (req, res) => {
  cors(req, res);
  if (req.method === "OPTIONS") return res.writeHead(204).end();
  const url = new URL(req.url, "http://x");
  const path = url.pathname.replace(/^\/api/, "") || "/";
  try {
    if (path === "/health" || path === "/") {
      const ok = await ready.then(() => true, () => false);
      return send(res, ok ? 200 : 503, { ok, now: Date.now() });
    }
    await ready;

    if (req.method === "POST" && path === "/login") {
      const { email, password } = await json(req);
      const r = await baseRpc("login", { email, password });
      return send(res, 200, { id: r.me.id, token: r.token, name: r.me.nickname });
    }

    if (req.method === "GET" && path === "/state") {
      const acc = await who(req, url);
      const name = acc.nickname || acc.name || "Coordenação";
      let cur = await load();
      if (!cur || !cur.state.staff?.length) {
        // Primeiro acesso: quem entra primeiro vira diretor(a).
        await mutate((s) => (s?.schema === 2 && s.staff.length ? s : { ...(s?.schema === 2 ? s : emptyState(null)), staff: [{ id: acc.id, name, role: "diretor" }] }));
        cur = await load();
      }
      if (!isStaff(cur.state, acc.id)) {
        if (!cur.state.requests.some((x) => x.id === acc.id)) await mutate((s) => ({ ...s, requests: [...s.requests, { id: acc.id, name, at: Date.now() }] }));
        return send(res, 200, { pending: true, name });
      }
      return send(res, 200, { state: { ...cur.state, meId: acc.id }, version: cur.version });
    }

    if (req.method === "POST" && path.startsWith("/op/")) {
      const acc = await who(req, url);
      const args = await json(req);
      const op = path.slice(4);
      const version = await mutate((s) => runOp(s, acc.id, op, args));
      return send(res, 200, { version });
    }

    const lm = path.match(/^\/l\/([A-Za-z0-9]{16,40})(?:\/(enter|unavailable|answer|going))?$/);
    if (lm) {
      const [, tk, action] = lm;
      if (req.method === "GET" && !action) {
        const cur = await load();
        if (!cur) throw new OpError(404, "Esse link não existe.");
        return send(res, 200, LINK.info(cur.state, tk).result);
      }
      if (req.method === "POST" && action) {
        const args = { ...(await json(req)), now: Date.now() };
        const bad = guard(req, tk);
        let result;
        try {
          await mutate((s) => {
            if (!s) throw new OpError(404, "Esse link não existe.");
            const r = LINK[action](s, tk, args);
            result = r.result;
            return r.state ?? s;
          });
        } catch (e) {
          if (e instanceof OpError && e.status === 401) bad();
          throw e;
        }
        return send(res, 200, result);
      }
    }

    if (req.method === "GET" && path === "/stream") {
      await staff(req, url);
      res.writeHead(200, { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-store, no-transform", connection: "keep-alive", "x-accel-buffering": "no" });
      res.write(`retry: 3000\n\ndata: ${JSON.stringify({ version: lastVersion })}\n\n`);
      streams.add(res);
      req.on("close", () => streams.delete(res));
      return;
    }

    const fm = path.match(/^\/files\/([^/]+)(\/size)?$/);
    if (fm) {
      const fp = fileId(fm[1]);
      const tk = url.searchParams.get("t");
      if (req.method === "GET" && !fm[2] && tk) {
        const cur = await load();
        if (!cur || !linkFiles(cur.state, tk).has(fm[1])) throw new OpError(403, "Esse arquivo não é desse link.");
      } else await staff(req, url);
      const size = await fs.stat(fp).then((st) => st.size, () => 0);
      if (req.method === "GET" && fm[2]) return send(res, 200, { size });
      if (req.method === "PUT") {
        const offset = Number(url.searchParams.get("offset") || 0);
        if (offset !== size) return send(res, 409, { error: "Fora de ordem.", size });
        const body = await readBody(req, 16 * 1024 * 1024);
        if (size + body.length > MAX_FILE) throw new OpError(413, "Arquivo acima de 300 MB.");
        await fs.appendFile(fp, body);
        return send(res, 200, { size: size + body.length });
      }
      if (req.method === "GET") {
        if (!size) return send(res, 404, { error: "Não encontrado." });
        const type = url.searchParams.get("type") === "pdf" ? "application/pdf" : "application/octet-stream";
        const range = /bytes=(\d*)-(\d*)/.exec(String(req.headers.range || ""));
        if (range) {
          const start = range[1] ? Number(range[1]) : 0;
          const end = range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
          res.writeHead(206, { "content-type": type, "content-length": end - start + 1, "content-range": `bytes ${start}-${end}/${size}`, "accept-ranges": "bytes", "cache-control": "private, max-age=31536000" });
          return createReadStream(fp, { start, end }).pipe(res);
        }
        res.writeHead(200, { "content-type": type, "content-length": size, "accept-ranges": "bytes", "cache-control": "private, max-age=31536000" });
        return createReadStream(fp).pipe(res);
      }
    }

    send(res, 404, { error: "Rota desconhecida." });
  } catch (e) {
    if (e instanceof OpError) return send(res, e.status || 400, { error: e.message });
    if (e instanceof SyntaxError) return send(res, 400, { error: "JSON inválido." });
    console.error(e);
    send(res, 500, { error: "Erro no servidor." });
  }
});

const port = Number(env.PORT || 3002);
server.listen(port, () => console.log(`Banda Base: servidor na porta ${port}`));
