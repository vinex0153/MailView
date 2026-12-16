"use strict";
(() => {
  const attr = "data-mailview-no-media";
  const matches = () => /news/i.test(location.href);
  function update() {
    document.documentElement?.toggleAttribute(attr, matches());
  }
  if (document.documentElement) update();
  else {
    const observer = new MutationObserver(() => { observer.disconnect(); update(); });
    observer.observe(document, { childList: true });
  }
  window.navigation?.addEventListener("currententrychange", update);
  chrome.runtime.onMessage.addListener(({action}) => {
    if (action !== "toggle" || !matches()) return;
    // The reader owns the toolbar button on supported articles.
    if (typeof MailSource !== "undefined" && MailSource.supported &&
        (document.getElementById("mailview-reader") || MailSource.read())) return;
    document.documentElement.toggleAttribute(attr);
  });
})();
