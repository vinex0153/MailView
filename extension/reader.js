"use strict";
(() => {
  if (!MailSource.supported) return;
  const { el, button, icon, link, logo } = MailUI;
  const { links } = MailSource;
  const themeKey = MailSource.publication ? "newsTheme" : "theme";
  let auto = true, enabled = true, quiet = false, compact = false;
  let hideImages = true;
  let theme = "outlook", nearby, nearbyRows;
  const themes = { outlook: "Outlook", gmail: "Gmail" };
  let page, host, shadow, dialog, panel, popup, scroll, search, nav, tools, head, list;
  let originalTitle, changedIcon, titleWatch, popAnchor, bootTimer, retry, refreshTimer;
  let mode = "all", pinned = false, collapsed = false, ready = false;
  const selected = new Set();
  const flags = new Map();
  const shortcuts = [
    ["哈啦區", links.forum], ["熱門看板", links.ptt], ["新聞快訊", links.news], ["Threads", links.threads],
    ["PTT Baseball", "https://www.ptt.cc/bbs/Baseball/index.html"],
    ["PTT 4X", "https://www.ptt.cc/bbs/BaseballXXXX/index.html"],
    ...MailSource.newsLinks
  ];
  const views = [
    ["all", "inbox", "收件匣"], ["star", "star", "已加星號"],
    ["unread", "mail", "未讀郵件"], ["read", "open", "已讀郵件"]
  ];
  const read = id => !!flags.get(id)?.read;
  const starred = id => !!flags.get(id)?.star;
  const go = url => { location.href = url; };
  function setFlag(ids, attr, value) {
    const updates = {};
    for (const id of ids) {
      const state = { ...flags.get(id), [attr]: value, time: Date.now() };
      flags.set(id, state);
      updates["flag:" + id] = state;
    }
    chrome.storage.local.set(updates);
  }
  function prune() {
    if (flags.size <= 1000) return;
    const expired = [...flags].filter(([, f]) => !f.star)
      .sort((a, b) => a[1].time - b[1].time).slice(0, flags.size - 900);
    if (expired.length) chrome.storage.local.remove(expired.map(([id]) => "flag:" + id));
  }

  function finishLoading() {
    clearTimeout(bootTimer);
    document.documentElement?.removeAttribute("data-mailview-loading");
  }
  function coverLoading() {
    document.documentElement?.setAttribute("data-mailview-loading", "");
    clearTimeout(bootTimer);
    // A slow or unrecognised page must not get stuck behind the cover.
    bootTimer = setTimeout(() => {
      if (dialog && dialog.style.visibility === "hidden") {
        enabled = false;
        detach();
      } else finishLoading();
    }, 12000);
  }
  function attach() {
    if (host || !document.documentElement) return;
    host = el("div");
    host.id = "mailview-reader";
    host.style.cssText = "all:initial!important;display:block!important;position:fixed!important;inset:0!important;z-index:2147483647!important;background:white!important";
    shadow = host.attachShadow({mode:"open"});
    document.documentElement.append(host);
  }
  function detach() {
    finishLoading();
    titleWatch?.disconnect();
    changedIcon?.remove();
    if (dialog) {
      MailSource.renderMedia(list, true);
      dialog.close();
      document.title = originalTitle;
    }
    host?.remove();
    dialog = host = shadow = popup = undefined;
  }
  function applyTheme(value) {
    theme = value === "gmail" ? "gmail" : "outlook";
    if (!dialog) return;
    dialog.classList.toggle("outlook", theme === "outlook");
    head.querySelector(".logo").replaceChildren(logo(theme), el("span", "", themes[theme]));
    document.title = "收件匣 - " + themes[theme];
    changedIcon.href = "data:image/svg+xml," + encodeURIComponent(new XMLSerializer().serializeToString(logo(theme)));
  }
  function decorateTab() {
    originalTitle = document.title;
    const update = () => {
      const tabTitle = "收件匣 - " + themes[theme];
      if (document.title !== tabTitle) document.title = tabTitle;
      if ([...document.querySelectorAll('link[rel~="icon"]')].at(-1) !== changedIcon)
        document.head.append(changedIcon);
    };
    changedIcon = el("link");
    changedIcon.rel = "icon";
    applyTheme(theme);
    document.head.append(changedIcon);
    update();
    titleWatch = new MutationObserver(update);
    titleWatch.observe(document.head, {childList:true, subtree:true, characterData:true});
  }

  function dismiss() {
    popup?.remove();
    popup = popAnchor = undefined;
  }
  function menu(anchor, title, entries) {
    const same = anchor === popAnchor;
    dismiss();
    if (same) return;
    popAnchor = anchor;
    popup = el("section", "popup");
    popup.append(el("strong", "", title));
    for (const [label, action, checked] of entries) {
      if (!action) { popup.append(el("p", "", label)); continue; }
      const item = el("button", "", label);
      if (checked !== undefined) {
        item.setAttribute("role", "switch");
        item.setAttribute("aria-checked", String(checked));
        item.append(el("span", "switch"));
      }
      item.onclick = () => { dismiss(); action(); };
      popup.append(item);
    }
    dialog.append(popup);
    const box = anchor.getBoundingClientRect();
    popup.style.left = Math.max(8, Math.min(box.left, innerWidth - popup.offsetWidth - 12)) + "px";
    popup.style.top = Math.max(8, Math.min(box.bottom + 4, innerHeight - popup.offsetHeight - 8)) + "px";
  }
  function settings(e) {
    menu(e.currentTarget, "MailView 設定", [
      ["自動套用收件匣", () => { auto = !auto; chrome.storage.local.set({auto}); }, auto],
      ["隱藏圖片與影片", () => {
        applyMedia(!hideImages);
        chrome.storage.local.set({hideImages});
      }, hideImages],
      ["精簡間距", toggleCompact, compact],
      ["切換空白收件匣", toggleQuiet],
      ["回到原始網頁", toggle],
      ["僅變更顯示方式，網址和瀏覽紀錄仍會保留。"]
    ]);
    if (!popup) return;
    const choices = el("div", "themes");
    choices.setAttribute("role", "group");
    choices.setAttribute("aria-label", "收件匣風格");
    for (const [key, name] of Object.entries(themes)) {
      const option = button(null, name, () => {
        dismiss();
        applyTheme(key);
        chrome.storage.local.set({[themeKey]:key});
      }, "choice");
      option.setAttribute("aria-pressed", String(theme === key));
      option.append(logo(key), name);
      choices.append(option);
    }
    popup.querySelector("strong").after(choices);
    popup.style.top = Math.max(8, Math.min(e.currentTarget.getBoundingClientRect().bottom + 4,
      innerHeight - popup.offsetHeight - 8)) + "px";
  }
  function toggleCompact() {
    compact = !compact;
    chrome.storage.local.set({compact});
    dialog.classList.toggle("compact", compact);
  }
  // Keep the 1.2 preference key so an upgrade preserves the user's setting.
  function applyMedia(hide) {
    hideImages = hide;
    MailMedia.setOriginal(!enabled, hideImages);
    if (dialog && page.messages) MailSource.renderMedia(list, hideImages || quiet, toggle);
  }
  function help(e) {
    menu(e.currentTarget, "MailView 閱讀器", [
      ["這是本機閱讀版面，與 Microsoft、Google 無關。"],
      ["Alt + Shift + M　切換空白收件匣"],
      ["/　搜尋當頁文字"],
      ["Esc　關閉選單或清除搜尋"],
      ["星號和已讀狀態儲存在本機，篩選範圍是當頁。關閉「隱藏圖片與影片」可查看內文圖片和影片。按播放鍵才會播放。"],
      ["回到原始網頁", toggle]
    ]);
  }
  function quick(e) {
    menu(e.currentTarget, "快速前往", shortcuts.map(([name, url]) => [name, () => go(url)]));
  }
  function resetView(next = "all") {
    if (quiet) toggleQuiet();
    if (!page.rows) { back(); return; }
    mode = next;
    pinned = false;
    selected.clear();
    search.value = "";
    drawList();
    scroll.scrollTop = 0;
  }
  function back() {
    if (document.referrer && history.length > 1) {
      const ref = new URL(document.referrer);
      if (MailSource.publication && MailSource.newsLinks.some(([, url]) => url === ref.origin + "/") &&
          (ref.pathname === "/" || ref.pathname === "/news/index")) {
        history.back();
        return;
      }
      if (ref.origin === location.origin && ref.href !== location.href &&
          (ThreadsSource.active || /^\/bbs\/[^/]+\/(index\d*\.html|search)$/.test(ref.pathname) ||
           /^\/B\.php$|^\/$/.test(ref.pathname))) {
        history.back();
        return;
      }
    }
    go(page.parent);
  }
  function header() {
    head = el("header");
    const brand = el("div", "brand");
    const hamburger = button("menu", "主選單", () => dialog.classList.toggle("fold"));
    const home = button(null, "收件匣", () => resetView(), "logo");
    brand.append(button("apps", "快速前往", quick, "outlookOnly launcher"), hamburger, home);
    const field = el("div", "field");
    search = el("input");
    search.type = "search";
    search.placeholder = "搜尋郵件";
    search.setAttribute("aria-label", "搜尋當頁郵件");
    search.autocomplete = "off";
    const clear = button("close", "清除搜尋", () => { search.value = ""; filter(); search.focus(); });
    function filter() {
      clear.hidden = !search.value;
      if (page.rows) { selected.clear(); drawList(); }
      else filterMessages();
      scroll.scrollTop = 0;
    }
    clear.hidden = true;
    search.oninput = filter;
    field.append(button("search", "搜尋", () => search.focus()), search, clear,
      button("tune", "搜尋選項", e => menu(e.currentTarget, "搜尋當頁", page.rows ?
        views.map(([id, , label]) => [label, () => { mode = id; filter(); }, id === mode]) :
        [["輸入作者、內文或留言關鍵字，可篩選這一頁的郵件。"]])) );
    const right = el("div", "right");
    const user = button(null, "MailView 閱讀模式", help, "avatar");
    user.textContent = "M";
    right.append(button("help", "說明", help), button("settings", "設定", settings),
      button("apps", "快速前往", quick), user);
    head.append(brand, field, right);
  }
  function commandBar() {
    const bar = el("div", "outlookOnly ribbon");
    const command = (symbol, label, action, cls = "") => {
      const item = button(symbol, label, action, cls);
      item.append(el("span", "", label));
      return item;
    };
    const jump = command("mail", "快速前往", quick, "jump");
    jump.append(icon("down"));
    bar.append(button("menu", "主選單", () => dialog.classList.toggle("fold")),
      jump, command("refresh", "重新整理", () => location.reload()),
      command("density", "精簡間距", toggleCompact),
      command("hide", "空白收件匣", toggleQuiet));
    return bar;
  }
  function sidebar() {
    nav.replaceChildren();
    const compose = button("compose", "快速前往", quick, "composeBtn");
    compose.append(el("span", "", "快速前往"));
    nav.append(compose);
    nav.append(el("h2", "outlookOnly", "我的最愛"));
    for (const [id, symbol, label] of views) {
      if (!page.rows && id !== "all" && !quiet) continue;
      const b = button(symbol, label, () => resetView(id), "navitem" + (id === mode ? " current" : ""));
      b.append(el("span", "", label));
      if (page.rows && !quiet && id === "all") {
        const unread = page.rows.filter(row => !read(row.id)).length;
        if (unread) b.append(el("small", "", String(unread)));
      }
      nav.append(b);
    }
    if (quiet) return;
    nav.append(el("h2", "gmailOnly", "標籤"), el("h2", "outlookOnly", "資料夾"));
    shortcuts.forEach(([label, url], i) => {
      const a = link(url, "navitem label l" + (i % 4));
      a.title = label;
      if (MailSource.publication && label === MailSource.publication[0]) a.setAttribute("aria-current", "location");
      a.append(icon("tag"), icon("folder"), el("span", "", ["專案討論", "群組郵件", "最新快訊", "社群動態"][i] || label));
      nav.append(a);
    });
  }
  function pager(count) {
    const end = el("div", "pager");
    end.append(el("span", "", count ? "1–" + count + " 封，共 " + count + " 封" : "0 封"),
      button("left", "上一頁", page.prev && (() => go(page.prev))),
      button("right", "下一頁", page.next && (() => go(page.next))));
    return end;
  }
  function starButton(id) {
    const active = starred(id);
    const star = button("star", active ? "移除星號" : "加上星號", () => {
      setFlag([id], "star", !active);
      if (page.rows) drawList();
      else star.replaceWith(starButton(id));
    }, "round flag" + (active ? " on" : ""));
    star.setAttribute("aria-pressed", String(active));
    return star;
  }
  function checkbox(label, checked, action) {
    const box = el("input");
    box.type = "checkbox";
    box.checked = checked;
    box.setAttribute("aria-label", label);
    box.onchange = () => action(box.checked);
    return box;
  }
  function rowLink(row, rows) {
    const a = link(row.url, "item");
    a.title = row.title;
    a.addEventListener("click", event => {
      setFlag([row.id], "read", true);
      if (theme !== "outlook" || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey ||
          new URL(row.url).origin !== location.origin) return;
      chrome.runtime.sendMessage({type:"outlook-list", id:row.id, rows}).catch(() => {});
    });
    const subject = el("div", "subject");
    if (row.pinned) subject.append(el("span", "badge", "置頂"));
    subject.append(el("span", "title", row.title));
    if (row.info) subject.append(el("span", "snippet", " – " + row.info));
    const name = row.author || "未知";
    const initials = el("span", "outlookOnly initials", [...(name.replace(/^@/, "") || name)][0].toUpperCase());
    initials.setAttribute("aria-hidden", "true");
    initials.classList.add("tone" + (initials.textContent.codePointAt(0) % 5));
    a.append(initials, el("span", "author", name), subject, el("time", "", row.date));
    return a;
  }
  async function showNearby() {
    if (page.rows) return;
    const target = nearby;
    if (!nearbyRows) {
      nearbyRows = await chrome.runtime.sendMessage({type:"outlook-article", id:page.id}).catch(() => null);
    }
    if (!nearbyRows?.length || !target.isConnected) return;
    target.append(el("h2", "", "收件匣"));
    for (const row of nearbyRows) {
      const a = rowLink(row, nearbyRows);
      if (row.id === page.id) a.setAttribute("aria-current", "page");
      if (read(row.id)) a.classList.add("read");
      target.append(a);
    }
    target.querySelector("[aria-current]")?.scrollIntoView({block:"nearest"});
  }
  function drawCategories() {
    panel.querySelector(".newsTabs")?.remove();
    if (!page.categories?.length) return;
    const tabs = el("div", "tabs newsTabs");
    tabs.setAttribute("role", "navigation");
    tabs.setAttribute("aria-label", "Google 新聞分類");
    for (const {label, url, active} of page.categories) {
      const a = link(url, active ? "active" : "");
      const symbol = {"/home":"inbox", "/foryou":"star", "/my/library":"folder"}[new URL(url).pathname];
      if (symbol) a.append(icon(symbol));
      a.append(label);
      if (active) a.setAttribute("aria-current", "page");
      tabs.append(a);
    }
    tools.after(tabs);
    requestAnimationFrame(() => tabs.querySelector(".active")?.scrollIntoView({block:"nearest", inline:"nearest"}));
  }
  function drawList() {
    if (quiet) return;
    sidebar();
    const query = search.value.trim().toLowerCase();
    const rows = page.rows.filter(r => (!pinned || r.pinned) &&
      (mode === "all" || (mode === "star" ? starred(r.id) : read(r.id) === (mode === "read"))) &&
      [r.title, r.author, r.info, r.date].join(" ").toLowerCase().includes(query));
    const ids = rows.map(row => row.id);
    const active = ids.filter(id => selected.has(id));
    const check = checkbox("全選", !!ids.length && active.length === ids.length, value => {
      for (const id of ids) value ? selected.add(id) : selected.delete(id);
      drawList();
    });
    check.indeterminate = !!active.length && active.length < ids.length;
    const bulk = (attr, value) => {
      setFlag(active.length ? active : ids, attr, value);
      selected.clear();
      drawList();
    };
    const options = [
      ["標示為已讀", () => bulk("read", true)], ["標示為未讀", () => bulk("read", false)],
      ["加上星號", () => bulk("star", true)], ["移除星號", () => bulk("star", false)],
      ["回到原始網頁", toggle]
    ];
    tools.replaceChildren(check, button("refresh", "重新整理", () => location.reload()));
    if (active.length) tools.append(button("open", "標示為已讀", options[0][1]),
      button("mail", "標示為未讀", options[1][1]));
    tools.append(button("more", "更多", e => menu(e.currentTarget,
      active.length ? "已選取 " + active.length + " 封" : "目前清單的所有郵件", options)), pager(rows.length));
    const fragment = document.createDocumentFragment();
    fragment.append(el("h2", "outlookOnly folderTitle", views.find(([id]) => id === mode)[2]));
    if (page.rows.some(r => r.pinned)) {
      const tabs = el("div", "tabs");
      for (const [id, symbol, label] of [[false, "inbox", "主要"], [true, "pin", "置頂公告"]]) {
        const tab = button(symbol, label, () => { pinned = id; selected.clear(); drawList(); },
          pinned === id ? "active" : "");
        tab.append(label);
        tabs.append(tab);
      }
      fragment.append(tabs);
    }
    for (const row of rows) {
      const line = el("div", "row" + (read(row.id) ? " read" : "") + (selected.has(row.id) ? " selected" : ""));
      const box = checkbox("選取 " + row.title, selected.has(row.id), value => {
        value ? selected.add(row.id) : selected.delete(row.id);
        drawList();
      });
      line.append(box, starButton(row.id), rowLink(row, rows));
      fragment.append(line);
    }
    if (!rows.length) fragment.append(el("p", "empty", "沒有符合條件的郵件。"));
    list.replaceChildren(fragment);
    if (ThreadsSource.active) moreThreads();
  }
  function moreThreads() {
    const more = button(null, "載入更多", () => {
      more.disabled = true;
      more.textContent = "載入中…";
      ThreadsSource.loadMore();
      setTimeout(() => {
        more.disabled = false;
        more.textContent = "未載入新內容，按此重試";
      }, 3500);
    }, "loadMore");
    more.textContent = "載入更多";
    list.append(more);
  }
  function filterMessages() {
    const query = search.value.trim().toLowerCase();
    let count = 0;
    for (const message of list.querySelectorAll(".message")) {
      message.hidden = !message.textContent.toLowerCase().includes(query);
      if (!message.hidden) count++;
      if (query && !message.hidden) {
        message.open = true;
        const replies = message.querySelector(".replies");
        if (replies) replies.open = true;
      }
    }
    list.querySelector(".empty").hidden = !!count;
  }
  function messageCard(m, i) {
    const card = el("details", "message");
    card.open = !collapsed;
    if (m.id) card.id = m.id;
    const summary = el("summary");
    const name = m.author || "未知";
    const avatar = el("span", "avatar", [...(name.replace(/^@/, "") || name)][0].toUpperCase());
    avatar.style.backgroundColor = ["#00796b","#5c6bc0","#8d6e63","#7e57c2","#3367a6"][i % 5];
    const by = el("div", "by");
    by.append(el("strong", "", name), el("small", "", "寄給我" + (m.floor ? " · " + m.floor : "")));
    summary.append(avatar, by, el("time", "", m.date), icon("down"));
    const body = el("article", m.plain ? "plain" : "");
    if (m.parts) {
      for (const part of m.parts) {
        if (body.childNodes.length) body.append("\n");
        MailSource.copy(part, body);
      }
      for (const media of m.media) MailSource.mediaSlot(media, body);
    } else MailSource.copy(m.body, body);
    if (m.plain) {
      if (body.firstChild?.nodeType === 3) body.firstChild.data = body.firstChild.data.trimStart();
      if (body.lastChild?.nodeType === 3) body.lastChild.data = body.lastChild.data.trimEnd();
    }
    if (!body.textContent.trim()) body.append(el("span", "noText",
      body.querySelector(".imageSlot,.videoSlot") ? "圖片或影片已隱藏，可從齒輪設定開啟。" : "這封郵件沒有可顯示的文字。"));
    card.append(summary, body);
    const replies = m.replies?.filter(r => r.body);
    if (replies?.length) {
      const group = el("details", "replies");
      group.open = true;
      group.append(el("summary", "", replies.length + " 則回覆"));
      for (const reply of replies) {
        const row = el("div", "reply");
        const content = el("div");
        MailSource.copy(reply.body, content);
        row.append(el("strong", "", [reply.tag, reply.author].filter(Boolean).join(" ")),
          content, el("time", "", reply.date));
        group.append(row);
      }
      card.append(group);
    }
    return card;
  }
  async function forwardArticle(event) {
    const control = event.currentTarget;
    const url = MailSource.publication ? MailSource.shareUrl() : page.url;
    dismiss();
    control.disabled = true;
    try {
      await navigator.clipboard.writeText(url);
      if (!control.isConnected || quiet) return;
      dialog.querySelector(".shareNotice")?.remove();
      const notice = el("div", "shareNotice");
      notice.setAttribute("role", "status");
      dialog.append(notice);
      notice.textContent = url === page.url ? "已複製原文網址" : "已複製 Yahoo 短連結";
      setTimeout(() => notice.remove(), 2200);
    } catch {
      if (!control.isConnected || quiet) return;
      menu(control, "無法自動複製，請手動複製連結", []);
      const field = el("input", "shareUrl");
      field.readOnly = true;
      field.value = url;
      field.setAttribute("aria-label", "文章連結");
      popup.append(field);
      field.focus();
      field.select();
    } finally {
      control.disabled = false;
    }
  }
  function drawThread() {
    sidebar();
    const expand = button("expand", "展開或收合全部", () => {
      collapsed = !collapsed;
      for (const card of list.querySelectorAll(".message")) card.open = !collapsed;
    });
    tools.replaceChildren(button("back", "返回收件匣", back), starButton(page.id), expand,
      button("more", "更多", e => menu(e.currentTarget, "郵件選項", [
        ["標示為未讀並返回", () => { setFlag([page.id], "read", false); back(); }],
        ["回到原始網頁", toggle]
      ])), pager(page.messages.length));
    const forward = button("forward", "轉寄（複製文章連結）", forwardArticle, "forward");
    forward.append("轉寄");
    expand.after(forward);
    const title = el("h1", "", page.title);
    title.append(el("span", "badge", "收件匣"));
    list.replaceChildren(title, ...page.messages.map(messageCard), el("p", "empty", "沒有符合條件的郵件。"));
    filterMessages();
    applyMedia(hideImages);
    if (ThreadsSource.active) moreThreads();
  }
  function toggleQuiet() {
    if (!dialog) return;
    dismiss();
    quiet = !quiet;
    dialog.classList.toggle("quiet", quiet);
    applyMedia(hideImages);
    search.disabled = quiet;
    if (quiet) {
      search.dataset.query = search.value;
      search.value = "";
      search.blur();
    } else {
      search.value = search.dataset.query || "";
    }
    sidebar();
  }
  function toggle() {
    enabled = !enabled;
    quiet = false;
    if (!enabled) {
      detach();
      MailMedia.setOriginal(true, hideImages);
    }
    else {
      MailMedia.setOriginal(false, hideImages);
      mode = "all";
      pinned = collapsed = false;
      selected.clear();
      page = undefined;
      start();
    }
  }
  function mount() {
    coverLoading();
    attach();
    const sheet = el("link");
    sheet.rel = "stylesheet";
    sheet.href = chrome.runtime.getURL("mail.css");
    sheet.onerror = () => { enabled = false; detach(); };
    dialog = el("dialog", compact ? "compact" : "");
    dialog.style.visibility = "hidden";
    sheet.onload = () => {
      if (!dialog || !sheet.isConnected) return;
      dialog.style.removeProperty("visibility");
      finishLoading();
      dialog.focus({preventScroll:true});
      if (location.hash) {
        const id = location.hash.replace(/^#(?:post_)?/, "post_");
        shadow.getElementById(id)?.scrollIntoView();
      }
    };
    shadow.append(sheet);
    dialog.setAttribute("aria-label", "MailView");
    dialog.oncancel = e => { e.preventDefault(); dismiss(); };
    dialog.addEventListener("pointerdown", e => {
      if (!popup?.contains(e.target) && !popAnchor?.contains(e.target)) dismiss();
    });
    dialog.addEventListener("keydown", e => {
      e.stopPropagation();
      if (e.key === "Escape") dismiss();
      if (!quiet && e.key === "/" && e.target !== search && !e.altKey && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        search.focus();
      }
    });
    dialog.addEventListener("toggle", e => {
      if (e.target.matches("details:not([open])")) MailSource.pauseMedia(e.target);
    }, true);
    header();
    nav = el("nav");
    panel = el("main");
    tools = el("div", "tools");
    scroll = el("div", "scroll");
    list = el("div");
    scroll.append(list);
    panel.append(tools, scroll);
    drawCategories();
    const blank = el("main", "blank");
    const bar = el("div", "tools");
    bar.append(checkbox("全選", false, () => {}), button("refresh", "重新整理", null), button("more", "更多", null));
    blank.append(bar, el("p", "empty", "收件匣中沒有郵件。"));
    nearby = el("aside", "nearby");
    nearby.setAttribute("aria-label", "同頁郵件");
    dialog.append(head, commandBar(), nav, nearby, panel, blank);
    shadow.append(dialog);
    if (page.rows) drawList();
    else { setFlag([page.id], "read", true); drawThread(); }
    decorateTab();
    dialog.showModal();
    for (const video of document.querySelectorAll("video")) video.pause();
    showNearby();
  }

  function start() {
    if (!ready || !enabled || dialog) return;
    page = MailSource.read();
    if (!page) {
      if (!ThreadsSource.active || !ThreadsSource.supported() ||
          document.querySelector('input[type=password],form[action*="/login"]')) finishLoading();
      return;
    }
    try { mount(); }
    catch (err) { detach(); console.warn("MailView", err); }
  }
  function observe() {
    const observer = new MutationObserver(changes => {
      if (!enabled || quiet) return;
      if (dialog && !ThreadsSource.active && !MailSource.googleNews && !changes.some(change =>
        change.target.closest?.(".c-post, #main-content, .b-list, .r-list-container") ||
        [...change.addedNodes].some(n => n.matches?.(".c-section,.c-post,.push,.c-reply__item")))) return;
      if (!ThreadsSource.active && !dialog && Date.now() > retry) return;
      if (refreshTimer) return;
      refreshTimer = setTimeout(() => {
        refreshTimer = null;
        if (!enabled || quiet) return;
        if (!dialog) return start();
        const next = MailSource.read();
        if (ThreadsSource.active && next && next.url !== page.url) {
          detach();
          selected.clear();
          mode = "all";
          nearbyRows = undefined;
          start();
          return;
        }
        if (!next || !!next.rows !== !!page.rows) return;
        if (MailSource.googleNews) {
          if (JSON.stringify(next.categories) !== JSON.stringify(page.categories)) {
            page.categories = next.categories;
            drawCategories();
          }
          if (JSON.stringify(next.rows) === JSON.stringify(page.rows)) return;
        }
        if (ThreadsSource.active) {
          // Keep earlier items when Threads removes off-screen cards from its virtual list.
          const key = next.rows ? "rows" : "messages";
          const items = new Map(page[key].map(item => [item.id, item]));
          for (const item of next[key]) items.set(item.id, item);
          next[key] = [...items.values()];
          if (next.rows && JSON.stringify(next.rows) === JSON.stringify(page.rows)) return;
          if (next.messages && next.messages.length === page.messages.length &&
              next.messages.every((m,i) => m.text === page.messages[i].text &&
                m.mediaKey === page.messages[i].mediaKey && m.parts.length === page.messages[i].parts.length)) return;
        }
        const top = scroll.scrollTop;
        page = next;
        if (page.rows) drawList();
        else {
          const open = [...list.querySelectorAll("details")].map(node => node.open);
          drawThread();
          list.querySelectorAll("details").forEach((node, i) => { if (i < open.length) node.open = open[i]; });
        }
        scroll.scrollTop = top;
      }, 350);
    });
    observer.observe(document.body, {childList:true, subtree:true, attributes:true,
      attributeFilter:["src","data-src","data-original","srcset","poster"]});
  }
  // Stop players in the covered page, leaving the reader's own controls alone.
  document.addEventListener("play", e => {
    if (dialog && e.target instanceof HTMLVideoElement) e.target.pause();
  }, true);
  chrome.runtime.onMessage.addListener(({action}, sender, respond) => {
    if (action === "status") respond({theme, open: !!dialog, quiet});
    if (action === "toggle") toggle();
    if (action === "quiet") toggleQuiet();
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if (changes[themeKey]) {
      dismiss();
      applyTheme(changes[themeKey].newValue ?? (MailSource.publication ? "gmail" : "outlook"));
    }
    if (changes.compact) {
      compact = !!changes.compact.newValue;
      dialog?.classList.toggle("compact", compact);
    }
    if (changes.auto) {
      auto = changes.auto.newValue !== false;
      if (auto !== enabled) toggle();
    }
    if (changes.hideImages && (changes.hideImages.newValue !== false) !== hideImages) {
      dismiss();
      applyMedia(changes.hideImages.newValue !== false);
    }
    let dirty = false;
    for (const [key, change] of Object.entries(changes)) {
      if (!key.startsWith("flag:")) continue;
      const id = key.slice(5);
      if (flags.get(id)?.time === change.newValue?.time) continue;
      if (change.newValue) flags.set(id, change.newValue);
      else flags.delete(id);
      dirty = true;
    }
    if (dirty && dialog && page.rows) drawList();
  });
  addEventListener("pageshow", e => { if (e.persisted && dialog && page.rows) drawList(); });
  // This runs at document_start, before the asynchronous preference lookup.
  coverLoading();
  const loaded = new Promise(resolve => {
    if (document.readyState !== "loading") resolve();
    else document.addEventListener("DOMContentLoaded", resolve, {once:true});
  });
  const settingsReady = chrome.storage.local.get(null).then(data => {
    auto = enabled = data.auto !== false;
    compact = !!data.compact;
    hideImages = data.hideImages !== false;
    MailMedia.setOriginal(!enabled, hideImages);
    applyTheme(data[themeKey] ?? (MailSource.publication ? "gmail" : "outlook"));
    for (const key in data) if (key.startsWith("flag:")) flags.set(key.slice(5), data[key]);
    prune();
    if (!enabled) finishLoading();
  });
  Promise.all([loaded, settingsReady]).then(() => {
    ready = true;
    retry = Date.now() + 12000;
    start();
    observe();
  }).catch(err => { detach(); console.warn("MailView", err); });
})();
