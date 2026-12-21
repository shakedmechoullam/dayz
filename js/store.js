/* Dayz — local persistence.
   Small data lives in localStorage; photos and voice recordings live in IndexedDB.
   Everything goes through this file so it can later be swapped for a real backend
   (see the Supabase schema in the handover spec, section 7). */
(function () {
  'use strict';
  const D = window.Dayz;

  const KEYS = {
    profile: 'dayz_profile_v2',
    tasks: 'dayz_tasks_v2',
    events: 'dayz_events_v2',
    journal: 'dayz_journal_v2',
    moodLog: 'dayz_moodlog_v2',
    notif: 'dayz_notif_v2',
    chat: 'dayz_chat_v2',
    notified: 'dayz_notified_v2',
    focus: 'dayz_focus_v2',
  };
  const LEGACY = ['dayz_gemini_key_v1', 'dayz_profile_v1', 'dayz_tasks_v1', 'dayz_events_v1', 'dayz_mood_v1', 'dayz_journal_v1'];

  const DEFAULT_PROFILE = { fullName: '', school: '', gradeClass: '', gender: 'f' };
  const DEFAULT_NOTIF = { exams: true, homework: true, dailyMood: false };

  function read(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw == null ? fallback : JSON.parse(raw);
    } catch (e) { return fallback; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch (e) { console.warn("Dayz: could not save", key, e); window.dispatchEvent(new Event("dayz:savefail")); return false; }
  }

  function loadAll() {
    LEGACY.forEach((k) => { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } });
    const firstRun = localStorage.getItem(KEYS.tasks) == null;
    const seed = D.buildSeed();
    const state = {
      profile: Object.assign({}, DEFAULT_PROFILE, read(KEYS.profile, {})),
      tasks: read(KEYS.tasks, seed.tasks),
      events: read(KEYS.events, seed.events),
      journal: read(KEYS.journal, seed.journal),
      moodLog: read(KEYS.moodLog, seed.moodLog),
      notif: Object.assign({}, DEFAULT_NOTIF, read(KEYS.notif, {})),
      chat: read(KEYS.chat, null),
      notified: read(KEYS.notified, {}),
      focus: read(KEYS.focus, { sessions: {} }),
    };
    if (firstRun) saveAll(state);
    return state;
  }

  function saveAll(s) {
    write(KEYS.profile, s.profile);
    write(KEYS.tasks, s.tasks);
    write(KEYS.events, s.events);
    write(KEYS.journal, s.journal);
    write(KEYS.moodLog, s.moodLog);
    write(KEYS.notif, s.notif);
    write(KEYS.chat, (s.chat || []).slice(-80));
    write(KEYS.notified, s.notified);
    write(KEYS.focus, s.focus);
    if (D.Cloud) D.Cloud.onSave(s);
  }

  // ---------- IndexedDB media store (photos, voice clips) ----------
  let dbPromise = null;
  function db() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) { reject(new Error('no indexedDB')); return; }
      const req = indexedDB.open('dayz_media', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('media');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }
  async function putMedia(id, blob) {
    const d = await db();
    return new Promise((res, rej) => {
      const tx = d.transaction('media', 'readwrite');
      tx.objectStore('media').put(blob, id);
      tx.oncomplete = () => res(id);
      tx.onerror = () => rej(tx.error);
    });
  }
  async function getMedia(id) {
    if (!id) return null;
    const d = await db();
    return new Promise((res, rej) => {
      const req = d.transaction('media').objectStore('media').get(id);
      req.onsuccess = () => res(req.result || null);
      req.onerror = () => rej(req.error);
    });
  }
  async function deleteMedia(id) {
    if (!id) return;
    if (D.Cloud && D.Cloud.user) D.Cloud.removeMedia(id);
    try {
      const d = await db();
      d.transaction('media', 'readwrite').objectStore('media').delete(id);
    } catch (e) { /* ignore */ }
  }
  async function clearMedia() {
    try {
      const d = await db();
      d.transaction('media', 'readwrite').objectStore('media').clear();
    } catch (e) { /* ignore */ }
  }

  // Object URLs are cached so re-renders don't leak memory.
  const urlCache = new Map();
  async function mediaUrl(id) {
    if (!id) return null;
    if (urlCache.has(id)) return urlCache.get(id);
    let blob = await getMedia(id).catch(() => null);
    if (!blob && D.Cloud && D.Cloud.user) blob = await D.Cloud.downloadMedia(id).catch(() => null);
    if (!blob) return null;
    const url = URL.createObjectURL(blob);
    urlCache.set(id, url);
    return url;
  }
  function forgetUrl(id) {
    if (urlCache.has(id)) { URL.revokeObjectURL(urlCache.get(id)); urlCache.delete(id); }
  }

  // Shrink a photo before saving it (phones take 4000px+ photos).
  function compressImage(file, maxSide = 1400, quality = 0.82) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const src = URL.createObjectURL(file);
      img.onload = () => {
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * scale);
        c.height = Math.round(img.height * scale);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(src);
        c.toBlob((b) => (b ? resolve(b) : reject(new Error('compress failed'))), 'image/jpeg', quality);
      };
      img.onerror = () => { URL.revokeObjectURL(src); reject(new Error('bad image')); };
      img.src = src;
    });
  }

  // ---------- Backup (export / import) ----------
  const blobToDataUrl = (blob) => new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(blob); });
  async function dataUrlToBlob(url) { return (await fetch(url)).blob(); }

  async function exportBackup(s) {
    const ids = [];
    s.tasks.forEach((t) => t.photoId && ids.push(t.photoId));
    s.journal.forEach((j) => j.audioId && ids.push(j.audioId));
    const media = {};
    for (const id of ids) {
      const b = await getMedia(id).catch(() => null);
      if (b) media[id] = await blobToDataUrl(b);
    }
    return {
      app: 'dayz', version: 2, exportedAt: new Date().toISOString(),
      profile: s.profile, tasks: s.tasks, events: s.events, journal: s.journal,
      moodLog: s.moodLog, notif: s.notif, focus: s.focus, media,
    };
  }
  async function importBackup(obj) {
    if (!obj || obj.app !== 'dayz') throw new Error('not a Dayz backup');
    for (const [id, url] of Object.entries(obj.media || {})) {
      await putMedia(id, await dataUrlToBlob(url));
    }
    return {
      profile: Object.assign({}, DEFAULT_PROFILE, obj.profile || {}),
      tasks: obj.tasks || [], events: obj.events || [], journal: obj.journal || [],
      moodLog: obj.moodLog || {}, notif: Object.assign({}, DEFAULT_NOTIF, obj.notif || {}),
      focus: obj.focus || { sessions: {} },
    };
  }

  Object.assign(D, {
    Store: { loadAll, saveAll, putMedia, getMedia, deleteMedia, clearMedia, mediaUrl, forgetUrl, compressImage, exportBackup, importBackup, DEFAULT_PROFILE },
  });
})();
