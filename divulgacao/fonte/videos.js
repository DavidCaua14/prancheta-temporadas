// Monta os vídeos 9:16 (1080×1920, 30 fps) a partir das gravações em brutos/ e das legendas. node videos.js [nome]
// Precisa de: brutos/*.mp4 (node gravar.js + ffmpeg, ver README), ffmpeg no PATH.
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const AQUI = __dirname, TMP = path.join(AQUI, 'tmp'), OUT = path.join(AQUI, '..', 'videos');
fs.mkdirSync(TMP, { recursive: true }); fs.mkdirSync(OUT, { recursive: true });

// cada cena: clipe, trecho [ini, fim] em segundos do bruto, velocidade, legenda grande (t) e pequena (s)
const VIDEOS = {
  'v1-da-serie-d': { estilo: 'tour', cenas: [
    { tipo: 'criar', clip: 'criar', ini: 0.3, fim: 5.2, vel: 1.3, t: 'Saudade de ser <span class="amarelo">técnico</span>?', s: 'Então olha isso 👇' },
    { tipo: 'criar', clip: 'criar', ini: 5.2, fim: 9.0, vel: 1.3, t: 'Crie seu <span class="amarelo">técnico</span>', s: 'nome, estilo de jogo e visual' },
    { tipo: 'criar', clip: 'criar', ini: 9.9, fim: 23.3, vel: 1.6, t: 'Comece na <span class="amarelo">Série D</span>', s: '5 clubes reais querem você' },
    { tipo: 'partida', clip: 'partida', ini: 41, fim: 52, vel: 1.4, t: 'Jogo <span class="rosa">ao vivo</span>', s: 'lance a lance, com narração' },
    { tipo: 'mercado', clip: 'mercado', ini: 0.5, fim: 15.2, vel: 1.5, t: 'Pechinche no <span class="azul">mercado</span>', s: 'peça +20%, ofereça menos, contrate' },
    { tipo: 'virada', clip: 'virada', ini: 0.5, fim: 12.2, vel: 1.3, t: 'Suba de <span class="verde">divisão</span>', s: 'ou seja demitido 😬' },
    { fim: 'fim', dur: 3.5 },
  ] },
  'v2-partida': { estilo: 'partida', cenas: [
    { tipo: 'inicio', clip: 'partida', ini: 0, fim: 1.0, vel: 1, t: 'Quartas da <span class="amarelo">Série D</span>', s: 'jogo de ida, fora de casa', tam: 70 },
    { tipo: 'inicio', clip: 'partida', ini: 2.1, fim: 4.2, vel: 1, t: 'Quartas da <span class="amarelo">Série D</span>', s: 'jogo de ida, fora de casa', tam: 70 },
    { tipo: 'golsofrido', clip: 'partida', ini: 8.4, fim: 11, vel: 1, t: '1º minuto: <span class="rosa">gol deles</span>', s: 'começou mal… 😩', tam: 70 },
    { tipo: 'pressao', clip: 'partida', ini: 26, fim: 40, vel: 2.5, t: 'Pressão, <span class="amarelo">pressão</span>…', s: 'escanteio, bola no travessão' },
    { tipo: 'gol', clip: 'partida', ini: 47.5, fim: 53, vel: 1, t: '<span class="verde">GOOOL!</span>', s: '39\', Mateus Petri, de primeira!' },
    { tipo: 'tenso', clip: 'partida', ini: 60, fim: 98, vel: 4, t: 'Segundo tempo <span class="amarelo">tenso</span>', s: 'substituições, cartões, defesas' },
    { tipo: 'penalti', clip: 'partida', ini: 98, fim: 105, vel: 1, t: '87\': <span class="rosa">pênalti!</span>', s: 'Leo Fenga na bola…' },
    { tipo: 'defesa', clip: 'partida', ini: 105, fim: 111, vel: 1, t: 'Prezzi <span class="verde">defende!</span>', s: 'empate fora de casa 😮‍💨' },
    { fim: 'fim', dur: 3.5 },
  ] },
  'v3-pediu-20': { estilo: 'meme', cenas: [
    { tipo: 'pov', clip: 'mercado', ini: 0.2, fim: 1.9, vel: 1, t: 'POV: querem seu <span class="amarelo">volante</span>', s: 'proposta de R$ 360 mil', tam: 66 },
    { tipo: 'pede', clip: 'mercado', ini: 1.9, fim: 3.6, vel: 1, t: 'Você: <span class="rosa">+20%</span>', s: 'pede R$ 430 mil' },
    { tipo: 'topam', clip: 'mercado', ini: 3.6, fim: 5.4, vel: 1, t: 'Eles: <span class="verde">topam</span> 💰', s: 'dinheiro na verba' },
    { tipo: 'compras', clip: 'mercado', ini: 5.4, fim: 11.5, vel: 1.4, t: 'Aí vai às <span class="azul">compras</span>', s: 'oferece menos pelo atacante…' },
    { tipo: 'fecha', clip: 'mercado', ini: 11.5, fim: 15.2, vel: 1, t: 'E fecha por <span class="amarelo">R$ 640 mil</span>', s: 'agora é o salário 😅', tam: 68 },
    { fim: 'fim', dur: 3.5 },
  ] },
};

