// Propagandas curtas (15–17 s, 9:16): gancho, cortes rápidos com zoom nos momentos de impacto, pergunta e chamada.
// Desenha cada quadro em anuncio.html (animação determinística) e junta com a trilha de trilha.py. node anuncios.js [nome]
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const AQUI = __dirname, TMP = path.join(AQUI, 'tmp'), OUT = path.join(AQUI, '..', 'videos');
const FPS = 30;
const ART = '../../public/art/';

// clipes: quadros das gravações (brutos/<clip>/lista.txt) ou fotos paradas (telas/*.png, 900×1948 na tela)
const FOTOS = { escalacao: 'telas/escalacao.png', caixa: 'telas/caixa.png', elenco: 'telas/elenco.png' };

const ANUNCIOS = {
  'a1-voce-consegue': [
    { tipo: 'texto', dur: 1.5, fundo: 'hot', som: 'hit', linhas: [{ t: 'Você pega um', tam: 96 }, { t: 'time da', tam: 120 }, { t: 'Série D', tam: 170, cor: 'sun' }] },
    { tipo: 'tela', dur: 1.6, clip: 'criar', de: 10.2, vel: 1.2, zoom: [1.1, 1.3], foco: [0.5, 0.62], legenda: 'Sem grana.<br>Sem craque.', som: 'whoosh' },
    { tipo: 'texto', dur: 1.4, fundo: 'sun', som: 'hit', linhas: [{ t: 'E a diretoria', tam: 104 }, { t: 'quer', tam: 104 }, { t: 'resultado.', tam: 130, cor: 'hot' }] },
    { tipo: 'tela', dur: 1.9, clip: 'partida', de: 47.6, vel: 1, zoom: [1.2, 1.75], foco: [0.5, 0.47], legenda: 'Gol no fim<br>do 1º tempo!', som: 'gol' },
    { tipo: 'tela', dur: 1.7, clip: 'mercado', de: 2.1, vel: 1, zoom: [1.3, 1.75], foco: [0.5, 0.83], legenda: 'Pediu +20%…<br>e toparam!', som: 'grana' },
    { tipo: 'texto', dur: 1.3, fundo: 'purple', som: 'pergunta', linhas: [{ t: 'Fim da', tam: 120 }, { t: 'temporada…', tam: 120 }] },
    { tipo: 'tela', dur: 2.2, clip: 'virada', de: 0.4, vel: 0.6, zoom: [1.15, 1.5], foco: [0.5, 0.44], legenda: 'ACESSO!', selo: { t: 'Reputação +16', cor: 'grass', x: 470, y: 1500, atraso: 0.6 }, som: 'acesso' },
    { tipo: 'texto', dur: 1.9, fundo: 'night', som: 'hit', linhas: [{ t: 'Até onde', tam: 110 }, { t: 'VOCÊ', tam: 220, cor: 'sun' }, { t: 'leva o seu?', tam: 110 }] },
    { tipo: 'fim', dur: 3.5, fundo: 'night', som: 'fim' },
  ],
  'a2-dois-finais': [
    { tipo: 'texto', dur: 1.7, fundo: 'night', som: 'hit', passo: 0.3, linhas: [{ t: 'No fim do ano', tam: 100 }, { t: 'só existem', tam: 100 }, { t: '2 finais:', tam: 160, cor: 'sun' }] },
    { tipo: 'texto', dur: 1.3, fundo: 'grass', som: 'acesso', linhas: [{ t: 'Acesso', tam: 190 }, { t: '🏆', tam: 200 }] },
    { tipo: 'texto', dur: 1.4, fundo: 'red', som: 'fracasso', linhas: [{ t: 'Demissão', tam: 170 }, { t: '📦', tam: 200 }] },
    { tipo: 'texto', dur: 1.2, fundo: 'night', som: 'hit', linhas: [{ t: 'E tudo depende', tam: 92 }, { t: 'de você:', tam: 130, cor: 'sun' }] },
    { tipo: 'tela', dur: 0.85, clip: 'escalacao', de: 0, zoom: [1.25, 1.4], foco: [0.5, 0.62], alt: 1948, legenda: 'A tática', som: 'whoosh' },
    { tipo: 'tela', dur: 0.85, clip: 'partida', de: 47.8, zoom: [1.5, 1.8], foco: [0.5, 0.47], legenda: 'O jogo', som: 'whoosh' },
    { tipo: 'tela', dur: 0.85, clip: 'mercado', de: 12.2, zoom: [1.4, 1.6], foco: [0.5, 0.62], legenda: 'O mercado', som: 'whoosh' },
    { tipo: 'tela', dur: 0.85, clip: 'partida', de: 103.3, zoom: [1.6, 1.9], foco: [0.5, 0.18], legenda: 'O pênalti<br>aos 87\'', som: 'whoosh' },
    { tipo: 'texto', dur: 1.8, fundo: 'hot', som: 'pergunta', linhas: [{ t: 'Qual vai ser', tam: 110 }, { t: 'o seu', tam: 130 }, { t: 'final?', tam: 190, cor: 'sun' }] },
    { tipo: 'fim', dur: 3.5, fundo: 'night', som: 'fim' },
  ],
  'a3-saudade': [
    { tipo: 'texto', dur: 1.8, fundo: 'night', som: 'hit', linhas: [{ t: 'Saudade do', tam: 120 }, { t: 'Brasfoot?', tam: 150, cor: 'sun' }], figura: { src: ART + 'promo-tp-cartao.webp', w: 520, x: 280, y: 1280, atraso: 0.4 } },
    { tipo: 'texto', dur: 1.6, fundo: 'purple', som: 'pergunta', linhas: [{ t: 'E se desse', tam: 110 }, { t: 'pra jogar', tam: 110 }, { t: 'no celular?', tam: 130, cor: 'sun' }] },
    { tipo: 'tela', dur: 1.4, clip: 'criar', de: 10.2, vel: 1.3, zoom: [1.1, 1.25], foco: [0.5, 0.62], legenda: 'Clubes reais', som: 'hit' },
    { tipo: 'tela', dur: 1.5, clip: 'mundo', de: 2.2, vel: 1.4, zoom: [1.05, 1.2], foco: [0.5, 0.45], legenda: '27 estaduais<br>+ Copa do Brasil', som: 'whoosh' },
    { tipo: 'tela', dur: 1.6, clip: 'partida', de: 47.6, vel: 1, zoom: [1.3, 1.75], foco: [0.5, 0.47], legenda: 'Jogo ao vivo', som: 'gol' },
    { tipo: 'tela', dur: 1.5, clip: 'criar', de: 17.2, vel: 1, zoom: [1.1, 1.3], foco: [0.5, 0.42], legenda: 'Propostas<br>de emprego', som: 'whoosh' },
    { tipo: 'texto', dur: 1.7, fundo: 'sun', som: 'hit', passo: 0.35, linhas: [{ t: 'De graça.', tam: 140 }, { t: 'Sem instalar.', tam: 120, cor: 'hot' }] },
    { tipo: 'fim', dur: 3.5, fundo: 'night', som: 'fim' },
  ],
};

