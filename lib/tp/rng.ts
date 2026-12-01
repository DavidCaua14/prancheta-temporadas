/**
 * Aleatoriedade do jogo: SEMPRE por semente (spec, seção 5.2). Nunca Math.random() na lógica.
 * Semente de um contexto: hash32(`${semente}:${contexto}`).
 */

/** FNV-1a de 32 bits. */
export function hash32(texto: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Gerador mulberry32: devolve números em [0, 1). */
export function rng(semente: number): () => number {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const semente = (base: number, contexto: string) => hash32(`${base}:${contexto}`);

/** Semente nova para uma carreira (aqui pode usar o relógio/cripto: ainda não é lógica de jogo). */
export function novaSemente(): number {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0];
}
