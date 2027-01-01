// Talks to the offscreen document, creating it when needed. Chrome closes that
// document by itself after a period of silence, so every call checks first.
async function ensureOffscreen() {
  const exists = async () =>
    (await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] })).length > 0;
  if (await exists()) return;
  try {
    await chrome.offscreen.createDocument({
      url: 'offscreen.html',
      reasons: ['AUDIO_PLAYBACK', 'USER_MEDIA'],
      justification: 'Play music and process tab audio while the popup is closed.',
    });
  } catch (err) {
    // Another page may have created it at the same moment.
    if (!(await exists())) throw err;
  }
}

/** Runs a command in the offscreen document and returns its new state. */
export async function send(cmd, args = {}) {
  await ensureOffscreen();
  const reply = await chrome.runtime.sendMessage({ target: 'offscreen', cmd, ...args });
  if (!reply) throw new Error('The audio page did not answer.');
  if (reply.error) throw new Error(reply.error);
  return reply.state;
}
