// Ajudantes para capturar o jogo (Playwright). O servidor precisa estar rodando: npm run build && npm start.
const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:3000';

/** Sessão falsa (só para o jogo abrir sem login real) e tutorial já visto. */
async function entrar(p, U) {
  await p.goto(BASE + '/entrar'); await p.waitForTimeout(600);
  await p.evaluate((U) => {
    localStorage.setItem('tp-sessao', JSON.stringify({ access_token: 'x', refresh_token: 'x', token_type: 'bearer', expires_in: 3600, expires_at: 9999999999, user: { id: U, aud: 'authenticated', email: 'demo@prancheta', user_metadata: {}, app_metadata: {} } }));
    localStorage.setItem('tp-tutorial:' + U, 'fim');
  }, U);
}

/** Põe um save (arquivo .bin do jogo) no IndexedDB do navegador. */
async function carregar(p, U, bin, resumo) {
  const arquivo = Array.from(fs.readFileSync(bin));
  await p.evaluate(async ({ arquivo, U, resumo }) => {
    const db = await new Promise((ok, f) => { const r = indexedDB.open('prancheta-temporadas', 1); r.onupgradeneeded = () => r.result.createObjectStore('saves', { keyPath: 'chave' }); r.onsuccess = () => ok(r.result); r.onerror = f; });
    await new Promise((ok, f) => { const tx = db.transaction('saves', 'readwrite'); tx.objectStore('saves').put({ chave: `${U}:0`, slot: 0, arquivo: new Uint8Array(arquivo), checksum: 'demo', bytes: arquivo.length, resumo, atualizado: Date.now(), nuvem: null, usuario: U }); tx.oncomplete = ok; tx.onerror = f; });
    db.close();
  }, { arquivo, U, resumo });
}

const vis = (p, sel, opt) => p.locator(sel, opt).filter({ visible: true });

module.exports = { BASE, entrar, carregar, vis };

/**
 * Grava a tela em alta definição (quadros do próprio navegador via CDP, na densidade de pixels da página).
 * Devolve parar() → escreve os quadros em `pasta` e um lista.txt para o ffmpeg (concat com durações reais).
 */
async function gravar(p, pasta) {
  fs.rmSync(pasta, { recursive: true, force: true }); fs.mkdirSync(pasta, { recursive: true });
  const cdp = await p.context().newCDPSession(p);
  const quadros = [];
  cdp.on('Page.screencastFrame', async (f) => {
    quadros.push({ t: f.metadata.timestamp, dados: f.data });
    try { await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }); } catch {}
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, everyNthFrame: 1, maxWidth: 2000, maxHeight: 3000 });
  const inicio = Date.now() / 1000;
  return async function parar() {
    const fim = Date.now() / 1000;
    await cdp.send('Page.stopScreencast');
    let lista = '';
    quadros.forEach((q, i) => {
      const nome = String(i).padStart(5, '0') + '.jpg';
      fs.writeFileSync(pasta + '/' + nome, Buffer.from(q.dados, 'base64'));
      const prox = quadros[i + 1]?.t ?? fim;
      lista += `file '${nome}'\nduration ${Math.max(0.001, prox - q.t).toFixed(3)}\n`;
    });
    if (quadros.length) lista += `file '${String(quadros.length - 1).padStart(5, '0')}.jpg'\n`;
    fs.writeFileSync(pasta + '/lista.txt', lista);
    return { quadros: quadros.length, segundos: fim - (quadros[0]?.t ?? inicio) };
  };
}

module.exports.gravar = gravar;
