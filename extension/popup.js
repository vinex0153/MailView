"use strict";
(async () => {
  const $ = id => document.getElementById(id);
  const [tab] = await chrome.tabs.query({active:true, currentWindow:true});
  const send = action => chrome.tabs.sendMessage(tab.id, {action}).catch(() => null);
  const [data, state] = await Promise.all([
    chrome.storage.local.get(["auto","theme","compact","hideImages"]), send("status")
  ]);
  const layout = data.auto === false ? "original" : state?.theme || data.theme || "outlook";
  for (const input of document.querySelectorAll("[name=layout]")) {
    const value = input.value;
    input.nextElementSibling.prepend(value === "original" ? MailUI.icon("apps") : MailUI.logo(value));
    input.checked = value === layout;
    input.onchange = async () => {
      await chrome.storage.local.set(value === "original" ? {auto:false} :
        {auto:true, theme:value, newsTheme:value});
      window.close();
    };
  }
  $("hideImages").checked = data.hideImages !== false;
  $("compact").checked = !!data.compact;
  for (const id of ["hideImages","compact"]) {
    $(id).onchange = () => chrome.storage.local.set({[id]:$(id).checked});
  }
  if (!state) {
    $("status").textContent = "此頁沒有啟用收件匣。";
    return;
  }
  $("toggle").textContent = state.open ? "本頁回到原網頁" : "本頁開啟收件匣";
  $("toggle").disabled = false;
  $("quiet").textContent = state.quiet ? "恢復收件匣" : "空白收件匣";
  $("quiet").disabled = !state.open;
  for (const action of ["toggle","quiet"]) {
    $(action).onclick = async () => { await send(action); window.close(); };
  }
})().catch(() => {
  document.getElementById("status").textContent = "無法讀取設定，請重新開啟選單。";
});
