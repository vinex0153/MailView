async function send(tab, action) {
  if (!tab?.id) return;
  try {
    await chrome.tabs.sendMessage(tab.id, { action });
  } catch {
    // The tab may have been opened before installation.
    await chrome.action.setTitle({ tabId: tab.id, title: "請在支援的頁面重新整理後再試" });
  }
}
chrome.action.onClicked.addListener(tab => send(tab, "toggle"));
chrome.commands.onCommand.addListener((name, tab) => send(tab, name));

// Hand the visible list to the next article in the same tab. Nothing is written to disk.
const pending = new Map();
chrome.runtime.onMessage.addListener((msg, sender, respond) => {
  const tab = sender.tab?.id;
  if (tab == null || sender.frameId !== 0) return;
  if (msg.type === "outlook-list") {
    const entry = { origin: sender.origin, id: msg.id, rows: msg.rows };
    pending.set(tab, entry);
    setTimeout(() => { if (pending.get(tab) === entry) pending.delete(tab); }, 20000);
    respond(true);
  } else if (msg.type === "outlook-article") {
    const entry = pending.get(tab);
    pending.delete(tab);
    respond(entry && entry.origin === sender.origin && entry.id === msg.id ? entry.rows : null);
  }
});
chrome.tabs.onRemoved.addListener(id => pending.delete(id));
