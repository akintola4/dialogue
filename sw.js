// Routes popup and shortcut messages to the offscreen document, which owns the audio.
async function ensureOffscreen() {
  if (await chrome.offscreen.hasDocument()) return;
  await chrome.offscreen.createDocument({
    url: 'offscreen.html',
    reasons: ['USER_MEDIA'],
    justification: 'Process tab audio to make dialogue clearer',
  });
}

const toOffscreen = (msg) => chrome.runtime.sendMessage({ ...msg, target: 'offscreen' });

// Badge: -N = turning loud parts down by N dB right now; ON = running in a quiet moment; A/B = playing the original.
function badge({ tabId, running, bypass, reduction }) {
  let text = '', color = '#e0246b';
  if (running && bypass) { text = 'A/B'; color = '#6e7781'; }
  else if (running) { const r = Math.abs(reduction || 0); text = r >= 1 ? `-${Math.round(r)}` : 'ON'; }
  chrome.action.setBadgeText({ tabId, text }).catch(() => {});
  chrome.action.setBadgeBackgroundColor({ tabId, color }).catch(() => {});
}

async function handle(msg) {
  if (msg.type === 'badge') return badge(msg);
  if (msg.type === 'start') {
    await ensureOffscreen();
    const streamId = await chrome.tabCapture.getMediaStreamId({ targetTabId: msg.tabId });
    const st = await toOffscreen({ type: 'start', tabId: msg.tabId, streamId, strength: msg.strength });
    badge({ tabId: msg.tabId, ...st });
    return st;
  }
  if (!(await chrome.offscreen.hasDocument())) return { running: false };
  const st = await toOffscreen(msg);
  if (msg.type === 'stop' || msg.type === 'bypass') badge({ tabId: msg.tabId, ...st });
  // Nothing left to process: close the offscreen document so it isn't holding memory.
  if (msg.type === 'stop' && st?.sessions === 0) await chrome.offscreen.closeDocument().catch(() => {});
  return st;
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.target !== 'sw') return;
  handle(msg).then(sendResponse, (e) => sendResponse({ error: String(e?.message || e) }));
  return true;
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'toggle-bypass') return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab) badge({ tabId: tab.id, ...(await handle({ type: 'toggleBypass', tabId: tab.id })) });
});