const sh = (args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: 'inherit' });

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  const quadro = async (c, nome) => {
    const q = new URLSearchParams({ t: c.t || '', s: c.s || '', ...(c.tam ? { tam: String(c.tam) } : {}) });
    await p.goto('file://' + path.join(AQUI, 'quadro.html') + '?' + q); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(150);
    const f = path.join(TMP, nome + '.png'); await p.screenshot({ path: f, omitBackground: true }); return f;
  };
  await p.goto('file://' + path.join(AQUI, 'fim.html')); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
  const FIM = path.join(TMP, 'fim.png'); await p.screenshot({ path: FIM });
  for (const [nome, { estilo, cenas }] of Object.entries(VIDEOS).filter(([n]) => n.includes(process.argv[2] || ''))) {
    const partes = [], linha = [];
    let relogio = 0;
    for (const [i, c] of cenas.entries()) {
      const dur = c.fim === 'fim' ? c.dur : (c.fim - c.ini) / c.vel;
      linha.push({ ini: +relogio.toFixed(3), dur: +dur.toFixed(3), tipo: c.fim === 'fim' ? 'fim' : c.tipo });
      const seg = path.join(TMP, `${nome}-${i}.mp4`);
      if (c.fim === 'fim') {
        sh(['-loop', '1', '-t', String(c.dur), '-i', FIM, '-vf', "zoompan=z='min(1+0.0006*on,1.04)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=1080x1920:fps=30,format=yuv420p", '-c:v', 'libx264', '-crf', '18', '-r', '30', seg]);
      } else {
        const q = await quadro(c, `${nome}-${i}`);
        sh(['-ss', String(c.ini), '-to', String(c.fim), '-i', path.join(AQUI, 'brutos', c.clip + '.mp4'), '-loop', '1', '-i', q,
          '-filter_complex', `color=c=0x1d1650:s=1080x1920:r=30[bg];[0:v]setpts=(PTS-STARTPTS)/${c.vel},fps=30[v];[bg][v]overlay=90:470:shortest=1[a];[a][1:v]overlay=0:0:shortest=1,format=yuv420p`,
          '-t', dur.toFixed(3), '-c:v', 'libx264', '-crf', '18', '-r', '30', seg]);
      }
      partes.push(seg);
      relogio += +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', seg]).toString();
    }
    // trilha original sintetizada (trilha.py), sincronizada com os cortes reais
    const json = path.join(TMP, nome + '.json'), wav = path.join(TMP, nome + '.wav');
    fs.writeFileSync(json, JSON.stringify({ estilo, cenas: linha }));
    execFileSync('python3', [path.join(AQUI, 'trilha.py'), json, wav], { stdio: 'inherit' });
    const lista = path.join(TMP, nome + '.txt');
    fs.writeFileSync(lista, partes.map((f) => `file '${f}'`).join('\n'));
    const final = path.join(OUT, nome + '.mp4');
    sh(['-f', 'concat', '-safe', '0', '-i', lista, '-i', wav, '-shortest', '-c:v', 'libx264', '-crf', '20', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-c:a', 'aac', '-b:a', '160k', final]);
    const d = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', final]).toString().trim();
    console.log(nome, (+d).toFixed(1) + 's', (fs.statSync(final).size / 1e6).toFixed(1) + ' MB');
  }
  await b.close();
})();
