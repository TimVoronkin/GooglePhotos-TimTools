// ===================================================
// Google Photos TimTools - Face Cropper Module
// ===================================================

window.TimTools = window.TimTools || {};
window.TimTools.Modules = window.TimTools.Modules || {};

(function () {
    const logger = (window.TimTools.Logger && window.TimTools.Logger.create)
        ? window.TimTools.Logger.create('FaceCropper')
        : {
            log: (...args) => console.log('[GP-TimTools][FaceCropper]', ...args),
            warn: (...args) => console.warn('[GP-TimTools][FaceCropper]', ...args),
            error: (...args) => console.error('[GP-TimTools][FaceCropper]', ...args)
        };

    const DB_NAME = 'gp_timtools_face_cropper_db';
    const DB_VERSION = 1;
    const STORE_SNAPSHOTS = 'snapshots';
    const STORE_FACES = 'faces';
    const SNAPSHOT_KEY = 'latest';
    const CONCURRENCY = 6;
    const SAVE_INTERVAL = 50;

    // Exact paths from assets/icons/recent-actors.svg
    const RECENT_ACTORS_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M3,19q-0.82,0-1.41-0.59T1,17V7Q1,6.18 1.59,5.59T3,5H13q0.83,0 1.41,0.59Q15,6.18 15,7V17q0,0.82-0.59,1.41T13,19H3Zm0-3.65q1.1-0.65 2.35-1T8,14t2.65,0.35t2.35,1V7H3v8.35ZM8,16q-1.02,0-2,0.25Q5.03,16.5 4.15,17h7.7Q10.98,16.5 10,16.25Q9.03,16 8,16ZM6.06,12.44Q5.25,11.63 5.25,10.5T6.06,8.56T8,7.75T9.94,8.56t0.81,1.94T9.94,12.44T8,13.25T6.06,12.44ZM8,11.4q0.38,0 0.64-0.26T8.9,10.5T8.64,9.86T8,9.6T7.36,9.86Q7.1,10.13 7.1,10.5t0.26,0.64T8,11.4ZM17,19V5h2V19H17Zm4,0V5h2V19H21ZM8,10.5ZM8,17Z"/></svg>`;
    const PERSON_OFF_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M19.78,22.63L17.15,20H4V17.2q0-0.85 0.44-1.56q0.44-0.71 1.16-1.09q1.13-0.57 2.29-0.92q1.16-0.35 2.36-0.53L1.38,4.22L2.8,2.8L21.2,21.2l-1.43,1.43ZM6,18h9.15l-3-3q-0.05,0-0.07,0T12,15q-1.4,0-2.78,0.34T6.5,16.35Q6.28,16.48 6.14,16.7Q6,16.93 6,17.2V18Zm12.4-3.45q0.72,0.35 1.15,1.06q0.43,0.71 0.45,1.54L16.65,13.8q0.45,0.18 0.89,0.35q0.44,0.18 0.86,0.4Zm-4.2-3.2L12.73,9.88q0.57-0.23 0.92-0.74T14,8q0-0.82-0.59-1.41T12,6q-0.63,0-1.14,0.35T10.13,7.27L8.65,5.8Q9.23,4.95 10.1,4.47T12,4q1.65,0 2.83,1.18T16,8q0,1.02-0.47,1.9T14.2,11.35ZM15.15,18H6q0,0 0.14,0T6.5,18q0.68,0 1.4,0t1.71,0t2.32,0q1.34,0 3.21,0ZM11.43,8.57Z"/></svg>`;
    const CHECK_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>`;
    const SPINNER_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M12 4V2C6.48 2 2 6.48 2 12h2c0-4.41 3.59-8 8-8zm0 16c4.41 0 8-3.59 8-8h2c0 5.52-4.48 10-10 10v-2z"/></svg>`;
    const CLOSE_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M6.4,19L5,17.6L10.6,12L5,6.4L6.4,5L12,10.6L17.6,5L19,6.4L13.4,12L19,17.6L17.6,19L12,13.4L6.4,19Z"/></svg>`;
    const GRID_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M4 4h7v7H4V4zm9 0h7v7h-7V4zM4 13h7v7H4v-7zm9 0h7v7h-7v-7z"/></svg>`;
    const TABLE_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M3 5h18v4H3V5zm0 6h18v4H3v-4zm0 6h18v2H3v-2z"/></svg>`;
    const SWAP_VERT_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M16 17.01V10h-2v7.01h-3L15 21l4-3.99h-3zM9 3L5 6.99h3V14h2V6.99h3L9 3z"/></svg>`;
    const SWAP_HORIZ_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M6.99 11L3 15l3.99 4v-3H14v-2H6.99v-3zM21 9l-3.99-4v3H10v2h7.01v3L21 9z"/></svg>`;
    const REFRESH_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M17.65 6.35A7.958 7.958 0 0012 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08A5.99 5.99 0 0112 18c-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z"/></svg>`;
    const CHEVRON_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6 1.41-1.41z"/></svg>`;
    const DELETE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -960 960 960" aria-hidden="true" fill="currentColor"><path d="M280-120q-33 0-56.5-23.5T200-200v-520h-40v-80h200v-40h240v40h200v80h-40v520q0 33-23.5 56.5T680-120H280Zm400-600H280v520h400v-520ZM360-280h80v-360h-80v360Zm160 0h80v-360h-80v360ZM280-720v520-520Z"/></svg>`;
    const EDIT_SVG = `<svg viewBox="0 -960 960 960" aria-hidden="true" fill="currentColor"><path d="M200-200h57l391-391-57-57-391 391v57Zm-80 80v-170l528-527q12-11 26.5-17t30.5-6q16 0 31 6t26 18l55 56q12 11 17.5 26t5.5 30q0 16-5.5 30.5T817-647L290-120H120Zm640-584-56-56 56 56Zm-141 85-28-29 57 57-29-28Z"/></svg>`;
    const ARCHIVE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M12,18l4-4l-1.4-1.4L13,14.2V10H11v4.2L9.4,12.6L8,14l4,4ZM5,8V19H19V8H5ZM5,21q-0.83,0-1.41-0.59T3,19V6.52Q3,6.18 3.11,5.85t0.34-0.6L4.7,3.72Q4.98,3.38 5.39,3.19T6.25,3h11.5q0.45,0 0.86,0.19T19.3,3.72l1.25,1.53q0.23,0.27 0.34,0.6Q21,6.18 21,6.52V19q0,0.82-0.59,1.41T19,21H5ZM5.4,6H18.6L17.75,5H6.25L5.4,6ZM12,13.5Z"/></svg>`;
    const UNARCHIVE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M12,10L8,14l1.4,1.4L11,13.8V18h2V13.8l1.6,1.6L16,14l-4-4ZM5,8V19H19V8H5ZM5,21q-0.83,0-1.41-0.59T3,19V6.52Q3,6.18 3.11,5.85t0.34-0.6L4.7,3.72Q4.98,3.38 5.39,3.19T6.25,3h11.5q0.45,0 0.86,0.19T19.3,3.72l1.25,1.53q0.23,0.27 0.34,0.6Q21,6.18 21,6.52V19q0,0.82-0.59,1.41T19,21H5ZM5.4,6H18.6L17.75,5H6.25L5.4,6ZM12,13.5Z"/></svg>`;
    const ADD_ALBUM_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M6,22q-0.82,0-1.41-0.59T4,20V4Q4,3.17 4.59,2.59T6,2H18q0.82,0 1.41,0.59T20,4V20q0,0.82-0.59,1.41T18,22H6Zm0-2H18V4H16v7L13.5,9.5L11,11V4H6V20Zm1-2H17l-3.38-4.5L11,17L9.38,14.83L7,18ZM6,20V4V20Zm5-9l2.5-1.5L16,11L13.5,9.5L11,11Z"/></svg>`;
    const COLLAPSE_ALL_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M7.41 18.59L8.83 20 12 16.83 15.17 20l1.41-1.41L12 14l-4.59 4.59zm9.18-13.18L15.17 4 12 7.17 8.83 4 7.41 5.41 12 10l4.59-4.59z"/></svg>`;
    const EXPAND_ALL_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M12 5.83L15.17 9l1.41-1.41L12 3 7.41 7.59 8.83 9 12 5.83zm0 12.34L8.83 15l-1.41 1.41L12 21l4.59-4.59L15.17 15 12 18.17z"/></svg>`;

    const GRADIENT_PRESETS = {
        traffic: ['#FF5252', '#FFD600', '#66BB6A'],
        viridis: ['#7B52AB', '#3B82A6', '#21A68D', '#8ED156', '#FDE725'],
        ocean: ['#5C7CFA', '#38BDF8', '#22D3EE', '#34D399'],
        thermal: ['#7E57C2', '#EC407A', '#FF7043', '#FFEE58'],
        sunset: ['#E53935', '#FF7043', '#FFB74D', '#FFE082']
    };

    function sampleGradientColor(t, presetKey = 'traffic', reverse = false) {
        const stops = GRADIENT_PRESETS[presetKey] || GRADIENT_PRESETS.traffic;
        let x = Number.isFinite(t) ? Math.max(0, Math.min(1, t)) : 0.5;
        if (reverse) x = 1 - x;
        if (stops.length === 1) return stops[0];
        const scaled = x * (stops.length - 1);
        const idx = Math.min(stops.length - 2, Math.floor(scaled));
        const frac = scaled - idx;
        const parse = (hex) => {
            const c = hex.replace('#', '');
            return [parseInt(c.slice(0, 2), 16), parseInt(c.slice(2, 4), 16), parseInt(c.slice(4, 6), 16)];
        };
        const a = parse(stops[idx]);
        const b = parse(stops[idx + 1]);
        return `rgb(${Math.round(a[0] + (b[0] - a[0]) * frac)}, ${Math.round(a[1] + (b[1] - a[1]) * frac)}, ${Math.round(a[2] + (b[2] - a[2]) * frac)})`;
    }

    const DEFAULT_VIEW_SETTINGS = {
        marginPct: 20,
        cardSize: 140,
        viewMode: 'grid',       // 'grid' | 'table'
        dupeMode: 'separate',   // 'separate' | 'grouped' | 'largest' | 'smallest'
        badgeMode: 'size',      // 'none' | 'size' | 'date' | 'datetime' | 'otherPeople' | 'samePersonDupes' | 'fileFormat' | 'archive'
        hideArchived: false,
        sortPeople: 'count',    // 'name' | 'count' | 'latest' | 'avgSize'
        sortPeopleDir: 'desc',  // 'asc' | 'desc'
        sortPhotos: 'date',     // 'date' | 'height' | 'otherPeople' | 'sameFace'
        sortPhotosDir: 'desc'   // 'asc' | 'desc'
    };

    const DUPE_OPTIONS = [
        { value: 'separate', label: 'Separate' },
        { value: 'grouped', label: 'Grouped' },
        { value: 'largest', label: 'Largest only' },
        { value: 'smallest', label: 'Smallest only' }
    ];

    const SORT_PEOPLE_OPTIONS = [
        { value: 'name', label: 'Name' },
        { value: 'count', label: 'Count' },
        { value: 'latest', label: 'Latest date' },
        { value: 'avgSize', label: 'Avg face width' }
    ];

    const SORT_PHOTOS_OPTIONS = [
        { value: 'date', label: 'Date' },
        { value: 'height', label: 'Height (px)' },
        { value: 'otherPeople', label: 'Other people' },
        { value: 'sameFace', label: 'Same face' }
    ];

    const BADGE_OPTIONS = [
        { value: 'none', label: 'None' },
        { value: 'size', label: 'Height (px)' },
        { value: 'date', label: 'DD.MM.YYYY' },
        { value: 'datetime', label: 'hh:mm DD.MM.YYYY' },
        { value: 'otherPeople', label: 'Other people' },
        { value: 'samePersonDupes', label: 'Same face (+N)' },
        { value: 'fileFormat', label: 'File format' },
        { value: 'archive', label: 'Archive status' }
    ];

    function extractFileExtension(fileName) {
        if (!fileName || typeof fileName !== 'string') return '';
        const base = fileName.split('/').pop().split('?')[0];
        const dotIdx = base.lastIndexOf('.');
        if (dotIdx <= 0 || dotIdx === base.length - 1) return '';
        const ext = base.slice(dotIdx + 1).trim().toUpperCase();
        if (!/^[A-Z0-9]{2,6}$/.test(ext)) return '';
        return ext;
    }

    function pad2(n) {
        return String(n).padStart(2, '0');
    }

    function formatDateDMY(tsMs, tzOffsetMs = 0) {
        if (!tsMs) return '';
        const d = new Date(tsMs + (tzOffsetMs || 0));
        return `${pad2(d.getUTCDate())}.${pad2(d.getUTCMonth() + 1)}.${d.getUTCFullYear()}`;
    }

    function formatTimeDateDMY(tsMs, tzOffsetMs = 0) {
        if (!tsMs) return '';
        const d = new Date(tsMs + (tzOffsetMs || 0));
        return `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())} ${pad2(d.getUTCDate())}.${pad2(d.getUTCMonth() + 1)}.${d.getUTCFullYear()}`;
    }

    // ── URL / Base64 Protobuf Helpers (standalone so FaceCropper works even if FaceTags is OFF) ──
    function encodeVarint(num) {
        const bytes = [];
        let n = BigInt(num);
        while (n >= 0x80n) {
            bytes.push(Number((n & 0x7fn) | 0x80n));
            n >>= 7n;
        }
        bytes.push(Number(n));
        return bytes;
    }

    function bytesToBase64(bytes) {
        let bin = '';
        for (let i = 0; i < bytes.length; i++) {
            bin += String.fromCharCode(bytes[i]);
        }
        return btoa(bin);
    }

    function base64ToString(input) {
        try {
            let b64 = decodeURIComponent(input).replace(/-/g, '+').replace(/_/g, '/');
            while (b64.length % 4) b64 += '=';
            return atob(b64);
        } catch (_) {
            return '';
        }
    }

    function getAccountPrefix() {
        const m = window.location.pathname.match(/^(\/u\/\d+)/);
        return m ? m[1] : '';
    }

    function getAuthUserParam() {
        const m = window.location.pathname.match(/^\/u\/(\d+)/);
        return m ? `?authuser=${m[1]}` : '?authuser=0';
    }

    function buildPersonSearchUrl(clusterId) {
        if (!clusterId || typeof clusterId !== 'string') return null;
        // Standard Base64 wrapped with encodeURIComponent (NOT base64url).
        const keyBytes = [];
        for (let i = 0; i < clusterId.length; i++) {
            keyBytes.push(clusterId.charCodeAt(i) & 0x7f);
        }
        const wrapField = (tagByte, payload) => [tagByte, ...encodeVarint(payload.length), ...payload];
        const f4 = wrapField(0x12,
            wrapField(0x0a,
                wrapField(0x0a,
                    wrapField(0x0a,
                        wrapField(0x12, keyBytes)
                    )
                )
            )
        );
        const tsBytes = [0x28, ...encodeVarint(Date.now())];
        const msg = [0x0a, 0x00, ...wrapField(0x22, f4), ...tsBytes];
        const encoded = encodeURIComponent(bytesToBase64(msg));
        return `${window.location.origin}${getAccountPrefix()}/search/${encoded}`;
    }

    function extractClusterIdFromHref(href) {
        if (!href || typeof href !== 'string') return null;
        const m = href.match(/\/search\/([^/?#]+)/);
        if (!m || !m[1]) return null;
        const decoded = base64ToString(m[1]);
        if (!decoded) return null;
        const keyMatch = decoded.match(/AF1Qip[A-Za-z0-9_-]{30,50}/);
        return keyMatch ? keyMatch[0] : null;
    }

    function stripUrlSuffix(url) {
        if (!url || typeof url !== 'string') return '';
        return url.split('?')[0].split('=')[0];
    }

    function formatAvatarUrl(baseUrl, size = 96) {
        const clean = stripUrlSuffix(baseUrl);
        if (!clean) return '';
        return `${clean}=s${size}-p-k-no-lf${getAuthUserParam()}`;
    }

    function formatFacePhotoUrl(baseUrl, cropW, cropH, photoW, photoH) {
        const clean = stripUrlSuffix(baseUrl);
        if (!clean) return '';
        const maxCrop = Math.max(1, cropW, cropH);
        const maxPhoto = Math.max(1, photoW, photoH);
        const ratio = maxCrop / maxPhoto;
        // Request larger resolution when face occupies a small fraction of the original photo
        const target = ratio < 0.12 ? 1600 : (ratio < 0.24 ? 1200 : 900);
        return `${clean}=s${target}-no${getAuthUserParam()}`;
    }

    function escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function formatShortDate(tsMs) {
        if (!tsMs) return '';
        try {
            return new Date(tsMs).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
        } catch (_) {
            return '';
        }
    }

    function formatDuration(sec) {
        if (!Number.isFinite(sec) || sec < 0) return '—';
        const s = Math.round(sec);
        if (s < 60) return `${s}s`;
        const m = Math.floor(s / 60);
        const r = s % 60;
        return r > 0 ? `${m}m ${r}s` : `${m}m`;
    }

    function getResolutionTier(px) {
        if (px < 80) return 'low';
        if (px < 160) return 'mid';
        if (px < 350) return 'good';
        return 'high';
    }

    // ── IndexedDB Cache Helper ───────────────────────────────────
    const CropperDB = {
        _dbPromise: null,

        open: function () {
            if (this._dbPromise) return this._dbPromise;
            this._dbPromise = new Promise((resolve, reject) => {
                const req = indexedDB.open(DB_NAME, DB_VERSION);
                req.onupgradeneeded = (e) => {
                    const db = e.target.result;
                    if (!db.objectStoreNames.contains(STORE_SNAPSHOTS)) {
                        db.createObjectStore(STORE_SNAPSHOTS, { keyPath: 'id' });
                    }
                    if (!db.objectStoreNames.contains(STORE_FACES)) {
                        const store = db.createObjectStore(STORE_FACES, { keyPath: 'id' });
                        store.createIndex('clusterId', 'clusterId', { unique: false });
                    }
                };
                req.onsuccess = () => resolve(req.result);
                req.onerror = () => {
                    this._dbPromise = null;
                    reject(req.error);
                };
            });
            return this._dbPromise;
        },

        getSnapshot: async function () {
            const db = await this.open();
            return new Promise((resolve, reject) => {
                const tx = db.transaction(STORE_SNAPSHOTS, 'readonly');
                const req = tx.objectStore(STORE_SNAPSHOTS).get(SNAPSHOT_KEY);
                req.onsuccess = () => resolve(req.result || null);
                req.onerror = () => reject(req.error);
            });
        },

        saveSnapshot: async function (snapshot) {
            const db = await this.open();
            return new Promise((resolve, reject) => {
                const tx = db.transaction(STORE_SNAPSHOTS, 'readwrite');
                tx.objectStore(STORE_SNAPSHOTS).put({ ...snapshot, id: SNAPSHOT_KEY });
                tx.oncomplete = () => resolve();
                tx.onerror = () => reject(tx.error);
            });
        },

        getAllFaces: async function () {
            const db = await this.open();
            return new Promise((resolve, reject) => {
                const tx = db.transaction(STORE_FACES, 'readonly');
                const req = tx.objectStore(STORE_FACES).getAll();
                req.onsuccess = () => resolve(req.result || []);
                req.onerror = () => reject(req.error);
            });
        },

        putFaces: async function (faces) {
            if (!Array.isArray(faces) || faces.length === 0) return;
            const db = await this.open();
            return new Promise((resolve, reject) => {
                const tx = db.transaction(STORE_FACES, 'readwrite');
                const store = tx.objectStore(STORE_FACES);
                for (const f of faces) {
                    store.put(f);
                }
                tx.oncomplete = () => resolve();
                tx.onerror = () => reject(tx.error);
            });
        },

        deleteFaceRecords: async function (faceIds) {
            if (!Array.isArray(faceIds) || faceIds.length === 0) return;
            const db = await this.open();
            return new Promise((resolve, reject) => {
                const tx = db.transaction(STORE_FACES, 'readwrite');
                const store = tx.objectStore(STORE_FACES);
                for (const id of faceIds) {
                    store.delete(id);
                }
                tx.oncomplete = () => resolve();
                tx.onerror = () => reject(tx.error);
            });
        },

        clearAll: async function () {
            const db = await this.open();
            return new Promise((resolve, reject) => {
                const tx = db.transaction([STORE_SNAPSHOTS, STORE_FACES], 'readwrite');
                tx.objectStore(STORE_SNAPSHOTS).clear();
                tx.objectStore(STORE_FACES).clear();
                tx.oncomplete = () => resolve();
                tx.onerror = () => reject(tx.error);
            });
        }
    };

    // ── Module Implementation ────────────────────────────────────
    const FaceCropper = {
        _initialized: false,
        _enabled: true,
        _confirmRemove: true,
        _gradientPreset: 'traffic',
        _gradientReverse: false,
        _sizeScale: 'percentile',
        _observer: null,
        _intervalId: null,
        _lastUrl: '',
        _mutationRafId: null,
        _syncChannel: null,
        _lastSyncEventTs: 0,
        _lastAutoSyncAt: 0,
        _isSyncing: false,
        _openedClustersPendingSync: new Set(),

        // /people selection mode state
        _isSelectMode: false,
        _peopleList: [],           // from yQelMe
        _peopleMap: new Map(),     // clusterId -> person meta
        _peopleLoadedFromApi: false,
        _selectedIds: new Set(),
        _lastSelectedClusterId: null,
        _prefetchedClusterItems: new Map(), // clusterId -> { items, skippedVideos }
        _loadingPeople: false,
        _selectBarEl: null,
        _popoverEl: null,
        _hasSavedSnapshot: false,
        _savedSummary: null,       // { faceCount, peopleCount, savedAt }

        // Scanning state
        _isScanning: false,
        _scanPaused: false,
        _scanStopped: false,
        _progressOverlayEl: null,

        // Viewer state
        _viewerEl: null,
        _viewerPeople: [],         // [{ clusterId, name, avatarUrl, entityId, accountPair, photoCount, lastTs }]
        _viewerFaces: [],          // [{ id, clusterId, mediaKey, dedupKey, baseUrl, photoW, photoH, timestampMs, tzOffsetMs, bbox, facePxW, facePxH, isArchived }]
        _viewSettings: { ...DEFAULT_VIEW_SETTINGS },
        _collapsedPeople: new Set(),
        _activeConfirmEl: null,
        _preparedRows: [],         // cached sorted/grouped/filtered rows
        _badgeStats: null,         // cached gradient bounds
        _sameCountMap: new Map(),
        _urlPrefixCache: new Map(),
        _vScrollRafId: null,
        _gridObserver: null,
        _rowVirtualizers: new Map(), // clusterId -> { render }

        // Batch face selection inside viewer
        _selectedFaceKeys: new Set(), // Set of `${clusterId}|${mediaKey}`
        _lastSelectedFaceRef: null,   // { clusterId, mediaKey }
        _albumSort: 'recent',         // 'recent' | 'modified' | 'title'
        _albumSortDir: 'desc',        // 'asc' | 'desc'
        _sizeResizeRafId: null,
        _peopleOrderIds: [],          // frozen vertical cluster order until user re-sorts or refreshes
        _unnamedColor: '#FF5252',

        init: async function () {
            if (this._initialized) return;
            this._initialized = true;
            logger.log('Init FaceCropper');

            await this.loadSettings();
            await this.refreshSavedSummary();

            if (chrome.storage && chrome.storage.onChanged) {
                chrome.storage.onChanged.addListener((changes, area) => {
                    if (area === 'sync') {
                        const gradientChanged = Boolean(
                            changes.faceCropperGradientPreset
                            || changes.faceCropperGradientReverse
                            || changes.faceCropperSizeScale
                        );
                        const unnamedColorChanged = Boolean(changes.faceTagsStatusUnnamedColor);
                        this.loadSettings().then(() => {
                            this.syncPeopleToolbarButton();
                            if (!this._enabled && this._isSelectMode) {
                                this.exitSelectionMode();
                            }
                            if (gradientChanged && this._viewerEl) {
                                this.recomputeBadgeStats();
                                this.updateLiveBadges();
                            }
                            if (unnamedColorChanged && this._viewerEl) {
                                this.renderViewerBody();
                            }
                        });
                    } else if (area === 'local' && changes.gp_timtools_face_sync_event) {
                        this.handleCrossTabSyncEvent(changes.gp_timtools_face_sync_event.newValue);
                    }
                });
            }

            try {
                if (typeof BroadcastChannel !== 'undefined') {
                    this._syncChannel = new BroadcastChannel('gp_timtools_face_sync');
                    this._syncChannel.addEventListener('message', (e) => {
                        this.handleCrossTabSyncEvent(e.data);
                    });
                }
            } catch (_) {
                // Ignore BroadcastChannel errors
            }

            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState === 'visible' && this._viewerEl && !this._isScanning && !this._isSyncing) {
                    const elapsed = Date.now() - this._lastAutoSyncAt;
                    if (elapsed > 8000) {
                        this.syncViewerData({ full: false, silent: true });
                    }
                }
            });

            this._lastUrl = window.location.href;
            this._observer = new MutationObserver((records) => {
                if (this.areAllOwnMutations(records)) return;
                if (window.location.href !== this._lastUrl) {
                    this._lastUrl = window.location.href;
                    this.onRouteChange();
                    return;
                }
                if (this._mutationRafId === null) {
                    this._mutationRafId = requestAnimationFrame(() => {
                        this._mutationRafId = null;
                        if (this.isPeoplePage()) {
                            this.syncPeopleToolbarButton();
                            if (this._isSelectMode) {
                                this.decorateVisiblePeopleTiles();
                            }
                        }
                    });
                }
            });
            this._observer.observe(document.body, {
                childList: true,
                subtree: true,
                attributes: true,
                attributeFilter: ['href', 'class']
            });

            this._intervalId = setInterval(() => {
                if (window.location.href !== this._lastUrl) {
                    this._lastUrl = window.location.href;
                    this.onRouteChange();
                }
                if (this.isPeoplePage()) {
                    this.syncPeopleToolbarButton();
                }
            }, 600);

            document.addEventListener('click', (e) => this.handleDocumentClickCapture(e), true);
            document.addEventListener('mousedown', (e) => this.handleDocumentMouseDownCapture(e), true);
            window.addEventListener('keydown', (e) => this.handleGlobalKeyDown(e), true);

            this.onRouteChange();
        },

        loadSettings: async function () {
            if (window.TimTools && window.TimTools.Settings) {
                try {
                    const s = await window.TimTools.Settings.get([
                        'enableFaceCropper',
                        'faceTagsRemoveConfirm',
                        'faceTagsStatusUnnamedColor',
                        'faceCropperGradientPreset',
                        'faceCropperGradientReverse',
                        'faceCropperSizeScale'
                    ]);
                    this._enabled = s.enableFaceCropper !== false;
                    this._confirmRemove = s.faceTagsRemoveConfirm !== false;
                    this._unnamedColor = s.faceTagsStatusUnnamedColor || '#FF5252';
                    this._gradientPreset = s.faceCropperGradientPreset || 'traffic';
                    this._gradientReverse = s.faceCropperGradientReverse === true;
                    this._sizeScale = s.faceCropperSizeScale || 'percentile';
                } catch (err) {
                    logger.warn('Failed to load settings:', err);
                }
            }
        },

        refreshSavedSummary: async function () {
            try {
                const snap = await CropperDB.getSnapshot();
                if (snap && Array.isArray(snap.people) && snap.people.length > 0) {
                    this._hasSavedSnapshot = true;
                    this._savedSummary = {
                        peopleCount: snap.people.length,
                        faceCount: snap.faceCount || 0,
                        savedAt: snap.savedAt || 0
                    };
                } else {
                    this._hasSavedSnapshot = false;
                    this._savedSummary = null;
                }
            } catch (err) {
                logger.warn('IndexedDB unavailable:', err);
                this._hasSavedSnapshot = false;
                this._savedSummary = null;
            }
        },

        areAllOwnMutations: function (records) {
            for (let i = 0; i < records.length; i++) {
                const r = records[i];
                const t = r.target;
                const el = t && (t.nodeType === 1 ? t : t.parentElement);
                if (!el) continue;
                if (
                    el.closest?.('[data-gp-timtools="face-cropper"]')
                    || el.classList?.contains('gp-fc-tile-check')
                    || el.classList?.contains('gp-fc-tile-selectable')
                ) {
                    continue;
                }
                if (r.type === 'childList') {
                    const changed = [...r.addedNodes, ...r.removedNodes];
                    if (changed.length > 0 && changed.every((n) => n.nodeType === 1 && (
                        n.getAttribute?.('data-gp-timtools') === 'face-cropper'
                        || n.classList?.contains('gp-fc-tile-check')
                    ))) {
                        continue;
                    }
                }
                return false;
            }
            return true;
        },

        isPeoplePage: function () {
            return /^(\/u\/\d+)?\/people\/?$/.test(window.location.pathname);
        },

        onRouteChange: function () {
            this.closePopover();
            if (!this.isPeoplePage()) {
                this.removePeopleToolbarButton();
                if (this._isSelectMode) {
                    this.exitSelectionMode();
                }
                return;
            }
            this.syncPeopleToolbarButton();
        },

        // ── /people Toolbar Button Injection ─────────────────────────
        findPeopleToolbarInsertion: function () {
            const group = document.querySelector('div.ZM9jAb.P1YONb div.CW4hUc');
            if (!group) return null;
            // Insert before visible desktop pill (`Hide faces from memories`), ignoring hidden mobile button
            const desktopPill = group.querySelector('div.DNAsC.A1fzDc.Rrnmhc');
            if (desktopPill && desktopPill.offsetParent !== null) {
                return { container: group, beforeEl: desktopPill };
            }
            const candidates = group.querySelectorAll('div.DNAsC');
            for (const c of candidates) {
                if (c.offsetParent !== null && !c.classList.contains('gp-fc-toolbar-wrap')) {
                    return { container: group, beforeEl: c };
                }
            }
            return { container: group, beforeEl: group.firstChild };
        },

        removePeopleToolbarButton: function () {
            document.querySelectorAll('.gp-fc-toolbar-wrap').forEach((el) => el.remove());
        },

        syncPeopleToolbarButton: function () {
            if (!this._enabled || !this.isPeoplePage()) {
                this.removePeopleToolbarButton();
                return;
            }
            const target = this.findPeopleToolbarInsertion();
            if (!target) return;

            let wrap = target.container.querySelector('.gp-fc-toolbar-wrap');
            if (!wrap) {
                wrap = document.createElement('div');
                wrap.className = 'DNAsC gp-fc-toolbar-wrap';
                wrap.setAttribute('data-gp-timtools', 'face-cropper');

                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'gp-fc-toolbar-btn';
                btn.setAttribute('aria-label', 'Face Cropper');
                btn.setAttribute('title', 'Face Cropper — extract & review faces');
                btn.innerHTML = `${RECENT_ACTORS_SVG}<span class="gp-fc-saved-dot" aria-hidden="true"></span>`;

                btn.addEventListener('click', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    e.stopImmediatePropagation();
                    this.handleToolbarButtonClick(btn);
                });
                btn.addEventListener('mousedown', (e) => e.stopPropagation());

                wrap.appendChild(btn);
                if (target.beforeEl) {
                    target.container.insertBefore(wrap, target.beforeEl);
                } else {
                    target.container.prepend(wrap);
                }
            }

            // Ensure parent row aligns icon vertically with the eye icon inside "Hide faces from memories"
            if (target.container && !target.container.classList.contains('gp-fc-toolbar-host')) {
                target.container.classList.add('gp-fc-toolbar-host');
            }

            const btn = wrap.querySelector('.gp-fc-toolbar-btn');
            if (btn) {
                btn.classList.toggle('is-active', this._isSelectMode);
                btn.classList.toggle('has-saved', this._hasSavedSnapshot);
                btn.style.display = this._isSelectMode ? 'none' : 'inline-flex';
            }

            if (this._isSelectMode && this._selectBarEl && !wrap.contains(this._selectBarEl)) {
                wrap.appendChild(this._selectBarEl);
            }
        },

        handleToolbarButtonClick: async function (btn) {
            if (this._isSelectMode) {
                this.exitSelectionMode();
                return;
            }
            await this.refreshSavedSummary();
            if (this._hasSavedSnapshot && this._savedSummary) {
                if (this._popoverEl) {
                    this.closePopover();
                } else {
                    this.openToolbarPopover(btn);
                }
            } else {
                this.enterSelectionMode();
            }
        },

        openToolbarPopover: function (anchorBtn) {
            this.closePopover();
            const rect = anchorBtn.getBoundingClientRect();
            const s = this._savedSummary;
            const dateText = s.savedAt ? formatShortDate(s.savedAt) : '';

            const pop = document.createElement('div');
            pop.className = 'gp-fc-popover';
            pop.setAttribute('data-gp-timtools', 'face-cropper');
            pop.innerHTML = `
                <button type="button" class="gp-fc-popover-item is-primary" data-action="resume">
                    <span class="gp-fc-pop-icon">${GRID_SVG}</span>
                    <span class="gp-fc-pop-text">
                        <strong>Open last scan</strong>
                        <small>${s.faceCount} faces · ${s.peopleCount} people${dateText ? ` · ${escapeHtml(dateText)}` : ''}</small>
                    </span>
                </button>
                <button type="button" class="gp-fc-popover-item" data-action="new">
                    <span class="gp-fc-pop-icon">${RECENT_ACTORS_SVG}</span>
                    <span class="gp-fc-pop-text">
                        <strong>Select people</strong>
                        <small>Start a new face scan</small>
                    </span>
                </button>
                <div class="gp-fc-popover-divider"></div>
                <button type="button" class="gp-fc-popover-item is-danger" data-action="clear">
                    <span class="gp-fc-pop-icon">${DELETE_SVG}</span>
                    <span class="gp-fc-pop-text">
                        <strong>Delete saved scan</strong>
                    </span>
                </button>
            `;

            pop.style.top = `${Math.round(rect.bottom + 8)}px`;
            pop.style.left = `${Math.max(12, Math.round(rect.right - 260))}px`;

            pop.addEventListener('click', async (e) => {
                e.stopPropagation();
                const actionBtn = e.target.closest('[data-action]');
                if (!actionBtn) return;
                const action = actionBtn.getAttribute('data-action');
                this.closePopover();
                if (action === 'resume') {
                    await this.openSavedViewer();
                } else if (action === 'new') {
                    this.enterSelectionMode();
                } else if (action === 'clear') {
                    await CropperDB.clearAll();
                    await this.refreshSavedSummary();
                    this.syncPeopleToolbarButton();
                    this.showToast('Saved face scan deleted');
                }
            });

            document.body.appendChild(pop);
            this._popoverEl = pop;
        },

        closePopover: function () {
            if (this._popoverEl) {
                this._popoverEl.remove();
                this._popoverEl = null;
            }
        },

        // ── Native /people Grid Selection Mode ───────────────────────
        enterSelectionMode: async function () {
            if (this._isSelectMode) return;
            this._isSelectMode = true;
            this._selectedIds.clear();
            this._lastSelectedClusterId = null;
            document.body.classList.add('gp-fc-select-mode');
            this.ensureSelectionBar();
            this.syncPeopleToolbarButton();
            this.decorateVisiblePeopleTiles();
            this.updateSelectionBar();

            if (!this._peopleLoadedFromApi) {
                await this.loadAllPeopleClusters();
            }
        },

        exitSelectionMode: function () {
            this._isSelectMode = false;
            this._lastSelectedClusterId = null;
            document.body.classList.remove('gp-fc-select-mode');
            if (this._selectBarEl) {
                this._selectBarEl.remove();
                this._selectBarEl = null;
            }
            document.querySelectorAll('.gp-fc-tile-selectable').forEach((tile) => {
                tile.classList.remove('gp-fc-tile-selectable', 'is-selected');
                tile.querySelector('.gp-fc-tile-check')?.remove();
                delete tile.dataset.gpFcClusterId;
            });
            this.syncPeopleToolbarButton();
        },

        ensureSelectionBar: function () {
            if (this._selectBarEl && document.body.contains(this._selectBarEl)) return;
            const bar = document.createElement('div');
            bar.className = 'gp-fc-select-bar';
            bar.setAttribute('data-gp-timtools', 'face-cropper');
            bar.innerHTML = `
                <div class="gp-fc-select-left">
                    <button type="button" class="gp-fc-clear-btn" data-action="clear-all" title="Clear selection" aria-label="Clear selection" style="display:none;">${CLOSE_SVG}</button>
                    <span class="gp-fc-select-count">0 selected</span>
                    <span class="gp-fc-select-status"></span>
                </div>
                <div class="gp-fc-select-actions">
                    <button type="button" class="gp-fc-pill-btn" data-action="select-all">Select all</button>
                    <button type="button" class="gp-fc-pill-btn" data-action="select-named">Select named</button>
                    <button type="button" class="gp-fc-pill-btn is-primary" data-action="next" disabled>Next</button>
                    <button type="button" class="gp-fc-pill-btn is-ghost" data-action="cancel">Cancel</button>
                </div>
            `;

            bar.addEventListener('click', (e) => {
                e.stopPropagation();
                const actionBtn = e.target.closest('[data-action]');
                if (!actionBtn) return;
                const action = actionBtn.getAttribute('data-action');
                if (action === 'select-all') {
                    for (const p of this._peopleList) this._selectedIds.add(p.clusterId);
                    this.decorateVisiblePeopleTiles();
                    this.updateSelectionBar();
                } else if (action === 'select-named') {
                    for (const p of this._peopleList) {
                        if (p.name) this._selectedIds.add(p.clusterId);
                    }
                    this.decorateVisiblePeopleTiles();
                    this.updateSelectionBar();
                } else if (action === 'clear-all') {
                    this._selectedIds.clear();
                    this._lastSelectedClusterId = null;
                    this.decorateVisiblePeopleTiles();
                    this.updateSelectionBar();
                } else if (action === 'next') {
                    if (this._selectedIds.size > 0) {
                        this.openConfirmModal();
                    }
                } else if (action === 'cancel') {
                    this.exitSelectionMode();
                }
            });

            this._selectBarEl = bar;
            const wrap = document.querySelector('.gp-fc-toolbar-wrap');
            if (wrap) {
                wrap.appendChild(bar);
            } else {
                document.body.appendChild(bar);
            }
        },

        updateSelectionBar: function () {
            if (!this._selectBarEl) return;
            const countEl = this._selectBarEl.querySelector('.gp-fc-select-count');
            const statusEl = this._selectBarEl.querySelector('.gp-fc-select-status');
            const clearBtn = this._selectBarEl.querySelector('[data-action="clear-all"]');
            const nextBtn = this._selectBarEl.querySelector('[data-action="next"]');
            const allBtn = this._selectBarEl.querySelector('[data-action="select-all"]');
            const namedBtn = this._selectBarEl.querySelector('[data-action="select-named"]');

            const selCount = this._selectedIds.size;
            const totalCount = this._peopleList.length;
            const namedCount = this._peopleList.reduce((acc, p) => acc + (p.name ? 1 : 0), 0);

            if (countEl) {
                countEl.textContent = `${selCount} selected`;
            }
            if (statusEl) {
                statusEl.textContent = this._loadingPeople ? 'Loading...' : '';
            }
            if (clearBtn) clearBtn.style.display = selCount > 0 ? 'inline-flex' : 'none';
            if (nextBtn) nextBtn.disabled = selCount === 0;
            if (allBtn) {
                allBtn.textContent = totalCount > 0 ? `Select all (${totalCount})` : 'Select all';
                allBtn.disabled = this._loadingPeople || totalCount === 0;
            }
            if (namedBtn) {
                namedBtn.textContent = totalCount > 0 ? `Select named (${namedCount})` : 'Select named';
                namedBtn.disabled = this._loadingPeople || namedCount === 0;
            }
        },

        loadAllPeopleClusters: async function () {
            if (this._loadingPeople) return;
            this._loadingPeople = true;
            this.updateSelectionBar();

            const list = [];
            const seen = new Set();
            let pageToken = null;
            const MAX_PAGES = 30;
            const sourcePath = `${getAccountPrefix()}/people`;

            try {
                for (let i = 0; i < MAX_PAGES; i++) {
                    const payload = [pageToken, null, null, [[1, null, 1]]];
                    let resp = await window.TimTools.API.makeRequest('yQelMe', payload, sourcePath);
                    if (resp === null && i === 0) {
                        resp = await window.TimTools.API.makeRequest('yQelMe', payload, window.location.pathname);
                    }
                    const arr = Array.isArray(resp?.[1]?.[0]?.[1]) ? resp[1][0][1] : [];
                    for (const entry of arr) {
                        const clusterId = entry?.[0]?.[0];
                        if (typeof clusterId !== 'string' || !clusterId || seen.has(clusterId)) continue;
                        seen.add(clusterId);
                        const meta = entry?.[1] || [];
                        const avatarBaseUrl = typeof meta[0] === 'string' ? meta[0] : '';
                        const lastTs = typeof meta[2] === 'number' ? meta[2] : 0;
                        const approxCount = typeof meta[3] === 'number' ? meta[3] : 0;
                        const rawName = typeof meta[5] === 'string' ? meta[5].trim() : '';
                        const accountPair = Array.isArray(entry?.[0]?.[1]) ? entry[0][1] : null;
                        const entityId = typeof entry?.[4]?.[0]?.[0] === 'string' ? entry[4][0][0] : null;
                        list.push({
                            clusterId,
                            name: rawName,
                            avatarBaseUrl,
                            avatarUrl: formatAvatarUrl(avatarBaseUrl, 128),
                            approxCount,
                            lastTs,
                            accountPair,
                            entityId
                        });
                    }
                    const nextToken = typeof resp?.[0] === 'string' && resp[0] ? resp[0] : null;
                    if (!nextToken || arr.length === 0) break;
                    pageToken = nextToken;
                }

                if (list.length > 0) {
                    this._peopleList = list;
                    this._peopleMap = new Map(list.map((p) => [p.clusterId, p]));
                    this._peopleLoadedFromApi = true;
                    logger.log(`Loaded ${list.length} people clusters via yQelMe`);
                    return true;
                } else {
                    logger.warn('yQelMe returned 0 clusters; keeping DOM fallback.');
                    return false;
                }
            } catch (err) {
                logger.error('Failed to fetch /people clusters via yQelMe:', err);
                this.showToast(`Failed to load people list: ${err.message || err}`, true);
                return false;
            } finally {
                this._loadingPeople = false;
                this.updateSelectionBar();
                this.decorateVisiblePeopleTiles();
            }
        },

        decorateVisiblePeopleTiles: function () {
            if (!this._isSelectMode || !this.isPeoplePage()) return;
            const tiles = document.querySelectorAll('div.B6Rt6d.zcLWac.eejsDc div.rtIMgb');
            for (const tile of tiles) {
                const link = tile.querySelector('a.p137Zd[href]');
                if (!link) continue;
                const clusterId = tile.dataset.gpFcClusterId || extractClusterIdFromHref(link.getAttribute('href'));
                if (!clusterId) continue;

                if (tile.dataset.gpFcClusterId !== clusterId) {
                    tile.dataset.gpFcClusterId = clusterId;
                }
                if (!tile.classList.contains('gp-fc-tile-selectable')) {
                    tile.classList.add('gp-fc-tile-selectable');
                }
                if (!tile.querySelector('.gp-fc-tile-check')) {
                    const check = document.createElement('div');
                    check.className = 'gp-fc-tile-check';
                    check.setAttribute('data-gp-timtools', 'face-cropper');
                    check.innerHTML = CHECK_SVG;
                    tile.appendChild(check);
                }

                // Only add DOM fallback metadata after API load finished (or failed), never pollute while loading
                if (!this._loadingPeople && !this._peopleMap.has(clusterId)) {
                    const nameEl = tile.querySelector('.tM9Q7d');
                    const name = nameEl ? nameEl.textContent.trim() : '';
                    const bgEl = tile.querySelector('.RY3tic[data-latest-bg]');
                    const rawBg = bgEl ? bgEl.getAttribute('data-latest-bg') || '' : '';
                    const avatarBaseUrl = stripUrlSuffix(rawBg);
                    const item = {
                        clusterId,
                        name,
                        avatarBaseUrl,
                        avatarUrl: avatarBaseUrl ? formatAvatarUrl(avatarBaseUrl, 128) : '',
                        approxCount: 0,
                        lastTs: 0
                    };
                    this._peopleMap.set(clusterId, item);
                    this._peopleList.push(item);
                }

                const shouldSelect = this._selectedIds.has(clusterId);
                if (tile.classList.contains('is-selected') !== shouldSelect) {
                    tile.classList.toggle('is-selected', shouldSelect);
                }
            }
        },

        handleDocumentMouseDownCapture: function (e) {
            if (!this._isSelectMode || !this.isPeoplePage()) return;
            if (e.target.closest?.('[data-gp-timtools="face-cropper"]')) return;
            const tile = e.target.closest?.('div.B6Rt6d.zcLWac.eejsDc div.rtIMgb');
            if (tile) {
                e.stopPropagation();
            }
        },

        handleDocumentClickCapture: function (e) {
            if (this._popoverEl && !e.target.closest?.('.gp-fc-popover') && !e.target.closest?.('.gp-fc-toolbar-btn')) {
                this.closePopover();
            }
            if (this._viewerEl && !e.target.closest?.('.gp-fc-dropdown')) {
                this.closeAllViewerDropdowns();
            }
            if (!this._isSelectMode || !this.isPeoplePage()) return;
            if (e.target.closest?.('[data-gp-timtools="face-cropper"]')) return;

            const tile = e.target.closest?.('div.B6Rt6d.zcLWac.eejsDc div.rtIMgb');
            if (!tile) return;

            const link = tile.querySelector('a.p137Zd[href]');
            const clusterId = tile.dataset.gpFcClusterId || extractClusterIdFromHref(link?.getAttribute('href') || '');
            if (!clusterId) return;

            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();

            if (e.shiftKey && this._lastSelectedClusterId && this._lastSelectedClusterId !== clusterId) {
                // Range-select along full yQelMe ordering (falls back to current DOM order if unavailable)
                let orderedIds = this._peopleList.map((p) => p.clusterId);
                let idxA = orderedIds.indexOf(this._lastSelectedClusterId);
                let idxB = orderedIds.indexOf(clusterId);
                if (idxA === -1 || idxB === -1) {
                    orderedIds = Array.from(document.querySelectorAll('div.B6Rt6d.zcLWac.eejsDc div.rtIMgb'))
                        .map((t) => t.dataset.gpFcClusterId || extractClusterIdFromHref(t.querySelector('a.p137Zd[href]')?.getAttribute('href') || ''))
                        .filter(Boolean);
                    idxA = orderedIds.indexOf(this._lastSelectedClusterId);
                    idxB = orderedIds.indexOf(clusterId);
                }
                if (idxA !== -1 && idxB !== -1) {
                    const start = Math.min(idxA, idxB);
                    const end = Math.max(idxA, idxB);
                    for (let i = start; i <= end; i++) {
                        this._selectedIds.add(orderedIds[i]);
                    }
                } else {
                    this._selectedIds.add(clusterId);
                }
                this._lastSelectedClusterId = clusterId;
            } else if (this._selectedIds.has(clusterId)) {
                this._selectedIds.delete(clusterId);
                this._lastSelectedClusterId = clusterId;
            } else {
                this._selectedIds.add(clusterId);
                this._lastSelectedClusterId = clusterId;
            }
            this.decorateVisiblePeopleTiles();
            this.updateSelectionBar();
        },

        handleGlobalKeyDown: function (e) {
            if (this._activeConfirmEl) return;
            if (e.key === 'Escape') {
                if (this._popoverEl) {
                    this.closePopover();
                } else if (this._viewerEl && !this._isScanning) {
                    this.closeViewer();
                } else if (this._isSelectMode && !this._isScanning) {
                    this.exitSelectionMode();
                }
            }
        },

        // ── Confirmation Modal (with real EzkLib counts) ─────────────
        openConfirmModal: async function () {
            const selectedPeople = Array.from(this._selectedIds)
                .map((id) => this._peopleMap.get(id))
                .filter(Boolean);
            if (selectedPeople.length === 0) return;

            const savedSnap = await CropperDB.getSnapshot().catch(() => null);
            const hasExisting = Boolean(savedSnap && savedSnap.faceCount > 0);

            const listHtml = selectedPeople.map((p) => {
                const cached = this._prefetchedClusterItems.get(p.clusterId);
                const countText = cached ? String(cached.items.length) : '...';
                return `
                    <div class="gp-fc-confirm-person" data-cluster-id="${escapeHtml(p.clusterId)}">
                        <div class="gp-fc-confirm-avatar" style="background-image: url('${escapeHtml(p.avatarUrl)}')"></div>
                        <span class="gp-fc-confirm-name">${escapeHtml(p.name || 'Unnamed face')}</span>
                        <span class="gp-fc-confirm-count">${countText}</span>
                    </div>
                `;
            }).join('');

            const overlay = document.createElement('div');
            overlay.className = 'gp-fc-modal-overlay';
            overlay.setAttribute('data-gp-timtools', 'face-cropper');
            overlay.innerHTML = `
                <div class="gp-fc-modal-box" role="dialog" aria-modal="true" aria-labelledby="gp-fc-confirm-title">
                    <div class="gp-fc-modal-header">
                        <div class="gp-fc-modal-icon">${RECENT_ACTORS_SVG}</div>
                        <div>
                            <h2 class="gp-fc-modal-title" id="gp-fc-confirm-title">Scan ${selectedPeople.length} ${selectedPeople.length === 1 ? 'person' : 'people'}</h2>
                            <p class="gp-fc-modal-subtitle" id="gpFcConfirmSubtitle">Counting photos...</p>
                        </div>
                    </div>

                    <div class="gp-fc-confirm-list">
                        ${listHtml}
                    </div>

                    ${hasExisting ? `
                    <div class="gp-fc-confirm-controls">
                        <label class="gp-fc-checkbox-row">
                            <input type="checkbox" id="gpFcIncrementalCheck" checked>
                            <span>Reuse cached face boxes from previous scan (faster)</span>
                        </label>
                    </div>` : ''}

                    <p class="gp-fc-confirm-note">
                        Next: fetches each cluster's photo list (<code>EzkLib</code>), skips videos, scans face bounding boxes (<code>fDcn4b</code>), and saves lightweight metadata locally in <b>IndexedDB</b> so you can reopen instantly after reload. Crop margin, sorting, and badges can be adjusted live in the viewer.
                    </p>

                    <div class="gp-fc-modal-footer">
                        <button type="button" class="gp-fc-pill-btn is-ghost" data-action="back">Back</button>
                        <button type="button" class="gp-fc-pill-btn is-primary" data-action="start">Start processing</button>
                    </div>
                </div>
            `;

            const incrementalCheck = overlay.querySelector('#gpFcIncrementalCheck');
            const subtitleEl = overlay.querySelector('#gpFcConfirmSubtitle');
            let modalCancelled = false;

            const cleanup = () => {
                modalCancelled = true;
                window.removeEventListener('keydown', keyHandler, true);
                overlay.remove();
                this._activeConfirmEl = null;
            };

            const keyHandler = (e) => {
                if (e.key === 'Escape') {
                    e.preventDefault();
                    e.stopPropagation();
                    cleanup();
                } else {
                    e.stopPropagation();
                }
            };
            window.addEventListener('keydown', keyHandler, true);
            this._activeConfirmEl = overlay;

            overlay.addEventListener('click', (e) => {
                if (e.target === overlay) {
                    cleanup();
                    return;
                }
                const btn = e.target.closest('[data-action]');
                if (!btn) return;
                const action = btn.getAttribute('data-action');
                if (action === 'back') {
                    cleanup();
                } else if (action === 'start') {
                    const incremental = incrementalCheck ? Boolean(incrementalCheck.checked) : false;
                    cleanup();
                    this.exitSelectionMode();
                    this.startScanning(selectedPeople, { incremental });
                }
            });

            document.body.appendChild(overlay);
            overlay.querySelector('[data-action="start"]').focus();

            // Fetch real photo counts via EzkLib (and cache them for startScanning!)
            let countedPeople = 0;
            let errorPeople = 0;
            let totalPhotos = 0;
            let totalSkippedVideos = 0;
            let nextIdx = 0;

            const updateSummary = () => {
                if (modalCancelled || !subtitleEl) return;
                const estSeconds = totalPhotos > 0 ? Math.max(1, Math.round(totalPhotos / 25)) : 0;
                const vidText = totalSkippedVideos > 0 ? ` · ${totalSkippedVideos} videos skipped` : '';
                const errText = errorPeople > 0 ? ` · ${errorPeople} failed` : '';
                if (countedPeople < selectedPeople.length) {
                    subtitleEl.innerHTML = `<b>${totalPhotos.toLocaleString()}</b> photos so far (${countedPeople}/${selectedPeople.length})${errText}${estSeconds ? ` · est. ~${formatDuration(estSeconds)}` : ''}`;
                } else {
                    subtitleEl.innerHTML = `<b>${totalPhotos.toLocaleString()}</b> photos total${vidText}${errText}${estSeconds ? ` · est. ~${formatDuration(estSeconds)}` : ''}`;
                }
            };

            const countWorker = async () => {
                while (nextIdx < selectedPeople.length && !modalCancelled) {
                    const p = selectedPeople[nextIdx++];
                    let result = this._prefetchedClusterItems.get(p.clusterId);
                    if (!result) {
                        try {
                            result = await this.fetchClusterMediaItems(p.clusterId);
                            this._prefetchedClusterItems.set(p.clusterId, result);
                        } catch (err) {
                            await new Promise((r) => setTimeout(r, 450));
                            try {
                                result = await this.fetchClusterMediaItems(p.clusterId);
                                this._prefetchedClusterItems.set(p.clusterId, result);
                            } catch (err2) {
                                logger.warn(`Failed to count cluster [${p.clusterId}]:`, err2);
                                result = null;
                                errorPeople++;
                            }
                        }
                    }
                    countedPeople++;
                    if (result) {
                        totalPhotos += result.items.length;
                        totalSkippedVideos += result.skippedVideos;
                    }
                    if (!modalCancelled) {
                        const row = overlay.querySelector(`.gp-fc-confirm-person[data-cluster-id="${CSS.escape(p.clusterId)}"] .gp-fc-confirm-count`);
                        if (row) {
                            row.textContent = result ? String(result.items.length) : 'err';
                        }
                        updateSummary();
                    }
                    await new Promise((r) => setTimeout(r, 60));
                }
            };

            const workers = Array.from({ length: Math.min(3, selectedPeople.length) }, () => countWorker());
            Promise.all(workers).then(() => updateSummary());
        },

        // ── RPC Fetchers (EzkLib + fDcn4b) ───────────────────────────
        fetchClusterMediaItems: async function (clusterId) {
            const items = [];
            const seen = new Set();
            let pageToken = null;
            let skippedVideos = 0;
            const MAX_PAGES = 60;

            for (let page = 0; page < MAX_PAGES; page++) {
                const payload = pageToken
                    ? [null, null, pageToken, null, null, null, 1, [null, [[[[[null, clusterId]]]]]], null, null, String(Date.now())]
                    : [null, null, null, null, 50, null, 1, [null, [[[[[null, clusterId]]]]]], null, null, String(Date.now())];
                const resp = await window.TimTools.API.makeRequest('EzkLib', payload);
                const list = Array.isArray(resp?.[0]) ? resp[0] : [];
                for (const entry of list) {
                    const mediaKey = entry?.[0];
                    if (typeof mediaKey !== 'string' || !mediaKey || seen.has(mediaKey)) continue;
                    seen.add(mediaKey);
                    // Video metadata sits in extension map "76647426"
                    const extMap = entry?.[15];
                    if (extMap && extMap['76647426']) {
                        skippedVideos++;
                        continue;
                    }
                    const imgInfo = Array.isArray(entry?.[1]) ? entry[1] : [];
                    const baseUrl = typeof imgInfo[0] === 'string' ? imgInfo[0] : '';
                    const width = typeof imgInfo[1] === 'number' ? imgInfo[1] : 0;
                    const height = typeof imgInfo[2] === 'number' ? imgInfo[2] : 0;
                    if (!baseUrl) continue;
                    items.push({
                        mediaKey,
                        baseUrl,
                        photoW: width,
                        photoH: height,
                        timestampMs: typeof entry?.[2] === 'number' ? entry[2] : 0,
                        dedupKey: typeof entry?.[3] === 'string' ? entry[3] : null,
                        tzOffsetMs: typeof entry?.[4] === 'number' ? entry[4] : 0,
                        isArchived: entry?.[13] === true
                    });
                }
                const nextToken = typeof resp?.[1] === 'string' && resp[1] ? resp[1] : null;
                if (!nextToken || list.length === 0) break;
                pageToken = nextToken;
            }
            return { items, skippedVideos };
        },

        // Extract bounding boxes belonging strictly to target clusterId from fDcn4b payload
        parseFaceBoxesForCluster: function (payload, targetClusterId) {
            const root = payload && Array.isArray(payload[0]) ? payload[0] : null;
            if (!root) return { boxes: [], width: 0, height: 0, dedupKey: null, otherPeopleCount: 0, fileExt: '' };

            const fileName = typeof root[2] === 'string' ? root[2] : '';
            const fileExt = extractFileExtension(fileName);
            const width = typeof root[6] === 'number' ? root[6] : 0;
            const height = typeof root[7] === 'number' ? root[7] : 0;
            const dedupKey = typeof root[11] === 'string' && root[11] ? root[11] : null;
            const clustersArr = Array.isArray(root[18]) ? root[18] : [];
            const linksArr = Array.isArray(root[20]) ? root[20] : [];
            const boxesArr = Array.isArray(root[21]) ? root[21] : [];

            // Count distinct clustered people on this photo excluding the current cluster
            const otherClusters = new Set();
            for (const c of clustersArr) {
                const cid = c?.[0]?.[0];
                if (typeof cid === 'string' && cid && cid !== targetClusterId) {
                    otherClusters.add(cid);
                }
            }
            const otherPeopleCount = otherClusters.size;

            const targetDetections = new Set();
            for (const link of linksArr) {
                const cid = link?.[0]?.[0];
                const detId = link?.[1]?.[0];
                if (cid === targetClusterId && typeof detId === 'string' && detId) {
                    targetDetections.add(detId);
                }
            }

            const boxes = [];
            for (const boxEntry of boxesArr) {
                const detId = boxEntry?.[0]?.[0];
                const bbox = boxEntry?.[1];
                if (!detId || !targetDetections.has(detId)) continue;
                if (!Array.isArray(bbox) || bbox.length !== 4) continue;
                const valid = bbox.every((v) => typeof v === 'number' && Number.isFinite(v) && v >= -0.05 && v <= 1.05);
                if (!valid || bbox[2] <= bbox[0] || bbox[3] <= bbox[1]) continue;
                boxes.push({ detectionId: detId, bbox });
            }
            return { boxes, width, height, dedupKey, otherPeopleCount, fileExt };
        },

        // ── Scanning Engine with Progress Modal & Pause/Stop ─────────
        startScanning: async function (selectedPeople, options = {}) {
            if (this._isScanning) return;
            this._isScanning = true;
            this._scanPaused = false;
            this._scanStopped = false;

            const incremental = Boolean(options.incremental);
            const cachedFacesByClusterMedia = new Map();
            if (incremental) {
                try {
                    const existingFaces = await CropperDB.getAllFaces();
                    for (const f of existingFaces) {
                        const k = `${f.clusterId}|${f.mediaKey}`;
                        if (!cachedFacesByClusterMedia.has(k)) cachedFacesByClusterMedia.set(k, []);
                        cachedFacesByClusterMedia.get(k).push(f);
                    }
                } catch (err) {
                    logger.warn('Could not load cached faces for incremental scan:', err);
                }
            } else {
                await CropperDB.clearAll().catch(() => {});
            }

            this.openProgressModal(selectedPeople.length);
            const resultPeople = [];
            const allFaces = [];
            let pendingSaveBatch = [];
            let totalVideosSkipped = 0;
            let totalErrors = 0;
            let totalPhotosProcessed = 0;
            let totalPhotosPlanned = 0;
            let reusedCount = 0;
            const scanStartAt = performance.now();

            const updateUI = (phase, personIdx, personName, pDone, pTotal) => {
                if (!this._progressOverlayEl) return;
                const phaseEl = this._progressOverlayEl.querySelector('.gp-fc-prog-phase');
                const barEl = this._progressOverlayEl.querySelector('.gp-fc-prog-bar-fill');
                const statsEl = this._progressOverlayEl.querySelector('.gp-fc-prog-stats');
                const etaEl = this._progressOverlayEl.querySelector('.gp-fc-prog-eta');
                if (phaseEl) phaseEl.textContent = phase;

                let pct = 0;
                if (pTotal > 0 && selectedPeople.length > 0) {
                    pct = Math.round((((personIdx) + (pDone / pTotal)) / selectedPeople.length) * 100);
                } else if (selectedPeople.length > 0) {
                    pct = Math.round((personIdx / selectedPeople.length) * 100);
                }
                if (barEl) barEl.style.width = `${Math.max(2, Math.min(100, pct))}%`;
                if (statsEl) {
                    statsEl.innerHTML = `
                        <span>People: <b>${Math.min(personIdx + 1, selectedPeople.length)}/${selectedPeople.length}</b></span>
                        <span>Faces: <b>${allFaces.length}</b></span>
                        <span>Videos skipped: <b>${totalVideosSkipped}</b></span>
                        ${reusedCount > 0 ? `<span>Cached: <b>${reusedCount}</b></span>` : ''}
                        ${totalErrors > 0 ? `<span>Errors: <b>${totalErrors}</b></span>` : ''}
                    `;
                }
                if (etaEl) {
                    const elapsedSec = (performance.now() - scanStartAt) / 1000;
                    const scannedFresh = totalPhotosProcessed - reusedCount;
                    // Estimate remaining photos across ALL selected people using prefetched counts or average
                    let knownRemaining = Math.max(0, pTotal - pDone);
                    let unknownPeople = 0;
                    let knownPeopleSum = totalPhotosPlanned;
                    let knownPeopleCnt = personIdx + 1;
                    for (let k = personIdx + 1; k < selectedPeople.length; k++) {
                        const pf = this._prefetchedClusterItems.get(selectedPeople[k].clusterId);
                        if (pf) {
                            knownRemaining += pf.items.length;
                            knownPeopleSum += pf.items.length;
                            knownPeopleCnt++;
                        } else {
                            unknownPeople++;
                        }
                    }
                    const avgPerPerson = knownPeopleCnt > 0 ? (knownPeopleSum / knownPeopleCnt) : 0;
                    const estTotalRemainingPhotos = knownRemaining + Math.round(unknownPeople * avgPerPerson);

                    if (scannedFresh >= 6 && pTotal > 0) {
                        const rate = scannedFresh / Math.max(0.5, elapsedSec);
                        const remCluster = Math.max(0, pTotal - pDone) / rate;
                        const remTotal = estTotalRemainingPhotos / rate;
                        const approxPrefix = unknownPeople > 0 ? '~' : '';
                        etaEl.textContent = `"${personName || 'Unnamed face'}": ${pDone}/${pTotal} (~${formatDuration(remCluster)}) · Total left: ${approxPrefix}${formatDuration(remTotal)}`;
                    } else {
                        etaEl.textContent = `"${personName || 'Unnamed face'}": ${pDone}/${pTotal} photos`;
                    }
                }
            };

            const waitWhilePaused = async () => {
                while (this._scanPaused && !this._scanStopped) {
                    await new Promise((r) => setTimeout(r, 150));
                }
            };

            try {
                for (let pi = 0; pi < selectedPeople.length; pi++) {
                    if (this._scanStopped) break;
                    await waitWhilePaused();
                    if (this._scanStopped) break;

                    const person = selectedPeople[pi];
                    const displayName = person.name || 'Unnamed face';
                    updateUI(`Fetching photo list for "${displayName}" (${pi + 1}/${selectedPeople.length})...`, pi, displayName, 0, 1);

                    let mediaResult = this._prefetchedClusterItems.get(person.clusterId) || null;
                    if (!mediaResult) {
                        try {
                            mediaResult = await this.fetchClusterMediaItems(person.clusterId);
                            this._prefetchedClusterItems.set(person.clusterId, mediaResult);
                        } catch (err) {
                            await new Promise((r) => setTimeout(r, 500));
                            try {
                                mediaResult = await this.fetchClusterMediaItems(person.clusterId);
                                this._prefetchedClusterItems.set(person.clusterId, mediaResult);
                            } catch (err2) {
                                logger.error(`EzkLib failed for [${person.clusterId}]:`, err2);
                                totalErrors++;
                                resultPeople.push({
                                    clusterId: person.clusterId,
                                    name: person.name || '',
                                    avatarBaseUrl: person.avatarBaseUrl || '',
                                    avatarUrl: person.avatarUrl || '',
                                    photoCount: 0,
                                    lastTs: person.lastTs || 0
                                });
                                continue;
                            }
                        }
                    }

                    const items = mediaResult.items;
                    totalVideosSkipped += mediaResult.skippedVideos;
                    totalPhotosPlanned += items.length;

                    let latestTs = person.lastTs || 0;
                    for (const it of items) {
                        if (it.timestampMs > latestTs) latestTs = it.timestampMs;
                    }

                    resultPeople.push({
                        clusterId: person.clusterId,
                        name: person.name || '',
                        avatarBaseUrl: person.avatarBaseUrl || '',
                        avatarUrl: person.avatarUrl || '',
                        accountPair: person.accountPair || null,
                        entityId: person.entityId || null,
                        photoCount: items.length,
                        lastTs: latestTs
                    });

                    let doneInPerson = 0;
                    let nextIndex = 0;

                    const toFetch = [];
                    for (const it of items) {
                        const cacheKey = `${person.clusterId}|${it.mediaKey}`;
                        if (incremental && cachedFacesByClusterMedia.has(cacheKey)) {
                            const reused = cachedFacesByClusterMedia.get(cacheKey).map((f) => ({
                                ...f,
                                baseUrl: it.baseUrl, // keep fresh URL from EzkLib
                                dedupKey: it.dedupKey || f.dedupKey,
                                isArchived: Boolean(it.isArchived)
                            }));
                            allFaces.push(...reused);
                            pendingSaveBatch.push(...reused);
                            reusedCount++;
                            totalPhotosProcessed++;
                            doneInPerson++;
                        } else {
                            toFetch.push(it);
                        }
                    }

                    updateUI(`Scanning faces in "${displayName}" (${pi + 1}/${selectedPeople.length})...`, pi, displayName, doneInPerson, Math.max(1, items.length));

                    const worker = async () => {
                        while (nextIndex < toFetch.length && !this._scanStopped) {
                            await waitWhilePaused();
                            if (this._scanStopped) break;
                            const it = toFetch[nextIndex++];
                            let payload = null;
                            try {
                                payload = await window.TimTools.API.makeRequest('fDcn4b', [it.mediaKey]);
                            } catch (err) {
                                // Single retry after brief delay
                                await new Promise((r) => setTimeout(r, 600));
                                try {
                                    payload = await window.TimTools.API.makeRequest('fDcn4b', [it.mediaKey]);
                                } catch (err2) {
                                    logger.warn(`fDcn4b failed for [${it.mediaKey}]:`, err2);
                                    totalErrors++;
                                    doneInPerson++;
                                    totalPhotosProcessed++;
                                    continue;
                                }
                            }

                            const parsed = this.parseFaceBoxesForCluster(payload, person.clusterId);
                            const photoW = parsed.width || it.photoW || 1;
                            const photoH = parsed.height || it.photoH || 1;
                            const dedupKey = parsed.dedupKey || it.dedupKey || null;

                            for (const b of parsed.boxes) {
                                const facePxW = Math.max(1, Math.round((b.bbox[2] - b.bbox[0]) * photoW));
                                const facePxH = Math.max(1, Math.round((b.bbox[3] - b.bbox[1]) * photoH));
                                const record = {
                                    id: `${person.clusterId}|${it.mediaKey}|${b.detectionId}`,
                                    clusterId: person.clusterId,
                                    mediaKey: it.mediaKey,
                                    detectionId: b.detectionId,
                                    dedupKey,
                                    baseUrl: it.baseUrl,
                                    photoW,
                                    photoH,
                                    timestampMs: it.timestampMs,
                                    tzOffsetMs: it.tzOffsetMs,
                                    bbox: b.bbox,
                                    facePxW,
                                    facePxH,
                                    otherPeopleCount: parsed.otherPeopleCount || 0,
                                    fileExt: parsed.fileExt || '',
                                    isArchived: Boolean(it.isArchived)
                                };
                                allFaces.push(record);
                                pendingSaveBatch.push(record);
                            }

                            doneInPerson++;
                            totalPhotosProcessed++;

                            if (pendingSaveBatch.length >= SAVE_INTERVAL) {
                                const chunk = pendingSaveBatch.splice(0, pendingSaveBatch.length);
                                await CropperDB.putFaces(chunk).catch(() => {});
                            }
                            if (doneInPerson % 3 === 0 || doneInPerson === items.length) {
                                updateUI(`Scanning faces in "${displayName}" (${pi + 1}/${selectedPeople.length})...`, pi, displayName, doneInPerson, Math.max(1, items.length));
                            }
                            // Gentle pacing to avoid hitting rate limits on large libraries
                            await new Promise((r) => setTimeout(r, 30));
                        }
                    };

                    const workers = Array.from({ length: Math.min(CONCURRENCY, Math.max(1, toFetch.length)) }, () => worker());
                    await Promise.all(workers);
                }

                if (pendingSaveBatch.length > 0) {
                    await CropperDB.putFaces(pendingSaveBatch.splice(0, pendingSaveBatch.length)).catch(() => {});
                }

                // Persist snapshot metadata
                await CropperDB.saveSnapshot({
                    savedAt: Date.now(),
                    faceCount: allFaces.length,
                    people: resultPeople,
                    settings: { ...this._viewSettings }
                }).catch((err) => logger.warn('Failed to save snapshot:', err));

                await this.refreshSavedSummary();
                this.syncPeopleToolbarButton();
            } finally {
                this._isScanning = false;
                this.closeProgressModal();
            }

            if (resultPeople.length > 0) {
                this._viewerPeople = resultPeople;
                this._viewerFaces = allFaces;
                this.openViewer();
            } else {
                this.showToast('No faces scanned', true);
            }
        },

        openProgressModal: function (peopleCount) {
            this.closeProgressModal();
            const overlay = document.createElement('div');
            overlay.className = 'gp-fc-modal-overlay';
            overlay.setAttribute('data-gp-timtools', 'face-cropper');
            overlay.innerHTML = `
                <div class="gp-fc-modal-box gp-fc-progress-box" role="dialog" aria-modal="true">
                    <div class="gp-fc-modal-header">
                        <div class="gp-fc-modal-icon is-spinning">${SPINNER_SVG}</div>
                        <div>
                            <h2 class="gp-fc-modal-title">Scanning ${peopleCount} ${peopleCount === 1 ? 'person' : 'people'}...</h2>
                            <p class="gp-fc-modal-subtitle gp-fc-prog-phase">Preparing...</p>
                        </div>
                    </div>
                    <div class="gp-fc-prog-bar">
                        <div class="gp-fc-prog-bar-fill" style="width: 2%;"></div>
                    </div>
                    <div class="gp-fc-prog-stats"></div>
                    <div class="gp-fc-prog-eta"></div>
                    <div class="gp-fc-modal-footer">
                        <button type="button" class="gp-fc-pill-btn" data-action="pause">Pause</button>
                        <button type="button" class="gp-fc-pill-btn is-primary" data-action="stop">Stop &amp; view</button>
                    </div>
                </div>
            `;

            overlay.addEventListener('click', (e) => {
                const btn = e.target.closest('[data-action]');
                if (!btn) return;
                const action = btn.getAttribute('data-action');
                if (action === 'pause') {
                    this._scanPaused = !this._scanPaused;
                    btn.textContent = this._scanPaused ? 'Resume' : 'Pause';
                } else if (action === 'stop') {
                    this._scanStopped = true;
                    btn.disabled = true;
                    btn.textContent = 'Stopping...';
                }
            });

            document.body.appendChild(overlay);
            this._progressOverlayEl = overlay;
        },

        closeProgressModal: function () {
            if (this._progressOverlayEl) {
                this._progressOverlayEl.remove();
                this._progressOverlayEl = null;
            }
        },

        // ── Full-Screen Results Viewer ───────────────────────────────
        openSavedViewer: async function () {
            try {
                const snap = await CropperDB.getSnapshot();
                if (!snap || !Array.isArray(snap.people) || snap.people.length === 0) {
                    this.showToast('No saved face scan found', true);
                    return;
                }
                const faces = await CropperDB.getAllFaces();
                const validClusterIds = new Set(snap.people.map((p) => p.clusterId));
                this._viewerPeople = snap.people;
                this._viewerFaces = faces.filter((f) => validClusterIds.has(f.clusterId));
                if (snap.settings) {
                    this._viewSettings = { ...DEFAULT_VIEW_SETTINGS, ...snap.settings };
                }
                this.openViewer();
            } catch (err) {
                logger.error('Failed to open saved viewer:', err);
                this.showToast(`Failed to load saved scan: ${err.message || err}`, true);
            }
        },

        persistViewSettings: async function () {
            try {
                const snap = await CropperDB.getSnapshot();
                if (snap) {
                    snap.settings = { ...this._viewSettings };
                    snap.faceCount = this._viewerFaces.length;
                    await CropperDB.saveSnapshot(snap);
                }
            } catch (_) {
                // Ignore persistence errors
            }
        },

        computeCropStyle: function (face) {
            const m = Math.max(0, Number(this._viewSettings.marginPct) || 0) / 100;
            const photoW = Math.max(1, face.photoW || 1);
            const photoH = Math.max(1, face.photoH || 1);
            const [x1, y1, x2, y2] = face.bbox;

            const bx = x1 * photoW;
            const by = y1 * photoH;
            const bw = Math.max(1, (x2 - x1) * photoW);
            const bh = Math.max(1, (y2 - y1) * photoH);
            const cx = bx + bw / 2;
            const cy = by + bh / 2;

            // Always square crop fitted to the longest side of the face bounding box
            const side = Math.max(bw, bh) * (1 + 2 * m);
            const cropW = side;
            const cropH = side;

            const imgWPct = (photoW / cropW) * 100;
            const imgHPct = (photoH / cropH) * 100;
            const imgLeftPct = (-(cx - cropW / 2) / cropW) * 100;
            const imgTopPct = (-(cy - cropH / 2) / cropH) * 100;

            return {
                cropW,
                cropH,
                frameStyle: 'width:100%;height:100%;',
                imgStyle: `width:${imgWPct.toFixed(3)}%;height:${imgHPct.toFixed(3)}%;left:${imgLeftPct.toFixed(3)}%;top:${imgTopPct.toFixed(3)}%;`
            };
        },

        sortPeopleList: function (groupedMap) {
            const mode = this._viewSettings.sortPeople || 'count';
            const dir = this._viewSettings.sortPeopleDir === 'asc' ? 1 : -1;

            const stats = this._viewerPeople.map((p) => {
                const list = groupedMap.get(p.clusterId) || [];
                const avgSize = list.length > 0
                    ? list.reduce((s, f) => s + f.facePxW, 0) / list.length
                    : 0;
                const latestTs = list.reduce((mx, f) => Math.max(mx, f.timestampMs || 0), p.lastTs || 0);
                return { person: p, count: list.length, avgSize, latestTs };
            });

            stats.sort((a, b) => {
                let cmp = 0;
                if (mode === 'name') {
                    const an = a.person.name || '\uffff';
                    const bn = b.person.name || '\uffff';
                    cmp = an.localeCompare(bn, undefined, { sensitivity: 'base' });
                } else if (mode === 'count') {
                    cmp = a.count - b.count;
                } else if (mode === 'latest') {
                    cmp = a.latestTs - b.latestTs;
                } else if (mode === 'avgSize') {
                    cmp = a.avgSize - b.avgSize;
                }
                if (cmp === 0) {
                    cmp = (a.person.name || '\uffff').localeCompare(b.person.name || '\uffff');
                }
                return cmp * dir;
            });

            return stats;
        },

        sortFacesList: function (faces) {
            const mode = this._viewSettings.sortPhotos || 'date';
            const dir = this._viewSettings.sortPhotosDir === 'asc' ? 1 : -1;
            const sameMap = this._sameCountMap;
            const copy = [...faces];
            copy.sort((a, b) => {
                let cmp = 0;
                if (mode === 'height') {
                    cmp = (a.facePxH || 0) - (b.facePxH || 0);
                } else if (mode === 'otherPeople') {
                    cmp = (a.otherPeopleCount || 0) - (b.otherPeopleCount || 0);
                } else if (mode === 'sameFace') {
                    const sa = sameMap ? (sameMap.get(`${a.clusterId}|${a.mediaKey}`) || 1) : 1;
                    const sb = sameMap ? (sameMap.get(`${b.clusterId}|${b.mediaKey}`) || 1) : 1;
                    cmp = sa - sb;
                } else {
                    cmp = (a.timestampMs || 0) - (b.timestampMs || 0);
                }
                if (cmp === 0) {
                    cmp = (a.timestampMs || 0) - (b.timestampMs || 0);
                }
                return cmp * dir;
            });
            return copy;
        },

        buildDropdownHtml: function (id, options, selectedValue, ariaLabel) {
            const current = options.find((o) => o.value === selectedValue) || options[0];
            const itemsHtml = options.map((o) => `
                <button type="button" class="gp-fc-dropdown-option ${o.value === current.value ? 'is-selected' : ''}" role="option" aria-selected="${o.value === current.value ? 'true' : 'false'}" data-value="${escapeHtml(o.value)}">
                    <span>${escapeHtml(o.label)}</span>
                </button>
            `).join('');
            return `
                <div class="gp-fc-dropdown" id="${escapeHtml(id)}" data-value="${escapeHtml(current.value)}">
                    <button type="button" class="gp-fc-dropdown-trigger" aria-haspopup="listbox" aria-expanded="false" aria-label="${escapeHtml(ariaLabel)}">
                        <span class="gp-fc-dropdown-value">${escapeHtml(current.label)}</span>
                        <span class="gp-fc-dropdown-caret">${CHEVRON_SVG}</span>
                    </button>
                    <div class="gp-fc-dropdown-menu" role="listbox">${itemsHtml}</div>
                </div>
            `;
        },

        closeAllViewerDropdowns: function (exceptEl = null) {
            if (!this._viewerEl) return;
            this._viewerEl.querySelectorAll('.gp-fc-dropdown.is-open').forEach((dd) => {
                if (dd === exceptEl) return;
                dd.classList.remove('is-open');
                dd.querySelector('.gp-fc-dropdown-trigger')?.setAttribute('aria-expanded', 'false');
            });
        },

        wireDropdown: function (overlay, id, onChange) {
            const dd = overlay.querySelector(`#${id}`);
            if (!dd) return;
            const trigger = dd.querySelector('.gp-fc-dropdown-trigger');
            const valLabel = dd.querySelector('.gp-fc-dropdown-value');
            trigger.addEventListener('click', (e) => {
                e.stopPropagation();
                const willOpen = !dd.classList.contains('is-open');
                this.closeAllViewerDropdowns(willOpen ? dd : null);
                dd.classList.toggle('is-open', willOpen);
                trigger.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
            });
            dd.querySelectorAll('.gp-fc-dropdown-option').forEach((opt) => {
                opt.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const nextVal = opt.getAttribute('data-value');
                    const nextLabel = opt.textContent.trim();
                    dd.setAttribute('data-value', nextVal);
                    if (valLabel) valLabel.textContent = nextLabel;
                    dd.querySelectorAll('.gp-fc-dropdown-option').forEach((o) => {
                        const active = o === opt;
                        o.classList.toggle('is-selected', active);
                        o.setAttribute('aria-selected', active ? 'true' : 'false');
                    });
                    this.closeAllViewerDropdowns();
                    onChange(nextVal);
                });
            });
        },

        // ── Universal Badge Gradient Engine ──────────────────────────
        buildSamePersonCountMap: function () {
            const map = new Map();
            for (const f of this._viewerFaces) {
                const k = `${f.clusterId}|${f.mediaKey}`;
                map.set(k, (map.get(k) || 0) + 1);
            }
            return map;
        },

        recomputeBadgeStats: function () {
            const faces = this._viewerFaces;
            const sameMap = this.buildSamePersonCountMap();
            this._sameCountMap = sameMap;

            const widths = [];
            let minTs = Infinity;
            let maxTs = -Infinity;
            let maxOthers = 0;
            let maxSame = 0;
            const extCounts = new Map();

            for (const f of faces) {
                const h = Number(f.facePxH) || 0;
                if (h > 0) widths.push(h);
                const ts = Number(f.timestampMs) || 0;
                if (ts > 0) {
                    if (ts < minTs) minTs = ts;
                    if (ts > maxTs) maxTs = ts;
                }
                const oth = Number(f.otherPeopleCount) || 0;
                if (oth > maxOthers) maxOthers = oth;
                const extra = Math.max(0, (sameMap.get(`${f.clusterId}|${f.mediaKey}`) || 1) - 1);
                if (extra > maxSame) maxSame = extra;
                if (f.fileExt) {
                    extCounts.set(f.fileExt, (extCounts.get(f.fileExt) || 0) + 1);
                }
            }

            widths.sort((a, b) => a - b);
            const minW = widths.length > 0 ? widths[0] : 0;
            const maxW = widths.length > 0 ? widths[widths.length - 1] : 1;
            const p5 = widths.length > 0 ? widths[Math.floor((widths.length - 1) * 0.05)] : minW;
            const p95 = widths.length > 0 ? widths[Math.floor((widths.length - 1) * 0.95)] : maxW;

            // Sort unique formats by frequency descending: most common -> 1 (green), rarest -> 0 (red)
            const sortedExts = Array.from(extCounts.entries())
                .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
                .map((e) => e[0]);
            const extTMap = new Map();
            if (sortedExts.length === 1) {
                extTMap.set(sortedExts[0], 1);
            } else {
                sortedExts.forEach((ext, i) => {
                    extTMap.set(ext, 1 - (i / (sortedExts.length - 1)));
                });
            }

            this._badgeStats = {
                minW,
                maxW,
                p5,
                p95: Math.max(p5 + 1, p95),
                minTs: Number.isFinite(minTs) ? minTs : 0,
                maxTs: Number.isFinite(maxTs) ? maxTs : 0,
                maxOthers,
                maxSame,
                extTMap
            };
        },

        computeSizeGradientT: function (px) {
            const st = this._badgeStats;
            if (!st) return 0.5;
            const mode = this._sizeScale || 'percentile';
            const val = Math.max(0, Number(px) || 0);
            if (mode === 'linear') {
                const span = Math.max(1, st.maxW - st.minW);
                return Math.max(0, Math.min(1, (val - st.minW) / span));
            }
            if (mode === 'sqrt') {
                const sMin = Math.sqrt(Math.max(0, st.minW));
                const sMax = Math.sqrt(Math.max(1, st.maxW));
                return Math.max(0, Math.min(1, (Math.sqrt(val) - sMin) / Math.max(0.001, sMax - sMin)));
            }
            // 'percentile' (p5–p95)
            const span = Math.max(1, st.p95 - st.p5);
            return Math.max(0, Math.min(1, (val - st.p5) / span));
        },

        getBadgeInfo: function (face, sameCountMap) {
            const mode = this._viewSettings.badgeMode || 'size';
            if (mode === 'none') return { text: '', color: '' };

            const st = this._badgeStats;
            const preset = this._gradientPreset || 'traffic';
            const rev = Boolean(this._gradientReverse);

            if (mode === 'date' || mode === 'datetime') {
                const text = mode === 'date'
                    ? formatDateDMY(face.timestampMs, face.tzOffsetMs)
                    : formatTimeDateDMY(face.timestampMs, face.tzOffsetMs);
                let t = 0.5;
                if (st && st.maxTs > st.minTs && face.timestampMs > 0) {
                    t = (face.timestampMs - st.minTs) / (st.maxTs - st.minTs);
                } else if (face.timestampMs > 0) {
                    t = 1;
                }
                return { text, color: sampleGradientColor(t, preset, rev) };
            }
            if (mode === 'otherPeople') {
                const n = typeof face.otherPeopleCount === 'number' ? face.otherPeopleCount : null;
                if (n === null) return { text: '?', color: '#9aa0a6' };
                const t = (st && st.maxOthers > 0) ? (1 - (n / st.maxOthers)) : 1;
                return { text: `+${n}`, color: sampleGradientColor(t, preset, rev) };
            }
            if (mode === 'samePersonDupes') {
                const sm = sameCountMap || this._sameCountMap;
                const total = sm ? (sm.get(`${face.clusterId}|${face.mediaKey}`) || 1) : 1;
                const extra = Math.max(0, total - 1);
                const t = (st && st.maxSame > 0) ? (1 - (extra / st.maxSame)) : 1;
                return { text: `+${extra}`, color: sampleGradientColor(t, preset, rev) };
            }
            if (mode === 'fileFormat') {
                const ext = face.fileExt || '';
                if (!ext) return { text: '—', color: '#9aa0a6' };
                const t = st && st.extTMap.has(ext) ? st.extTMap.get(ext) : 0.5;
                return { text: ext, color: sampleGradientColor(t, preset, rev) };
            }
            if (mode === 'archive') {
                const archived = Boolean(face.isArchived);
                return {
                    text: archived ? 'ARCH' : 'LIB',
                    color: sampleGradientColor(archived ? 0 : 1, preset, rev)
                };
            }
            // 'size' -> displays face Height (px)
            const h = Number(face.facePxH) || 0;
            const t = this.computeSizeGradientT(h);
            return { text: `${h}px`, color: sampleGradientColor(t, preset, rev) };
        },

        updateLiveBadges: function () {
            if (!this._viewerEl) return;
            const byId = new Map(this._viewerFaces.map((f) => [f.id, f]));
            const badgeNodes = this._viewerEl.querySelectorAll('.gp-fc-card[data-face-id], .gp-fc-group-slot[data-face-id]');
            for (const node of badgeNodes) {
                const face = byId.get(node.getAttribute('data-face-id'));
                if (!face) continue;
                const info = this.getBadgeInfo(face, this._sameCountMap);
                let badge = node.querySelector(':scope > .gp-fc-res-badge');
                if (!info.text) {
                    if (badge) badge.style.display = 'none';
                } else {
                    if (!badge) {
                        badge = document.createElement('span');
                        badge.className = 'gp-fc-res-badge';
                        node.appendChild(badge);
                    }
                    badge.textContent = info.text;
                    badge.style.color = info.color || '';
                    badge.style.display = '';
                }
            }
        },

        // ── Cross-Tab Sync (BroadcastChannel + visibilitychange + Full Refresh) ──
        handleCrossTabSyncEvent: function (evt) {
            if (!evt || evt.type !== 'FACES_REMOVED' || !evt.clusterId || !Array.isArray(evt.mediaKeys)) return;
            if (evt.ts && evt.ts <= this._lastSyncEventTs) return;
            this._lastSyncEventTs = evt.ts || Date.now();
            if (!this._viewerEl) return;

            const mkSet = new Set(evt.mediaKeys);
            const toDelete = this._viewerFaces
                .filter((f) => f.clusterId === evt.clusterId && mkSet.has(f.mediaKey))
                .map((f) => f.id);
            if (toDelete.length === 0) return;

            const delSet = new Set(toDelete);
            this._viewerFaces = this._viewerFaces.filter((f) => !delSet.has(f.id));
            CropperDB.deleteFaceRecords(toDelete).catch(() => {});
            this.persistViewSettings();
            this.refreshSavedSummary();
            this.renderViewerBody();
        },

        syncViewerData: async function ({ full = false, silent = false } = {}) {
            if (this._isSyncing || !this._viewerEl) return;
            this._isSyncing = true;
            this._lastAutoSyncAt = Date.now();

            const refreshBtn = this._viewerEl.querySelector('#gpFcRefreshUrls');
            if (refreshBtn) {
                refreshBtn.classList.add('is-loading');
                refreshBtn.innerHTML = SPINNER_SVG;
            }

            try {
                // 1. Always refresh /people metadata via yQelMe (names, avatars, entityIds, deleted/merged clusters)
                await this.loadAllPeopleClusters();
                let peopleChanged = false;
                const aliveIds = new Set();
                if (this._peopleLoadedFromApi && this._peopleMap.size > 0) {
                    const nextPeople = [];
                    for (const p of this._viewerPeople) {
                        const fresh = this._peopleMap.get(p.clusterId);
                        if (!fresh) {
                            // Cluster merged or deleted in Google Photos
                            peopleChanged = true;
                            continue;
                        }
                        if (fresh.name !== p.name || fresh.avatarBaseUrl !== p.avatarBaseUrl || fresh.entityId !== p.entityId) {
                            peopleChanged = true;
                        }
                        aliveIds.add(p.clusterId);
                        nextPeople.push({
                            ...p,
                            name: fresh.name,
                            avatarBaseUrl: fresh.avatarBaseUrl || p.avatarBaseUrl,
                            avatarUrl: fresh.avatarUrl || p.avatarUrl,
                            accountPair: fresh.accountPair || p.accountPair,
                            entityId: fresh.entityId || p.entityId
                        });
                    }
                    if (nextPeople.length !== this._viewerPeople.length) {
                        this._viewerPeople = nextPeople;
                        const removeFaceIds = this._viewerFaces
                            .filter((f) => !aliveIds.has(f.clusterId))
                            .map((f) => f.id);
                        if (removeFaceIds.length > 0) {
                            const rmSet = new Set(removeFaceIds);
                            this._viewerFaces = this._viewerFaces.filter((f) => !rmSet.has(f.id));
                            await CropperDB.deleteFaceRecords(removeFaceIds).catch(() => {});
                        }
                    } else {
                        this._viewerPeople = nextPeople;
                    }
                }

                // 2. Refresh cluster items via EzkLib (all people on full refresh, only opened clusters on auto-sync)
                const targets = full
                    ? this._viewerPeople.map((p) => p.clusterId)
                    : Array.from(this._openedClustersPendingSync).filter((cid) => this._viewerPeople.some((p) => p.clusterId === cid));

                let removedTotal = 0;
                let updatedTotal = 0;
                const updatedRecords = [];
                const removedIds = [];

                for (const cid of targets) {
                    try {
                        const { items } = await this.fetchClusterMediaItems(cid);
                        const byMk = new Map(items.map((it) => [it.mediaKey, it]));
                        for (const f of this._viewerFaces) {
                            if (f.clusterId !== cid) continue;
                            const fresh = byMk.get(f.mediaKey);
                            if (!fresh) {
                                removedIds.push(f.id);
                            } else if (fresh.baseUrl !== f.baseUrl || Boolean(fresh.isArchived) !== Boolean(f.isArchived)) {
                                f.baseUrl = fresh.baseUrl;
                                f.isArchived = Boolean(fresh.isArchived);
                                if (fresh.dedupKey) f.dedupKey = fresh.dedupKey;
                                updatedRecords.push(f);
                            }
                        }
                        this._openedClustersPendingSync.delete(cid);
                    } catch (err) {
                        logger.warn(`Sync EzkLib failed for [${cid}]:`, err);
                    }
                    await new Promise((r) => setTimeout(r, 40));
                }

                if (removedIds.length > 0) {
                    const rmSet = new Set(removedIds);
                    this._viewerFaces = this._viewerFaces.filter((f) => !rmSet.has(f.id));
                    removedTotal = removedIds.length;
                    await CropperDB.deleteFaceRecords(removedIds).catch(() => {});
                }
                if (updatedRecords.length > 0) {
                    updatedTotal = updatedRecords.length;
                    await CropperDB.putFaces(updatedRecords).catch(() => {});
                }

                if (full || peopleChanged || removedTotal > 0 || updatedTotal > 0) {
                    await CropperDB.saveSnapshot({
                        savedAt: Date.now(),
                        faceCount: this._viewerFaces.length,
                        people: this._viewerPeople,
                        settings: { ...this._viewSettings }
                    }).catch(() => {});
                    await this.refreshSavedSummary();
                    this.syncPeopleToolbarButton();
                    this.renderViewerBody({ resortPeople: full });
                }

                if (!silent) {
                    const parts = [];
                    if (peopleChanged) parts.push('people updated');
                    if (updatedTotal > 0) parts.push(`${updatedTotal} updated`);
                    if (removedTotal > 0) parts.push(`${removedTotal} removed`);
                    this.showToast(parts.length > 0 ? `Synced: ${parts.join(', ')}` : 'Everything is up to date');
                }
            } catch (err) {
                logger.error('Sync failed:', err);
                if (!silent) {
                    this.showToast(`Sync failed: ${err.message || err}`, true);
                }
            } finally {
                this._isSyncing = false;
                if (refreshBtn && document.body.contains(refreshBtn)) {
                    refreshBtn.classList.remove('is-loading');
                    refreshBtn.innerHTML = REFRESH_SVG;
                }
            }
        },

        // ── Viewer Open / Toolbar / Selection Bar ────────────────────
        openViewer: function () {
            this.closeViewer();
            const s = this._viewSettings;
            if (!['date', 'height', 'otherPeople', 'sameFace'].includes(s.sortPhotos)) {
                s.sortPhotos = 'date';
            }
            this._selectedFaceKeys.clear();
            this._lastSelectedFaceRef = null;
            this._peopleOrderIds = [];

            const overlay = document.createElement('div');
            overlay.className = 'gp-fc-viewer-overlay';
            overlay.setAttribute('data-gp-timtools', 'face-cropper');
            overlay.style.setProperty('--fc-card-size', `${s.cardSize}px`);

            overlay.innerHTML = `
                <header class="gp-fc-viewer-header">
                    <div class="gp-fc-header-left">
                        <div class="gp-fc-viewer-title-group">
                            <span class="gp-fc-viewer-icon">${RECENT_ACTORS_SVG}</span>
                            <h1 class="gp-fc-viewer-title">Face Cropper</h1>
                            <span class="gp-fc-viewer-stats" id="gpFcViewerStats"></span>
                        </div>
                        <div class="gp-fc-seg-group" role="tablist" aria-label="View mode">
                            <button type="button" class="gp-fc-seg-btn ${s.viewMode === 'grid' ? 'is-active' : ''}" data-view="grid" title="Grid by person">${GRID_SVG}<span>Grid</span></button>
                            <button type="button" class="gp-fc-seg-btn ${s.viewMode === 'table' ? 'is-active' : ''}" data-view="table" title="One person per row">${TABLE_SVG}<span>Rows</span></button>
                        </div>
                        <div class="gp-fc-ctrl-group gp-fc-left-sliders">
                            <span class="gp-fc-ctrl-label">Margin</span>
                            <input type="range" id="gpFcViewMargin" class="gp-fc-mini-range" min="0" max="100" step="5" value="${s.marginPct}">
                            <span class="gp-fc-mini-val" id="gpFcViewMarginVal">${s.marginPct}%</span>
                        </div>
                        <div class="gp-fc-ctrl-group gp-fc-left-sliders">
                            <span class="gp-fc-ctrl-label">Size</span>
                            <input type="range" id="gpFcViewSize" class="gp-fc-mini-range" min="96" max="220" step="8" value="${s.cardSize}">
                        </div>
                    </div>

                    <div class="gp-fc-header-center" id="gpFcCenterNormal">
                        <div class="gp-fc-ctrl-group">
                            <span class="gp-fc-ctrl-label">People</span>
                            ${this.buildDropdownHtml('gpFcSortPeople', SORT_PEOPLE_OPTIONS, s.sortPeople, 'Sort people')}
                            <button type="button" class="gp-fc-icon-btn ${s.sortPeopleDir === 'asc' ? 'is-asc' : ''}" id="gpFcSortPeopleDir" title="Invert people sort">${SWAP_VERT_SVG}</button>
                        </div>

                        <div class="gp-fc-ctrl-group">
                            <span class="gp-fc-ctrl-label">Faces</span>
                            ${this.buildDropdownHtml('gpFcSortPhotos', SORT_PHOTOS_OPTIONS, s.sortPhotos, 'Sort faces')}
                            <button type="button" class="gp-fc-icon-btn is-horiz ${s.sortPhotosDir === 'asc' ? 'is-asc' : ''}" id="gpFcSortPhotosDir" title="Invert face sort">${SWAP_HORIZ_SVG}</button>
                        </div>

                        <div class="gp-fc-ctrl-group">
                            <span class="gp-fc-ctrl-label">Dupes</span>
                            ${this.buildDropdownHtml('gpFcDupeMode', DUPE_OPTIONS, s.dupeMode || 'separate', 'Duplicate same-cluster faces on one photo')}
                        </div>

                        <div class="gp-fc-ctrl-group">
                            <span class="gp-fc-ctrl-label">Badge</span>
                            ${this.buildDropdownHtml('gpFcBadgeMode', BADGE_OPTIONS, s.badgeMode || 'size', 'Bottom-left badge')}
                        </div>

                        <label class="gp-fc-inline-check" title="Hide photos currently in Archive">
                            <input type="checkbox" id="gpFcHideArchived" ${s.hideArchived ? 'checked' : ''}>
                            <span>Hide archived</span>
                        </label>
                    </div>

                    <div class="gp-fc-header-right">
                        <div class="gp-fc-batch-bar" id="gpFcCenterBatch" style="display:none;">
                            <button type="button" class="gp-fc-clear-btn" id="gpFcBatchClear" title="Clear selection" aria-label="Clear selection">${CLOSE_SVG}</button>
                            <span class="gp-fc-select-count" id="gpFcBatchCount">0 selected</span>
                            <span class="gp-fc-toolbar-sep" aria-hidden="true"></span>
                            <button type="button" class="gp-fc-batch-icon-btn" id="gpFcBatchWrongPerson" title="Wrong person — remove selected from cluster" aria-label="Wrong person">${PERSON_OFF_SVG}</button>
                            <button type="button" class="gp-fc-batch-icon-btn" id="gpFcBatchTrash" title="Move selected to trash" aria-label="Move to trash">${DELETE_SVG}</button>
                            <button type="button" class="gp-fc-batch-icon-btn" id="gpFcBatchAddAlbum" title="Add selected to album" aria-label="Add to album">${ADD_ALBUM_SVG}</button>
                            <button type="button" class="gp-fc-batch-icon-btn" id="gpFcBatchArchive" title="Archive selected" aria-label="Archive">${ARCHIVE_SVG}</button>
                        </div>
                        <button type="button" class="gp-fc-icon-btn" id="gpFcRefreshUrls" title="Sync names, merged clusters, archive status, removed photos &amp; image URLs">${REFRESH_SVG}</button>
                        <button type="button" class="gp-fc-icon-btn" id="gpFcCloseViewer" title="Close (Esc)">${CLOSE_SVG}</button>
                    </div>
                </header>
                <main class="gp-fc-viewer-body" id="gpFcViewerBody"></main>
            `;

            document.documentElement.classList.add('gp-fc-no-scroll');
            document.body.appendChild(overlay);
            this._viewerEl = overlay;

            this.wireViewerControls(overlay);
            this.renderViewerBody();
        },

        closeViewer: function () {
            if (this._gridObserver) {
                this._gridObserver.disconnect();
                this._gridObserver = null;
            }
            this._rowVirtualizers.clear();
            this._selectedFaceKeys.clear();
            this._lastSelectedFaceRef = null;
            if (this._viewerEl) {
                this._viewerEl.remove();
                this._viewerEl = null;
            }
            document.documentElement.classList.remove('gp-fc-no-scroll');
        },

        getSelectedFaceEntries: function () {
            const seen = new Set();
            const entries = [];
            for (const f of this._viewerFaces) {
                const k = `${f.clusterId}|${f.mediaKey}`;
                if (!this._selectedFaceKeys.has(k) || seen.has(k)) continue;
                seen.add(k);
                entries.push(f);
            }
            return entries;
        },

        syncBatchToolbar: function () {
            if (!this._viewerEl) return;
            const count = this._selectedFaceKeys.size;
            const isActive = count > 0;
            this._viewerEl.classList.toggle('is-batch-selecting', isActive);

            const normal = this._viewerEl.querySelector('#gpFcCenterNormal');
            const batch = this._viewerEl.querySelector('#gpFcCenterBatch');
            if (normal) normal.style.display = isActive ? 'none' : '';
            if (batch) batch.style.display = isActive ? 'flex' : 'none';

            // Always sync visual selected state on mounted cards (including when count drops to 0!)
            this._viewerEl.querySelectorAll('.gp-fc-card[data-sel-key]').forEach((card) => {
                card.classList.toggle('is-batch-selected', this._selectedFaceKeys.has(card.getAttribute('data-sel-key')));
            });

            if (!isActive) return;

            const countEl = this._viewerEl.querySelector('#gpFcBatchCount');
            if (countEl) countEl.textContent = `${count} selected`;

            // Majority rule for Archive / Unarchive button
            const selected = this.getSelectedFaceEntries();
            const archivedCount = selected.filter((f) => f.isArchived).length;
            const shouldUnarchive = archivedCount > (selected.length / 2);
            const archBtn = this._viewerEl.querySelector('#gpFcBatchArchive');
            if (archBtn) {
                archBtn.dataset.mode = shouldUnarchive ? 'unarchive' : 'archive';
                archBtn.innerHTML = shouldUnarchive ? UNARCHIVE_SVG : ARCHIVE_SVG;
                archBtn.title = shouldUnarchive
                    ? `Unarchive ${selected.length} selected item(s)`
                    : `Archive ${selected.length} selected item(s)`;
                archBtn.setAttribute('aria-label', shouldUnarchive ? 'Unarchive' : 'Archive');
            }
        },

        toggleFaceSelection: function (clusterId, mediaKey, shiftKey) {
            try {
                window.getSelection?.()?.removeAllRanges();
            } catch (_) {}
            const selKey = `${clusterId}|${mediaKey}`;
            if (shiftKey && this._lastSelectedFaceRef && this._lastSelectedFaceRef.clusterId === clusterId) {
                const row = this._preparedRows.find((r) => r.person.clusterId === clusterId);
                if (row) {
                    const keys = row.entries.map((e) => `${clusterId}|${e.faces[0].mediaKey}`);
                    const idxA = keys.indexOf(`${this._lastSelectedFaceRef.clusterId}|${this._lastSelectedFaceRef.mediaKey}`);
                    const idxB = keys.indexOf(selKey);
                    if (idxA !== -1 && idxB !== -1) {
                        const start = Math.min(idxA, idxB);
                        const end = Math.max(idxA, idxB);
                        for (let i = start; i <= end; i++) {
                            this._selectedFaceKeys.add(keys[i]);
                        }
                        this._lastSelectedFaceRef = { clusterId, mediaKey };
                        this.syncBatchToolbar();
                        return;
                    }
                }
            }

            if (this._selectedFaceKeys.has(selKey)) {
                this._selectedFaceKeys.delete(selKey);
            } else {
                this._selectedFaceKeys.add(selKey);
            }
            this._lastSelectedFaceRef = { clusterId, mediaKey };
            this.syncBatchToolbar();
        },

        clearBatchSelection: function () {
            this._selectedFaceKeys.clear();
            this._lastSelectedFaceRef = null;
            this.syncBatchToolbar();
        },

        wireViewerControls: function (overlay) {
            overlay.querySelectorAll('.gp-fc-seg-btn').forEach((btn) => {
                btn.addEventListener('click', () => {
                    const nextMode = btn.getAttribute('data-view');
                    if (nextMode === this._viewSettings.viewMode) return;
                    this._viewSettings.viewMode = nextMode;
                    overlay.querySelectorAll('.gp-fc-seg-btn').forEach((b) => b.classList.toggle('is-active', b === btn));
                    this.persistViewSettings();
                    this.renderViewerBody();
                });
            });

            this.wireDropdown(overlay, 'gpFcSortPeople', (val) => {
                this._viewSettings.sortPeople = val;
                this.persistViewSettings();
                this.renderViewerBody({ resortPeople: true });
            });

            overlay.querySelector('#gpFcSortPeopleDir').addEventListener('click', (e) => {
                this._viewSettings.sortPeopleDir = this._viewSettings.sortPeopleDir === 'asc' ? 'desc' : 'asc';
                e.currentTarget.classList.toggle('is-asc', this._viewSettings.sortPeopleDir === 'asc');
                this.persistViewSettings();
                this.renderViewerBody({ resortPeople: true });
            });

            this.wireDropdown(overlay, 'gpFcSortPhotos', (val) => {
                this._viewSettings.sortPhotos = val;
                this.persistViewSettings();
                this.renderViewerBody();
            });

            overlay.querySelector('#gpFcSortPhotosDir').addEventListener('click', (e) => {
                this._viewSettings.sortPhotosDir = this._viewSettings.sortPhotosDir === 'asc' ? 'desc' : 'asc';
                e.currentTarget.classList.toggle('is-asc', this._viewSettings.sortPhotosDir === 'asc');
                this.persistViewSettings();
                this.renderViewerBody();
            });

            this.wireDropdown(overlay, 'gpFcDupeMode', (val) => {
                this._viewSettings.dupeMode = val;
                this.persistViewSettings();
                this.renderViewerBody();
            });

            this.wireDropdown(overlay, 'gpFcBadgeMode', (val) => {
                this._viewSettings.badgeMode = val;
                this.persistViewSettings();
                this.updateLiveBadges();
            });

            overlay.querySelector('#gpFcHideArchived').addEventListener('change', (e) => {
                this._viewSettings.hideArchived = Boolean(e.target.checked);
                this.persistViewSettings();
                this.renderViewerBody();
            });

            const marginInput = overlay.querySelector('#gpFcViewMargin');
            const marginVal = overlay.querySelector('#gpFcViewMarginVal');
            marginInput.addEventListener('input', () => {
                this._viewSettings.marginPct = Number(marginInput.value) || 0;
                marginVal.textContent = `${this._viewSettings.marginPct}%`;
                this.updateLiveCropTransforms();
            });
            marginInput.addEventListener('change', () => this.persistViewSettings());

            const sizeInput = overlay.querySelector('#gpFcViewSize');
            sizeInput.addEventListener('input', () => {
                this._viewSettings.cardSize = Number(sizeInput.value) || 140;
                overlay.style.setProperty('--fc-card-size', `${this._viewSettings.cardSize}px`);
                if (this._viewSettings.viewMode === 'table' && this._sizeResizeRafId === null) {
                    this._sizeResizeRafId = requestAnimationFrame(() => {
                        this._sizeResizeRafId = null;
                        if (this._viewerEl && this._viewSettings.viewMode === 'table') {
                            const bodyEl = this._viewerEl.querySelector('#gpFcViewerBody');
                            if (bodyEl) this.renderVirtualizedRowsMode(bodyEl, this._preparedRows);
                        }
                    });
                }
            });
            sizeInput.addEventListener('change', () => {
                this.persistViewSettings();
                if (this._viewSettings.viewMode === 'table') {
                    const bodyEl = overlay.querySelector('#gpFcViewerBody');
                    if (bodyEl) this.renderVirtualizedRowsMode(bodyEl, this._preparedRows);
                }
            });

            // Batch bar actions
            overlay.querySelector('#gpFcBatchClear').addEventListener('click', () => this.clearBatchSelection());
            overlay.querySelector('#gpFcBatchWrongPerson').addEventListener('click', () => this.handleBatchWrongPerson());
            overlay.querySelector('#gpFcBatchTrash').addEventListener('click', () => this.handleBatchTrash());
            overlay.querySelector('#gpFcBatchAddAlbum').addEventListener('click', () => this.handleBatchAddToAlbum());
            overlay.querySelector('#gpFcBatchArchive').addEventListener('click', (e) => {
                const isUnarchive = e.currentTarget.dataset.mode === 'unarchive';
                this.handleBatchArchive(!isUnarchive);
            });

            overlay.querySelector('#gpFcRefreshUrls').addEventListener('click', () => {
                this.syncViewerData({ full: true, silent: false });
            });

            overlay.querySelector('#gpFcCloseViewer').addEventListener('click', () => {
                this.closeViewer();
            });

            // Delegated click & mousedown handlers inside viewer body
            const body = overlay.querySelector('#gpFcViewerBody');
            body.addEventListener('mousedown', (e) => {
                if (e.shiftKey && e.target.closest('.gp-fc-card')) {
                    e.preventDefault();
                }
            });
            body.addEventListener('click', (e) => {
                const editBtn = e.target.closest('.gp-fc-person-edit-btn');
                if (editBtn) {
                    e.preventDefault();
                    e.stopPropagation();
                    const cid = editBtn.getAttribute('data-cluster-id');
                    if (cid) this.openRenameMergeModal(cid);
                    return;
                }

                const personLink = e.target.closest('.gp-fc-person-link, .gp-fc-row-avatar-link');
                if (personLink) {
                    const row = personLink.closest('[data-cluster-id]');
                    const cid = row?.getAttribute('data-cluster-id');
                    if (cid) this._openedClustersPendingSync.add(cid);
                    return;
                }

                const collapseAllBtn = e.target.closest('#gpFcCollapseAll');
                if (collapseAllBtn) {
                    for (const r of this._preparedRows) this._collapsedPeople.add(r.person.clusterId);
                    body.querySelectorAll('.gp-fc-person-section').forEach((sec) => sec.classList.add('is-collapsed'));
                    return;
                }

                const expandAllBtn = e.target.closest('#gpFcExpandAll');
                if (expandAllBtn) {
                    this._collapsedPeople.clear();
                    body.querySelectorAll('.gp-fc-person-section').forEach((sec) => sec.classList.remove('is-collapsed'));
                    return;
                }

                const collapseBtn = e.target.closest('.gp-fc-section-toggle');
                if (collapseBtn) {
                    const cid = collapseBtn.getAttribute('data-cluster-id');
                    const sec = collapseBtn.closest('.gp-fc-person-section');
                    if (this._collapsedPeople.has(cid)) {
                        this._collapsedPeople.delete(cid);
                        sec?.classList.remove('is-collapsed');
                    } else {
                        this._collapsedPeople.add(cid);
                        sec?.classList.add('is-collapsed');
                    }
                    return;
                }

                const checkBtn = e.target.closest('.gp-fc-card-check-btn');
                if (checkBtn) {
                    e.preventDefault();
                    e.stopPropagation();
                    const card = checkBtn.closest('.gp-fc-card');
                    const cid = card?.getAttribute('data-cluster-id');
                    const mk = card?.getAttribute('data-media-key');
                    if (cid && mk) this.toggleFaceSelection(cid, mk, e.shiftKey);
                    return;
                }

                const removeBtn = e.target.closest('.gp-fc-card-remove-btn');
                if (removeBtn) {
                    e.preventDefault();
                    e.stopPropagation();
                    if (this._selectedFaceKeys.size > 0) return;
                    const card = removeBtn.closest('.gp-fc-card');
                    const faceId = card?.getAttribute('data-face-id');
                    if (faceId) {
                        this.handleRemoveCropFace(faceId, removeBtn, card);
                    }
                    return;
                }

                const card = e.target.closest('.gp-fc-card');
                if (card) {
                    const cid = card.getAttribute('data-cluster-id');
                    const mk = card.getAttribute('data-media-key');
                    // When batch selection mode is active, clicking ANYWHERE on a card toggles selection
                    if (this._selectedFaceKeys.size > 0 && cid && mk) {
                        e.preventDefault();
                        e.stopPropagation();
                        this.toggleFaceSelection(cid, mk, e.shiftKey);
                        return;
                    }
                    if (cid) this._openedClustersPendingSync.add(cid);
                    const url = card.getAttribute('data-photo-url');
                    if (url) {
                        window.open(url, '_blank', 'noopener,noreferrer');
                    }
                }
            });
        },

        updateLiveCropTransforms: function () {
            if (!this._viewerEl) return;
            const byId = new Map(this._viewerFaces.map((f) => [f.id, f]));
            const nodes = this._viewerEl.querySelectorAll('.gp-fc-card[data-face-id], .gp-fc-group-slot[data-face-id]');
            for (const node of nodes) {
                const face = byId.get(node.getAttribute('data-face-id'));
                if (!face) continue;
                const crop = this.computeCropStyle(face);
                const frame = node.querySelector('.gp-fc-crop-frame');
                const img = node.querySelector('.gp-fc-crop-img');
                if (frame) frame.setAttribute('style', crop.frameStyle);
                if (img) img.setAttribute('style', crop.imgStyle);
            }
        },

        groupFacesByMode: function (sortedFaces) {
            const mode = this._viewSettings.dupeMode || 'separate';
            if (mode === 'separate') {
                return sortedFaces.map((f) => ({ type: 'single', faces: [f] }));
            }

            const byMedia = new Map();
            const order = [];
            for (const f of sortedFaces) {
                if (!byMedia.has(f.mediaKey)) {
                    byMedia.set(f.mediaKey, []);
                    order.push(f.mediaKey);
                }
                byMedia.get(f.mediaKey).push(f);
            }

            const result = [];
            for (const mk of order) {
                const list = byMedia.get(mk);
                if (mode === 'largest') {
                    let best = list[0];
                    for (let i = 1; i < list.length; i++) {
                        if ((list[i].facePxW * list[i].facePxH) > (best.facePxW * best.facePxH)) best = list[i];
                    }
                    result.push({ type: 'single', faces: [best] });
                } else if (mode === 'smallest') {
                    let best = list[0];
                    for (let i = 1; i < list.length; i++) {
                        if ((list[i].facePxW * list[i].facePxH) < (best.facePxW * best.facePxH)) best = list[i];
                    }
                    result.push({ type: 'single', faces: [best] });
                } else {
                    if (list.length === 1) {
                        result.push({ type: 'single', faces: list });
                    } else {
                        result.push({ type: 'group', faces: list });
                    }
                }
            }
            return result;
        },

        getEntrySpan: function (entry) {
            return entry.type === 'group' ? entry.faces.length : 1;
        },

        buildFaceCardHtml: function (face, personUrlPrefix, sameCountMap) {
            const crop = this.computeCropStyle(face);
            const imgUrl = formatFacePhotoUrl(face.baseUrl, crop.cropW, crop.cropH, face.photoW, face.photoH);
            const badge = this.getBadgeInfo(face, sameCountMap);
            const badgeHtml = badge.text
                ? `<span class="gp-fc-res-badge" style="color:${badge.color || ''}">${escapeHtml(badge.text)}</span>`
                : `<span class="gp-fc-res-badge" style="display:none;"></span>`;
            const dateTitle = formatDateDMY(face.timestampMs, face.tzOffsetMs);
            const photoUrl = personUrlPrefix ? `${personUrlPrefix}/photo/${face.mediaKey}` : '';
            const selKey = `${face.clusterId}|${face.mediaKey}`;
            const isSel = this._selectedFaceKeys.has(selKey);
            const tooltip = `${face.facePxW}×${face.facePxH} px${dateTitle ? ` · ${dateTitle}` : ''}`;

            return `
                <div class="gp-fc-card ${isSel ? 'is-batch-selected' : ''}" data-face-id="${escapeHtml(face.id)}" data-cluster-id="${escapeHtml(face.clusterId)}" data-media-key="${escapeHtml(face.mediaKey)}" data-sel-key="${escapeHtml(selKey)}" data-photo-url="${escapeHtml(photoUrl)}" title="${escapeHtml(tooltip)}">
                    <div class="gp-fc-card-inner">
                        <div class="gp-fc-crop-frame" style="${crop.frameStyle}">
                            <img class="gp-fc-crop-img" src="${escapeHtml(imgUrl)}" style="${crop.imgStyle}" loading="lazy" decoding="async" alt="">
                        </div>
                    </div>
                    ${badgeHtml}
                    <button type="button" class="gp-fc-card-check-btn" title="Select photo" aria-label="Select photo">${CHECK_SVG}</button>
                    <button type="button" class="gp-fc-card-remove-btn" title="Wrong person — remove from cluster" aria-label="Wrong person">${PERSON_OFF_SVG}</button>
                </div>
            `;
        },

        buildFaceGroupHtml: function (faces, personUrlPrefix, sameCountMap) {
            const lead = faces[0];
            const photoUrl = personUrlPrefix ? `${personUrlPrefix}/photo/${lead.mediaKey}` : '';
            const selKey = `${lead.clusterId}|${lead.mediaKey}`;
            const isSel = this._selectedFaceKeys.has(selKey);
            const slotsHtml = faces.map((face) => {
                const crop = this.computeCropStyle(face);
                const imgUrl = formatFacePhotoUrl(face.baseUrl, crop.cropW, crop.cropH, face.photoW, face.photoH);
                const badge = this.getBadgeInfo(face, sameCountMap);
                const badgeHtml = badge.text
                    ? `<span class="gp-fc-res-badge" style="color:${badge.color || ''}">${escapeHtml(badge.text)}</span>`
                    : `<span class="gp-fc-res-badge" style="display:none;"></span>`;
                return `
                    <div class="gp-fc-group-slot" data-face-id="${escapeHtml(face.id)}">
                        <div class="gp-fc-crop-frame" style="${crop.frameStyle}">
                            <img class="gp-fc-crop-img" src="${escapeHtml(imgUrl)}" style="${crop.imgStyle}" loading="lazy" decoding="async" alt="">
                        </div>
                        ${badgeHtml}
                    </div>
                `;
            }).join('');

            const spanCount = faces.length;
            return `
                <div class="gp-fc-card is-group ${isSel ? 'is-batch-selected' : ''}" data-face-id="${escapeHtml(lead.id)}" data-cluster-id="${escapeHtml(lead.clusterId)}" data-media-key="${escapeHtml(lead.mediaKey)}" data-sel-key="${escapeHtml(selKey)}" data-photo-url="${escapeHtml(photoUrl)}" style="--fc-group-count:${spanCount};grid-column:span ${spanCount};" title="${spanCount} faces assigned to this person on the same photo">
                    <div class="gp-fc-card-inner"><div class="gp-fc-group-inner">${slotsHtml}</div></div>
                    <span class="gp-fc-group-tag">${faces.length}×</span>
                    <button type="button" class="gp-fc-card-check-btn" title="Select photo" aria-label="Select photo">${CHECK_SVG}</button>
                    <button type="button" class="gp-fc-card-remove-btn" title="Wrong person — remove photo from cluster" aria-label="Wrong person">${PERSON_OFF_SVG}</button>
                </div>
            `;
        },

        // ── Prepare Cached Rows + Virtualized Rendering ──────────────
        prepareViewerRows: function (resortPeople = false) {
            this.recomputeBadgeStats();
            const hideArchived = Boolean(this._viewSettings.hideArchived);
            const grouped = new Map();
            let visibleFacesTotal = 0;

            for (const f of this._viewerFaces) {
                if (hideArchived && f.isArchived) continue;
                visibleFacesTotal++;
                if (!grouped.has(f.clusterId)) grouped.set(f.clusterId, []);
                grouped.get(f.clusterId).push(f);
            }

            let sortedPeople = this.sortPeopleList(grouped);
            if (!resortPeople && this._peopleOrderIds.length > 0) {
                const rank = new Map(this._peopleOrderIds.map((id, idx) => [id, idx]));
                sortedPeople.sort((a, b) => {
                    const ra = rank.has(a.person.clusterId) ? rank.get(a.person.clusterId) : Infinity;
                    const rb = rank.has(b.person.clusterId) ? rank.get(b.person.clusterId) : Infinity;
                    return ra - rb;
                });
            } else {
                this._peopleOrderIds = sortedPeople.map((s) => s.person.clusterId);
            }

            const rows = [];
            for (const stat of sortedPeople) {
                const rawFaces = grouped.get(stat.person.clusterId) || [];
                if (hideArchived && rawFaces.length === 0) continue;
                const sorted = this.sortFacesList(rawFaces);
                const entries = this.groupFacesByMode(sorted);
                rows.push({ ...stat, entries });
            }

            this._preparedRows = rows;
            return { rows, visibleFacesTotal };
        },

        getPersonPrefixCached: function (cid) {
            if (!this._urlPrefixCache.has(cid)) {
                this._urlPrefixCache.set(cid, buildPersonSearchUrl(cid) || '');
            }
            return this._urlPrefixCache.get(cid);
        },

        renderViewerBody: function ({ resortPeople = false } = {}) {
            if (!this._viewerEl) return;
            const body = this._viewerEl.querySelector('#gpFcViewerBody');
            const statsEl = this._viewerEl.querySelector('#gpFcViewerStats');
            if (!body) return;

            if (this._gridObserver) {
                this._gridObserver.disconnect();
                this._gridObserver = null;
            }
            this._rowVirtualizers.clear();

            const { rows, visibleFacesTotal } = this.prepareViewerRows(resortPeople);
            if (statsEl) {
                statsEl.textContent = `${visibleFacesTotal.toLocaleString()} ${visibleFacesTotal === 1 ? 'item' : 'items'} · ${rows.length} people`;
            }

            if (rows.length === 0) {
                body.className = 'gp-fc-viewer-body';
                body.innerHTML = `<div class="gp-fc-empty">${this._viewSettings.hideArchived ? 'No non-archived items to display.' : 'No people to display.'}</div>`;
                this.syncBatchToolbar();
                return;
            }

            if (this._viewSettings.viewMode === 'table') {
                this.renderVirtualizedRowsMode(body, rows);
            } else {
                this.renderLazyGridMode(body, rows);
            }
            this.syncBatchToolbar();
        },

        // True 2D virtualization for Rows mode (vertical windowing + horizontal windowing on long rows)
        renderVirtualizedRowsMode: function (body, rows) {
            const cardSize = Number(this._viewSettings.cardSize) || 140;
            const gap = 8;
            const rowHeight = Math.max(cardSize + 18, 126);
            const totalHeight = rows.length * rowHeight;

            body.className = 'gp-fc-viewer-body is-table';
            body.innerHTML = `<div class="gp-fc-vtable-spacer" style="height:${totalHeight}px;"></div>`;
            const spacer = body.querySelector('.gp-fc-vtable-spacer');
            const mountedRows = new Map(); // rowIndex -> rowEl

            const renderRowCardsWindow = (rowEl, rowData, viewLeft, viewWidth) => {
                const facesEl = rowEl.querySelector('.gp-fc-col-faces');
                if (!facesEl) return;
                const entries = rowData.entries;
                if (entries.length === 0) {
                    facesEl.innerHTML = '<span class="gp-fc-no-faces">No faces</span>';
                    return;
                }

                // Compute X offsets once per row
                if (!rowData._offsets || rowData._offsetsSize !== cardSize) {
                    const offsets = new Array(entries.length);
                    let x = 0;
                    for (let i = 0; i < entries.length; i++) {
                        const span = this.getEntrySpan(entries[i]);
                        const w = span * cardSize + (span - 1) * gap;
                        offsets[i] = { x, w };
                        x += w + gap;
                    }
                    rowData._offsets = offsets;
                    rowData._totalFacesW = Math.max(0, x - gap);
                    rowData._offsetsSize = cardSize;
                }

                const totalW = rowData._totalFacesW;
                facesEl.style.width = `${totalW}px`;
                facesEl.style.height = `${cardSize}px`;

                // Use windowing for rows > 20 entries
                const prefix = this.getPersonPrefixCached(rowData.person.clusterId);
                const startX = Math.max(0, viewLeft - 136 - cardSize * 4);
                const endX = viewLeft + viewWidth + cardSize * 4;

                let html = '';
                const offsets = rowData._offsets;
                const shouldWindow = entries.length > 20;
                for (let i = 0; i < entries.length; i++) {
                    const { x, w } = offsets[i];
                    if (shouldWindow && (x + w < startX || x > endX)) continue;
                    const e = entries[i];
                    const inner = e.type === 'group'
                        ? this.buildFaceGroupHtml(e.faces, prefix, this._sameCountMap)
                        : this.buildFaceCardHtml(e.faces[0], prefix, this._sameCountMap);
                    html += `<div class="gp-fc-vslot" style="left:${x}px;width:${w}px;">${inner}</div>`;
                }
                facesEl.innerHTML = html;
            };

            const mountRow = (idx) => {
                const rowData = rows[idx];
                const { person, count } = rowData;
                const prefix = this.getPersonPrefixCached(person.clusterId);
                const name = person.name || 'Unnamed face';
                const nameStyle = person.name ? '' : ` style="color:${escapeHtml(this._unnamedColor || '#FF5252')}"`;
                const avatarUrl = person.avatarUrl || (person.avatarBaseUrl ? formatAvatarUrl(person.avatarBaseUrl, 128) : '');

                const rowEl = document.createElement('div');
                rowEl.className = 'gp-fc-table-row is-virtual';
                rowEl.dataset.clusterId = person.clusterId;
                rowEl.style.top = `${idx * rowHeight}px`;
                rowEl.style.height = `${rowHeight}px`;
                rowEl.innerHTML = `
                    <div class="gp-fc-col-person">
                        <a class="gp-fc-row-avatar-link" href="${escapeHtml(prefix)}" target="_blank" rel="noopener noreferrer" title="Open ${escapeHtml(name)} in Google Photos">
                            <div class="gp-fc-row-avatar" style="background-image: url('${escapeHtml(avatarUrl)}')"></div>
                        </a>
                        <div class="gp-fc-row-name-wrap">
                            <a class="gp-fc-person-link gp-fc-row-name" href="${escapeHtml(prefix)}" target="_blank" rel="noopener noreferrer" title="${escapeHtml(name)}"${nameStyle}>${escapeHtml(name)}</a>
                            <button type="button" class="gp-fc-person-edit-btn" data-cluster-id="${escapeHtml(person.clusterId)}" title="Rename or merge cluster" aria-label="Rename or merge">${EDIT_SVG}</button>
                        </div>
                        <span class="gp-fc-person-meta">${count} ${count === 1 ? 'item' : 'items'}</span>
                    </div>
                    <div class="gp-fc-col-faces is-virtual"></div>
                `;
                spacer.appendChild(rowEl);
                mountedRows.set(idx, rowEl);
                renderRowCardsWindow(rowEl, rowData, body.scrollLeft, body.clientWidth || window.innerWidth);
            };

            const syncVisibleWindow = () => {
                const sTop = body.scrollTop;
                const vH = body.clientHeight || window.innerHeight;
                const sLeft = body.scrollLeft;
                const vW = body.clientWidth || window.innerWidth;
                const overscan = 3;
                const first = Math.max(0, Math.floor(sTop / rowHeight) - overscan);
                const last = Math.min(rows.length - 1, Math.ceil((sTop + vH) / rowHeight) + overscan);

                for (const [idx, el] of mountedRows.entries()) {
                    if (idx < first || idx > last) {
                        el.remove();
                        mountedRows.delete(idx);
                    }
                }
                for (let i = first; i <= last; i++) {
                    if (!mountedRows.has(i)) {
                        mountRow(i);
                    } else if (rows[i].entries.length > 20) {
                        renderRowCardsWindow(mountedRows.get(i), rows[i], sLeft, vW);
                    }
                }
            };

            if (body._fcScrollHandler) {
                body.removeEventListener('scroll', body._fcScrollHandler);
            }
            body._fcScrollHandler = () => {
                if (this._vScrollRafId !== null) return;
                this._vScrollRafId = requestAnimationFrame(() => {
                    this._vScrollRafId = null;
                    if (this._viewerEl && this._viewSettings.viewMode === 'table') {
                        syncVisibleWindow();
                    }
                });
            };
            body.addEventListener('scroll', body._fcScrollHandler, { passive: true });
            syncVisibleWindow();
        },

        // Lazy section rendering via IntersectionObserver for Grid mode
        renderLazyGridMode: function (body, rows) {
            body.className = 'gp-fc-viewer-body is-grid';
            body.innerHTML = '';

            const observer = new IntersectionObserver((entries) => {
                for (const ent of entries) {
                    if (!ent.isIntersecting) continue;
                    const sec = ent.target;
                    if (sec.dataset.hydrated === '1') continue;
                    const idx = Number(sec.dataset.rowIdx);
                    const rowData = rows[idx];
                    if (!rowData) continue;
                    sec.dataset.hydrated = '1';
                    const grid = sec.querySelector('.gp-fc-grid');
                    if (grid) {
                        const prefix = this.getPersonPrefixCached(rowData.person.clusterId);
                        grid.innerHTML = rowData.entries.map((e) =>
                            e.type === 'group'
                                ? this.buildFaceGroupHtml(e.faces, prefix, this._sameCountMap)
                                : this.buildFaceCardHtml(e.faces[0], prefix, this._sameCountMap)
                        ).join('') || '<span class="gp-fc-no-faces">No faces found in this cluster.</span>';
                    }
                    observer.unobserve(sec);
                }
            }, { root: body, rootMargin: '600px 0px' });
            this._gridObserver = observer;

            const frag = document.createDocumentFragment();
            const controlsRow = document.createElement('div');
            controlsRow.className = 'gp-fc-grid-controls';
            controlsRow.innerHTML = `
                <button type="button" class="gp-fc-grid-ctrl-btn" id="gpFcCollapseAll" title="Collapse all clusters">${COLLAPSE_ALL_SVG}<span>Collapse all</span></button>
                <button type="button" class="gp-fc-grid-ctrl-btn" id="gpFcExpandAll" title="Expand all clusters">${EXPAND_ALL_SVG}<span>Expand all</span></button>
            `;
            frag.appendChild(controlsRow);

            rows.forEach(({ person, count, latestTs }, idx) => {
                const prefix = this.getPersonPrefixCached(person.clusterId);
                const name = person.name || 'Unnamed face';
                const nameStyle = person.name ? '' : ` style="color:${escapeHtml(this._unnamedColor || '#FF5252')}"`;
                const avatarUrl = person.avatarUrl || (person.avatarBaseUrl ? formatAvatarUrl(person.avatarBaseUrl, 128) : '');
                const collapsed = this._collapsedPeople.has(person.clusterId);

                const sec = document.createElement('section');
                sec.className = `gp-fc-person-section ${collapsed ? 'is-collapsed' : ''}`;
                sec.dataset.clusterId = person.clusterId;
                sec.dataset.rowIdx = String(idx);
                sec.innerHTML = `
                    <div class="gp-fc-section-header">
                        <button type="button" class="gp-fc-section-toggle" data-cluster-id="${escapeHtml(person.clusterId)}" aria-label="Collapse/expand">${CHEVRON_SVG}</button>
                        <div class="gp-fc-section-avatar" style="background-image: url('${escapeHtml(avatarUrl)}')"></div>
                        <a class="gp-fc-person-link" href="${escapeHtml(prefix)}" target="_blank" rel="noopener noreferrer"${nameStyle}>${escapeHtml(name)}</a>
                        <button type="button" class="gp-fc-person-edit-btn" data-cluster-id="${escapeHtml(person.clusterId)}" title="Rename or merge cluster" aria-label="Rename or merge">${EDIT_SVG}</button>
                        <span class="gp-fc-person-meta">${count} ${count === 1 ? 'item' : 'items'}${latestTs ? ` · latest ${escapeHtml(formatShortDate(latestTs))}` : ''}</span>
                    </div>
                    <div class="gp-fc-grid"></div>
                `;
                frag.appendChild(sec);
                observer.observe(sec);
            });
            body.appendChild(frag);
        },

        // ── Inline Rename / Merge Cluster Modal (fJT8fe) ─────────────
        openRenameMergeModal: async function (clusterId) {
            const person = this._viewerPeople.find((p) => p.clusterId === clusterId);
            if (!person) return;

            if (!this._peopleLoadedFromApi) {
                await this.loadAllPeopleClusters();
            }

            const candidates = this._peopleList.filter((p) => p.clusterId !== clusterId && p.name);
            const currentName = person.name || '';
            const sampleMediaKeys = Array.from(new Set(
                this._viewerFaces.filter((f) => f.clusterId === clusterId).map((f) => f.mediaKey)
            )).slice(0, 6);

            const avatar = person.avatarUrl || (person.avatarBaseUrl ? formatAvatarUrl(person.avatarBaseUrl, 128) : '');
            const overlay = document.createElement('div');
            overlay.className = 'gp-fc-modal-overlay is-top';
            overlay.setAttribute('data-gp-timtools', 'face-cropper');
            overlay.innerHTML = `
                <div class="gp-fc-modal-box is-compact" role="dialog" aria-modal="true">
                    <div class="gp-fc-modal-header">
                        <div class="gp-fc-confirm-avatar gp-fc-rm-avatar" style="background-image: url('${escapeHtml(avatar)}')"></div>
                        <div>
                            <h2 class="gp-fc-modal-title">Rename or merge</h2>
                            <p class="gp-fc-modal-subtitle">${escapeHtml(currentName || 'Unnamed face')}</p>
                        </div>
                    </div>

                    <div class="gp-fc-rm-body">
                        <label class="gp-fc-rm-label" for="gpFcRmInput">New name (or search existing person to merge)</label>
                        <input type="text" id="gpFcRmInput" class="gp-fc-rm-input" value="${escapeHtml(currentName)}" placeholder="Enter name...">
                        <div class="gp-fc-rm-matches" id="gpFcRmMatches"></div>
                    </div>

                    <div class="gp-fc-modal-footer">
                        <button type="button" class="gp-fc-pill-btn is-ghost" data-action="cancel">Cancel</button>
                        <button type="button" class="gp-fc-pill-btn is-primary" data-action="rename">Rename</button>
                    </div>
                </div>
            `;

            const input = overlay.querySelector('#gpFcRmInput');
            const matchesEl = overlay.querySelector('#gpFcRmMatches');
            const renameBtn = overlay.querySelector('[data-action="rename"]');

            const renderMatches = (query) => {
                const q = query.trim().toLowerCase();
                const list = q
                    ? candidates.filter((c) => c.name.toLowerCase().includes(q)).slice(0, 20)
                    : candidates.slice(0, 12);
                if (list.length === 0) {
                    matchesEl.innerHTML = '<div class="gp-fc-rm-empty">No matching existing clusters</div>';
                    return;
                }
                matchesEl.innerHTML = list.map((c) => `
                    <button type="button" class="gp-fc-rm-match" data-target-id="${escapeHtml(c.clusterId)}">
                        <div class="gp-fc-confirm-avatar" style="background-image: url('${escapeHtml(c.avatarUrl)}')"></div>
                        <span class="gp-fc-rm-match-name">${escapeHtml(c.name)}</span>
                        <span class="gp-fc-rm-match-tag">Merge</span>
                    </button>
                `).join('');
            };

            renderMatches(currentName);
            input.addEventListener('input', () => renderMatches(input.value));

            // Refresh people list in background so renames from other tabs appear immediately
            this.loadAllPeopleClusters().then((ok) => {
                if (ok && document.body.contains(overlay)) {
                    const freshCandidates = this._peopleList.filter((p) => p.clusterId !== clusterId && p.name);
                    candidates.length = 0;
                    candidates.push(...freshCandidates);
                    renderMatches(input.value);
                }
            }).catch(() => {});

            const cleanup = () => {
                window.removeEventListener('keydown', keyHandler, true);
                overlay.remove();
                this._activeConfirmEl = null;
            };

            const keyHandler = (e) => {
                if (e.key === 'Escape') {
                    e.preventDefault();
                    e.stopPropagation();
                    cleanup();
                } else {
                    e.stopPropagation();
                }
            };
            window.addEventListener('keydown', keyHandler, true);
            this._activeConfirmEl = overlay;

            const executeRename = async () => {
                const nextName = input.value.trim();
                if (!nextName) return;
                renameBtn.disabled = true;
                renameBtn.textContent = 'Saving...';
                try {
                    const payload = [
                        [clusterId],
                        nextName,
                        null,
                        null,
                        null,
                        sampleMediaKeys.map((k) => [k])
                    ];
                    const res = await window.TimTools.API.makeRequest('fJT8fe', payload, this.getPersonPrefixCached(clusterId).replace(window.location.origin, ''));
                    if (res === null) {
                        throw new Error('Server rejected rename (null RPC response)');
                    }
                    person.name = nextName;
                    const cached = this._peopleMap.get(clusterId);
                    if (cached) cached.name = nextName;
                    await CropperDB.saveSnapshot({
                        savedAt: Date.now(),
                        faceCount: this._viewerFaces.length,
                        people: this._viewerPeople,
                        settings: { ...this._viewSettings }
                    }).catch(() => {});
                    this.renderViewerBody();
                    this.showToast(`Renamed to "${nextName}"`);
                    cleanup();
                } catch (err) {
                    logger.error('Failed to rename cluster:', err);
                    this.showToast(`Rename failed: ${err.message || err}`, true);
                    renameBtn.disabled = false;
                    renameBtn.textContent = 'Rename';
                }
            };

            const executeMerge = async (targetClusterId) => {
                const target = this._peopleMap.get(targetClusterId) || this._viewerPeople.find((p) => p.clusterId === targetClusterId);
                if (!target) return;
                if (!target.entityId) {
                    this.showToast(`Cannot merge into "${target.name}": missing entityId`, true);
                    return;
                }
                const ok = await this.showSimpleConfirmModal(
                    'Merge clusters?',
                    `Merge <b>${escapeHtml(currentName || 'Unnamed face')}</b> into <b>${escapeHtml(target.name)}</b>?`,
                    'Merge'
                );
                if (!ok) return;

                try {
                    const targetRef = target.accountPair ? [target.entityId, target.accountPair] : [target.entityId];
                    const payload = [
                        [clusterId],
                        null,
                        null,
                        targetRef,
                        null,
                        sampleMediaKeys.map((k) => [k])
                    ];
                    const res = await window.TimTools.API.makeRequest('fJT8fe', payload, this.getPersonPrefixCached(clusterId).replace(window.location.origin, ''));
                    if (res === null) {
                        throw new Error('Server rejected merge (null RPC response)');
                    }

                    // Remove merged source cluster from viewer & IndexedDB (and trigger sync if target is also open)
                    this._viewerPeople = this._viewerPeople.filter((p) => p.clusterId !== clusterId);
                    const rmIds = this._viewerFaces.filter((f) => f.clusterId === clusterId).map((f) => f.id);
                    const rmSet = new Set(rmIds);
                    this._viewerFaces = this._viewerFaces.filter((f) => !rmSet.has(f.id));
                    await CropperDB.deleteFaceRecords(rmIds).catch(() => {});
                    await CropperDB.saveSnapshot({
                        savedAt: Date.now(),
                        faceCount: this._viewerFaces.length,
                        people: this._viewerPeople,
                        settings: { ...this._viewSettings }
                    }).catch(() => {});
                    await this.refreshSavedSummary();
                    this.renderViewerBody();
                    this.showToast(`Merged into "${target.name}"`);
                    cleanup();
                } catch (err) {
                    logger.error('Failed to merge clusters:', err);
                    this.showToast(`Merge failed: ${err.message || err}`, true);
                }
            };

            overlay.addEventListener('click', (e) => {
                if (e.target === overlay) return cleanup();
                const matchBtn = e.target.closest('.gp-fc-rm-match');
                if (matchBtn) {
                    executeMerge(matchBtn.getAttribute('data-target-id'));
                    return;
                }
                const action = e.target.closest('[data-action]')?.getAttribute('data-action');
                if (action === 'cancel') cleanup();
                if (action === 'rename') executeRename();
            });

            document.body.appendChild(overlay);
            input.focus();
            input.select();
        },

        // ── Batch Selection Actions (Wrong person / Trash / Album / Archive) ──
        handleBatchWrongPerson: async function () {
            const selected = this.getSelectedFaceEntries();
            if (selected.length === 0) return;

            const ok = await this.showSimpleConfirmModal(
                'Wrong person?',
                `Remove <b>${selected.length}</b> selected photo${selected.length === 1 ? '' : 's'} from their assigned cluster(s)?<br><small>Google Photos has no undo for this action.</small>`,
                'Remove',
                true
            );
            if (!ok) return;

            // Group by clusterId for batched h0xYQd calls
            const byCluster = new Map();
            for (const f of selected) {
                if (!byCluster.has(f.clusterId)) byCluster.set(f.clusterId, []);
                byCluster.get(f.clusterId).push(f);
            }

            const removedPairKeys = new Set();
            let removedCount = 0;
            let failedCount = 0;
            const BATCH = 25;

            for (const [cid, list] of byCluster.entries()) {
                for (let i = 0; i < list.length; i += BATCH) {
                    const chunk = list.slice(i, i + BATCH);
                    const dedupKeys = [];
                    const mediaKeys = [];
                    for (const f of chunk) {
                        const dk = f.dedupKey || await this.resolveDedupKeyFallback(f.mediaKey);
                        if (dk) {
                            dedupKeys.push(dk);
                            mediaKeys.push(f.mediaKey);
                        } else {
                            failedCount++;
                        }
                    }
                    if (mediaKeys.length === 0) continue;
                    try {
                        const res = await window.TimTools.API.makeRequest('h0xYQd', [
                            null,
                            dedupKeys,
                            mediaKeys,
                            [1, [[1]]],
                            [null, [[[[[null, cid]]]]]]
                        ]);
                        if (res === null) throw new Error('null RPC response');
                        for (const mk of mediaKeys) removedPairKeys.add(`${cid}|${mk}`);
                        removedCount += mediaKeys.length;
                    } catch (err) {
                        logger.error('Batch h0xYQd failed:', err);
                        failedCount += mediaKeys.length;
                    }
                }
            }

            if (removedPairKeys.size > 0) {
                const delIds = this._viewerFaces
                    .filter((f) => removedPairKeys.has(`${f.clusterId}|${f.mediaKey}`))
                    .map((f) => f.id);
                const delSet = new Set(delIds);
                this._viewerFaces = this._viewerFaces.filter((f) => !delSet.has(f.id));
                await CropperDB.deleteFaceRecords(delIds).catch(() => {});
                await this.persistViewSettings();
                await this.refreshSavedSummary();
            }

            this.clearBatchSelection();
            this.renderViewerBody();
            this.showToast(`Removed ${removedCount} photo(s)${failedCount ? ` (${failedCount} failed)` : ''}`, removedCount === 0);
        },

        handleBatchTrash: async function () {
            const selected = this.getSelectedFaceEntries();
            if (selected.length === 0) return;

            const n = selected.length;
            const ok = await this.showSimpleConfirmModal(
                `Move ${n} ${n === 1 ? 'item' : 'items'} to trash?`,
                `${n === 1 ? 'It’ll' : 'They’ll'} be removed from your Google Account and devices with backup turned on. Deleted items will be in trash for 30 days.`,
                'Move to trash',
                true,
                DELETE_SVG
            );
            if (!ok) return;

            const pairs = [];
            let failedCount = 0;

            for (const f of selected) {
                const dk = f.dedupKey || await this.resolveDedupKeyFallback(f.mediaKey);
                if (dk) {
                    f.dedupKey = dk;
                    pairs.push({ dedupKey: dk, mediaKey: f.mediaKey });
                } else {
                    failedCount++;
                }
            }
            if (pairs.length === 0) {
                this.showToast('Could not resolve photo keys for Trash', true);
                return;
            }

            try {
                const CHUNK = 50;
                const okSet = new Set();
                for (let i = 0; i < pairs.length; i += CHUNK) {
                    const chunk = pairs.slice(i, i + CHUNK);
                    const res = await window.TimTools.API.makeRequest('XwAOJf', [null, 1, chunk.map((p) => p.dedupKey), 3]);
                    if (res === null) {
                        failedCount += chunk.length;
                    } else {
                        for (const p of chunk) okSet.add(p.mediaKey);
                    }
                }
                if (okSet.size > 0) {
                    const delIds = this._viewerFaces.filter((f) => okSet.has(f.mediaKey)).map((f) => f.id);
                    const delSet = new Set(delIds);
                    this._viewerFaces = this._viewerFaces.filter((f) => !delSet.has(f.id));
                    await CropperDB.deleteFaceRecords(delIds).catch(() => {});
                    await this.persistViewSettings();
                    await this.refreshSavedSummary();
                }
                this.clearBatchSelection();
                this.renderViewerBody();
                this.showToast(`Moved ${okSet.size} photo(s) to Trash${failedCount ? ` (${failedCount} failed)` : ''}`, okSet.size === 0);
            } catch (err) {
                logger.error('Batch trash failed:', err);
                this.showToast(`Trash failed: ${err.message || err}`, true);
            }
        },

        handleBatchArchive: async function (shouldArchive) {
            const selected = this.getSelectedFaceEntries();
            if (selected.length === 0) return;

            const actionCode = shouldArchive ? 1 : 2;
            const dedupKeys = [];
            const targetMediaKeys = new Set();
            for (const f of selected) {
                const dk = f.dedupKey || await this.resolveDedupKeyFallback(f.mediaKey);
                if (dk) {
                    dedupKeys.push(dk);
                    targetMediaKeys.add(f.mediaKey);
                }
            }
            if (dedupKeys.length === 0) {
                this.showToast('Could not resolve photo keys', true);
                return;
            }

            try {
                const CHUNK = 50;
                for (let i = 0; i < dedupKeys.length; i += CHUNK) {
                    const chunk = dedupKeys.slice(i, i + CHUNK);
                    const mapped = chunk.map((key) => [null, [actionCode], [null, key]]);
                    const res = await window.TimTools.API.makeRequest('w7TP3c', [mapped, null, 1]);
                    if (res === null) {
                        throw new Error('Server rejected archive update (null RPC response)');
                    }
                }
                const updated = [];
                for (const f of this._viewerFaces) {
                    if (targetMediaKeys.has(f.mediaKey)) {
                        f.isArchived = shouldArchive;
                        updated.push(f);
                    }
                }
                if (updated.length > 0) {
                    await CropperDB.putFaces(updated).catch(() => {});
                }
                this.clearBatchSelection();
                this.renderViewerBody();
                this.showToast(`${shouldArchive ? 'Archived' : 'Unarchived'} ${targetMediaKeys.size} photo(s)`);
            } catch (err) {
                logger.error('Batch archive failed:', err);
                this.showToast(`${shouldArchive ? 'Archive' : 'Unarchive'} failed: ${err.message || err}`, true);
            }
        },

        handleBatchAddToAlbum: async function () {
            const selected = this.getSelectedFaceEntries();
            if (selected.length === 0) return;

            const ALBUM_SORT_OPTIONS = [
                { value: 'recent', label: 'Most recent photo' },
                { value: 'modified', label: 'Last modified' },
                { value: 'title', label: 'Album title' }
            ];

            let albums = [];
            let isLoading = true;
            let loadError = null;

            const overlay = document.createElement('div');
            overlay.className = 'gp-fc-modal-overlay is-top';
            overlay.setAttribute('data-gp-timtools', 'face-cropper');
            overlay.innerHTML = `
                <div class="gp-fc-modal-box gp-fc-album-modal" role="dialog" aria-modal="true">
                    <div class="gp-fc-modal-header">
                        <div class="gp-fc-modal-icon">${ADD_ALBUM_SVG}</div>
                        <div>
                            <h2 class="gp-fc-modal-title">Add to album</h2>
                            <p class="gp-fc-modal-subtitle">${selected.length} selected ${selected.length === 1 ? 'item' : 'items'}</p>
                        </div>
                    </div>
                    <div class="gp-fc-album-controls">
                        <input type="text" id="gpFcAlbumSearch" class="gp-fc-rm-input" placeholder="Search albums...">
                        <div class="gp-fc-album-sort-row">
                            ${this.buildDropdownHtml('gpFcAlbumSort', ALBUM_SORT_OPTIONS, this._albumSort || 'recent', 'Sort albums')}
                            <button type="button" class="gp-fc-icon-btn ${this._albumSortDir === 'asc' ? 'is-asc' : ''}" id="gpFcAlbumSortDir" title="Invert album sort">${SWAP_VERT_SVG}</button>
                        </div>
                    </div>
                    <div class="gp-fc-rm-matches gp-fc-album-list" id="gpFcAlbumList">
                        <div class="gp-fc-album-loading">${SPINNER_SVG}<span>Loading albums...</span></div>
                    </div>
                    <div class="gp-fc-modal-footer">
                        <button type="button" class="gp-fc-pill-btn is-ghost" data-action="cancel">Cancel</button>
                    </div>
                </div>
            `;

            const searchEl = overlay.querySelector('#gpFcAlbumSearch');
            const listEl = overlay.querySelector('#gpFcAlbumList');

            const renderAlbums = () => {
                if (isLoading) {
                    listEl.innerHTML = `<div class="gp-fc-album-loading">${SPINNER_SVG}<span>Loading albums...</span></div>`;
                    return;
                }
                if (loadError) {
                    listEl.innerHTML = `<div class="gp-fc-rm-empty">Failed to load albums: ${escapeHtml(loadError)}</div>`;
                    return;
                }
                const needle = (searchEl.value || '').trim().toLowerCase();
                let filtered = needle
                    ? albums.filter((a) => a.title.toLowerCase().includes(needle))
                    : [...albums];

                const mode = this._albumSort || 'recent';
                const dir = this._albumSortDir === 'asc' ? 1 : -1;
                filtered.sort((a, b) => {
                    let cmp = 0;
                    if (mode === 'title') {
                        cmp = a.title.localeCompare(b.title, undefined, { sensitivity: 'base' });
                    } else if (mode === 'modified') {
                        cmp = (a.lastModifiedMs || 0) - (b.lastModifiedMs || 0);
                    } else {
                        cmp = (a.lastPhotoMs || 0) - (b.lastPhotoMs || 0);
                    }
                    if (cmp === 0) cmp = a.title.localeCompare(b.title, undefined, { sensitivity: 'base' });
                    return cmp * dir;
                });

                listEl.innerHTML = filtered.map((a) => {
                    const coverHtml = a.coverUrl
                        ? `<div class="gp-fc-album-cover" style="background-image:url('${escapeHtml(a.coverUrl)}')"></div>`
                        : `<div class="gp-fc-album-cover is-empty">${ADD_ALBUM_SVG}</div>`;
                    return `
                        <button type="button" class="gp-fc-rm-match gp-fc-album-item" data-album-key="${escapeHtml(a.mediaKey)}">
                            ${coverHtml}
                            <span class="gp-fc-rm-match-name">${escapeHtml(a.title)}</span>
                            <span class="gp-fc-confirm-count">${a.count}</span>
                        </button>
                    `;
                }).join('') || '<div class="gp-fc-rm-empty">No matching albums</div>';
            };

            // Wire album sort dropdown & direction toggle
            const sortDd = overlay.querySelector('#gpFcAlbumSort');
            const sortTrigger = sortDd?.querySelector('.gp-fc-dropdown-trigger');
            const sortValLabel = sortDd?.querySelector('.gp-fc-dropdown-value');
            sortTrigger?.addEventListener('click', (e) => {
                e.stopPropagation();
                const open = sortDd.classList.toggle('is-open');
                sortTrigger.setAttribute('aria-expanded', open ? 'true' : 'false');
            });
            sortDd?.querySelectorAll('.gp-fc-dropdown-option').forEach((opt) => {
                opt.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const nextVal = opt.getAttribute('data-value');
                    this._albumSort = nextVal;
                    if (sortValLabel) sortValLabel.textContent = opt.textContent.trim();
                    sortDd.querySelectorAll('.gp-fc-dropdown-option').forEach((o) => {
                        const active = o === opt;
                        o.classList.toggle('is-selected', active);
                        o.setAttribute('aria-selected', active ? 'true' : 'false');
                    });
                    sortDd.classList.remove('is-open');
                    sortTrigger?.setAttribute('aria-expanded', 'false');
                    renderAlbums();
                });
            });
            overlay.querySelector('#gpFcAlbumSortDir')?.addEventListener('click', (e) => {
                this._albumSortDir = this._albumSortDir === 'asc' ? 'desc' : 'asc';
                e.currentTarget.classList.toggle('is-asc', this._albumSortDir === 'asc');
                renderAlbums();
            });
            overlay.addEventListener('click', (e) => {
                if (!e.target.closest('.gp-fc-dropdown')) {
                    sortDd?.classList.remove('is-open');
                    sortTrigger?.setAttribute('aria-expanded', 'false');
                }
            });

            searchEl.addEventListener('input', () => renderAlbums());

            const cleanup = () => {
                window.removeEventListener('keydown', keyHandler, true);
                overlay.remove();
                this._activeConfirmEl = null;
            };
            const keyHandler = (e) => {
                if (e.key === 'Escape') {
                    e.preventDefault();
                    e.stopPropagation();
                    cleanup();
                } else {
                    e.stopPropagation();
                }
            };
            window.addEventListener('keydown', keyHandler, true);
            this._activeConfirmEl = overlay;

            overlay.addEventListener('click', async (e) => {
                if (e.target === overlay) return cleanup();
                if (e.target.closest('[data-action="cancel"]')) return cleanup();
                const albumBtn = e.target.closest('[data-album-key]');
                if (!albumBtn) return;
                const albumKey = albumBtn.getAttribute('data-album-key');
                const album = albums.find((a) => a.mediaKey === albumKey);
                if (!album) return;

                const ok = await this.showSimpleConfirmModal(
                    'Add to album?',
                    `Add <b>${selected.length}</b> ${selected.length === 1 ? 'item' : 'items'} to <b>"${escapeHtml(album.title)}"</b>?`,
                    'Add',
                    false,
                    ADD_ALBUM_SVG
                );
                if (!ok) return;

                try {
                    const mediaKeys = Array.from(new Set(selected.map((f) => f.mediaKey)));
                    const res = await window.TimTools.API.makeRequest('E1Cajb', [mediaKeys, albumKey]);
                    if (res === null) {
                        throw new Error('Server rejected add-to-album (null RPC response)');
                    }
                    cleanup();
                    this.clearBatchSelection();
                    this.showToast(`Added ${mediaKeys.length} item(s) to "${album.title}"`);
                } catch (err) {
                    logger.error('Batch add-to-album failed:', err);
                    this.showToast(`Add to album failed: ${err.message || err}`, true);
                }
            });

            // Open modal IMMEDIATELY, then stream albums in background
            document.body.appendChild(overlay);
            searchEl.focus();

            try {
                let pageId = null;
                const seen = new Set();
                for (let page = 0; page < 10; page++) {
                    const res = await window.TimTools.API.makeRequest('Z5xsfc', [pageId, null, null, null, 1, null, null, 100, [2], 5]);
                    const raw = Array.isArray(res?.[0]) ? res[0] : [];
                    for (const item of raw) {
                        const mk = item?.[0];
                        if (!mk || seen.has(mk)) continue;
                        seen.add(mk);
                        const info = item?.at(-1)?.[72930366];
                        const rawCover = typeof item?.[1]?.[0] === 'string' ? item[1][0] : '';
                        const coverUrl = rawCover ? `${stripUrlSuffix(rawCover)}=w96-h96-c` : '';
                        const tsInfo = info?.[2] || [];
                        const lastPhotoMs = Number(tsInfo?.[1] || tsInfo?.[0] || item?.[2]?.[1] || 0) || 0;
                        const lastModifiedMs = Number(tsInfo?.[4] || tsInfo?.[5] || tsInfo?.[1] || 0) || 0;
                        albums.push({
                            mediaKey: mk,
                            title: info?.[1] || 'Untitled Album',
                            count: info?.[3] ?? 0,
                            coverUrl,
                            lastPhotoMs,
                            lastModifiedMs
                        });
                    }
                    pageId = res?.[1] || null;
                    if (!pageId) break;
                }
            } catch (err) {
                loadError = err.message || String(err);
            } finally {
                isLoading = false;
                if (document.body.contains(overlay)) {
                    renderAlbums();
                }
            }
        },

        resolveDedupKeyFallback: async function (mediaKey) {
            try {
                const info = await window.TimTools.API.makeRequest('VrseUb', [mediaKey, null, null, null, null]);
                return info?.[0]?.[3] || null;
            } catch (_) {
                return null;
            }
        },

        handleRemoveCropFace: async function (faceId, triggerBtn, cardEl) {
            const face = this._viewerFaces.find((f) => f.id === faceId);
            if (!face) return;

            const person = this._viewerPeople.find((p) => p.clusterId === face.clusterId);
            const personName = person ? person.name : '';

            if (this._confirmRemove) {
                const ok = await this.showSimpleConfirmModal(
                    'Wrong person?',
                    `Remove this photo from <b>${personName ? `"${escapeHtml(personName)}"` : 'this unrecognized person'}</b>?<br><small>Google Photos has no undo for this action.</small>`,
                    'Remove',
                    true
                );
                if (!ok) return;
            }

            triggerBtn.classList.add('is-loading');
            triggerBtn.innerHTML = SPINNER_SVG;

            try {
                const dedupKey = face.dedupKey || await this.resolveDedupKeyFallback(face.mediaKey);
                if (!dedupKey) {
                    throw new Error('Could not resolve dedupKey for this photo');
                }

                const res = await window.TimTools.API.makeRequest('h0xYQd', [
                    null,
                    [dedupKey],
                    [face.mediaKey],
                    [1, [[1]]],
                    [null, [[[[[null, face.clusterId]]]]]]
                ]);
                if (res === null) {
                    throw new Error('Server rejected removal (null RPC response)');
                }

                const toDeleteIds = this._viewerFaces
                    .filter((f) => f.clusterId === face.clusterId && f.mediaKey === face.mediaKey)
                    .map((f) => f.id);
                const deleteSet = new Set(toDeleteIds);

                this._viewerFaces = this._viewerFaces.filter((f) => !deleteSet.has(f.id));
                await CropperDB.deleteFaceRecords(toDeleteIds).catch(() => {});
                await this.persistViewSettings();
                await this.refreshSavedSummary();
                this.syncPeopleToolbarButton();

                const targets = this._viewerEl
                    ? Array.from(this._viewerEl.querySelectorAll('.gp-fc-card[data-face-id]')).filter((el) => deleteSet.has(el.getAttribute('data-face-id')))
                    : [cardEl];
                for (const el of targets) {
                    if (!el) continue;
                    el.classList.add('is-removing');
                    setTimeout(() => el.remove(), 220);
                }

                const statsEl = this._viewerEl?.querySelector('#gpFcViewerStats');
                if (statsEl) {
                    statsEl.textContent = `${this._viewerFaces.length.toLocaleString()} faces · ${this._preparedRows.length} people`;
                }

                this.showToast(`Removed from "${personName || 'Unnamed face'}" (wrong person)`);
            } catch (err) {
                logger.error('Failed to remove face from FaceCropper:', err);
                triggerBtn.classList.remove('is-loading');
                triggerBtn.innerHTML = PERSON_OFF_SVG;
                this.showToast(`Failed to remove: ${err.message || err}`, true);
            }
        },

        showSimpleConfirmModal: function (title, bodyHtml, confirmLabel = 'Confirm', isDanger = false, customIconSvg = null) {
            return new Promise((resolve) => {
                const iconSvg = customIconSvg || (isDanger ? PERSON_OFF_SVG : RECENT_ACTORS_SVG);
                const overlay = document.createElement('div');
                overlay.className = 'gp-fc-modal-overlay is-top';
                overlay.setAttribute('data-gp-timtools', 'face-cropper');
                overlay.innerHTML = `
                    <div class="gp-fc-modal-box is-compact" role="dialog" aria-modal="true">
                        <div class="gp-fc-modal-header">
                            <div class="gp-fc-modal-icon ${isDanger ? 'is-danger' : ''}">${iconSvg}</div>
                            <div>
                                <h2 class="gp-fc-modal-title">${escapeHtml(title)}</h2>
                            </div>
                        </div>
                        <p class="gp-fc-confirm-note gp-fc-confirm-html">${bodyHtml}</p>
                        <div class="gp-fc-modal-footer">
                            <button type="button" class="gp-fc-pill-btn is-ghost" data-action="cancel">Cancel</button>
                            <button type="button" class="gp-fc-pill-btn ${isDanger ? 'is-danger' : 'is-primary'}" data-action="confirm">${escapeHtml(confirmLabel)}</button>
                        </div>
                    </div>
                `;

                const confirmBtn = overlay.querySelector('[data-action="confirm"]');
                const done = (val) => {
                    window.removeEventListener('keydown', keyHandler, true);
                    overlay.remove();
                    this._activeConfirmEl = null;
                    resolve(val);
                };
                const keyHandler = (e) => {
                    if (e.key === 'Escape') {
                        e.preventDefault();
                        e.stopPropagation();
                        done(false);
                    } else if (e.key === 'Enter') {
                        e.preventDefault();
                        e.stopPropagation();
                        done(true);
                    } else {
                        e.stopPropagation();
                    }
                };
                window.addEventListener('keydown', keyHandler, true);
                this._activeConfirmEl = overlay;

                overlay.addEventListener('click', (e) => {
                    if (e.target === overlay) return done(false);
                    const action = e.target.closest('[data-action]')?.getAttribute('data-action');
                    if (action === 'cancel') done(false);
                    if (action === 'confirm') done(true);
                });

                document.body.appendChild(overlay);
                confirmBtn.focus();
            });
        },

        showToast: function (message, isError = false) {
            document.querySelectorAll('.gp-fc-toast').forEach((el) => el.remove());
            const toast = document.createElement('div');
            toast.className = `gp-fc-toast ${isError ? 'is-error' : ''}`;
            toast.setAttribute('data-gp-timtools', 'face-cropper');
            toast.textContent = message;
            document.body.appendChild(toast);
            setTimeout(() => {
                toast.classList.add('is-leaving');
                setTimeout(() => toast.remove(), 240);
            }, isError ? 4200 : 3000);
        }
    };

    window.TimTools.Modules.FaceCropper = FaceCropper;
})();
