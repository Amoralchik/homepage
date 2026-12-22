'use strict';

/* 1. Ranks sites by how much they're used, so the new tab's "Most used" strip
   can list them. A site gains weight each time its tab is activated or
   finishes loading a page. Counts live in chrome.storage.local.
   2. Shows a notification when a pomodoro session ends. */

const KEY = 'home:tabCounts';
const MAX_ENTRIES = 60;

function originOf(url) {
  try {
    const u = new URL(url);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.origin + '/' : null;
  } catch (e) { return null; }
}

// serialize read-modify-write cycles so rapid tab switches can't race
let queue = Promise.resolve();

function bump(tabId) {
  queue = queue.then(() => bumpNow(tabId)).catch(() => { });
}

async function bumpNow(tabId) {
  let tab;
  try { tab = await chrome.tabs.get(tabId); } catch (e) { return; }
  const origin = originOf(tab.url);
  if (!origin) return;

  const got = await chrome.storage.local.get(KEY);
  const data = got[KEY] || {};
  const e = data[origin] || { count: 0, url: origin, title: '', fav: '', last: 0 };
  e.count += 1;
  e.last = Date.now();
  if (tab.title) e.title = tab.title;
  if (tab.favIconUrl) e.fav = tab.favIconUrl;
  data[origin] = e;

  const keys = Object.keys(data);
  if (keys.length > MAX_ENTRIES) {
    keys.sort((a, b) => data[b].count - data[a].count);
    for (const k of keys.slice(MAX_ENTRIES)) delete data[k];
  }
  await chrome.storage.local.set({ [KEY]: data });
}

chrome.tabs.onActivated.addListener(({ tabId }) => bump(tabId));
chrome.tabs.onUpdated.addListener((tabId, info) => {
  if (info.status === 'complete') bump(tabId);
});

/* ---------- pomodoro notifications ----------
   The page sets an alarm named "home:pomo:<mode>" while a session runs. If a
   Home tab is open it sends a message instead and cancels the alarm. Both use
   the same notification id, so there is never more than one. */

const POMO_ID = 'home:pomo';
const POMO_TEXT = {
  work: ['Focus session done', 'Time for a break.'],
  short: ['Break is over', 'Back to focus.'],
  long: ['Long break is over', 'Back to focus.'],
};

function notifyPomo(mode) {
  const text = POMO_TEXT[mode];
  if (!text) return;
  chrome.notifications.create(POMO_ID, {
    type: 'basic', iconUrl: chrome.runtime.getURL('icons/128.png'), title: text[0], message: text[1],
  });
}

chrome.alarms.onAlarm.addListener(a => {
  if (a.name.startsWith('home:pomo:')) notifyPomo(a.name.slice('home:pomo:'.length));
});
chrome.runtime.onMessage.addListener(msg => {
  if (msg && msg.type === 'home:pomo-ended') notifyPomo(msg.mode);
});

// a click brings up a Home tab, which starts the next session
chrome.notifications.onClicked.addListener(async id => {
  if (id !== POMO_ID) return;
  chrome.notifications.clear(id);
  const [tab] = await chrome.tabs.query({ url: 'chrome://newtab/' });
  if (!tab) { chrome.tabs.create({}); return; }
  chrome.tabs.update(tab.id, { active: true });
  chrome.windows.update(tab.windowId, { focused: true });
});
