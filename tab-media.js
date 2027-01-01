// Finds and controls music and video playing on web pages.

// Runs inside the page, so it must not use anything from outside its body.
function inPage(action, value) {
  const SITES = [
    {
      host: /(^|\.)youtube\.com$/,
      next: '.ytp-next-button, ytmusic-player-bar .next-button',
      prev: '.ytp-prev-button, ytmusic-player-bar .previous-button',
    },
    {
      host: /^open\.spotify\.com$/,
      toggle: '[data-testid="control-button-playpause"]',
      next: '[data-testid="control-button-skip-forward"]',
      prev: '[data-testid="control-button-skip-back"]',
    },
    {
      host: /(^|\.)soundcloud\.com$/,
      toggle: '.playControl',
      next: '.skipControl__next',
      prev: '.skipControl__previous',
    },
  ];
  const site = SITES.find((s) => s.host.test(location.hostname)) ?? {};
  const button = (selector) =>
    selector && [...document.querySelectorAll(selector)].find((el) => el.offsetParent);

  const score = (m) => (!m.paused ? 4 : 0) + (!m.muted ? 2 : 0) + (m.duration > 30 ? 1 : 0);
  const media = [...document.querySelectorAll('video, audio')]
    .filter((m) => m.readyState > 0 && !(m.muted && m.loop)) // Skip silent background videos.
    .sort((a, b) => score(b) - score(a))[0];
  const toggle = button(site.toggle);
  if (!media && !toggle) return null;

  const skip = (selector, seconds) => {
    const el = button(selector);
    if (el) el.click();
    else if (media) media.currentTime = Math.max(0, media.currentTime + seconds);
  };
  if (action === 'toggle') {
    if (toggle) toggle.click();
    else if (media.paused) media.play().catch(() => {});
    else media.pause();
  } else if (action === 'next') skip(site.next, 10);
  else if (action === 'prev') skip(site.prev, -10);
  else if (action === 'volume' && media) {
    media.volume = value;
    media.muted = false;
  }

  return {
    title: navigator.mediaSession?.metadata?.title || '',
    artist: navigator.mediaSession?.metadata?.artist || '',
    playing: media ? !media.paused : null,
    volume: media ? (media.muted ? 0 : media.volume) : null,
    nextIsSkip: Boolean(button(site.next)),
    prevIsSkip: Boolean(button(site.prev)),
  };
}

async function run(target, action, value) {
  try {
    const frames = await chrome.scripting.executeScript({
      target, func: inPage, args: [action, value ?? null],
    });
    return frames.filter((f) => f.result);
  } catch {
    return []; // Browser pages and the Web Store do not allow scripts.
  }
}

/** Returns what a tab is playing, or null when it has no media. */
export async function probeTab(tab) {
  if (!/^https?:/.test(tab.url ?? '') || tab.discarded) return null;
  const frames = await run({ tabId: tab.id, allFrames: true }, 'probe');
  const best = frames.find((f) => f.result.playing) ?? frames[0];
  if (!best) return null;
  return {
    ...best.result,
    tabId: tab.id,
    windowId: tab.windowId,
    frameId: best.frameId,
    title: best.result.title || tab.title || 'Untitled tab',
    site: new URL(tab.url).hostname.replace(/^www\./, ''),
    playing: best.result.playing ?? Boolean(tab.audible),
  };
}

export const controlTab = (item, action, value) =>
  run({ tabId: item.tabId, frameIds: [item.frameId] }, action, value);
