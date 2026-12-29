const $ = (id) => document.getElementById(id);
const N = 72, hist = Array.from({ length: N }, () => ({ before: -60, after: -60, red: 0 }));
let st = {}, k = 0.6;

Core.presets.forEach((p) => {
  const b = document.createElement('button');
  b.textContent = p.name; b.setAttribute('role', 'radio');
  b.onclick = () => { k = p.k; paintSeg(); Core.strength(k); };
  $('seg').append(b);
});
function paintSeg() {
  const sel = Core.presets.reduce((a, p) => (Math.abs(p.k - k) < Math.abs(a.k - k) ? p : a));
  [...$('seg').children].forEach((b, i) => b.setAttribute('aria-checked', Core.presets[i] === sel));
}
$('power').onclick = async () => showErr(await (st.running ? Core.stop() : Core.start(k)));
Core.holdToCompare($('hold'));
function showErr(r) { $('err').hidden = !r?.error; if (r?.error) $('err').textContent = r.error; }

const cv = $('trace'), cx = cv.getContext('2d');
function draw() {
  const dpr = devicePixelRatio, W = cv.clientWidth, H = cv.clientHeight;
  if (cv.width !== W * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
  cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H);
  const css = getComputedStyle(document.documentElement), c = (v) => css.getPropertyValue(v).trim();
  const y = (db) => H - Math.max(0, (db + 60) / 60) * H, w = W / N;
  cx.fillStyle = c('--line'); cx.fillRect(0, H - 1, W, 1);
  hist.forEach((h, i) => {
    const x = i * w + 0.5, bw = Math.max(1, w - 1.5);
    cx.globalAlpha = 0.45; cx.fillStyle = c('--faint'); cx.fillRect(x, y(h.before), bw, H - y(h.before));
    cx.globalAlpha = 1; cx.fillStyle = c('--fg'); cx.fillRect(x, y(h.after), bw, H - y(h.after));
  });
  if (!st.running) return;
  cx.beginPath();
  hist.forEach((h, i) => { const yy = 1 + (h.red / 24) * (H - 2); i ? cx.lineTo(i * w + w / 2, yy) : cx.moveTo(w / 2, yy); });
  cx.strokeStyle = c('--accent'); cx.lineWidth = 1.5; cx.lineJoin = 'round'; cx.stroke();
}

Core.init((s) => {
  st = s || {}; const on = !!st.running;
  if (st.error) showErr(st);
  document.body.classList.toggle('off', !on);
  $('power').setAttribute('aria-checked', on);
  if (on) k = st.strength;
  paintSeg();
  const red = on && !st.bypass ? Math.abs(st.reduction || 0) : 0;
  hist.shift(); hist.push({ before: on ? st.before : -60, after: on ? (st.bypass ? st.before : st.after) : -60, red });
  $('gr').textContent = on ? Math.round(red) : '–';
  $('state').textContent = Core.describe(st);
  draw();
});
