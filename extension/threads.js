"use strict";
const ThreadsSource = (() => {
  const host = /^(www\.)?threads\.(com|net)$/;
  const active = host.test(location.hostname);
  // Shared URLs can append a title after the post ID. Keep the media viewer separate.
  const post = /^\/@([\w.]+)\/post\/([\w-]+)(?:\/(?!media(?:\/|$))[^/]+)?\/?$/;
  const feed = /^\/(?:following|for_you|search|@[\w.]+(?:\/(?:replies|reposts|media))?)?\/?$/;
  const container = '[data-pressable-container="true"],article,[role="article"]';
  const supported = () => feed.test(location.pathname) || post.test(location.pathname);
  const all = (el, selector) => [...el.querySelectorAll(selector)];

  // Threads uses generated CSS class names. Locate the author's permalink by its timestamp.
  function entry(time) {
    const link = time.closest('a[href*="/post/"]');
    const card = time.closest(container);
    if (!card || !link || link.protocol !== "https:" || !host.test(link.hostname)) return;
    const match = link.pathname.match(post);
    if (!match) return;
    const [, author, code] = match;
    const belongs = node => node.closest(container) === card &&
      (time.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING) &&
      !card.contains(node.closest('[hidden],[aria-hidden="true"],button,[role="button"]'));
    const parts = all(card, "span[dir=auto]").filter(node =>
      belongs(node) && !card.contains(node.closest("a")) && !node.querySelector("time") &&
      !card.contains(node.parentElement.closest("span[dir=auto]")));
    if (!parts.length) {
      const body = all(card, "[lang]").find(belongs);
      if (body) parts.push(body);
    }
    const media = all(card, "img,video").filter(img => {
      if (img.localName === "video") return img.closest(container) === card && !img.closest("[hidden]");
      if (img.closest(container) !== card || img.closest("video,[hidden]")) return false;
      const target = img.closest("a")?.pathname;
      if (target) {
        const mediaPost = target.match(/^(.*)\/media(?:\/|$)/)?.[1]?.match(post);
        return mediaPost?.[2] === code;
      }
      return belongs(img) && !parts.some(part => part.contains(img)) &&
        Math.max(img.width, img.naturalWidth) > 80 && !/大頭貼|profile picture/i.test(img.alt);
    });
    const text = parts.map(part => {
      const walker = document.createTreeWalker(part, NodeFilter.SHOW_TEXT);
      let str = "";
      while (walker.nextNode()) {
        const n = walker.currentNode;
        if (!part.contains(n.parentElement.closest('[role="button"],button,[aria-hidden="true"]'))) str += n.data;
      }
      return str.trim();
    }).join(" ").replace(/\s+/g, " ").trim();
    const hasVideo = media.some(el => el.localName === "video");
    // Snapshot URLs, since a virtualized post may reuse the same element for a new source.
    const mediaKey = JSON.stringify(media.map(el => [el.localName, el.getAttribute("src"),
      el.dataset.src, el.poster, el.querySelector("source")?.src]));
    const label = text || (hasVideo ? "影片貼文" : media.length ? "圖片貼文" : "貼文");
    return {
      row: {id:"t/" + code, url:link.origin + link.pathname, author:"@" + author,
        title:label.length > 140 ? label.slice(0, 140) + "…" : label, date:time.textContent.trim(),
        info:hasVideo && text ? "影片" : ""},
      message: {id:"thread-" + code, author:"@" + author, text, date:time.title || time.textContent.trim(),
        parts, media, mediaKey, plain:true}
    };
  }

  function read() {
    if (!supported()) return;
    const entries = new Map();
    for (const time of all(document, 'a[href*="/post/"] time')) {
      const item = entry(time);
      if (item && !entries.has(item.row.id)) entries.set(item.row.id, item);
    }
    if (!entries.size) return;
    const match = location.pathname.match(post);
    const url = location.href;
    if (!match) return {url, rows:[...entries.values()].map(e => e.row)};
    const id = "t/" + match[2];
    const main = entries.get(id);
    if (!main) return;
    entries.delete(id);
    return {id, url, parent:location.origin + "/@" + match[1], title:main.row.title,
      messages:[main.message, ...[...entries.values()].map(e => e.message)]};
  }

  function loadMore() {
    // Trigger the site's own lazy loader without calling any private API.
    const last = all(document, 'a[href*="/post/"] time').at(-1);
    last?.closest(container)?.scrollIntoView({block:"start", behavior:"instant"});
  }
  return {active, supported, read, loadMore};
})();
