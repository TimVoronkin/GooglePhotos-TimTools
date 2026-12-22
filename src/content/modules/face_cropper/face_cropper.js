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
    const REFRESH_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M17.65 6.35A7.958 7.958 0 0012 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08A5.99 5.99 0 0112 18c-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z"/></svg>`;
    const CHEVRON_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6 1.41-1.41z"/></svg>`;
    const DELETE_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>`;

    const DEFAULT_VIEW_SETTINGS = {
        marginPct: 20,
        cardSize: 140,
        viewMode: 'grid',       // 'grid' | 'table'
        dupeMode: 'separate',   // 'separate' | 'grouped' | 'largest' | 'smallest'
        badgeMode: 'size',      // 'none' | 'size' | 'date' | 'datetime' | 'otherPeople' | 'samePersonDupes' | 'fileFormat'
        sortPeople: 'count',    // 'name' | 'count' | 'latest' | 'avgSize'
        sortPeopleDir: 'desc',  // 'asc' | 'desc'
        sortPhotos: 'date',     // 'date' | 'height' | 'width' | 'area' | 'photoRes'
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
        { value: 'width', label: 'Width (px)' },
        { value: 'area', label: 'Area (px²)' },
        { value: 'photoRes', label: 'Photo res' }
    ];

    const BADGE_OPTIONS = [
        { value: 'none', label: 'None' },
        { value: 'size', label: 'Size (px)' },
        { value: 'date', label: 'DD.MM.YYYY' },
        { value: 'datetime', label: 'hh:mm DD.MM.YYYY' },
        { value: 'otherPeople', label: 'Other people' },
        { value: 'samePersonDupes', label: 'Same face (+N)' },
        { value: 'fileFormat', label: 'File format' }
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
        const target = ratio < 0.12 ? 2048 : (ratio < 0.22 ? 1600 : 1200);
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
        _observer: null,
        _intervalId: null,
        _lastUrl: '',
        _mutationRafId: null,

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
        _viewerPeople: [],         // [{ clusterId, name, avatarUrl, photoCount, lastTs }]
        _viewerFaces: [],          // [{ id, clusterId, mediaKey, dedupKey, baseUrl, photoW, photoH, timestampMs, tzOffsetMs, bbox, facePxW, facePxH }]
        _viewSettings: { ...DEFAULT_VIEW_SETTINGS },
        _collapsedPeople: new Set(),
        _activeConfirmEl: null,

        init: async function () {
            if (this._initialized) return;
            this._initialized = true;
            logger.log('Init FaceCropper');

            await this.loadSettings();
            await this.refreshSavedSummary();

            if (chrome.storage && chrome.storage.onChanged) {
                chrome.storage.onChanged.addListener((changes, area) => {
                    if (area === 'sync') {
                        this.loadSettings().then(() => {
                            this.syncPeopleToolbarButton();
                            if (!this._enabled && this._isSelectMode) {
                                this.exitSelectionMode();
                            }
                        });
                    }
                });
            }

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
                    const s = await window.TimTools.Settings.get(['enableFaceCropper', 'faceTagsRemoveConfirm']);
                    this._enabled = s.enableFaceCropper !== false;
                    this._confirmRemove = s.faceTagsRemoveConfirm !== false;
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
                        list.push({
                            clusterId,
                            name: rawName,
                            avatarBaseUrl,
                            avatarUrl: formatAvatarUrl(avatarBaseUrl, 128),
                            approxCount,
                            lastTs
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
                } else {
                    logger.warn('yQelMe returned 0 clusters; keeping DOM fallback.');
                }
            } catch (err) {
                logger.error('Failed to fetch /people clusters via yQelMe:', err);
                this.showToast(`Failed to load people list: ${err.message || err}`, true);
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
                        tzOffsetMs: typeof entry?.[4] === 'number' ? entry[4] : 0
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
                                dedupKey: it.dedupKey || f.dedupKey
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
                                    fileExt: parsed.fileExt || ''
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
            const copy = [...faces];
            copy.sort((a, b) => {
                let cmp = 0;
                if (mode === 'date') {
                    cmp = (a.timestampMs || 0) - (b.timestampMs || 0);
                } else if (mode === 'height') {
                    cmp = (a.facePxH || 0) - (b.facePxH || 0);
                } else if (mode === 'width') {
                    cmp = (a.facePxW || 0) - (b.facePxW || 0);
                } else if (mode === 'area') {
                    cmp = (a.facePxW * a.facePxH) - (b.facePxW * b.facePxH);
                } else if (mode === 'photoRes') {
                    cmp = (a.photoW * a.photoH) - (b.photoW * b.photoH);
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

        getBadgeInfo: function (face, sameCountMap) {
            const mode = this._viewSettings.badgeMode || 'size';
            if (mode === 'none') return { text: '', className: '' };
            if (mode === 'date') {
                return { text: formatDateDMY(face.timestampMs, face.tzOffsetMs), className: '' };
            }
            if (mode === 'datetime') {
                return { text: formatTimeDateDMY(face.timestampMs, face.tzOffsetMs), className: '' };
            }
            if (mode === 'otherPeople') {
                const n = typeof face.otherPeopleCount === 'number' ? face.otherPeopleCount : null;
                if (n === null) return { text: '?', className: '' };
                return { text: `+${n}`, className: n > 0 ? 'has-others' : 'is-solo' };
            }
            if (mode === 'samePersonDupes') {
                const total = sameCountMap ? (sameCountMap.get(`${face.clusterId}|${face.mediaKey}`) || 1) : 1;
                const extra = Math.max(0, total - 1);
                return { text: `+${extra}`, className: extra > 0 ? 'has-dupes' : 'is-solo' };
            }
            if (mode === 'fileFormat') {
                return { text: face.fileExt || '—', className: 'is-format' };
            }
            const tier = getResolutionTier(face.facePxW);
            return { text: `${face.facePxW}px`, className: `tier-${tier}` };
        },

        buildSamePersonCountMap: function () {
            const map = new Map();
            for (const f of this._viewerFaces) {
                const k = `${f.clusterId}|${f.mediaKey}`;
                map.set(k, (map.get(k) || 0) + 1);
            }
            return map;
        },

        updateLiveBadges: function () {
            if (!this._viewerEl) return;
            const byId = new Map(this._viewerFaces.map((f) => [f.id, f]));
            const sameMap = this.buildSamePersonCountMap();
            const badgeNodes = this._viewerEl.querySelectorAll('.gp-fc-card[data-face-id], .gp-fc-group-slot[data-face-id]');
            for (const node of badgeNodes) {
                const face = byId.get(node.getAttribute('data-face-id'));
                if (!face) continue;
                const info = this.getBadgeInfo(face, sameMap);
                let badge = node.querySelector(':scope > .gp-fc-res-badge');
                if (!info.text) {
                    if (badge) badge.style.display = 'none';
                } else {
                    if (!badge) {
                        badge = document.createElement('span');
                        node.appendChild(badge);
                    }
                    badge.className = `gp-fc-res-badge ${info.className}`.trim();
                    badge.textContent = info.text;
                    badge.style.display = '';
                }
            }
        },

        openViewer: function () {
            this.closeViewer();
            const s = this._viewSettings;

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
                    </div>

                    <div class="gp-fc-header-center">
                        <div class="gp-fc-ctrl-group">
                            <span class="gp-fc-ctrl-label">People</span>
                            ${this.buildDropdownHtml('gpFcSortPeople', SORT_PEOPLE_OPTIONS, s.sortPeople, 'Sort people')}
                            <button type="button" class="gp-fc-icon-btn ${s.sortPeopleDir === 'asc' ? 'is-asc' : ''}" id="gpFcSortPeopleDir" title="Invert people sort">${SWAP_VERT_SVG}</button>
                        </div>

                        <div class="gp-fc-ctrl-group">
                            <span class="gp-fc-ctrl-label">Faces</span>
                            ${this.buildDropdownHtml('gpFcSortPhotos', SORT_PHOTOS_OPTIONS, s.sortPhotos, 'Sort faces')}
                            <button type="button" class="gp-fc-icon-btn ${s.sortPhotosDir === 'asc' ? 'is-asc' : ''}" id="gpFcSortPhotosDir" title="Invert face sort">${SWAP_VERT_SVG}</button>
                        </div>

                        <div class="gp-fc-ctrl-group">
                            <span class="gp-fc-ctrl-label">Dupes</span>
                            ${this.buildDropdownHtml('gpFcDupeMode', DUPE_OPTIONS, s.dupeMode || 'separate', 'Duplicate same-cluster faces on one photo')}
                        </div>

                        <div class="gp-fc-ctrl-group">
                            <span class="gp-fc-ctrl-label">Badge</span>
                            ${this.buildDropdownHtml('gpFcBadgeMode', BADGE_OPTIONS, s.badgeMode || 'size', 'Bottom-left badge')}
                        </div>

                        <span class="gp-fc-toolbar-sep" aria-hidden="true"></span>

                        <div class="gp-fc-ctrl-group">
                            <span class="gp-fc-ctrl-label">Margin</span>
                            <input type="range" id="gpFcViewMargin" class="gp-fc-mini-range" min="0" max="100" step="5" value="${s.marginPct}">
                            <span class="gp-fc-mini-val" id="gpFcViewMarginVal">${s.marginPct}%</span>
                        </div>

                        <div class="gp-fc-ctrl-group">
                            <span class="gp-fc-ctrl-label">Size</span>
                            <input type="range" id="gpFcViewSize" class="gp-fc-mini-range" min="96" max="220" step="8" value="${s.cardSize}">
                        </div>
                    </div>

                    <div class="gp-fc-header-right">
                        <button type="button" class="gp-fc-icon-btn" id="gpFcRefreshUrls" title="Refresh expired image URLs">${REFRESH_SVG}</button>
                        <button type="button" class="gp-fc-pill-btn" id="gpFcNewScanBtn">New scan</button>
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
            if (this._viewerEl) {
                this._viewerEl.remove();
                this._viewerEl = null;
            }
            document.documentElement.classList.remove('gp-fc-no-scroll');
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
                this.renderViewerBody();
            });

            overlay.querySelector('#gpFcSortPeopleDir').addEventListener('click', (e) => {
                this._viewSettings.sortPeopleDir = this._viewSettings.sortPeopleDir === 'asc' ? 'desc' : 'asc';
                e.currentTarget.classList.toggle('is-asc', this._viewSettings.sortPeopleDir === 'asc');
                this.persistViewSettings();
                this.renderViewerBody();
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
            });
            sizeInput.addEventListener('change', () => this.persistViewSettings());

            overlay.querySelector('#gpFcRefreshUrls').addEventListener('click', (e) => {
                this.refreshImageUrls(e.currentTarget);
            });

            overlay.querySelector('#gpFcNewScanBtn').addEventListener('click', () => {
                this.closeViewer();
                if (this.isPeoplePage()) {
                    this.enterSelectionMode();
                } else {
                    window.location.href = `${window.location.origin}${getAccountPrefix()}/people`;
                }
            });

            overlay.querySelector('#gpFcCloseViewer').addEventListener('click', () => {
                this.closeViewer();
            });

            // Delegated click handlers inside viewer body
            const body = overlay.querySelector('#gpFcViewerBody');
            body.addEventListener('click', (e) => {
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

                const removeBtn = e.target.closest('.gp-fc-card-remove-btn');
                if (removeBtn) {
                    e.preventDefault();
                    e.stopPropagation();
                    const card = removeBtn.closest('.gp-fc-card');
                    const faceId = card?.getAttribute('data-face-id');
                    if (faceId) {
                        this.handleRemoveCropFace(faceId, removeBtn, card);
                    }
                    return;
                }

                const card = e.target.closest('.gp-fc-card');
                if (card) {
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

        buildFaceCardHtml: function (face, personUrlPrefix, sameCountMap) {
            const crop = this.computeCropStyle(face);
            const imgUrl = formatFacePhotoUrl(face.baseUrl, crop.cropW, crop.cropH, face.photoW, face.photoH);
            const badge = this.getBadgeInfo(face, sameCountMap);
            const badgeHtml = badge.text
                ? `<span class="gp-fc-res-badge ${badge.className}">${escapeHtml(badge.text)}</span>`
                : `<span class="gp-fc-res-badge" style="display:none;"></span>`;
            const dateTitle = formatDateDMY(face.timestampMs, face.tzOffsetMs);
            const photoUrl = personUrlPrefix ? `${personUrlPrefix}/photo/${face.mediaKey}` : '';
            const othersTxt = typeof face.otherPeopleCount === 'number' ? ` · +${face.otherPeopleCount} others` : '';
            const fmtTxt = face.fileExt ? ` · ${face.fileExt}` : '';
            const tooltip = `${face.facePxW}×${face.facePxH} px (photo ${face.photoW}×${face.photoH})${dateTitle ? ` · ${dateTitle}` : ''}${othersTxt}${fmtTxt}`;

            return `
                <div class="gp-fc-card" data-face-id="${escapeHtml(face.id)}" data-photo-url="${escapeHtml(photoUrl)}" title="${escapeHtml(tooltip)}">
                    <div class="gp-fc-crop-frame" style="${crop.frameStyle}">
                        <img class="gp-fc-crop-img" src="${escapeHtml(imgUrl)}" style="${crop.imgStyle}" loading="lazy" decoding="async" alt="">
                    </div>
                    ${badgeHtml}
                    <button type="button" class="gp-fc-card-remove-btn" title="Wrong person — remove from cluster" aria-label="Wrong person">${PERSON_OFF_SVG}</button>
                </div>
            `;
        },

        buildFaceGroupHtml: function (faces, personUrlPrefix, sameCountMap) {
            const lead = faces[0];
            const photoUrl = personUrlPrefix ? `${personUrlPrefix}/photo/${lead.mediaKey}` : '';
            const slotsHtml = faces.map((face) => {
                const crop = this.computeCropStyle(face);
                const imgUrl = formatFacePhotoUrl(face.baseUrl, crop.cropW, crop.cropH, face.photoW, face.photoH);
                const badge = this.getBadgeInfo(face, sameCountMap);
                const badgeHtml = badge.text
                    ? `<span class="gp-fc-res-badge ${badge.className}">${escapeHtml(badge.text)}</span>`
                    : `<span class="gp-fc-res-badge" style="display:none;"></span>`;
                const tooltip = `${face.facePxW}×${face.facePxH} px`;
                return `
                    <div class="gp-fc-group-slot" data-face-id="${escapeHtml(face.id)}" title="${escapeHtml(tooltip)}">
                        <div class="gp-fc-crop-frame" style="${crop.frameStyle}">
                            <img class="gp-fc-crop-img" src="${escapeHtml(imgUrl)}" style="${crop.imgStyle}" loading="lazy" decoding="async" alt="">
                        </div>
                        ${badgeHtml}
                    </div>
                `;
            }).join('');

            const spanCount = Math.min(3, faces.length);
            return `
                <div class="gp-fc-card is-group span-${spanCount}" data-face-id="${escapeHtml(lead.id)}" data-photo-url="${escapeHtml(photoUrl)}" style="--fc-group-count:${faces.length};" title="${faces.length} faces assigned to this person on the same photo">
                    <div class="gp-fc-group-inner">${slotsHtml}</div>
                    <span class="gp-fc-group-tag">${faces.length}×</span>
                    <button type="button" class="gp-fc-card-remove-btn" title="Wrong person — remove photo from cluster" aria-label="Wrong person">${PERSON_OFF_SVG}</button>
                </div>
            `;
        },

        renderViewerBody: function () {
            if (!this._viewerEl) return;
            const body = this._viewerEl.querySelector('#gpFcViewerBody');
            const statsEl = this._viewerEl.querySelector('#gpFcViewerStats');
            if (!body) return;

            const grouped = new Map();
            for (const f of this._viewerFaces) {
                if (!grouped.has(f.clusterId)) grouped.set(f.clusterId, []);
                grouped.get(f.clusterId).push(f);
            }

            const sameCountMap = this.buildSamePersonCountMap();
            const sortedPeople = this.sortPeopleList(grouped);
            if (statsEl) {
                statsEl.textContent = `${this._viewerFaces.length.toLocaleString()} faces · ${sortedPeople.length} people`;
            }

            if (sortedPeople.length === 0) {
                body.innerHTML = `<div class="gp-fc-empty">No people to display. Click <b>New scan</b> to select clusters.</div>`;
                return;
            }

            const urlPrefixCache = new Map();
            const getPrefix = (cid) => {
                if (!urlPrefixCache.has(cid)) urlPrefixCache.set(cid, buildPersonSearchUrl(cid) || '');
                return urlPrefixCache.get(cid);
            };

            const renderEntries = (faces, prefix) => {
                const entries = this.groupFacesByMode(faces);
                return entries.map((e) =>
                    e.type === 'group'
                        ? this.buildFaceGroupHtml(e.faces, prefix, sameCountMap)
                        : this.buildFaceCardHtml(e.faces[0], prefix, sameCountMap)
                ).join('');
            };

            if (this._viewSettings.viewMode === 'table') {
                const rowsHtml = sortedPeople.map(({ person, count }) => {
                    const faces = this.sortFacesList(grouped.get(person.clusterId) || []);
                    const prefix = getPrefix(person.clusterId);
                    const name = person.name || 'Unnamed face';
                    const avatarUrl = person.avatarUrl || (person.avatarBaseUrl ? formatAvatarUrl(person.avatarBaseUrl, 128) : '');
                    const cardsHtml = renderEntries(faces, prefix);
                    return `
                        <div class="gp-fc-table-row" data-cluster-id="${escapeHtml(person.clusterId)}">
                            <div class="gp-fc-col-person">
                                <a class="gp-fc-row-avatar-link" href="${escapeHtml(prefix)}" target="_blank" rel="noopener noreferrer" title="Open ${escapeHtml(name)} in Google Photos">
                                    <div class="gp-fc-row-avatar" style="background-image: url('${escapeHtml(avatarUrl)}')"></div>
                                </a>
                                <a class="gp-fc-person-link gp-fc-row-name" href="${escapeHtml(prefix)}" target="_blank" rel="noopener noreferrer" title="${escapeHtml(name)} (${count} ${count === 1 ? 'face' : 'faces'})">${escapeHtml(name)}</a>
                                <span class="gp-fc-person-meta">${count}</span>
                            </div>
                            <div class="gp-fc-col-faces">${cardsHtml || '<span class="gp-fc-no-faces">No faces</span>'}</div>
                        </div>
                    `;
                }).join('');
                body.className = 'gp-fc-viewer-body is-table';
                body.innerHTML = `<div class="gp-fc-table-wrap">${rowsHtml}</div>`;
            } else {
                const sectionsHtml = sortedPeople.map(({ person, count, latestTs }) => {
                    const faces = this.sortFacesList(grouped.get(person.clusterId) || []);
                    const prefix = getPrefix(person.clusterId);
                    const name = person.name || 'Unnamed face';
                    const avatarUrl = person.avatarUrl || (person.avatarBaseUrl ? formatAvatarUrl(person.avatarBaseUrl, 128) : '');
                    const collapsed = this._collapsedPeople.has(person.clusterId);
                    const cardsHtml = renderEntries(faces, prefix);
                    return `
                        <section class="gp-fc-person-section ${collapsed ? 'is-collapsed' : ''}" data-cluster-id="${escapeHtml(person.clusterId)}">
                            <div class="gp-fc-section-header">
                                <button type="button" class="gp-fc-section-toggle" data-cluster-id="${escapeHtml(person.clusterId)}" aria-label="Collapse/expand">${CHEVRON_SVG}</button>
                                <div class="gp-fc-section-avatar" style="background-image: url('${escapeHtml(avatarUrl)}')"></div>
                                <a class="gp-fc-person-link" href="${escapeHtml(prefix)}" target="_blank" rel="noopener noreferrer">${escapeHtml(name)}</a>
                                <span class="gp-fc-person-meta">${count} ${count === 1 ? 'face' : 'faces'}${latestTs ? ` · latest ${escapeHtml(formatShortDate(latestTs))}` : ''}</span>
                            </div>
                            <div class="gp-fc-grid">${cardsHtml || '<span class="gp-fc-no-faces">No faces found in this cluster.</span>'}</div>
                        </section>
                    `;
                }).join('');
                body.className = 'gp-fc-viewer-body is-grid';
                body.innerHTML = sectionsHtml;
            }
        },

        refreshImageUrls: async function (btn) {
            if (!btn || btn.classList.contains('is-loading')) return;
            btn.classList.add('is-loading');
            btn.innerHTML = SPINNER_SVG;
            try {
                const urlByClusterMedia = new Map();
                for (const p of this._viewerPeople) {
                    const { items } = await this.fetchClusterMediaItems(p.clusterId);
                    for (const it of items) {
                        urlByClusterMedia.set(`${p.clusterId}|${it.mediaKey}`, it.baseUrl);
                    }
                }
                const updated = [];
                for (const f of this._viewerFaces) {
                    const fresh = urlByClusterMedia.get(`${f.clusterId}|${f.mediaKey}`);
                    if (fresh && fresh !== f.baseUrl) {
                        f.baseUrl = fresh;
                        updated.push(f);
                    }
                }
                if (updated.length > 0) {
                    await CropperDB.putFaces(updated).catch(() => {});
                }
                this.renderViewerBody();
                this.showToast(updated.length > 0 ? `Refreshed ${updated.length} image URLs` : 'Image URLs are already up to date');
            } catch (err) {
                logger.error('Failed to refresh image URLs:', err);
                this.showToast(`Failed to refresh URLs: ${err.message || err}`, true);
            } finally {
                btn.classList.remove('is-loading');
                btn.innerHTML = REFRESH_SVG;
            }
        },

        handleRemoveCropFace: async function (faceId, triggerBtn, cardEl) {
            const face = this._viewerFaces.find((f) => f.id === faceId);
            if (!face) return;

            const person = this._viewerPeople.find((p) => p.clusterId === face.clusterId);
            const personName = person ? person.name : '';

            if (this._confirmRemove) {
                const ok = await this.showRemoveConfirmModal(personName);
                if (!ok) return;
            }

            triggerBtn.classList.add('is-loading');
            triggerBtn.innerHTML = SPINNER_SVG;

            try {
                let dedupKey = face.dedupKey;
                if (!dedupKey) {
                    const info = await window.TimTools.API.makeRequest('VrseUb', [face.mediaKey, null, null, null, null]);
                    dedupKey = info?.[0]?.[3] || null;
                }
                if (!dedupKey) {
                    throw new Error('Could not resolve dedupKey for this photo');
                }

                const requestData = [
                    null,
                    [dedupKey],
                    [face.mediaKey],
                    [1, [[1]]],
                    [null, [[[[[null, face.clusterId]]]]]]
                ];
                const res = await window.TimTools.API.makeRequest('h0xYQd', requestData);
                if (res === null) {
                    throw new Error('Server rejected removal (null RPC response)');
                }

                // Remove ALL face entries belonging to this (clusterId, mediaKey) from memory + IndexedDB
                const toDeleteIds = this._viewerFaces
                    .filter((f) => f.clusterId === face.clusterId && f.mediaKey === face.mediaKey)
                    .map((f) => f.id);
                const deleteSet = new Set(toDeleteIds);

                this._viewerFaces = this._viewerFaces.filter((f) => !deleteSet.has(f.id));
                await CropperDB.deleteFaceRecords(toDeleteIds).catch(() => {});
                await this.persistViewSettings();
                await this.refreshSavedSummary();
                this.syncPeopleToolbarButton();

                // Animate card removal cleanly without rebuilding entire viewer scroll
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
                    statsEl.textContent = `${this._viewerFaces.length.toLocaleString()} faces · ${this._viewerPeople.length} people`;
                }

                this.showToast(`Removed from "${personName || 'Unnamed face'}" (wrong person)`);
            } catch (err) {
                logger.error('Failed to remove face from FaceCropper:', err);
                triggerBtn.classList.remove('is-loading');
                triggerBtn.innerHTML = PERSON_OFF_SVG;
                this.showToast(`Failed to remove: ${err.message || err}`, true);
            }
        },

        showRemoveConfirmModal: function (personName) {
            return new Promise((resolve) => {
                const displayName = personName ? `"${escapeHtml(personName)}"` : 'this unrecognized person';
                const overlay = document.createElement('div');
                overlay.className = 'gp-fc-modal-overlay is-top';
                overlay.setAttribute('data-gp-timtools', 'face-cropper');
                overlay.innerHTML = `
                    <div class="gp-fc-modal-box is-compact" role="dialog" aria-modal="true">
                        <div class="gp-fc-modal-header">
                            <div class="gp-fc-modal-icon is-danger">${PERSON_OFF_SVG}</div>
                            <div>
                                <h2 class="gp-fc-modal-title">Wrong person?</h2>
                                <p class="gp-fc-modal-subtitle">Remove this photo from <b>${displayName}</b></p>
                            </div>
                        </div>
                        <p class="gp-fc-confirm-note">Google Photos has no undo for this action. On European accounts, a removed face cannot be manually re-added to the cluster.</p>
                        <div class="gp-fc-modal-footer">
                            <button type="button" class="gp-fc-pill-btn is-ghost" data-action="cancel">Cancel</button>
                            <button type="button" class="gp-fc-pill-btn is-danger" data-action="confirm">Remove</button>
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
