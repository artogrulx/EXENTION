// Keyboard shortcuts. Audio itself lives in the offscreen document.
import { send } from './messaging.js';

const COMMANDS = {
  'player-toggle': 'toggle',
  'player-next': 'next',
  'player-prev': 'prev',
};

chrome.commands.onCommand.addListener((command) => {
  const cmd = COMMANDS[command];
  if (cmd) send(cmd).catch((err) => console.warn('Shortcut failed:', err.message));
});
