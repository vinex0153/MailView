// Small, self-contained test pages for the offline Edge test.
const news = '<a href="https://gnn.gamer.com.tw/detail.php?sn=316806">範例新聞</a>';
const floor = '<section class="c-post"><div class="username">讀者</div><div class="c-post__body"><article class="c-article__content">內容<img src="/image"><a href="javascript:void(0)">文字</a></article></div><div class="c-reply__item"><span class="reply-content__article">回覆</span></div></section>';
const card = (author, id, body) => `<div data-pressable-container="true">
  <a href="/@${author}"><img src="/avatar.png"><span dir="auto">${author}</span></a>
  <a href="/@${author}/post/${id}"><time datetime="2026-12-16">今天</time></a>
  <div lang="zh-TW"><span dir="auto">${body}<div role="button">翻譯</div></span></div>
  <a href="/@${author}/post/${id}/media"><img src="/sample.png" alt="附圖"></a>
  <div role="button"><span dir="auto">999</span></div></div>`;
const sample = card("threads","DEMO1","今天的更新");
module.exports = {
  delayed: '<!doctype html><html style="background:red"><body style="background:magenta"><h1>載入原頁中</h1><template>' + card("threads","WAIT1","稍後出現的貼文") + '</template></body></html>',
  login: '<form action="/login"><input type="password"></form>',
  empty: '<!doctype html><p>原頁內容</p>',
  threads: sample + card("other","DEMO2","另一篇貼文"),
  profile: sample, legacy: sample,
  discussion: sample + card("reply","R1","一則回覆"),
  titled: sample + card("reply","R1","一則回覆"),
  titledLink: sample.replace('DEMO1"><time','DEMO1/hello-world"><time'),
  viewer: sample,
  ptt: '<title>看板 Tech_Job</title><div class="r-ent"><div class="title"><a href="/bbs/Tech_Job/M.1796438367.A.034.html">公告</a></div><div class="author">Ada</div></div><div class="r-ent"><div class="title"><a href="/bbs/Tech_Job/M.2.html">問答</a></div></div>',
  post: '<div id="main-content"><div class="article-metaline"><span class="article-meta-tag">標題</span><span class="article-meta-value">公告</span></div>主文<div class="richcontent"><img src="/sample.png"><iframe></iframe></div><div class="push"><span class="push-userid">Pat</span><span class="push-content">推文<img data-src="/sample.png"></span></div></div>',
  board: '<div id="BH-pagebtn"><a class="next" href="?page=2&bsn=60030">下一頁</a></div><div class="b-list__row b-list__row--sticky"><a class="b-list__main__title" href="C.php?bsn=60030&snA=518915">置頂文章</a></div>',
  thread: '<h1 class="c-post__header__title">討論</h1>' + floor + floor,
  hot: '<div class="b-ent"><a class="board" href="/bbs/Tech_Job/index.html"><span class="board-name">Tech_Job</span></a></div>',
  forum: '<a href="B.php?bsn=60030">討論區</a>',
  gamer: news, gnn: news, news: '<div class="gnn-detail-cont"><h1>範例新聞</h1><div class="GN-lbox3B">內文</div></div>',
  ptthome: '<a href="/bbs/index.html" id="link-web">網頁版</a>',
  baha: '<title>年齡警示</title><p>請先驗證</p>'
};
