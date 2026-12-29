// Renders icons/mark.svg (and the simplified mark-16.svg) to the PNG sizes Chrome uses.
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { root } from './browser.mjs';

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [size, file] of [[16, 'mark-16.svg'], [32, 'mark.svg'], [48, 'mark.svg'], [128, 'mark.svg']]) {
  const svg = readFileSync(`${root}icons/${file}`, 'utf8').replace('<svg ', `<svg width="${size}" height="${size}" `);
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>html,body{margin:0;background:transparent}</style>${svg}`);
  await page.screenshot({ path: `${root}icons/icon-${size}.png`, omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
  console.log('wrote', `icon-${size}.png`);
}
await browser.close();
