'use strict';
// Detects media the network sniffer can't see: <video>/<audio> with direct
// src, <source> children, and MSE/blob streams. Reports to the background worker.
(function () {
  const seen = new Set();

  function report(items) {
    if (!items.length) return;
    try { chrome.runtime.sendMessage({ type: 'domMedia', items, tabId: null }); } catch (e) {}
  }

  // Inject the page-context hook (fetch/XHR/MSE manifest discovery)
  try {
    const s = document.createElement('script');
    s.src = chrome.runtime.getURL('inject.js');
    s.onload = () => s.remove();
    (document.head || document.documentElement).appendChild(s);
  } catch (e) {}

  // Receive manifest URLs discovered by the page hook
  window.addEventListener('message', (ev) => {
    if (ev.source !== window || !ev.data || !ev.data.__freedm) return;
    const u = ev.data.url;
    if (!u || seen.has(u)) return;
    seen.add(u);
    report([{ url: u, mime: ev.data.mime || '', title: document.title, pageUrl: location.href }]);
  });

  function scan() {
    const items = [];
    const pageUrl = location.href;
    const title = document.title;
    document.querySelectorAll('video, audio').forEach((el) => {
      const urls = [];
      if (el.src) urls.push(el.src);
      el.querySelectorAll('source').forEach((s) => { if (s.src) urls.push(s.src); });
      if (el.currentSrc) urls.push(el.currentSrc);
      for (const u of urls) {
        if (!u || seen.has(u)) continue;
        seen.add(u);
        items.push({ url: u, mime: el.getAttribute('type') || '', title, pageUrl, isBlob: u.startsWith('blob:') });
      }
    });
    report(items);
  }

  let lastHref = location.href;
  function notifyUrlChange() {
    if (location.href === lastHref) return;
    lastHref = location.href;
    seen.clear();
    try {
      chrome.runtime.sendMessage({ type: 'spaNavigate', url: location.href, title: document.title });
    } catch (e) {}
    setTimeout(scan, 800);
  }

  for (const fn of ['pushState', 'replaceState']) {
    const orig = history[fn];
    if (typeof orig === 'function') {
      history[fn] = function () {
        const r = orig.apply(this, arguments);
        setTimeout(notifyUrlChange, 0);
        return r;
      };
    }
  }
  window.addEventListener('popstate', () => setTimeout(notifyUrlChange, 0));
  window.addEventListener('hashchange', () => setTimeout(notifyUrlChange, 0));
  setInterval(notifyUrlChange, 700);

  let lastTitle = document.title;
  const titleEl = document.querySelector('title');
  if (titleEl) {
    new MutationObserver(() => {
      if (document.title === lastTitle) return;
      lastTitle = document.title;
      try { chrome.runtime.sendMessage({ type: 'titleUpdate', url: location.href, title: document.title }); } catch (e) {}
    }).observe(titleEl, { childList: true });
  }

  // DOM y��例的侧边下载按钮（简化版）：仅在顶部框挂一个固定按钮
  if (window.top === window.self) {
    // 不勒意定制 IDM 测试，此处只负责发赴消息
  }
})();
