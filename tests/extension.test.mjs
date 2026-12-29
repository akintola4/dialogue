import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launch } from '../scripts/browser.mjs';

let b;
before(async () => { b = await launch(); });
after(async () => { await b?.ctx.close(); });

test('service worker starts', () => {
  assert.match(b.sw.url(), /sw\.js$/);
});

test('audio chain narrows the gap between booms and quiet talk, and lifts voices over wide music', async () => {
  const page = await b.ctx.newPage();
  await page.goto(b.url('offscreen.html'));
  const run = (k) => page.evaluate(async (k) => {
    const sr = 48000, secs = 6, ctx = new OfflineAudioContext(2, sr * secs, sr);
    const buf = ctx.createBuffer(2, sr * secs, sr), L = buf.getChannelData(0), R = buf.getChannelData(1);
    for (let i = 0; i < L.length; i++) {
      const t = i / sr;
      if (t < 2) { const v = 0.0316 * Math.sin(2 * Math.PI * 1500 * t); L[i] = v; R[i] = v; }        // quiet talk, centred
      else if (t < 4) { L[i] = 0.1 * Math.sin(2 * Math.PI * 440 * t); R[i] = 0.1 * Math.sin(2 * Math.PI * 660 * t + 1); } // wide music
      else { const v = 0.707 * Math.sin(2 * Math.PI * 70 * t); L[i] = v; R[i] = v; }                  // loud boom
    }
    const src = new AudioBufferSourceNode(ctx, { buffer: buf });
    buildChain(ctx, src, ctx.destination).tune(k);
    src.start();
    const out = await ctx.startRendering(), a = out.getChannelData(0), c = out.getChannelData(1);
    const rms = (s, e) => { let x = 0; for (let i = s * sr; i < e * sr; i++) x += (a[i] ** 2 + c[i] ** 2) / 2; return 20 * Math.log10(Math.sqrt(x / ((e - s) * sr))); };
    let peak = 0; for (let i = 0; i < a.length; i++) peak = Math.max(peak, Math.abs(a[i]), Math.abs(c[i]));
    return { talk: rms(1, 2), music: rms(3, 4), boom: rms(5, 6), peak: 20 * Math.log10(peak) };
  }, k);
  // Input: boom is 27 dB louder than talk; music is 10 dB louder than talk.
  const normal = await run(0.6);
  assert.ok(normal.boom - normal.talk < 10, `boom-talk gap ${normal.boom - normal.talk}`);
  assert.ok(normal.talk - normal.music > -4, `talk vs music ${normal.talk - normal.music}`);
  assert.ok(normal.peak < 0, `clipped at ${normal.peak} dBFS`);
  const night = await run(1), light = await run(0.3);
  assert.ok(night.boom - night.talk < light.boom - light.talk, 'Night squashes more than Light');
  await page.close();
});

test('popup renders the simulated film in light and dark without errors', async () => {
  for (const theme of ['light', 'dark']) {
    const page = await b.ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.goto(b.url(`popup.html?demo&theme=${theme}`));
    await page.waitForTimeout(7500); // into the loud scene
    assert.deepEqual(errors, []);
    assert.equal(await page.getAttribute('#power', 'aria-checked'), 'true');
    assert.ok(Number(await page.textContent('#gr')) >= 6, 'shows the loud scene being turned down');
    assert.equal(await page.locator('#seg [aria-checked="true"]').textContent(), 'Normal');
    await page.close();
  }
});

test('popup off state', async () => {
  const page = await b.ctx.newPage();
  await page.goto(b.url('popup.html?demo&off'));
  await page.waitForTimeout(300);
  assert.equal(await page.getAttribute('#power', 'aria-checked'), 'false');
  assert.equal(await page.textContent('#gr'), '–');
  assert.equal(await page.textContent('#state'), 'Off on this tab');
  await page.close();
});

test('badge shows how much is being turned down', async () => {
  const read = await b.sw.evaluate(async () => {
    const tab = await chrome.tabs.create({ url: 'about:blank' });
    const get = () => chrome.action.getBadgeText({ tabId: tab.id });
    const out = {};
    badge({ tabId: tab.id, running: true, bypass: false, reduction: -7.4 }); out.loud = await get();
    badge({ tabId: tab.id, running: true, bypass: false, reduction: -0.3 }); out.quiet = await get();
    badge({ tabId: tab.id, running: true, bypass: true, reduction: -9 }); out.bypass = await get();
    badge({ tabId: tab.id, running: false }); out.off = await get();
    await chrome.tabs.remove(tab.id);
    return out;
  });
  assert.deepEqual(read, { loud: '-7', quiet: 'ON', bypass: 'A/B', off: '' });
});
