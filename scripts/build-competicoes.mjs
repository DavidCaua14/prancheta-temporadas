// Logos dos campeonatos: data-src/competicoes/<id>.svg|png|jpg → public/competicoes/<id>.webp (256 px, sem bordas sobrando)
// Uso: node scripts/build-competicoes.mjs
import { mkdirSync, readdirSync } from "node:fs";
import { join, parse } from "node:path";
import sharp from "sharp";

const SRC = "data-src/competicoes";
const OUT = "public/competicoes";
mkdirSync(OUT, { recursive: true });
for (const f of readdirSync(SRC).filter((x) => /\.(svg|png|jpe?g|webp)$/i.test(x))) {
  const input = join(SRC, f);
  const { name } = parse(f);
  const opts = f.endsWith(".svg") ? { density: 300 } : {};
  const trimmed = await sharp(input, { ...opts, limitInputPixels: false }).trim({ threshold: 12 }).png().toBuffer();
  await sharp(trimmed)
    .resize(256, 256, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .webp({ quality: 90, alphaQuality: 100 })
    .toFile(join(OUT, `${name}.webp`));
  console.log(name);
}
