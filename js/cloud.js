/* Dayz — cloud: Google login and sync through Supabase.
   Offline first: the app always works on local data; this file mirrors changes
   to the `items` table (one row per task / event / journal entry / mood / setting)
   and photos + voice clips to the private `media` storage bucket. */
(function () {
  'use strict';
  const D = window.Dayz;
  const cfg = window.DAYZ_CONFIG || {};
  const META_KEY = 'dayz_sync_v1';
  const PAGE = 1000;

  const enabled = !!(cfg.supabaseUrl && cfg.supabaseAnonKey && window.supabase && window.supabase.createClient);
  let client = null;
  let user = null;
  let pushTimer = null;
  let busy = false;
  let listeners = [];
  const status = { state: 'idle', lastSync: null, error: null }; // idle | syncing | ok | offline | error

  const readMeta = () => { try { return JSON.parse(localStorage.getItem(META_KEY)) || null; } catch (e) { return null; } };
  const writeMeta = (m) => { try { localStorage.setItem(META_KEY, JSON.stringify(m)); } catch (e) { /* ignore */ } };
  const freshMeta = (uid) => ({ userId: uid, hashes: {}, pending: {}, lastPull: null, uploaded: {}, initialized: false });
  let meta = readMeta();

  const emit = () => listeners.forEach((fn) => { try { fn(status); } catch (e) { /* ignore */ } });
  const setStatus = (s, error) => { status.state = s; status.error = error || null; if (s === 'ok') status.lastSync = Date.now(); emit(); };

  // ---------- flatten app state into rows ----------
  function index(s) {
    const out = {};
    const put = (kind, id, data) => { out[kind + ':' + id] = { kind, id: String(id), data }; };
    (s.tasks || []).forEach((t) => put('task', t.id, t));
    (s.events || []).forEach((e) => put('event', e.id, e));
    (s.journal || []).forEach((j) => put('journal', j.id, j));
    Object.entries(s.moodLog || {}).forEach(([date, moodId]) => put('mood', date, { moodId }));
    put('profile', 'me', s.profile);
    put('settings', 'notif', s.notif);
    put('settings', 'focus', s.focus);
    return out;
  }
  const mediaIdsOf = (data) => [data && data.photoId, data && data.audioId].filter(Boolean);

  function applyRow(s, row) {
    const { kind, id, data, deleted } = row;
    const upsertIn = (list) => {
      const i = list.findIndex((x) => String(x.id) === id);
      if (deleted) { if (i >= 0) list.splice(i, 1); return; }
      if (i >= 0) list[i] = data; else list.push(data);
    };
    if (kind === 'task') upsertIn(s.tasks);
    else if (kind === 'event') upsertIn(s.events);
    else if (kind === 'journal') { upsertIn(s.journal); s.journal.sort((a, b) => b.createdAt - a.createdAt); }
    else if (kind === 'mood') { if (deleted) delete s.moodLog[id]; else s.moodLog[id] = data.moodId; }
    else if (kind === 'profile' && !deleted) s.profile = Object.assign({}, s.profile, data);
    else if (kind === 'settings' && !deleted) { if (id === 'notif') s.notif = Object.assign({}, s.notif, data); if (id === 'focus') s.focus = data; }
  }

  // ---------- called by the store after every local save ----------
  function onSave(s) {
    if (!user || !meta || !meta.initialized) return;
    const idx = index(s);
    const now = Date.now();
    let changed = false;
    Object.entries(idx).forEach(([key, row]) => {
      const json = JSON.stringify(row.data);
      if (meta.hashes[key] !== json) {
        meta.hashes[key] = json;
        meta.pending[key] = { kind: row.kind, id: row.id, data: row.data, deleted: false, at: now };
        changed = true;
      }
    });
    Object.keys(meta.hashes).forEach((key) => {
      if (!idx[key]) {
        const [kind, ...rest] = key.split(':');
        meta.pending[key] = { kind, id: rest.join(':'), data: null, deleted: true, at: now };
        delete meta.hashes[key];
        changed = true;
      }
    });
    if (changed) { writeMeta(meta); schedulePush(); }
  }

  function schedulePush(delay = 1200) {
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => push().catch(() => {}), delay);
  }

  // ---------- media ----------
  const mediaPath = (id) => `${user.id}/${id}`;
  async function uploadMediaFor(rows) {
    for (const row of rows) {
      for (const mid of mediaIdsOf(row.data)) {
        if (meta.uploaded[mid]) continue;
        const blob = await D.Store.getMedia(mid).catch(() => null);
        if (!blob) continue;
        const { error } = await client.storage.from('media').upload(mediaPath(mid), blob, { upsert: true, contentType: blob.type || undefined });
        if (error) throw error;
        meta.uploaded[mid] = 1;
      }
    }
  }
  async function downloadMedia(id) {
    if (!user || !id) return null;
    const { data, error } = await client.storage.from('media').download(mediaPath(id));
    if (error || !data) return null;
    await D.Store.putMedia(id, data);
    if (meta) { meta.uploaded[id] = 1; writeMeta(meta); }
    return data;
  }
  async function removeMedia(id) {
    if (!user || !id) return;
    try { await client.storage.from('media').remove([mediaPath(id)]); } catch (e) { /* best effort */ }
    if (meta) { delete meta.uploaded[id]; writeMeta(meta); }
  }

  // ---------- push / pull ----------
  async function push() {
    if (!user || !meta || busy) return;
    const keys = Object.keys(meta.pending);
    if (!keys.length) return;
    if (!navigator.onLine) { setStatus('offline'); return; }
    busy = true; setStatus('syncing');
    try {
      const batch = keys.map((k) => meta.pending[k]);
      await uploadMediaFor(batch.filter((r) => !r.deleted));
      for (let i = 0; i < batch.length; i += 500) {
        const rows = batch.slice(i, i + 500).map((r) => ({ user_id: user.id, kind: r.kind, id: r.id, data: r.data, deleted: r.deleted }));
        const { error } = await client.from('items').upsert(rows, { onConflict: 'user_id,kind,id' });
        if (error) throw error;
      }
      // only clear what we sent (anything changed meanwhile stays pending)
      keys.forEach((k, i) => { if (meta.pending[k] && meta.pending[k].at === batch[i].at) delete meta.pending[k]; });
      writeMeta(meta);
      setStatus('ok');
    } catch (e) {
      console.warn('Dayz sync push failed', e);
      setStatus(navigator.onLine ? 'error' : 'offline', e.message);
    } finally { busy = false; }
  }

  async function fetchRows(since) {
    const rows = [];
    for (let from = 0; ; from += PAGE) {
      let q = client.from('items').select('kind,id,data,deleted,updated_at').order('updated_at', { ascending: true }).range(from, from + PAGE - 1);
      // overlap a few seconds so rows committed out of order are not missed (re-applying is harmless)
      if (since) q = q.gt('updated_at', new Date(new Date(since).getTime() - 5000).toISOString());
      const { data, error } = await q;
      if (error) throw error;
      rows.push(...data);
      if (data.length < PAGE) break;
    }
    return rows;
  }

  async function pull(state) {
    const rows = await fetchRows(meta.lastPull);
    let changed = false;
    rows.forEach((row) => {
      const key = row.kind + ':' + row.id;
      if (meta.pending[key]) return; // local change not sent yet: local wins, it will be pushed
      const json = row.deleted ? undefined : JSON.stringify(row.data);
      if (row.deleted) { if (key in meta.hashes) { applyRow(state, row); delete meta.hashes[key]; changed = true; } }
      else if (meta.hashes[key] !== json) { applyRow(state, row); meta.hashes[key] = json; changed = true; }
      if (!meta.lastPull || row.updated_at > meta.lastPull) meta.lastPull = row.updated_at;
    });
    writeMeta(meta);
    return changed;
  }

  // First sync on this device for this account.
  async function initialSync(state, { localWasUsed }) {
    const remote = await fetchRows(null);
    const live = remote.filter((r) => !r.deleted);
    if (live.length) {
      // the account already has data → it replaces what is on this device
      state.tasks = []; state.events = []; state.journal = []; state.moodLog = {};
      live.forEach((r) => applyRow(state, r));
      meta.hashes = {};
      Object.entries(index(state)).forEach(([k, r]) => { meta.hashes[k] = JSON.stringify(r.data); });
      remote.forEach((r) => { if (!meta.lastPull || r.updated_at > meta.lastPull) meta.lastPull = r.updated_at; });
      // settings rows that never existed remotely get pushed
      Object.entries(index(state)).forEach(([k, r]) => { if (!live.some((x) => x.kind + ':' + x.id === k)) meta.pending[k] = { ...r, deleted: false, at: Date.now() }; });
    } else {
      // brand-new account → upload this device's data (or start clean if it was only the demo)
      if (!localWasUsed) {
        state.tasks = []; state.events = []; state.journal = []; state.moodLog = {};
        state.chat = null;
        const name = user.user_metadata && (user.user_metadata.full_name || user.user_metadata.name);
        state.profile = Object.assign({}, D.Store.DEFAULT_PROFILE, { fullName: name || '', school: '', gradeClass: '' });
      }
      meta.hashes = {};
      Object.entries(index(state)).forEach(([k, r]) => { meta.hashes[k] = JSON.stringify(r.data); meta.pending[k] = { ...r, deleted: false, at: Date.now() }; });
    }
    meta.initialized = true;
    writeMeta(meta);
  }

  // ---------- public ----------
  async function init() {
    if (!enabled) return null;
    client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
    });
    const { data } = await client.auth.getSession();
    user = data.session ? data.session.user : null;
    // remove ?code=... from the address bar after the Google redirect
    if (location.search.includes('code=') || location.hash.includes('access_token')) {
      history.replaceState(null, '', location.pathname);
    }
    client.auth.onAuthStateChange((_event, session) => { user = session ? session.user : null; emit(); });
    window.addEventListener('online', () => { if (user) sync().catch(() => {}); });
    return user;
  }

  let appState = null;
  let onRemoteChange = () => {};
  async function start(state, opts) {
    appState = state;
    onRemoteChange = opts.onRemoteChange || onRemoteChange;
    meta = readMeta();
    if (!user) return;
    if (!meta || meta.userId !== user.id) meta = freshMeta(user.id);
    if (!meta.initialized) {
      setStatus('syncing');
      try {
        await initialSync(state, { localWasUsed: opts.localWasUsed });
        D.Store.saveAll(state);
        onRemoteChange();
        await push();
        setStatus('ok');
      } catch (e) {
        console.warn('Dayz first sync failed', e);
        setStatus(navigator.onLine ? 'error' : 'offline', e.message);
        meta.initialized = false;
        return;
      }
    } else {
      await sync().catch(() => {});
    }
    // keep devices in step while the app is open
    setInterval(() => { if (!document.hidden) sync().catch(() => {}); }, 60000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) sync().catch(() => {}); });
  }

  async function sync() {
    if (!user || !meta || !meta.initialized || !appState) return;
    if (!navigator.onLine) { setStatus('offline'); return; }
    if (busy) return;
    busy = true; setStatus('syncing');
    try {
      const changed = await pull(appState);
      if (changed) { D.Store.saveAll(appState); onRemoteChange(); }
      busy = false;
      await push();
      setStatus('ok');
    } catch (e) {
      busy = false;
      console.warn('Dayz sync failed', e);
      setStatus(navigator.onLine ? 'error' : 'offline', e.message);
    }
  }

  async function signInWithGoogle() {
    if (!client) throw new Error('cloud not configured');
    const redirectTo = location.origin + location.pathname;
    const { error } = await client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo, queryParams: { prompt: 'select_account' } } });
    if (error) throw error;
  }

  async function signOut() {
    if (meta && Object.keys(meta.pending).length && navigator.onLine) await push().catch(() => {});
    if (client) await client.auth.signOut().catch(() => {});
    user = null; meta = null;
    localStorage.removeItem(META_KEY);
  }

  const pendingCount = () => (meta ? Object.keys(meta.pending).length : 0);

  D.Cloud = {
    enabled, init, start, sync, onSave, signInWithGoogle, signOut, downloadMedia, removeMedia,
    get user() { return user; }, status, pendingCount,
    onStatus: (fn) => listeners.push(fn),
  };
})();
