// Screenshots of the popup playing the simulated film, into docs/screenshots.
import { launch, root } from './browser.mjs';

const b = await launch({ deviceScaleFactor: 2 });
const shots = [
  ['popup-loud-light', 'demo&theme=light', 7800],
  ['popup-loud-dark', 'demo&theme=dark', 7800],
  ['popup-talk-light', 'demo&theme=light', 4600],
  ['popup-talk-dark', 'demo&theme=dark', 4600],
  ['popup-off-light', 'demo&off&theme=light', 600],
  ['popup-off-dark', 'demo&off&theme=dark', 600],
];
for (const [name, query, wait] of shots) {
  const page = await b.ctx.newPage();
  await page.setViewportSize({ width: 288, height: 300 });
  await page.goto(b.url(`popup.html?${query}`));
  await page.waitForTimeout(wait);
  await page.setViewportSize({ width: 288, height: await page.evaluate(() => document.body.scrollHeight) });
  await page.screenshot({ path: `${root}docs/screenshots/${name}.png` });
  await page.close();
  console.log('wrote', name);
}
await b.ctx.close();
