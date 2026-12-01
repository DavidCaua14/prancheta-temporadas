/**
 * Save no aparelho: IndexedDB é a fonte da verdade (spec, R6). A nuvem é cópia.
 * Um registro por carreira local (slot 0 é o que vai para a nuvem).
 */

export type SaveLocal = {
  chave: string; // `${usuario}:${slot}`
  slot: number;
  arquivo: Uint8Array; // save comprimido (o mesmo arquivo que vai para o Storage)
  checksum: string;
  bytes: number;
  resumo: Resumo;
  atualizado: number; // Date.now() do último salvamento local
  nuvem: { versao: number; checksum: string } | null; // última versão confirmada na nuvem
  usuario: string; // dono do save (user_id), para não misturar contas no mesmo aparelho
};

/** Resumo curto (vai também para tp_saves.summary, ≤ 160 B). */
export type Resumo = { c: string; l: string; s: number; r: number; t: number };

const BANCO = "prancheta-temporadas";
const LOJA = "saves";

function abrir(): Promise<IDBDatabase> {
  return new Promise((ok, falha) => {
    const req = indexedDB.open(BANCO, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(LOJA)) req.result.createObjectStore(LOJA, { keyPath: "chave" });
    };
    req.onsuccess = () => ok(req.result);
    req.onerror = () => falha(req.error);
  });
}

async function comLoja<T>(modo: IDBTransactionMode, fazer: (loja: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await abrir();
  try {
    return await new Promise<T>((ok, falha) => {
      const tx = db.transaction(LOJA, modo);
      const req = fazer(tx.objectStore(LOJA));
      tx.oncomplete = () => ok(req.result);
      tx.onerror = () => falha(tx.error);
      tx.onabort = () => falha(tx.error);
    });
  } finally {
    db.close();
  }
}

export const chaveLocal = (usuario: string, slot = 0) => `${usuario}:${slot}`;
export const lerLocal = (usuario: string, slot = 0) => comLoja<SaveLocal | undefined>("readonly", (l) => l.get(chaveLocal(usuario, slot)));
export const gravarLocal = (s: SaveLocal) => comLoja<IDBValidKey>("readwrite", (l) => l.put(s)).then(() => undefined);
export const apagarLocal = (usuario: string, slot = 0) => comLoja<undefined>("readwrite", (l) => l.delete(chaveLocal(usuario, slot)));

/** Id aleatório do aparelho (coluna device, ≤ 24 caracteres). */
export function idAparelho(): string {
  const CHAVE = "tp:aparelho";
  try {
    const salvo = localStorage.getItem(CHAVE);
    if (salvo) return salvo;
    const novo = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join("");
    localStorage.setItem(CHAVE, novo);
    return novo;
  } catch {
    return "sem-id";
  }
}
