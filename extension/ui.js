"use strict";
const MailUI = (() => {
  const paths = {
    menu: "M3 6h18M3 12h18M3 18h18",
    search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6",
    tune: "M3 6h10m4 0h4M3 12h4m4 0h10M3 18h12m4 0h2M13 4v4h4V4ZM7 10v4h4v-4ZM15 16v4h4v-4Z",
    help: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9a3 3 0 1 1 5 2.2c-1.6 1.1-2 1.5-2 3M12 17v.2",
    settings: "M9 5 10 2h4l1 3 2 .9 3-.5 2 3.5-2.3 2.1v2L22 15l-2 3.6-3-.5-2 .9-1 3h-4l-1-3-2-.9-3 .5-2-3.5L4.3 13v-2L2 9l2-3.6 3 .5ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0Z",
    apps: "M5 5h.01M12 5h.01M19 5h.01M5 12h.01M12 12h.01M19 12h.01M5 19h.01M12 19h.01M19 19h.01",
    compose: "m4 16 12-12 4 4L8 20l-5 1ZM14 6l4 4",
    inbox: "M3 4h18v16H3ZM3 13h5l1.5 3h5l1.5-3h5",
    star: "m12 2 3.1 6.5 7 .9-5.2 5 .99 7L12 18l-6 3.4 1-7-5-5 7-1Z",
    mail: "M3 5h18v14H3ZM3 6l9 7 9-7",
    open: "M3 9 12 3l9 6v12H3ZM3 9l9 6 9-6",
    tag: "M3 5h12l6 7-6 7H3Z",
    forward: "M14 5l7 7-7 7v-4c-5 0-8 1-11 5 0-7 4-11 11-11Z",
    back: "M20 12H4m7-7-7 7 7 7",
    left: "m15 6-6 6 6 6", right: "m9 6 6 6-6 6",
    refresh: "M20 11a8 8 0 1 0-2 6M20 5v6h-6",
    more: "M12 5h.01M12 12h.01M12 19h.01",
    close: "m6 6 12 12M6 18 18 6",
    pin: "M7 3h10m-9 0v7l-3 4v1h14v-1l-3-4V3m-4 12v7",
    hide: "M3 3l18 18M9 5.5C15 4 19 7 22 12l-3 4M6 7c-2 2-3 4-4 5 4 7 10 8 15 5M9 9a4 4 0 0 0 6 6",
    expand: "m6 9 6-5 6 5M6 15l6 5 6-5",
    down: "m6 9 6 6 6-6",
    folder: "M3 6a1 1 0 0 1 1-1h6l2 2h8a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1ZM3 10h18",
    density: "M3 5h18M3 10h18M3 15h18M3 20h18"
  };
  const ns = "http://www.w3.org/2000/svg";
  function icon(name) {
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("class", "icon glyph-" + name);
    svg.setAttribute("aria-hidden", "true");
    const p = document.createElementNS(ns, "path");
    p.setAttribute("d", paths[name]);
    svg.append(p);
    return svg;
  }
  function logo(theme = "gmail") {
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 36 28");
    svg.setAttribute("aria-hidden", "true");
    const layers = theme === "outlook" ? [
      ["#0756a4","M10 2Q10 0 12 0H30Q32 0 32 2V24H10Z"],
      ["#28a8ea","M11 5H22V16H11Z"],
      ["#50d9ff","M22 5H32V16H22Z"],
      ["#0a4d90","M8 11L22 19L36 11V26H8Z"],
      ["#1490df","M8 26L36 11V26Q36 28 34 28H10Z"],
      ["#28a8ea","M8 11L35 27Q35 28 33 28H10Q8 28 8 26Z"],
      ["#0364b8","M2 5H17Q19 5 19 7V22Q19 24 17 24H2Q0 24 0 22V7Q0 5 2 5Z"],
      ["white","M9.5 8.5a5.4 6 0 1 1 0 12a5.4 6 0 1 1 0-12M9.5 10.6a3 3.9 0 1 0 0 7.8a3 3.9 0 1 0 0-7.8"]
    ] : [
      ["#4285f4","M0 7v18q0 3 3 3h5V12Z"], ["#34a853","M36 7v18q0 3-3 3h-5V12Z"],
      ["#ea4335","M8 3l10 7.5L28 3v10L18 20.5 8 13Z"],
      ["#c5221f","M0 7V5Q0-2 6 1.5L8 3v10Z"], ["#fbbc04","M36 7V5Q36-2 30 1.5L28 3v10Z"]
    ];
    for (const [color, path] of layers) {
      const p = document.createElementNS(ns, "path");
      p.setAttribute("d", path);
      p.setAttribute("fill", color);
      svg.append(p);
    }
    return svg;
  }
  function el(tag, cls = "", label = "") {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (label) node.textContent = label;
    return node;
  }
  function button(symbol, label, action, cls = "round") {
    const b = el("button", cls);
    b.type = "button";
    b.title = label;
    b.setAttribute("aria-label", label);
    if (symbol) b.append(icon(symbol));
    if (action) b.onclick = action;
    else b.disabled = true;
    return b;
  }
  function link(url, cls, label) {
    const a = el("a", cls, label);
    a.href = url;
    return a;
  }
  return { el, button, icon, link, logo };
})();
