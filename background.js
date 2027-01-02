// Says thank you once, right after the extension is installed. Updates stay quiet.
chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === 'install') chrome.tabs.create({ url: 'thanks.html' });
});
