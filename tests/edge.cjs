const {chromium} = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const ext = path.resolve(__dirname, "../extension");
const cache = path.resolve(__dirname, "../.local");
const pages = {
  ptt:"https://www.ptt.cc/bbs/Tech_Job/index.html",
  post:"https://www.ptt.cc/bbs/Tech_Job/M.1796438367.A.034.html",
  board:"https://forum.gamer.com.tw/B.php?bsn=60030",
  thread:"https://forum.gamer.com.tw/C.php?bsn=60030&snA=518915",
  hot:"https://www.ptt.cc/bbs/hotboards.html",
  forum:"https://forum.gamer.com.tw/",
  gamer:"https://www.gamer.com.tw/",
  gnn:"https://gnn.gamer.com.tw/",
  news:"https://gnn.gamer.com.tw/detail.php?sn=316806",
  ptthome:"https://www.ptt.cc/",
  threads:"https://www.threads.com/",
  profile:"https://www.threads.com/@threads",
  discussion:"https://www.threads.com/@threads/post/DEMO1",
  titled:new URL("https://www.threads.com/@threads/post/DEMO1/接續上一集這次來聊聊/?hl=zh-tw").href,
  titledLink:"https://www.threads.com/@threads/post/DEMO1/hello-world",
  viewer:"https://www.threads.com/@threads/post/DEMO1/media/",
  delayed:"https://www.threads.com/@threads/post/WAIT1",
  login:"https://www.threads.com/@logincheck",
  empty:"https://www.threads.com/@empty",
  clip:"https://www.threads.com/@nba/post/Dg_g6Z4EXIr",
  legacy:"https://www.threads.net/@threads",
  baha:"https://forum.gamer.com.tw/B.php?bsn=60076"
};
async function run() {
  fs.mkdirSync(cache,{recursive:true});
  const chrome = process.argv.includes("--chrome");
  const ctx = await chromium.launchPersistentContext("",{
    headless:true, channel:chrome ? "chrome" : "msedge", viewport:{width:1366,height:810},
    ignoreDefaultArgs:["--disable-extensions"],
    args:chrome ? ["--enable-unsafe-extension-debugging", "--no-first-run"]
      : ["--disable-extensions-except="+ext, "--load-extension="+ext,"--no-first-run"]
  });
  try {
    if (chrome) {
      // Chrome uses the local Playwright pipe to load the extension into this temporary profile.
      const session = await ctx.browser().newBrowserCDPSession();
      const {id} = await session.send("Extensions.loadUnpacked",{path:ext});
      console.log("Loaded",id,ctx.browser().version());
    }
    const p = ctx.pages()[0] || await ctx.newPage();
    p.setDefaultTimeout(4500);
    const log = [];
    const root = p.locator("#mailview-reader");
    const q = selector => root.locator(selector);
    const shot = name => p.screenshot({path:path.join(cache,name+".png")});
    const style = async name => {
      await q("button[title=設定]").click();
      assert.equal(await q(".popup").evaluate(el=>el.scrollWidth>el.clientWidth),false,"both themes must fit");
      assert.equal(await q(".choice[aria-pressed=true]").count(),1);
      await q('.themes .choice[title="'+name+'"]').click();
      await p.waitForFunction(name => document.title === "收件匣 - "+name, name);
      assert.equal(await q(".logo span").textContent(),name);
      assert.equal(await q("dialog").evaluate(d=>d.scrollWidth>d.clientWidth),false);
    };
    p.on("pageerror",error => log.push(error.message));
    p.on("console",m=>{if (m.text().includes("MailView")) console.log(m.text())});
    const images = async hide => {
      await q("button[title=設定]").click();
      const control = q('.popup [role=switch]').filter({hasText:"隱藏圖片"});
      assert.equal(await control.getAttribute("aria-checked"),String(!hide));
      await control.click();
    };
    if (process.argv.includes("--post-url")) {
      const url = new URL(process.argv[process.argv.indexOf("--post-url")+1]);
      const code = url.pathname.split("/")[3];
      const reply = await p.goto(url.href,{waitUntil:"domcontentloaded",timeout:25000});
      console.log("HTTP",reply.status(),"retained URL",p.url()===url.href);
      try {
        await q(".message").first().waitFor({timeout:15000});
        const first = q(".message").first();
        assert.equal(await first.getAttribute("id"),"thread-"+code);
        assert.equal(await p.title(),"收件匣 - Outlook");
        console.log("First post", (await first.locator("article").innerText()).slice(0,40),
          "message count",await q(".message").count());
        await style("Gmail");
        assert.equal(await first.getAttribute("id"),"thread-"+code);
        console.log("PASS");
      } catch (error) {
        console.log("Page",await p.title(), "post links", await p.locator('a[href*="/post/"] time').count());
        throw error;
      }
      return;
    }
    if (process.argv.includes("--video")) {
      await p.goto(pages.clip,{waitUntil:"domcontentloaded",timeout:25000});
      await q(".message .videoSlot").first().waitFor({state:"attached",timeout:12000});
      assert.equal(await q("video").count(),0);
      await images(false);
      const player=q(".message").first().locator("video").first();
      await player.waitFor({timeout:10000});
      await p.waitForFunction(()=>document.querySelector("#mailview-reader").shadowRoot
        .querySelector(".message video")?.videoWidth>0,null,{timeout:12000});
      const state=await player.evaluate(v=>[v.paused,v.controls,v.muted,v.videoWidth,v.videoHeight,v.duration]);
      console.log("Before playback (paused, controls, muted, dimensions, duration):",state);
      assert.deepEqual(state.slice(0,3),[true,true,true]);
      await player.evaluate(v=>v.play());
      await p.waitForTimeout(1400);
      const elapsed=await player.evaluate(v=>v.currentTime);
      console.log("Played seconds:",elapsed);
      assert.ok(elapsed>0);
      await shot("video-outlook");
      await style("Gmail");
      await player.evaluate(v=>v.pause());
      await shot("video-gmail");
      await images(true);
      assert.equal(await q("video").count(),0);
      await p.reload({waitUntil:"domcontentloaded"});
      await q(".message .videoSlot").first().waitFor({state:"attached",timeout:12000});
      assert.equal(await q("video").count(),0);
      console.log("PASS");
      return;
    }
    if (process.argv.includes("--social")) {
      for (const name of ["threads","profile"]) {
        await p.goto(pages[name],{waitUntil:"domcontentloaded",timeout:25000});
        await q(".row").first().waitFor({timeout:12000});
        await p.waitForTimeout(1800);
        const n = await q(".row").count();
        console.log("Feed",name,n,await q(".row .title").first().textContent());
        console.log("Rendered cards", await p.evaluate(() => {
          const cards = [...document.querySelectorAll('[data-pressable-container=true]')];
          const first=cards.find(c=>c.querySelector("time"));
          return [cards.length,first?.querySelector("[lang]")?.innerText.slice(0,24),!!first?.closest("[aria-hidden=true]"),
            first?.querySelector("[lang]")?.closest("[role=button]")?.localName,first?.querySelectorAll('span[dir=auto]').length];
        }));
        assert.equal(await p.title(),"收件匣 - Outlook");
        assert.ok(n>0);
        if (name==="threads") {
          await q(".loadMore").click();
          await p.waitForTimeout(2600);
          console.log("After scroll",await q(".row").count());
        }
      }
      await shot("profile");
      await q(".row a.item").first().click();
      await q(".message").first().waitFor({timeout:14000});
      await p.waitForTimeout(2000);
      console.log("Article",await q(".message").count(),await q("article").first().innerText(),
        "slots",await q(".imageSlot").count(), "nearby", await q(".nearby .item").count());
      assert.equal(await q("img").count(),0);
      assert.ok(await q(".message").count()>0);
      assert.ok(!/沒有可顯示的文字/.test(await q("article").first().innerText()));
      await q("button[title=設定]").click();
      await shot("image-settings");
      await q(".choice[title=Gmail]").click();
      await images(false);
      console.log("With images",await q("img").count());
      await images(true);
      await style("Outlook");
      await p.goto(pages.thread,{waitUntil:"domcontentloaded"});
      await q(".message").first().waitFor({timeout:10000});
      await p.waitForTimeout(1000);
      console.log("Baha",await q(".imageSlot").count());
      await images(false);
      console.log("Baha with images",await q("img").count());
      assert.ok(await q("img").count()>0);
      await images(true);
      assert.equal(await q("img").count(),0);
      return;
    }
    if (process.argv.includes("--live")) {
      for (const name of ["ptt","board","thread","post"]) {
        try {
          await p.goto(pages[name],{waitUntil:"domcontentloaded",timeout:18000});
          await q("dialog[open]").waitFor();
          await p.waitForTimeout(1250);
          assert.equal(await q("dialog").evaluate(d=>getComputedStyle(d).display),"grid");
          assert.equal(await p.title(),"收件匣 - Outlook");
          console.log("Online", name, await p.title(), await root.locator(".row,.message").count());
          await p.screenshot({path:path.join(cache,"live-"+name+".png")});
          if (name === "ptt") {
            await q("button[title=設定]").click();
            await shot("live-settings");
            await q(".choice[title=Gmail]").click();
            await shot("live-gmail");
            await style("Outlook");
            await q(".row a.item").first().click();
            await q(".nearby a[aria-current]").waitFor();
            await shot("live-reading");
          }
        } catch(error) {
          console.log("FAIL",name,await p.title(),error.message);
          process.exitCode=1;
        }
      }
      return;
    }
    await ctx.route("**/*",async route=>{
      const req=route.request();
      if(req.url().startsWith("chrome-extension:")) return route.continue();
      if(req.resourceType()==="image" && req.url().endsWith("/sample.png")) return route.fulfill({
        contentType:"image/png",body:Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=","base64")
      });
      if(req.resourceType() !== "document") return route.abort();
      const name = Object.keys(pages).find(k=>pages[k] === req.url().split("&tnum=")[0]);
      if(!name) return route.abort();
      const file = path.join(cache,name+".html");
      const input = fs.existsSync(file) && !process.argv.includes("--fixtures")
        ? fs.readFileSync(file,"utf8") : require("./fixtures.cjs")[name];
      const html = input.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,"");
      await route.fulfill({contentType:"text/html; charset=utf-8",body:html});
    });
    async function check(name,theme="Outlook") {
      await q("dialog[open]").waitFor();
      await p.waitForFunction(()=>getComputedStyle(document.querySelector("#mailview-reader").shadowRoot.querySelector("dialog")).display === "grid");
      assert.equal(await p.title(),"收件匣 - "+theme);
      const counts = [await q(".row").count(),await q(".message").count(),await q(".reply").count()];
      console.log(name,counts);
      assert.ok(counts[0]+counts[1]>0);
      assert.equal(await q("img,iframe,script,video").count(),0);
      assert.equal(await q("dialog").evaluate(d=>d.scrollWidth>d.clientWidth),false);
      if (["ptt","board","thread","post","forum"].includes(name)) await shot(name);
    }
    if (process.argv.includes("--fixtures")) {
      const fallback = await ctx.newPage();
      await fallback.goto(pages.empty);
      assert.equal(await fallback.locator("body").evaluate(b=>getComputedStyle(b).opacity),"0");
      await p.bringToFront();
      await p.goto(pages.delayed);
      const checkWhite = async () => assert.deepEqual(await p.evaluate(()=>[
        getComputedStyle(document.body).opacity,
        getComputedStyle(document.documentElement,"::after").backgroundColor
      ]),["0","rgb(255, 255, 255)"]);
      await checkWhite();
      await p.waitForTimeout(3700);
      await checkWhite();
      await shot("loading");
      await p.evaluate(()=>document.body.append(document.querySelector("template").content.cloneNode(true)));
      await q("article").first().waitFor();
      assert.equal(await q("article").first().innerText(),"稍後出現的貼文");
      assert.equal(await p.locator("html[data-mailview-loading]").count(),0);
      await q("button[title=設定]").click();
      await q(".popup button").filter({hasText:"回到原始網頁"}).click();
      assert.equal(await p.locator("body").evaluate(b=>getComputedStyle(b).opacity),"1");
      await p.goto(pages.login);
      await p.locator("html[data-mailview-loading]").waitFor({state:"detached"});
      assert.equal(await p.locator("body").evaluate(b=>getComputedStyle(b).opacity),"1");
      await fallback.locator("html[data-mailview-loading]").waitFor({state:"detached",timeout:15000});
      assert.equal(await fallback.locator("body").evaluate(b=>getComputedStyle(b).opacity),"1");
      await fallback.close();
      console.log("White cover, delayed posts, login and fallback passed");
    }
    await p.goto(pages.ptt);
    console.log("Workers",ctx.serviceWorkers().map(w=>w.url()));
    await check("ptt");
    const worker = ctx.serviceWorkers()[0];
    const commands = await worker.evaluate(()=>chrome.commands.getAll());
    assert.ok(commands.some(c=>c.name==="quiet" && c.shortcut.includes("M")));
    const send = action => worker.evaluate(async action=>{
      const [tab]=await chrome.tabs.query({active:true,lastFocusedWindow:true});
      await chrome.tabs.sendMessage(tab.id,{action});
    },action);
    await q(".row .flag").first().click();
    await q(".navitem").nth(1).click();
    assert.equal(await q(".row").count(),1);
    await q(".navitem").first().click();
    await q("input[type=search]").fill("不存在的過濾詞9876");
    assert.equal(await q(".row").count(),0);
    const favicon = () => p.locator('link[rel=icon]').last().getAttribute('href');
    const outlookIcon = await favicon();
    const second = await ctx.newPage();
    await second.goto(pages.board);
    await second.locator("#mailview-reader dialog.outlook[open]").waitFor();
    await p.bringToFront();
    await style("Gmail");
    await second.waitForFunction(()=>document.title==="收件匣 - Gmail");
    await second.close();
    assert.notEqual(await favicon(),outlookIcon);
    assert.equal(await q(".row").count(),0);
    assert.equal(await q(".ribbon").isVisible(),false);
    await p.reload();
    await check("gmail","Gmail");
    assert.equal(await q(".row .flag.on").count(),1);
    await q("input[type=search]").fill("");
    await send("quiet");
    assert.equal(await q(".blank").isVisible(),true);
    await style("Outlook");
    assert.equal(await favicon(),outlookIcon);
    assert.equal(await q(".blank").isVisible(),true);
    assert.equal(await q(".row").first().isVisible(),false);
    await shot("quiet");
    await send("quiet");
    await q("a.item").first().click();
    await check("post");
    if (process.argv.includes("--fixtures")) {
      await images(false);
      assert.equal(await q("img").count(),2);
      assert.equal(await q(".reply img").count(),1);
      await images(true);
      assert.equal(await q("img").count(),0);
    }
    await q(".nearby a[aria-current]").waitFor();
    await shot("reading");
    await q(".message summary").first().click();
    await style("Gmail");
    assert.equal(await q(".nearby").isVisible(),false);
    assert.equal(await q(".message").first().evaluate(el=>el.open),false);
    await style("Outlook");
    assert.equal(await q(".nearby").isVisible(),true);
    await send("quiet");
    assert.equal(await q(".nearby").isVisible(),false);
    await send("quiet");
    await q(".message summary").first().click();
    assert.ok(await q(".reply").count()>0);
    await q("button[title=返回收件匣]").click();
    await q(".row.read .flag.on").first().waitFor();
    await send("toggle");
    await root.waitFor({state:"detached"});
    assert.match(await p.title(),/Tech_Job/);
    await send("toggle");
    await check("ptt");
    for(const name of ["board","thread","hot","forum","gamer","gnn","news","ptthome"]) {
      await p.goto(pages[name]);
      await check(name);
      assert.equal(await q("a[href^='javascript:']").count(),0);
      if(name === "board"){
        assert.equal(await q("button[title=下一頁]").isEnabled(),true);
        assert.equal(await q(".glyph-right").evaluate(svg=>getComputedStyle(svg).paddingLeft),"0px");
        await q(".tabs button").last().click();
        assert.equal(await q(".row").count(),await q(".row .badge").count());
      }
      if(name === "thread"){
        assert.ok(await q(".message").count()>1 && await q(".reply").count()>0);
        await p.setViewportSize({width:390,height:800});
        await style("Gmail");
        await style("Outlook");
        await shot("narrow");
        await p.setViewportSize({width:1366,height:810});
      }
    }
    await p.goto(pages.baha);
    await root.waitFor({state:"detached"});
    assert.match(await p.title(),/警示/);
    await p.goto(pages.viewer);
    assert.equal(await p.locator("html[data-mailview-loading],#mailview-reader").count(),0);
    for (const name of ["titled","titledLink"]) {
      await p.goto(pages[name]);
      await check(name);
      assert.equal(await q(".message").first().getAttribute("id"),"thread-DEMO1");
      assert.equal(await q(".message").first().locator(".imageSlot").count(),1);
      assert.equal(await q("article").first().innerText(),"今天的更新");
    }
    for (const name of ["legacy","profile","threads"]) {
      await p.goto(pages[name]);
      await check(name);
      assert.equal(await q(".title").first().textContent(),"今天的更新");
    }
    await p.evaluate(() => {
      const card = document.querySelector("[data-pressable-container]").cloneNode(true);
      card.querySelector("time").parentElement.href = "/@test/post/dynamic";
      document.body.append(card);
    });
    await q(".row").nth(2).waitFor();
    await q(".row .item").first().click();
    await check("discussion");
    await q(".nearby .item").first().waitFor();
    assert.equal(await q("article").count(),2);
    assert.equal(await q("article").last().innerText(),"一則回覆");
    await style("Gmail");
    await images(false);
    assert.equal(await q("img").count(),2);
    await p.waitForFunction(()=>document.querySelector("#mailview-reader").shadowRoot.querySelector("article img").naturalWidth>0);
    assert.equal(await q('img[src*="avatar"]').count(),0);
    await p.reload();
    await q("article img").first().waitFor({state:"attached"});
    await style("Outlook");
    await send("quiet");
    assert.equal(await q("img").count(),0);
    await send("quiet");
    assert.equal(await q("img").count(),2);
    const other = await ctx.newPage();
    await other.goto(pages.thread);
    await other.locator("#mailview-reader article img").first().waitFor({state:"attached"});
    await p.bringToFront();
    await images(true);
    await other.locator("#mailview-reader article img").first().waitFor({state:"detached"});
    await other.close();
    assert.equal(await q("img").count(),0);
    assert.deepEqual(log,[]);
    console.log("PASS");
  } finally { await ctx.close(); }
}
run().catch(e=>{console.error(e);process.exitCode=1});
