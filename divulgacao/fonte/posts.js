// Renderiza os posts (fonte/posts/*.html) em PNG na pasta divulgacao/posts. node posts.js [filtro]
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const DIR = path.join(__dirname, 'posts');
const OUT = path.join(__dirname, '..', 'posts');
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch();
  for (const f of fs.readdirSync(DIR).filter((f) => f.endsWith('.html') && f.includes(process.argv[2] || ''))) {
    const html = fs.readFileSync(path.join(DIR, f), 'utf8');
    const w = +(html.match(/--w:(\d+)px/) || [0, 1080])[1], h = +(html.match(/--h:(\d+)px/) || [0, 1350])[1];
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    await p.goto('file://' + path.join(DIR, f)); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
    await p.screenshot({ path: path.join(OUT, f.replace('.html', '.png')) });
    await p.close(); console.log(f, w + 'x' + h);
  }
  await b.close();
})();
