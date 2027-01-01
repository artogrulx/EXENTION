// The toolbar icon opens the editor. An editor that is already open is reused,
// so two copies never overwrite each other's autosave.
chrome.action.onClicked.addListener(async () => {
  const url = chrome.runtime.getURL('editor.html');
  const open = (await chrome.runtime.getContexts({ contextTypes: ['TAB'] }))
    .find((c) => c.documentUrl === url);
  if (open) {
    await chrome.tabs.update(open.tabId, { active: true });
    await chrome.windows.update(open.windowId, { focused: true });
  } else {
    await chrome.tabs.create({ url });
  }
});
