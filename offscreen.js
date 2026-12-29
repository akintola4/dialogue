// One audio chain (dsp.js) per captured tab. Capturing a tab mutes it, so the chain is what you hear.
const sessions = new Map();
const starting = new Set();
// Messages to the service worker; ignore "no receiver" errors while it restarts.
const toSw = (msg) => chrome.runtime.sendMessage({ target: 'sw', ...msg }).catch(() => {});

async function start(tabId, streamId, strength) {
  if (sessions.has(tabId) || starting.has(tabId)) return status(tabId);
  starting.add(tabId);
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { mandatory: { chromeMediaSource: 'tab', chromeMediaSourceId: streamId } },
      video: false,
    });
  } finally {
    starting.delete(tabId);
  }
  const ctx = new AudioContext({ latencyHint: 'interactive' });
  const src = ctx.createMediaStreamSource(stream);

  const chain = buildChain(ctx, src, ctx.destination);
  chain.tune(strength);
  const s = { ctx, stream, chain };
  // Keep the toolbar badge live while watching, without opening the popup.
  s.badgeTimer = setInterval(() => toSw({ type: 'badge', tabId, ...status(tabId) }), 400);
  sessions.set(tabId, s);
  stream.getAudioTracks()[0].addEventListener('ended', () => stop(tabId));
  return status(tabId);
}

function stop(tabId) {
  const s = sessions.get(tabId);
  if (s) {
    clearInterval(s.badgeTimer);
    toSw({ type: 'badge', tabId, running: false });
    s.stream.getTracks().forEach((tr) => tr.stop());
    s.ctx.close();
    sessions.delete(tabId);
  }
  return { running: false, sessions: sessions.size };
}

function status(tabId) {
  const s = sessions.get(tabId);
  if (!s) return { running: false };
  return { running: true, bypass: s.chain.bypass, strength: s.chain.strength, reduction: s.chain.reduction(), ...s.chain.levels() };
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.target !== 'offscreen') return;
  (async () => {
    const s = sessions.get(msg.tabId);
    switch (msg.type) {
      case 'start': return start(msg.tabId, msg.streamId, msg.strength ?? 0.6);
      case 'stop': return stop(msg.tabId);
      case 'strength': if (s) s.chain.tune(msg.strength); return status(msg.tabId);
      case 'bypass': if (s) s.chain.setBypass(msg.bypass); return status(msg.tabId);
      case 'toggleBypass': if (s) s.chain.setBypass(!s.chain.bypass); return status(msg.tabId);
      default: return status(msg.tabId);
    }
  })().then(sendResponse, (e) => sendResponse({ error: String(e?.message || e) }));
  return true;
});
