// Fotos das telas do jogo em tamanho de celular (390×844, 3x). node capturar.js
const { chromium } = require('playwright');
const { BASE, entrar, carregar, vis } = require('./comum');
const OUT = __dirname + '/telas/';
const RES = { c: 'Operário-MS', l: 'Série D', s: 2027, r: 6, t: 0 };
(async () => {
  const b = await chromium.launch();
  const nova = async (U, w = 390, h = 844) => { const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 3 }); const p = await ctx.newPage(); await entrar(p, U); return { ctx, p }; };
  const foto = (p, nome, full = false) => p.screenshot({ path: OUT + nome + '.png', fullPage: full });

  // landing
  { const { ctx, p } = await nova('00000000-0000-0000-0000-00000000a001'); await p.goto(BASE + '/'); await p.waitForTimeout(2500); await foto(p, 'landing'); await foto(p, 'landing-inteira', true); await ctx.close(); }
  // técnico novo + escolha de clube
  { const { ctx, p } = await nova('00000000-0000-0000-0000-00000000a002');
    await p.goto(BASE + '/carreira'); await p.waitForTimeout(3500);
    await vis(p, 'input').first().fill('Zé Prancheta'); await p.waitForTimeout(400); await foto(p, 'tecnico-1');
    for (let i = 0; i < 6; i++) { const prox = vis(p, 'button', { hasText: /^\s*Próximo\s*$/ }); if (!(await prox.count())) break; await prox.first().click(); await p.waitForTimeout(700); await foto(p, 'tecnico-' + (i + 2)); }
    const esc = vis(p, 'button', { hasText: /Escolher meu clube/ }); if (await esc.count()) { await esc.first().click(); await p.waitForTimeout(4500); }
    await foto(p, 'escolher-clube');
    await vis(p, 'section button').first().click(); await p.waitForTimeout(900); await foto(p, 'contrato');
    await ctx.close(); }
  // sede no mata-mata
  { const { ctx, p } = await nova('00000000-0000-0000-0000-00000000a003'); await carregar(p, '00000000-0000-0000-0000-00000000a003', __dirname + '/saves/mata-mata.bin', RES);
    await p.goto(BASE + '/carreira'); await p.waitForTimeout(5000); await foto(p, 'sede'); await foto(p, 'sede-inteira', true);
    for (const aba of ['Elenco', 'Campeonatos', 'Carreira']) { await vis(p, 'nav button, nav a', { hasText: new RegExp('^\\s*' + aba + '\\s*$') }).first().click(); await p.waitForTimeout(1200); await foto(p, aba.toLowerCase()); await foto(p, aba.toLowerCase() + '-inteira', true); }
    await vis(p, 'nav button, nav a', { hasText: /^\s*Início\s*$/ }).first().click(); await p.waitForTimeout(800);
    await vis(p, 'button[aria-label^="Caixa de entrada"]').first().click(); await p.waitForTimeout(1000); await foto(p, 'caixa');
    await p.goto(BASE + '/escalacao'); await p.waitForTimeout(4500); await foto(p, 'escalacao');
    await p.goto(BASE + '/carreira'); await p.waitForTimeout(4500);
    await vis(p, 'a', { hasText: /^\s*Jogar\s*$/ }).first().click(); await p.waitForTimeout(800);
    if (await vis(p, '[role=dialog]').count()) await vis(p, '[role=dialog] button', { hasText: /mesmo assim/ }).first().click();
    await p.waitForURL(/partida/); await p.waitForTimeout(3500); await foto(p, 'partida-antes');
    await vis(p, 'button', { hasText: 'Começar partida' }).first().click();
    for (let i = 1; i <= 6; i++) { await p.waitForTimeout(6000); await foto(p, 'partida-' + i); }
    await ctx.close(); }
  // mercado na janela
  { const U = '00000000-0000-0000-0000-00000000a004'; const { ctx, p } = await nova(U); await carregar(p, U, __dirname + '/saves/janela.bin', RES);
    await p.goto(BASE + '/mercado'); await p.waitForTimeout(5500); await foto(p, 'mercado');
    await vis(p, 'button', { hasText: /ATA|MEI/ }).filter({ hasNotText: /sem clube/ }).nth(1).click(); await p.waitForTimeout(1000); await foto(p, 'negociacao');
    const of = vis(p, '[role=dialog] button', { hasText: /^Oferecer/ }); if (await of.count()) { await vis(p, '[role=dialog] button[aria-label=Diminuir]').click(); await vis(p, '[role=dialog] button[aria-label=Diminuir]').click(); await of.click(); await p.waitForTimeout(800); await foto(p, 'negociacao-resposta'); }
    await ctx.close(); }
  // virada com acesso
  { const U = '00000000-0000-0000-0000-00000000a005'; const { ctx, p } = await nova(U); await carregar(p, U, __dirname + '/saves/acesso.bin', RES);
    await p.goto(BASE + '/carreira'); await p.waitForTimeout(6000); await foto(p, 'virada'); await foto(p, 'virada-inteira', true); await ctx.close(); }
  await b.close();
})();
