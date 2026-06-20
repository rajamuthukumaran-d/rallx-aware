// @ts-check
import { Resvg } from '@resvg/resvg-js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const ROOT = path.join(__dirname, '..');
const SVG_DIR = path.join(ROOT, 'assets', 'images', 'icons', 'emojis', 'Widgets');
const OUT_DIR = path.join(ROOT, 'android', 'app', 'src', 'main', 'res', 'drawable');
const SIZE = 192;

fs.mkdirSync(OUT_DIR, { recursive: true });

let converted = 0;

/**
 * @param {string} inputPath
 * @param {string} outputName
 */
function convert(inputPath, outputName) {
  if (!fs.existsSync(inputPath)) return;
  const svg = fs.readFileSync(inputPath);
  const resvg = new Resvg(svg, { fitTo: { mode: 'width', value: SIZE } });
  const png = resvg.render().asPng();
  fs.writeFileSync(path.join(OUT_DIR, outputName), png);
  console.log(`✓ ${outputName}`);
  converted++;
}

for (let style = 1; style <= 8; style++) {
  for (let rating = 0; rating <= 5; rating++) {
    convert(
      path.join(SVG_DIR, String(style), `${rating}.svg`),
      `widget_emoji_${style}_${rating}.png`
    );
  }
}

convert(path.join(SVG_DIR, 'zzz.svg'), 'widget_emoji_zzz.png');

console.log(`\nDone: ${converted} PNGs written to ${OUT_DIR}`);
