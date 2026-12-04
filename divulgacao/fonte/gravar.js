// Grava as cenas do jogo para os vídeos (celular 390×600, 2,3x → 897×1380). node gravar.js [cena...]
const { chromium } = require('playwright');
const { BASE, entrar, carregar, vis, gravar } = require('./comum');
const RAW = __dirname + '/brutos/';
const RES = { c: 'Operário-MS', l: 'Série D', s: 2027, r: 6, t: 0 };
const pausa = (p, ms) => p.waitForTimeout(ms);
const rolar = async (p, px, passos = 30, ms = 22) => { for (let i = 0; i < passos; i++) { await p.mouse.wheel(0, px / passos); await p.waitForTimeout(ms); } };

const CENAS = {
  // criar técnico → escolher clube → assinar
  async criar(b) {
    const U = '00000000-0000-0000-0000-0000000c' + String(Date.now()).slice(-4);
    const { p, ctx } = await abrir(b, U);
    await p.goto(BASE + '/carreira'); await pausa(p, 3500);
    const parar = await gravar(p, RAW + 'criar');
    await pausa(p, 600);
    await vis(p, 'input').first().click(); await p.keyboard.type('Zé Prancheta', { delay: 90 }); await pausa(p, 700);
    await vis(p, 'button', { hasText: /^\s*Próximo\s*$/ }).first().click(); await pausa(p, 1200);
    const perfis = vis(p, 'button[aria-pressed], [role=radio]'); if (await perfis.count() > 2) { await perfis.nth(2).click(); await pausa(p, 800); }
    await vis(p, 'button', { hasText: /^\s*Próximo\s*$/ }).first().click(); await pausa(p, 1000);
    for (const n of [3, 1, 4]) { const op = vis(p, 'button', { hasText: /Bigode|Cavanhaque|Barba cheia|Sem barba/ }); if (await op.count() > n % (await op.count())) { await op.nth(n % (await op.count())).click(); await pausa(p, 500); } }
    const sortear = vis(p, 'button', { hasText: /Sortear/ }); for (let i = 0; i < 3 && (await sortear.count()); i++) { await sortear.first().click(); await pausa(p, 550); }
    await pausa(p, 500);
    await vis(p, 'button', { hasText: /Escolher meu clube/ }).first().click(); await pausa(p, 3500);
    await rolar(p, 320); await pausa(p, 600); await rolar(p, -320); await pausa(p, 400);
    await vis(p, 'section button').nth(1).click(); await pausa(p, 2200);
    await vis(p, 'button', { hasText: 'Assinar contrato' }).first().click(); await pausa(p, 5000);
    const r = await parar(); await ctx.close(); return r;
  },
  // partida ao vivo, 4x, até o apito final
  async partida(b) {
    const U = '00000000-0000-0000-0000-00000000c101';
    const { p, ctx } = await abrir(b, U, 'mata-mata');
    await p.goto(BASE + '/carreira'); await pausa(p, 4500);
    const parar = await gravar(p, RAW + 'partida');
    await pausa(p, 800);
    await vis(p, 'a', { hasText: /^\s*Jogar\s*$/ }).first().click(); await pausa(p, 900);
    if (await vis(p, '[role=dialog]').count()) await vis(p, '[role=dialog] button', { hasText: /mesmo assim/ }).first().click();
    await p.waitForURL(/partida/); await pausa(p, 2500);
    await vis(p, 'button', { hasText: 'Começar partida' }).first().click(); await pausa(p, 1200);
    const vel = vis(p, 'button[aria-label^="Velocidade"]'); await vel.first().click(); await pausa(p, 300); await vel.first().click();
    for (let i = 0; i < 160; i++) {
      await pausa(p, 1000);
      const meio = vis(p, 'button', { hasText: /Começar o 2º tempo|Continuar partida/ }); if (await meio.count()) { await pausa(p, 1500); await meio.first().click(); await pausa(p, 500); const v = vis(p, 'button[aria-label="Velocidade 1x"], button[aria-label="Velocidade 2x"]'); if (await v.count()) { await v.first().click(); await pausa(p, 200); if (await vis(p, 'button[aria-label="Velocidade 2x"]').count()) await vis(p, 'button[aria-label="Velocidade 2x"]').first().click(); } }
      if (await vis(p, 'button', { hasText: 'Voltar para a carreira' }).count()) break;
    }
    await pausa(p, 2500);
    const r = await parar(); await ctx.close(); return r;
  },
  // mercado: proposta recebida (pedir +20%) e negociação de reforço
  async mercado(b) {
    const U = '00000000-0000-0000-0000-00000000c102';
    const { p, ctx } = await abrir(b, U, 'janela');
    await p.goto(BASE + '/mercado'); await pausa(p, 5500);
    const parar = await gravar(p, RAW + 'mercado');
    await pausa(p, 1200);
    const mais = vis(p, 'button', { hasText: 'Pedir +20%' }); if (await mais.count()) { await mais.first().click(); await pausa(p, 3500); }
    await rolar(p, 520, 40); await pausa(p, 900);
    await vis(p, 'button', { hasText: /ATA|MEI/ }).filter({ hasNotText: /sem clube/ }).nth(1).click(); await pausa(p, 1800);
    const menos = vis(p, '[role=dialog] button[aria-label=Diminuir]');
    for (let i = 0; i < 3; i++) { await menos.click(); await pausa(p, 350); }
    await vis(p, '[role=dialog] button', { hasText: /^Oferecer/ }).click(); await pausa(p, 2600);
    const aceitar = vis(p, '[role=dialog] button', { hasText: /^Aceitar|^Oferecer/ }); if (await aceitar.count()) { await aceitar.first().click(); await pausa(p, 2500); }
    const r = await parar(); await ctx.close(); return r;
  },
  // fim de temporada: vice, acesso, estadual, reputação, propostas
  async virada(b) {
    const U = '00000000-0000-0000-0000-00000000c103';
    const { p, ctx } = await abrir(b, U, 'acesso');
    await p.goto(BASE + '/carreira'); await pausa(p, 6000);
    const parar = await gravar(p, RAW + 'virada');
    await pausa(p, 1500); await rolar(p, 1500, 140, 25); await pausa(p, 1200); await rolar(p, 1100, 100, 25); await pausa(p, 1500);
    const r = await parar(); await ctx.close(); return r;
  },
  // campeonatos e caixa de entrada
  async mundo(b) {
    const U = '00000000-0000-0000-0000-00000000c104';
    const { p, ctx } = await abrir(b, U, 'mata-mata');
    await p.goto(BASE + '/carreira'); await pausa(p, 5000);
    const parar = await gravar(p, RAW + 'mundo');
    await pausa(p, 700);
    await vis(p, 'nav button, nav a', { hasText: /^\s*Campeonatos\s*$/ }).first().click(); await pausa(p, 1400);
    await rolar(p, 900, 80, 25); await pausa(p, 800); await rolar(p, -900, 40, 15); await pausa(p, 500);
    await vis(p, 'button, a', { hasText: /Série D/ }).first().click(); await pausa(p, 2000); await rolar(p, 600, 60, 25); await pausa(p, 1200);
    const r = await parar(); await ctx.close(); return r;
  },
};

async function abrir(b, U, save) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 600 }, deviceScaleFactor: 2.3 });
  const p = await ctx.newPage();
  await entrar(p, U);
  if (save) await carregar(p, U, __dirname + '/saves/' + save + '.bin', RES);
  return { p, ctx };
}

(async () => {
  const b = await chromium.launch({ args: ['--force-device-scale-factor=2.3'] });
  for (const c of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(CENAS)) {
    try { console.log(c, JSON.stringify(await CENAS[c](b))); } catch (e) { console.log(c, 'ERRO', e.message.split('\n')[0]); }
  }
  await b.close();
})();
