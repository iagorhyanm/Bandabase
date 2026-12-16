/* IndexedDB da separação: pedaços prontos, o áudio original e o trabalho em andamento. */
let dbp: Promise<IDBDatabase> | null = null;
function db() {
  dbp ??= new Promise((ok, err) => {
    const r = indexedDB.open("banda-separar", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("kv");
    r.onsuccess = () => ok(r.result);
    r.onerror = () => err(r.error);
  });
  return dbp;
}
function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  return db().then((d) => new Promise<T>((ok, err) => {
    const r = fn(d.transaction("kv", mode).objectStore("kv"));
    r.onsuccess = () => ok(r.result as T);
    r.onerror = () => err(r.error);
  }));
}
export const idbGet = (k: string) => tx<unknown>("readonly", (s) => s.get(k));
export const idbPut = (k: string, v: unknown) => tx<unknown>("readwrite", (s) => s.put(v, k));
export const idbDel = (k: string) => tx<unknown>("readwrite", (s) => s.delete(k));
export const blockKey = (job: string, b: number, track: string) => `${job}:${b}:${track}`;

export type PendingJob = { job: string; songId: string; fileName: string; stems: 2 | 4; alta: boolean; click: boolean; at: number };
const LS = "banda-base:separar";
export const pending = {
  get: (): PendingJob | null => { try { return JSON.parse(localStorage.getItem(LS) || "null"); } catch { return null; } },
  set: (j: PendingJob | null) => (j ? localStorage.setItem(LS, JSON.stringify(j)) : localStorage.removeItem(LS)),
};
