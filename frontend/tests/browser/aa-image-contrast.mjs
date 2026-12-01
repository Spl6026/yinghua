import { chromium } from 'playwright';
import { PNG } from 'playwright-core/lib/utilsBundle';
import { mkdir, writeFile } from 'node:fs/promises';

// 保持背景與文字位置不動，只隱藏字形。兩張截圖有差異的像素才是字形實際覆蓋的背景。
const samples = {
  '/index.html': [
    '.hero .eyebrow bdi',
    '#hero-title > span',
    '.hero-intro',
    '.hero-caption > span',
    '.hero .light-link',
    '.hero-stamp > span',
  ],
  '/cinema.html': ['.inner-hero .eyebrow', '.inner-hero h1 span', '.inner-hero > p:last-child'],
  '/explore.html': ['.inner-hero .eyebrow', '.place-type', '.favorite-button'],
  '/events.html': ['.news-card-tag'],
};
const luminance = rgb =>
  rgb
    .map(value => value / 255)
    .map(value => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4))
    .reduce((total, value, i) => total + value * [0.2126, 0.7152, 0.0722][i], 0);
const results = [];
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  for (const [path, selectors] of Object.entries(samples)) {
    await page.goto('http://localhost:8081' + path);
    await page.evaluate(() => document.fonts.ready);
    for (const selector of selectors) {
      const node = page.locator(selector).first();
      await node.waitFor({ state: 'visible', timeout: 10000 });
      const properties = await node.evaluate(el => {
        const style = getComputedStyle(el);
        return { color: style.color, size: parseFloat(style.fontSize), weight: Number(style.fontWeight) };
      });
      const normal = PNG.sync.read(await node.screenshot());
      await node.evaluate(el => el.style.setProperty('-webkit-text-fill-color', 'transparent'));
      const hidden = PNG.sync.read(await node.screenshot());
      await node.evaluate(el => el.style.removeProperty('-webkit-text-fill-color'));
      const [r, g, b, alpha = 1] = properties.color.match(/[\d.]+/g).map(Number);
      let minimum = Infinity,
        pixels = 0;
      for (let i = 0; i < normal.data.length; i += 4) {
        const bg = Array.from(hidden.data.subarray(i, i + 3));
        if (!bg.some((value, c) => Math.abs(normal.data[i + c] - value) > 8)) continue;
        pixels++;
        const a = luminance(bg);
        const f = luminance([r, g, b].map((value, c) => value * alpha + bg[c] * (1 - alpha)));
        minimum = Math.min(minimum, (Math.max(a, f) + 0.05) / (Math.min(a, f) + 0.05));
      }
      const threshold =
        properties.size >= 24 || (properties.size >= 18.67 && properties.weight >= 700) ? 3 : 4.5;
      results.push({
        path,
        selector,
        ...properties,
        pixels,
        minimum,
        threshold,
        pass: pixels > 0 && minimum >= threshold,
      });
    }
  }
} finally {
  await browser.close();
}
await mkdir('artifacts/aa-checklist', { recursive: true });
await writeFile('artifacts/aa-checklist/image-contrast.json', JSON.stringify(results, null, 2));
console.table(results);
if (!results.length || results.some(row => !row.pass)) process.exitCode = 1;
