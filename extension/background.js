'use strict';
// FreeDM sniffer — comprehensive resource detection (HTTP files, HLS, DASH, media)
const FREEDM_ENDPOINT = 'http://127.0.0.1:37651/capture';

// Video platforms handled by yt-dlp on the desktop side. When the user is on
// one of these pages, we offer to download the video via the page URL.
const VIDEO_PLATFORMS = /^(?;.*)?(?:youtube\.com|youtu\.be|twitter\.com|x\.com|reddit\.com|redd\.it|tiktok\.com|vimeo\.com|bilibili\.com)/i;

function isBlacklisted(url, settings) {
  const list = (settings && settings.blacklist) || [];
  if (!list.length) return false;
  let host = '';
  try { host = new URL(url).hostname.toLowerCase(); } catch (e) { return false; }
  if (!host) return false;
  for (let d of list) {
    d = String(d).trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/^\*\./, '').replace(/^\./, '');
    if (!d) continue;
    if (host === d || host.endsWith('.' + d)) return true;
  }
  return false;
}

const FREEDE_ENDPOINT = 'http://127.0.0.1:37651/capture';
const tabResources = new Map();
const tabInfo = new Map();
let extSettings = { takeover: true, blacklist: [] };

function keyFor(url) { return (url || '').split('#')[0]; }
function pageKey(url) { try { const u = new URL(url); return u.origin + u.pathname + u.search; } catch (e) { return url || ''; } }

function updateBadge(tabId) {
  const n = (tabResources.get(tabId) || new Map()).size;
  try { const p = chrome.action.setBadgeText({ tabId, text: n ? String(Math.min(n, 99)) : '' }); if (p && p.catch) p.catch(() => {}); } catch (e) {}
}

function addResource(tabId, res) {
  if (tabId < 0) return;
  if (!tabResources.has(tabId)) tabResources.set(tabId, new Map());
  const map = tabResources.get(tabId);
  const k = keyFor(res.url);
  if (map.has(k)) { const prev = map.get(k); if (res.size && !prev.size) prev.size = res.size; return; }
  map.set(k, res);
  updateBadge(tabId);
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  const tabId = sender.tab ? sender.tab.id : (msg.tabId ?? -1);
  if (msg.type === 'getResources') {
    const map = tabResources.get(msg.tabId);
    reply({ resources: map ? [...map.values()] : [] });
    return true;
  }
  if (msg.type === 'send') { sendToFreeDM(payloadFrom(msg.items)); reply({ ok: true }); return true; }
  if (msg.type === 'clear') { tabResources.delete(msg.tabId); updateBadge(msg.tabId); reply({ ok: true }); return true; }
});

function payloadFrom(items) { return (items || []).map((it) => ({ url: it.url, filename: it.filename, kind: it.kind, mime: it.mime, size: it.size })); }

async function sendToFreeDM(items) {
  try {
    const res = await fetch(FREEDE_ENDPOINT, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(items.length === 1 ? items[0] : { items }),
    });
    if (!res.ok) throw new Error('bad status');
  } catch (e) { /* TODO: notify */ }
}
