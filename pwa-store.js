/**
 * Datahub PWA Local Snapshot Store (IndexedDB + localStorage Fallback)
 * Enables < 100ms Instant Boot (Stale-While-Revalidate) & Offline Browsing
 */
(function () {
  'use strict';

  const DB_NAME = 'DatahubPWACacheDB';
  const DB_VERSION = 1;
  const STORE_NAME = 'api_snapshots';
  const LS_PREFIX = 'datahub_pwa_snap_';

  let dbPromise = null;

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) {
        reject(new Error('IndexedDB not supported'));
        return;
      }
      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: 'key' });
          }
        };
        req.onsuccess = (e) => resolve(e.target.result);
        req.onerror = (e) => reject(e.target.error || new Error('IndexedDB open error'));
      } catch (err) {
        reject(err);
      }
    });
    return dbPromise;
  }

  function makeKey(action, params) {
    if (!params || Object.keys(params).length === 0) return action;
    try {
      return action + '::' + JSON.stringify(params);
    } catch (_) {
      return action;
    }
  }

  async function getSnapshot(action, params) {
    const key = makeKey(action, params);
    try {
      const db = await openDB();
      return await new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      });
    } catch (_) {
      try {
        const raw = localStorage.getItem(LS_PREFIX + key);
        return raw ? JSON.parse(raw) : null;
      } catch (e) {
        return null;
      }
    }
  }

  async function setSnapshot(action, params, payload) {
    const key = makeKey(action, params);
    const record = {
      key,
      action,
      updatedAt: Date.now(),
      payload
    };
    try {
      const db = await openDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.put(record);
        req.onsuccess = () => resolve(true);
        req.onerror = (e) => reject(e.target.error);
      });
    } catch (_) {
      try {
        // Fallback only for moderately sized payloads
        const serialized = JSON.stringify(record);
        if (serialized.length < 2_500_000) {
          localStorage.setItem(LS_PREFIX + key, serialized);
        }
      } catch (e) {
        // Quota exceeded; ignore gracefully
      }
    }
    return record;
  }

  async function clearSnapshots() {
    try {
      const db = await openDB();
      await new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).clear();
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      });
    } catch (_) {}
    try {
      Object.keys(localStorage).forEach((k) => {
        if (k.startsWith(LS_PREFIX)) localStorage.removeItem(k);
      });
    } catch (_) {}
  }

  /**
   * Quick fingerprint comparison for getInitialData to avoid unnecessary DOM thrashing
   */
  function computeInitialDataDigest(res) {
    if (!res || !res.data) return '';
    const d = res.data;
    const files = Array.isArray(d.files) ? d.files : [];
    const firstFile = files[0] ? `${files[0].FileID}:${files[0].Title}` : '';
    const lastFile = files.length > 0 ? `${files[files.length - 1].FileID}:${files[files.length - 1].Title}` : '';
    return [
      files.length,
      firstFile,
      lastFile,
      (d.groups || []).length,
      (d.types || []).length,
      (d.coops || []).length,
      (d.pendingDeleteFileIds || []).length,
      Object.keys(d.pendingTitleEditRequests || {}).length,
      d.currentTheme || '',
      d.tableMode || ''
    ].join('|');
  }

  window.DatahubStore = {
    getSnapshot,
    setSnapshot,
    clearSnapshots,
    computeInitialDataDigest
  };
})();
