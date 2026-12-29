// Popup state: the real engine for the current tab, or a simulated film with ?demo (used for screenshots and tests).
const Core = (() => {
  const q = new URLSearchParams(location.search);
  const demo = q.has('demo');
  if (q.get('theme')) document.documentElement.dataset.theme = q.get('theme');
  const presets = [{ name: 'Light', k: 0.3 }, { name: 'Normal', k: 0.6 }, { name: 'Night', k: 1 }];
  let tabId;
  const send = (msg) => chrome.runtime.sendMessage({ ...msg, target: 'sw', tabId });

  // Simulated film: talk, a loud scene, music under talk, silence (16 s loop).
  const d = { running: q.get('off') === null, bypass: false, strength: 0.6 };
  const t0 = performance.now();
  function sim() {
    const t = ((performance.now() - t0) / 1000) % 16;
    const n = Math.sin(t * 7.3) * 1.5 + Math.sin(t * 2.3) * 2 + Math.sin(t * 13.1);
    let before, red, scene;
    if (t < 6) { before = -27 + n * 2 + (Math.sin(t * 9) > 0 ? 4 : -5); red = 1 + Math.abs(n) * 0.3; scene = 'talk'; }
    else if (t < 10) { before = -8 + n; red = 10 + 10 * d.strength + n; scene = 'loud'; }
    else if (t < 13) { before = -20 + n * 1.5; red = 4 + n * 0.5; scene = 'music'; }
    else { before = -45 + n; red = 0; scene = 'quiet'; }
    const on = d.running && !d.bypass;
    red = on ? Math.max(0, red * (0.35 + 0.65 * d.strength)) : 0;
    const lift = on ? (before < -18 ? 7 * d.strength : 1.5 * d.strength) : 0;
    return { running: d.running, bypass: d.bypass, strength: d.strength, reduction: -red,
      before, after: d.running ? before - red + lift : before, scene };
  }

  return {
    presets, demo,
    async init(onState, every = 100) {
      if (!demo) [{ id: tabId }] = await chrome.tabs.query({ active: true, currentWindow: true });
      const tick = async () => onState(demo ? sim() : await send({ type: 'status' }));
      await tick(); setInterval(tick, every);
    },
    async start(k) { if (demo) { d.running = true; d.strength = k; return; } return send({ type: 'start', strength: k }); },
    async stop() { if (demo) { d.running = false; return; } return send({ type: 'stop' }); },
    async strength(k) { if (demo) { d.strength = k; return; } return send({ type: 'strength', strength: k }); },
    async bypass(b) { if (demo) { d.bypass = b; return; } return send({ type: 'bypass', bypass: b }); },
    // Press-and-hold compare: original sound while held.
    holdToCompare(el) {
      const on = () => this.bypass(true), off = () => this.bypass(false);
      el.addEventListener('pointerdown', (e) => { el.setPointerCapture(e.pointerId); el.classList.add('held'); on(); });
      ['pointerup', 'pointercancel'].forEach((ev) => el.addEventListener(ev, () => { el.classList.remove('held'); off(); }));
      el.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); el.classList.add('held'); on(); } });
      el.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') { el.classList.remove('held'); off(); } });
    },
    describe(st) {
      if (!st?.running) return 'Off on this tab';
      if (st.bypass) return 'Playing the original';
      const r = Math.abs(st.reduction || 0);
      if (r >= 6) return 'Loud scene, turning it down';
      if (st.before > -36) return 'Voices, lifting them';
      return 'Quiet';
    },
  };
})();
