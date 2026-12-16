"use strict";
const MailMedia = (() => {
  const attr = "data-mailview-no-media";
  const matches = () => /news/i.test(location.href);
  let original = false, hide = true, managed = false;

  function update() {
    const root = document.documentElement;
    if (!root) return;
    const active = hide && (original || matches());
    root.toggleAttribute(attr, active);
    if (active) for (const video of document.querySelectorAll("video")) video.pause();
  }

  // Only URL matches outside the reader need their own preference lookup.
  async function refresh() {
    update();
    if (managed || !matches()) return;
    const data = await chrome.storage.local.get("hideImages");
    if (!managed) {
      hide = data.hideImages !== false;
      update();
    }
  }
  if (document.documentElement) refresh();
  else {
    const observer = new MutationObserver(() => { observer.disconnect(); refresh(); });
    observer.observe(document, {childList:true});
  }
  window.navigation?.addEventListener("currententrychange", refresh);
  document.addEventListener("play", event => {
    if (event.target instanceof HTMLVideoElement && document.documentElement.hasAttribute(attr)) {
      event.target.pause();
    }
  }, true);
  chrome.storage.onChanged.addListener((changes, area) => {
    if (!managed && area === "local" && changes.hideImages && matches()) {
      hide = changes.hideImages.newValue !== false;
      update();
    }
  });
  return {
    setOriginal(value, hidden) {
      managed = true;
      original = value;
      hide = hidden;
      update();
    }
  };
})();