function quadrosDe(clip) {
  if (FOTOS[clip]) return [{ t: 0, src: FOTOS[clip] }];
  const lista = fs.readFileSync(path.join(AQUI, 'brutos', clip, 'lista.txt'), 'utf8').split('\n');
  const out = []; let t = 0, arq = null;
  for (const l of lista) {
    if (l.startsWith('file ')) arq = l.slice(6, -1);
    if (l.startsWith('duration ')) { out.push({ t, src: `brutos/${clip}/${arq}` }); t += +l.slice(9); }
  }
  return out;
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  for (const [nome, cenas] of Object.entries(ANUNCIOS).filter(([n]) => n.includes(process.argv[2] || ''))) {
    let ini = 0;
    const spec = cenas.map((c) => { const x = { ...c, ini }; ini += c.dur; return x; });
    const total = ini;
    const quadros = Object.fromEntries([...new Set(spec.filter((c) => c.clip).map((c) => c.clip))].map((k) => [k, quadrosDe(k)]));
    await p.goto('file://' + path.join(AQUI, 'anuncio.html')); await p.evaluate(() => document.fonts.ready);
    await p.evaluate(([s, q]) => window.preparar(s, q), [spec, quadros]);
    const dir = path.join(TMP, nome); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    const n = Math.round(total * FPS);
    for (let f = 0; f < n; f++) {
      await p.evaluate((t) => window.render(t), f / FPS);
      await p.screenshot({ path: path.join(dir, String(f).padStart(5, '0') + '.jpg'), type: 'jpeg', quality: 92 });
    }
    // trilha
    const json = path.join(TMP, nome + '.json'), wav = path.join(TMP, nome + '.wav');
    fs.writeFileSync(json, JSON.stringify({ estilo: 'anuncio', cenas: spec.map((c) => ({ ini: c.ini, dur: c.dur, tipo: c.tipo === 'fim' ? 'fim' : c.som })) }));
    execFileSync('python3', [path.join(AQUI, 'trilha.py'), json, wav], { stdio: 'inherit' });
    const final = path.join(OUT, nome + '.mp4');
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', path.join(dir, '%05d.jpg'), '-i', wav, '-shortest', '-c:v', 'libx264', '-crf', '19', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-c:a', 'aac', '-b:a', '160k', final], { stdio: 'inherit' });
    console.log(nome, total.toFixed(1) + 's', (fs.statSync(final).size / 1e6).toFixed(1) + ' MB');
  }
  await b.close();
})();
