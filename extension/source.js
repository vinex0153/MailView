"use strict";
const MailSource = (() => {
  const one = (q, el = document) => el.querySelector(q);
  const all = (q, el = document) => [...el.querySelectorAll(q)];
  const text = (q, el) => one(q, el)?.textContent.trim().replace(/\s+/g, " ") || "";
  const href = (q, el) => one(q, el)?.href;
  const here = new URL(location.href);
  const path = here.pathname;
  const ptt = here.hostname.endsWith("ptt.cc");
  const forum = here.hostname === "forum.gamer.com.tw";
  const news = here.hostname === "gnn.gamer.com.tw";
  const home = /^\/(index\.(html|php))?$/i.test(path);
  const yahoo = ".atoms[data-component=blocks], .caas-body, .module-article-body";
  const ltn = ".text, [itemprop=articleBody]";
  const et = ".story[itemprop=articleBody], .story";
  const sites = new Map([
    ["tw.news.yahoo.com", ["Yahoo 新聞", /^\/[^/]+\.html$/i, yahoo]],
    ["tw.stock.yahoo.com", ["Yahoo 股市", /^\/news\/[^/]+\.html$/i, yahoo]],
    ["tw.sports.yahoo.com", ["Yahoo 運動", /^\/news\/[^/]+\.html$/i, yahoo]],
    ["www.ltn.com.tw", ["自由時報", /^\/article\/[^/]+\/\d+/, ltn]],
    ["ec.ltn.com.tw", ["自由財經", /^\/article\/[^/]+\/\d+/, ltn]],
    ["sports.ltn.com.tw", ["自由體育", /^\/news\/[^/]+\/\d+/, ".boxText .text, .text, [itemprop=articleBody]"]],
    ["udn.com", ["聯合新聞網", /^\/news\/story\/\d+\/\d+/, ".article-content__editor, #story_body_content"]],
    ["www.cna.com.tw", ["中央社", /^\/news\/[^/]+\/\d+\.aspx/i, ".paragraph:not(.moreArticle)"]],
    ["www.ettoday.net", ["ETtoday", /^\/news\/\d{8}\/\d+\.htm/i, et]],
    ["sports.ettoday.net", ["ETtoday 運動雲", /^\/news\/\d+/, et]]
  ]);
  const newsLinks = Array.from(sites, ([host, [name]]) => [name, "https://" + host + "/"]);
  const googleRoute = /^\/(?:home|foryou|my\/library|topics\/[^/]+)?\/?$/;
  const googleNews = here.hostname === "news.google.com" && googleRoute.test(path);
  const googleLink = ["Google 新聞", "https://news.google.com/home?hl=zh-TW&gl=TW&ceid=TW:zh-Hant"];
  newsLinks.unshift(googleLink);
  sites.set("news.ltn.com.tw", ["自由時報", /^\/news\/[^/]+\/[^/]+\/\d+/, ltn]);

  function articleSite(url) {
    const site = sites.get(url.hostname);
    if (site?.[1].test(url.pathname)) return site;
    for (const [suffix, host] of [[".udn.com", "udn.com"], [".cna.com.tw", "www.cna.com.tw"]]) {
      const main = sites.get(host);
      if (url.hostname.endsWith(suffix) && main[1].test(url.pathname)) return main;
    }
    if (url.hostname.endsWith(".ltn.com.tw") && /^\/article\/[^/]+\/\d+/.test(url.pathname))
      return ["自由時報", null, ltn];
    if (url.hostname.endsWith(".ettoday.net") && /^\/news\/\d+/.test(url.pathname))
      return ["ETtoday", null, et];
  }
  const newsHome = sites.has(here.hostname) && (home ||
    (here.hostname === "sports.ltn.com.tw" && /^\/newspaper\/?$/.test(path)) ||
    (here.hostname === "udn.com" && /^\/news\/index\/?$/.test(path)));
  const publication = googleNews ? googleLink : newsHome ? sites.get(here.hostname) : articleSite(here);
  const supported = !!publication || (ThreadsSource.active ? ThreadsSource.supported() :
    (home && (ptt || here.hostname.endsWith(".gamer.com.tw"))) ||
    (ptt ? /^\/(bbs|cls)\//.test(path) : forum ? /^\/(B|C|Co|A)\.php$/i.test(path) :
      news && /^\/detail.php$/.test(path)));
  const links = {
    forum: "https://forum.gamer.com.tw/",
    ptt: "https://www.ptt.cc/bbs/hotboards.html",
    news: "https://gnn.gamer.com.tw/",
    threads: "https://www.threads.com/"
  };

  // Group pages and tracking variants of a discussion under the same local flag.
  function key(url) {
    const u = new URL(url);
    if (u.hostname === "forum.gamer.com.tw") {
      const p = u.searchParams;
      return "f/" + [p.get("bsn"), p.get("snA") || p.get("sn") || ""].join("/");
    }
    if (u.hostname === "gnn.gamer.com.tw") return "n/" + u.searchParams.get("sn");
    return "p" + u.pathname;
  }

  function board() {
    if (ptt) {
      const name = path.match(/^\/bbs\/([^/]+)\//)?.[1];
      return name ? new URL("/bbs/" + name + "/index.html", here).href : links.ptt;
    }
    const bsn = here.searchParams.get("bsn");
    if (forum) return bsn ? links.forum + "B.php?bsn=" + encodeURIComponent(bsn) : links.forum;
    return links.news;
  }

  function pagination() {
    if (ptt) {
      const pages = all(".btn-group-paging a[href]");
      return {
        prev: pages.find(a => /上頁/.test(a.textContent))?.href,
        next: pages.find(a => /下頁/.test(a.textContent))?.href
      };
    }
    return { prev: href("#BH-pagebtn .prev[href]"), next: href("#BH-pagebtn .next[href]") };
  }

  function pttList() {
    if (home && one("#link-web")) return [
      { title: "熱門看板", author: "PTT", url: links.ptt },
      { title: "分類看板", author: "PTT", url: "https://www.ptt.cc/cls/1" }
    ];
    const boards = all(".b-ent a.board[href]");
    if (boards.length) return boards.map(a => ({
      url: a.href, author: text(".board-name", a) || text(".board-class", a),
      title: text(".board-title", a) || a.textContent.trim(),
      date: text(".board-nuser", a), info: text(".board-class", a)
    }));
    const list = all(".r-ent, .r-list-sep");
    const result = [];
    let pinned = false;
    for (const row of list) {
      if (row.matches(".r-list-sep")) { pinned = true; continue; }
      const a = one(".title a[href]", row);
      if (!a) continue;
      const n = text(".nrec", row);
      result.push({ url: a.href, title: a.textContent.trim(), author: text(".author", row),
        date: text(".date", row), info: n && "推 " + n, pinned });
    }
    return result;
  }

  function bahaList() {
    if (forum && !home) {
      return all(".b-list__row, tr.b-list-item").flatMap(row => {
        const a = one("a.b-list__main__title, .b-list__main a[href*='C.php?']", row);
        if (!a) return [];
        return [{ url: a.href, title: a.textContent.trim(),
          author: text(".b-list__count__user", row) || text(".b-list__time__user", row),
          date: text(".b-list__time__edittime", row),
          info: text(".b-list__summary__sort", row), pinned: row.matches(".b-list__row--sticky") }];
      });
    }
    const results = new Map();
    for (const a of all('a[href*="B.php?bsn="],a[href*="gnn.gamer.com.tw/detail.php?"]')) {
      const u = new URL(a.href);
      const isBoard = u.hostname === "forum.gamer.com.tw" && u.pathname === "/B.php";
      if (!isBoard && !a.href.startsWith(links.news + "detail.php?")) continue;
      const title = text(".headline-news__title", a) || one("img", a)?.alt?.trim() || a.textContent.trim();
      if (!title || /^(繼續閱讀|看更多|更多)$/.test(title) || title.length > 180) continue;
      if (!results.has(key(a.href))) results.set(key(a.href), {
        title, url: a.href, author: isBoard ? "哈啦區" : "GNN", info: text(".headline-news__label", a)
      });
    }
    return [...results.values()];
  }

  function posts() {
    const main = one("#main-content");
    if (ptt && main && /^\/bbs\/[^/]+\/[^/]+\.html$/.test(path)) {
      const fields = {};
      for (const row of all(".article-metaline", main)) {
        fields[text(".article-meta-tag", row)] = text(".article-meta-value", row);
      }
      return { title: fields["標題"] || document.title.split(" - 看板")[0], messages: [{
        author: fields["作者"] || "作者", date: fields["時間"], body: main, plain: true,
        replies: all(".push", main).map(row => ({
          author: text(".push-userid", row), tag: text(".push-tag", row),
          body: one(".push-content", row), date: text(".push-ipdatetime", row).match(/\d+\/\d+ \d+:\d+/)?.[0]
        }))
      }] };
    }
    if (news && one(".GN-lbox3B")) return { title: text(".gnn-detail-cont h1"),
      messages: [{ author: "GNN", date: text(".GN-lbox3C"), body: one(".GN-lbox3B") }] };
    if (!forum) return;
    const bodies = all(".c-post__body .c-article__content");
    if (!bodies.length) return;
    return { title: text(".c-post__header__title") || "討論串", messages: bodies.map(body => {
      const post = body.closest("[id^='post_'], .c-post, .c-section") || body.parentElement;
      return {
        id: body.closest("[id^='post_']")?.id, author: text(".username", post) || text(".userid", post),
        date: text(".c-post__header__info .edittime", post), floor: text(".floor", post), body,
        replies: all(".c-reply__item", post).map(row => ({
          author: text(".reply-content__user", row), body: one(".reply-content__article", row),
          date: text(".edittime[data-tippy-content]", row)
        }))
      };
    }) };
  }

  const newsId = url => "news/" + url.hostname + url.pathname;
  function googleCategories() {
    const categories = new Map();
    const current = path.replace(/\/$/, "") || "/home";
    for (const a of all('[role="tablist"] a[role="tab"]')) {
      // Signed-out Google pages can put the destination on the tab wrapper.
      const raw = a.getAttribute("href") || a.closest("[data-url]")?.dataset.url;
      const label = a.getAttribute("aria-label") || a.textContent.trim();
      if (!raw || !label) continue;
      const url = URL.parse(raw, document.baseURI);
      if (url?.origin !== here.origin || url.username || url.password || !googleRoute.test(url.pathname)) continue;
      const key = url.pathname.replace(/\/$/, "") || "/home";
      if (!categories.has(key)) categories.set(key, {label, url: url.href, active: key === current});
    }
    return [...categories.values()];
  }

  function googleList() {
    const rows = new Map();
    // Google renders a blank overlay link and a separate headline for each story.
    const selector = 'a[href*="/read/"], a[href*="/articles/"]';
    for (const a of all(selector)) {
      const title = a.textContent.trim().replace(/\s+/g, " ");
      if (!title) continue;
      const url = URL.parse(a.getAttribute("href"), document.baseURI);
      if (url?.origin !== here.origin || url.username || url.password ||
          !/^\/(read|articles)\/[^/]+$/.test(url.pathname)) continue;
      const id = newsId(url);
      if (rows.has(id)) continue;
      let card = a.parentElement;
      // Some layouts place the timestamp beside the headline container.
      while (!one("time", card) && card.parentElement) {
        const parent = card.parentElement;
        if (all(selector, parent).some(link => link !== a && link.textContent.trim())) break;
        card = parent;
      }
      const author = text(".vr1PYe, .a7P8l, [data-source-name]", card) || googleLink[0];
      const date = text("time", card);
      rows.set(id, { id, url: url.href, title, author, date });
    }
    if (rows.size) return { rows: [...rows.values()], categories: googleCategories(), url: here.href, parent: googleLink[1] };
  }

  function newsList() {
    const rows = new Map();
    const priorities = new Map();
    for (const a of all("a[href]")) {
      const url = URL.parse(a.getAttribute("href"), document.baseURI);
      if (!url || url.protocol !== "https:" || url.username || url.password || url.port) continue;
      const site = articleSite(url);
      if (!site) continue;
      const id = newsId(url);
      const heading = text("h2,h3,h4,.title", a);
      const visible = a.textContent.trim();
      const title = (heading || a.title || visible || a.getAttribute("aria-label") ||
        one("img", a)?.alt || "").replace(/\s+/g, " ").trim();
      const priority = heading ? 3 : visible ? 2 : 1;
      if (title.length < 5 || title.length > 200 || priorities.get(id) >= priority) continue;
      priorities.set(id, priority);
      const date = text("time", a) || text("time", a.closest("li,article") || a);
      rows.set(id, { id, url: url.href, title, author: site[0], date });
    }
    if (rows.size) return { rows: [...rows.values()], url: here.href, parent: here.origin + "/" };
  }

  function shareUrl() {
    // Yahoo uses the article UUID from its copy button as the /share/ path.
    if (/^tw\.(news|stock|sports)\.yahoo\.com$/.test(here.hostname)) {
      const copy = one('button[aria-label="share-link"][data-ylk*="subsec:article-top;"]') ||
        one('button[aria-label="share-link"][data-ylk*="slk:Copy;"]');
      const id = copy?.dataset.ylk?.match(/(?:^|;)g:([\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12})(?:;|$)/i)?.[1];
      if (id) return here.origin + "/share/" + id;
    }
    return here.href;
  }

  function readNews() {
    const [author, , selector] = publication;
    const title = text("h1") || one('meta[property="og:title"]')?.content;
    const root = selector.split(", ").flatMap(q => all(q)).find(node => node.querySelector("p"));
    if (!root || !title) return;
    const body = document.createElement("template").content;
    for (const node of all("p,h2,h3,figure,img,video", root)) {
      if (node.closest("aside,nav,footer,.suggest,.appE1121,.inline-ads,.lineAd,.moreArticle,[hidden],[aria-hidden=true]") ||
          node.style.display === "none" || node.parentElement.closest("figure,p,h2,h3")) continue;
      body.append(body.ownerDocument.importNode(node, true));
    }
    if (body.textContent.trim().length < 40) return;
    const date = text(".article-time time, .article-content__time, .timeBox time, .date, .time") ||
      one('meta[property="article:published_time"]')?.content || text("time");
    return { title, parent: here.origin + "/", id: newsId(here),
      url: here.href, messages: [{ author, date, body }] };
  }

  function read() {
    if (googleNews) return googleList();
    if (newsHome) return newsList();
    if (publication) return readNews();
    if (ThreadsSource.active) return ThreadsSource.read();
    const thread = posts();
    const data = { ...pagination(), parent: board(), id: key(here), url: here.href };
    if (thread) return { ...data, ...thread };
    const rows = (ptt ? pttList() : bahaList()).filter(row => {
      const u = new URL(row.url);
      return u.protocol === "https:" && [here.hostname, "www.ptt.cc", "ptt.cc",
        "forum.gamer.com.tw", "gnn.gamer.com.tw"].includes(u.hostname);
    });
    if (!rows.length) return;
    return { ...data, rows: rows.map(row => ({...row, id: key(row.url)})) };
  }

  // An inert slot does not request anything until the user enables images.
  function imageSlot(src, dst) {
    const raw = src.dataset.src || src.dataset.original || src.currentSrc ||
      src.getAttribute("src") || src.dataset.srcset?.split(/[ ,]/)[0];
    if (!raw) return;
    let url;
    try { url = new URL(raw, document.baseURI); } catch { return; }
    if (url.protocol !== "https:" || url.username || url.password) return;
    const slot = document.createElement("span");
    slot.className = "imageSlot";
    slot.dataset.src = url.href;
    slot.dataset.alt = src.alt || "內文圖片";
    dst.append(slot);
  }
  function mediaSlot(src, dst) {
    if (src.localName === "img") return imageSlot(src, dst);
    const slot = document.createElement("span");
    slot.className = "videoSlot";
    if (src.localName === "iframe") {
      const url = URL.parse(src.src);
      if (!url || url.protocol !== "https:" ||
          !/^(www\.)?youtube(-nocookie)?\.com$/.test(url.hostname)) return;
      const id = url.pathname.match(/^\/embed\/([\w-]{11})\/?$/)?.[1];
      if (!id) return;
      slot.dataset.youtube = id;
    } else {
      const inputs = [src.getAttribute("src"),src.currentSrc,src.dataset.src,
        ...all("source",src).map(s => s.getAttribute("src"))];
      const candidates = inputs.filter(Boolean).map(raw => URL.parse(raw, document.baseURI))
        .filter(u => u && !u.username && !u.password);
      const url = candidates.find(u => u.protocol === "https:") ||
        candidates.find(u => u.protocol === "blob:" && u.origin === location.origin);
      if (url) slot.dataset.src = url.href;
      if (src.poster?.startsWith("https://")) slot.dataset.poster = src.poster;
    }
    dst.append(slot);
  }
  function pauseMedia(root) {
    for (const v of all(".videoSlot video", root)) v.pause();
    for (const frame of all(".videoSlot iframe", root)) {
      frame.previousElementSibling.hidden = false;
      frame.remove();
    }
  }
  function renderMedia(root, hide, original) {
    if (hide) pauseMedia(root);
    for (const slot of all(".videoSlot",root)) {
      if (hide) { slot.replaceChildren(); continue; }
      if (slot.firstChild) continue;
      const action = document.createElement("button");
      action.type = "button";
      if (slot.dataset.youtube) {
        action.textContent = "載入 YouTube 影片";
        action.onclick = () => {
          const frame = document.createElement("iframe");
          frame.title = "YouTube 影片";
          frame.src = "https://www.youtube-nocookie.com/embed/" + slot.dataset.youtube;
          frame.referrerPolicy = "strict-origin-when-cross-origin";
          frame.allowFullscreen = true;
          action.hidden = true;
          slot.append(frame);
        };
        slot.append(action);
        continue;
      }
      const fallback = () => {
        action.textContent = "回原頁觀看影片";
        action.onclick = original;
        slot.replaceChildren(action);
      };
      if (!slot.dataset.src) { fallback(); continue; }
      const player = document.createElement("video");
      player.controls = true;
      player.playsInline = true;
      player.preload = "metadata";
      player.muted = true;
      player.setAttribute("aria-label","貼文影片");
      if (slot.dataset.poster) player.poster = slot.dataset.poster;
      player.onerror = () => { if (player.parentElement === slot) fallback(); };
      player.onplay = () => {
        for (const v of all(".videoSlot video", root)) if (v !== player) v.pause();
      };
      player.src = slot.dataset.src;
      slot.append(player);
    }
    for (const slot of all(".imageSlot", root)) {
      if (hide) { slot.replaceChildren(); continue; }
      if (slot.firstChild) continue;
      const img = document.createElement("img");
      img.alt = slot.dataset.alt;
      img.loading = "lazy";
      img.decoding = "async";
      img.referrerPolicy = "no-referrer";
      img.src = slot.dataset.src;
      slot.append(img);
    }
  }
  // Only reconstruct safe formatting, images and explicit web links. Never copy page handlers.
  function copy(src, dst) {
    for (const child of src.childNodes) {
      if (child.nodeType === 3) { dst.append(child.data); continue; }
      if (child.nodeType !== 1 || child.matches("script,style,noscript,template,object,audio,canvas,svg,embed,button,input,select,textarea,[hidden],[aria-hidden=true],.article-metaline,.article-metaline-right,.push,.f2.push-ipdatetime,.pushstream") || child.style.display === "none") continue;
      if (ThreadsSource.active && child.matches('[role=button]')) continue;
      if (child.matches("img,video,iframe")) { mediaSlot(child, dst); continue; }
      if (child.matches(".richcontent")) {
        for (const media of all("img,video,iframe", child)) mediaSlot(media, dst);
        continue;
      }
      let tag = child.localName;
      if (tag === "a" && !/^https?:\/\//i.test(child.href)) tag = "span";
      if (!/^(a|div|p|hr|br|b|strong|i|em|u|s|pre|code|blockquote|h[1-6]|ul|ol|li|table|thead|tbody|tr|td|th|sup|sub)$/.test(tag)) {
        copy(child, dst);
        continue;
      }
      const el = document.createElement(tag);
      if (tag === "a") {
        el.href = child.href;
        el.target = "_blank";
        el.rel = "noopener noreferrer";
      }
      copy(child, el);
      if (el.querySelector(".videoSlot") && tag === "a") dst.append(...el.childNodes);
      else if (tag !== "a" || el.textContent.trim() || el.querySelector(".imageSlot")) dst.append(el);
    }
  }
  return { supported, shareUrl, publication, googleNews, newsLinks, read, copy, mediaSlot, renderMedia, pauseMedia, links, ptt, forum };
})();
