// ===================================================
// Google Photos TimTools - Face Tags Module
// ===================================================

window.TimTools = window.TimTools || {};
window.TimTools.Modules = window.TimTools.Modules || {};

(function () {
    const logger = (window.TimTools.Logger && window.TimTools.Logger.create)
        ? window.TimTools.Logger.create('FaceTags')
        : {
            log: (...args) => console.log('[GP-TimTools][FaceTags]', ...args),
            warn: (...args) => console.warn('[GP-TimTools][FaceTags]', ...args),
            error: (...args) => console.error('[GP-TimTools][FaceTags]', ...args)
        };

    const SESSION_VISIBLE_KEY = 'gp_timtools_face_tags_visible';
    const MAX_CACHE_ENTRIES = 150;
    const DISTINCT_PALETTE = [
        '#4FC3F7', // Cyan Blue
        '#81C784', // Soft Green
        '#FFB74D', // Amber
        '#F06292', // Pink
        '#BA68C8', // Purple
        '#FFF176', // Yellow
        '#4DB6AC', // Teal
        '#FF8A65', // Coral
        '#90CAF9', // Light Blue
        '#AED581'  // Lime
    ];

    const DEFAULT_SETTINGS = {
        enableFaceTags: true,
        faceTagsClickableFaces: true,
        faceTagsOpenInNewTab: false,
        faceTagsColorMode: 'accent',
        faceTagsCustomColor: '#00E5FF',
        faceTagsFrameStyle: 'corners',
        faceTagsFrameWidth: 2,
        faceTagsLabelPosition: 'top-center',
        faceTagsLabelFontSize: 13,
        faceTagsLabelBgStyle: 'pill-dark',
        faceTagsUnlabeledText: 'no name',
        appTheme: 'dark',
        enableCustomIconColors: false,
        customIconColorDark: '#709900',
        customIconColorLight: '#B8F500'
    };

    // ── Color & Contrast Helpers ─────────────────────────────────
    function parseHexColor(hex) {
        if (!hex || typeof hex !== 'string') return null;
        let clean = hex.trim().replace('#', '');
        if (clean.length === 3) {
            clean = clean.split('').map(c => c + c).join('');
        }
        if (!/^[0-9A-Fa-f]{6}$/.test(clean)) return null;
        return {
            r: parseInt(clean.slice(0, 2), 16),
            g: parseInt(clean.slice(2, 4), 16),
            b: parseInt(clean.slice(4, 6), 16)
        };
    }

    function getContrastTextColor(hexOrRgb) {
        let rgb = parseHexColor(hexOrRgb);
        if (!rgb && typeof hexOrRgb === 'string') {
            const match = hexOrRgb.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
            if (match) {
                rgb = {
                    r: parseInt(match[1], 10),
                    g: parseInt(match[2], 10),
                    b: parseInt(match[3], 10)
                };
            }
        }
        if (!rgb) return '#000000';

        // WCAG relative luminance
        const toLinear = (c) => {
            const s = c / 255;
            return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
        };
        const luminance = 0.2126 * toLinear(rgb.r) + 0.7152 * toLinear(rgb.g) + 0.0722 * toLinear(rgb.b);
        return luminance > 0.42 ? '#000000' : '#FFFFFF';
    }

    function hashString(str) {
        let h = 0;
        const s = String(str || '');
        for (let i = 0; i < s.length; i++) {
            h = ((h << 5) - h) + s.charCodeAt(i);
            h |= 0;
        }
        return Math.abs(h);
    }

    function resolveActiveAccentHex(settings) {
        const isLight = document.documentElement.classList.contains('gp-theme-light')
            || document.documentElement.classList.contains('gp-timtools-theme-light')
            || settings.appTheme === 'light';

        if (settings.enableCustomIconColors) {
            return isLight
                ? (settings.customIconColorDark || '#0B57D0')
                : (settings.customIconColorLight || '#A8C7FA');
        }
        return isLight ? '#0B57D0' : '#A8C7FA';
    }

    function resolveFaceColor(settings, faceKey, index) {
        switch (settings.faceTagsColorMode) {
            case 'white':
                return '#FFFFFF';
            case 'distinct': {
                const idx = (typeof index === 'number' && index >= 0)
                    ? index % DISTINCT_PALETTE.length
                    : hashString(faceKey) % DISTINCT_PALETTE.length;
                return DISTINCT_PALETTE[idx];
            }
            case 'custom': {
                return parseHexColor(settings.faceTagsCustomColor)
                    ? settings.faceTagsCustomColor
                    : '#00E5FF';
            }
            case 'accent':
            default:
                return resolveActiveAccentHex(settings);
        }
    }

    // ── Shared DOM Builder (also usable by Options live preview) ─
    function createFaceBoxElement(face, settings, options = {}) {
        const color = resolveFaceColor(settings, face.clusterId || face.detectionId || face.name || '', options.colorIndex);
        const contrastText = getContrastTextColor(color);
        const frameStyle = settings.faceTagsFrameStyle || 'corners';
        const frameWidth = Math.max(1, Math.min(8, Number(settings.faceTagsFrameWidth) || 2));
        const labelPos = settings.faceTagsLabelPosition || 'top-center';
        const fontSize = Math.max(10, Math.min(24, Number(settings.faceTagsLabelFontSize) || 13));
        const bgStyle = settings.faceTagsLabelBgStyle || 'pill-dark';

        const box = document.createElement('div');
        box.className = 'gp-face-box';
        box.style.setProperty('--ft-color', color);
        box.style.setProperty('--ft-stroke-width', `${frameWidth}px`);
        box.style.setProperty('--ft-font-size', `${fontSize}px`);
        box.style.setProperty('--ft-contrast-text', contrastText);
        box.style.setProperty('--ft-label-gap', `${Math.max(5, Math.round(frameWidth + 3))}px`);

        // Coordinates [x1, y1, x2, y2] normalized 0..1
        if (Array.isArray(face.bbox) && face.bbox.length === 4) {
            const [x1, y1, x2, y2] = face.bbox;
            box.style.left = `${x1 * 100}%`;
            box.style.top = `${y1 * 100}%`;
            box.style.width = `${(x2 - x1) * 100}%`;
            box.style.height = `${(y2 - y1) * 100}%`;
        }

        // Frame
        if (frameStyle !== 'none') {
            const frame = document.createElement('div');
            frame.className = `gp-ft-frame style-${frameStyle}`;
            if (frameStyle === 'corners') {
                ['tl', 'tr', 'bl', 'br'].forEach((cornerClass) => {
                    const corner = document.createElement('span');
                    corner.className = `gp-ft-corner ${cornerClass}`;
                    frame.appendChild(corner);
                });
            }
            box.appendChild(frame);
        }

        // Label text (named vs unlabeled)
        let labelText = '';
        if (face.isNamed && face.name) {
            labelText = face.name;
        } else {
            labelText = String(settings.faceTagsUnlabeledText ?? '').trim();
        }

        if (labelPos !== 'none' && labelText.length > 0) {
            const label = document.createElement('div');
            label.className = `gp-ft-label pos-${labelPos} bg-${bgStyle}`;
            label.textContent = labelText;
            if (options.isFlipped) {
                label.classList.add('is-flipped');
            }
            box.appendChild(label);
        }

        // Clickability
        if (settings.faceTagsClickableFaces && face.href && !options.preview) {
            box.classList.add('is-clickable');
            box.setAttribute('role', 'link');
            box.setAttribute('tabindex', '0');
            box.setAttribute('aria-label', labelText ? `Open ${labelText}` : 'Open person');

            const navigate = (e) => {
                e.preventDefault();
                e.stopPropagation();
                e.stopImmediatePropagation();
                if (settings.faceTagsOpenInNewTab) {
                    window.open(face.href, '_blank', 'noopener,noreferrer');
                } else {
                    window.location.href = face.href;
                }
            };

            box.addEventListener('click', navigate);
            box.addEventListener('mousedown', (e) => {
                e.stopPropagation();
            });
            box.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    navigate(e);
                }
            });
        }

        return box;
    }

    // ── Module Implementation ────────────────────────────────────
    const FaceTags = {
        _settings: { ...DEFAULT_SETTINGS },
        _tagsVisible: false,
        _observer: null,
        _intervalId: null,
        _lastUrl: '',
        _currentPhotoKey: null,
        _currentFaces: null,
        _sourceDimensions: null,
        _faceCache: new Map(),         // photoId -> { faces, width, height }
        _inFlight: new Map(),          // photoId -> Promise
        _clusterHrefCache: new Map(),  // clusterId -> full URL string
        _viewportEl: null,
        _layerEl: null,
        _syncRafId: null,
        _syncActiveUntil: 0,
        _mutationRafId: null,
        _fetchDebounceId: null,
        _renderedKey: '',
        _lastGeomKey: '',
        _lastZIndex: '',
        _lastClipRect: null,
        _cachedActiveImg: null,
        _lastVideoCheckAt: 0,
        _cachedIsVideo: false,
        _isSettling: false,
        _settleRafId: null,
        _settleStartAt: 0,
        _settleLastGeom: '',
        _settleStableFrames: 0,
        _initialized: false,

        // Expose helper for potential reuse
        createFaceBoxElement,
        resolveFaceColor,
        getContrastTextColor,
        DISTINCT_PALETTE,

        init: async function () {
            if (this._initialized) return;
            this._initialized = true;
            logger.log('Init FaceTags');

            // Load session toggle state
            this._tagsVisible = this.loadSessionVisibility();

            // Load initial settings
            await this.loadSettings();

            // React live to settings changes from Options
            if (chrome.storage && chrome.storage.onChanged) {
                chrome.storage.onChanged.addListener((changes, area) => {
                    if (area === 'sync') {
                        this.loadSettings().then(() => {
                            this.syncToggleButton();
                            this.renderOverlay(true);
                        });
                    }
                });
            }

            this.ensureOverlayElements();
            this.attachGlobalListeners();

            this._lastUrl = window.location.href;
            this._observer = new MutationObserver((records) => {
                // Ignore mutations caused by our own overlay or toggle button (prevents freeze loop!)
                let hasExternalMutation = false;
                let hasViewerMutation = false;
                for (let i = 0; i < records.length; i++) {
                    const r = records[i];
                    if (this.isOwnMutation(r)) continue;
                    hasExternalMutation = true;
                    const t = r.target;
                    if (
                        t
                        && t.nodeType === 1
                        && !t.closest?.('.YW656b')
                        && !t.closest?.('.rgXyU')
                        && (
                            r.attributeName === 'style'
                            || r.attributeName === 'src'
                            || t.tagName === 'IMG'
                            || t.classList?.contains('yF8Bmb')
                            || t.classList?.contains('BiCYpc')
                            || t.classList?.contains('YW656b')
                        )
                    ) {
                        hasViewerMutation = true;
                    }
                }
                if (!hasExternalMutation) return;

                if (window.location.href !== this._lastUrl) {
                    this._lastUrl = window.location.href;
                    this.onRouteChange();
                    return;
                }

                // Coalesce rapid Google Photos DOM bursts to at most 1 pass per animation frame
                if (this._mutationRafId === null) {
                    this._mutationRafId = requestAnimationFrame(() => {
                        this._mutationRafId = null;
                        if (!this._currentPhotoKey) return;
                        this.harvestPeopleDomHrefs();
                        this.syncToggleButton();
                        if (hasViewerMutation && this._tagsVisible) {
                            this.scheduleSyncBurst(180);
                        }
                    });
                }
            });

            this._observer.observe(document.body, {
                childList: true,
                subtree: true,
                attributes: true,
                attributeFilter: ['class', 'style', 'aria-hidden', 'src']
            });

            this._intervalId = setInterval(() => {
                if (window.location.href !== this._lastUrl) {
                    this._lastUrl = window.location.href;
                    this.onRouteChange();
                }
                this.tick();
            }, 500);

            this.onRouteChange();
        },

        isOwnMutation: function (record) {
            const target = record && record.target;
            if (!target) return false;
            const el = target.nodeType === 1 ? target : target.parentElement;
            if (!el) return false;

            // Inside our overlay viewport/layer
            if (this._viewportEl && (el === this._viewportEl || this._viewportEl.contains(el))) {
                return true;
            }
            // Our injected toggle button
            if (el.classList && el.classList.contains('gp-face-tags-toggle')) {
                return true;
            }
            // Class mutation caused by adding/removing gp-face-tags-header on People header
            if (record.type === 'attributes' && record.attributeName === 'class' && el.classList && el.classList.contains('wiOkb')) {
                return true;
            }
            // childList mutation adding/removing only our own nodes
            if (record.type === 'childList') {
                const changed = [...record.addedNodes, ...record.removedNodes];
                if (changed.length > 0 && changed.every(n =>
                    n === this._viewportEl
                    || (n.nodeType === 1 && (
                        n.getAttribute?.('data-gp-timtools') === 'face-tags'
                        || n.classList?.contains('gp-face-tags-toggle')
                    ))
                )) {
                    return true;
                }
            }
            return false;
        },

        loadSessionVisibility: function () {
            try {
                return sessionStorage.getItem(SESSION_VISIBLE_KEY) === '1';
            } catch (_) {
                return false;
            }
        },

        saveSessionVisibility: function (visible) {
            try {
                sessionStorage.setItem(SESSION_VISIBLE_KEY, visible ? '1' : '0');
            } catch (_) {
                // Ignore storage errors
            }
        },

        loadSettings: async function () {
            if (window.TimTools && window.TimTools.Settings) {
                try {
                    const loaded = await window.TimTools.Settings.getAll();
                    this._settings = { ...DEFAULT_SETTINGS, ...(loaded || {}) };
                } catch (e) {
                    logger.warn('Failed to load settings, using defaults:', e);
                }
            }
        },

        attachGlobalListeners: function () {
            // Smooth rAF tracking during zoom/pan/resize/scroll/click
            window.addEventListener('resize', () => this.scheduleSyncBurst(300, true), { passive: true });
            window.addEventListener('wheel', () => this.scheduleSyncBurst(550, true), { passive: true });
            window.addEventListener('click', () => {
                if (this._tagsVisible) this.scheduleSyncBurst(650, true);
            }, { passive: true });
            window.addEventListener('dblclick', () => {
                if (this._tagsVisible) this.scheduleSyncBurst(700, true);
            }, { passive: true });
            window.addEventListener('pointermove', (e) => {
                if (e.buttons > 0 && this._tagsVisible) {
                    this.scheduleSyncBurst(200, false);
                }
            }, { passive: true });
            window.addEventListener('pointerup', () => {
                if (this._tagsVisible) this.scheduleSyncBurst(350, true);
            }, { passive: true });
            window.addEventListener('keydown', (e) => {
                if (this._tagsVisible && (e.key === '+' || e.key === '=' || e.key === '-' || e.key === '0')) {
                    this.scheduleSyncBurst(550, true);
                }
            }, { passive: true });
            document.addEventListener('transitionstart', () => {
                if (this._tagsVisible) this.scheduleSyncBurst(350, false);
            }, { passive: true });
            document.addEventListener('transitionend', () => {
                if (this._tagsVisible) this.scheduleSyncBurst(200, true);
            }, { passive: true });
        },

        getCurrentPhotoKey: function () {
            const pathMatch = window.location.pathname.match(/\/photo\/([A-Za-z0-9_-]+)/);
            if (pathMatch && pathMatch[1]) {
                return pathMatch[1];
            }
            const hashMatch = window.location.hash.match(/photo\/([A-Za-z0-9_-]+)/);
            if (hashMatch && hashMatch[1]) {
                return hashMatch[1];
            }
            return null;
        },

        onRouteChange: function () {
            const photoKey = this.getCurrentPhotoKey();
            if (!photoKey) {
                this._currentPhotoKey = null;
                this._currentFaces = null;
                this._sourceDimensions = null;
                this._renderedKey = '';
                this.hideOverlay();
                this.removeAllToggleButtons();
                return;
            }

            if (photoKey !== this._currentPhotoKey) {
                this._currentPhotoKey = photoKey;
                this._currentFaces = null;
                this._sourceDimensions = null;
                this._renderedKey = '';
                this._lastGeomKey = '';
                this._cachedActiveImg = null;
                this._lastVideoCheckAt = 0;
                this.hideOverlay();
                this.syncToggleButton();

                // Gate reveal until Google Photos slide transition finishes
                this.beginRouteSettle();

                clearTimeout(this._fetchDebounceId);
                const cached = this._faceCache.get(photoKey);
                if (cached) {
                    this._currentFaces = cached.faces;
                    this._sourceDimensions = { width: cached.width, height: cached.height };
                    this.harvestPeopleDomHrefs();
                    this.syncToggleButton();
                    if (this._tagsVisible && !this._isSettling) {
                        this.renderOverlay(true);
                    }
                } else {
                    this._fetchDebounceId = setTimeout(() => {
                        this.loadFacesForPhoto(photoKey);
                    }, 120);
                }
            }
        },

        beginRouteSettle: function () {
            if (this._settleRafId !== null) {
                cancelAnimationFrame(this._settleRafId);
                this._settleRafId = null;
            }
            this._isSettling = true;
            this._settleStartAt = performance.now();
            this._settleLastGeom = '';
            this._settleStableFrames = 0;

            const step = () => {
                if (!this._currentPhotoKey) {
                    this._isSettling = false;
                    this._settleRafId = null;
                    return;
                }

                const elapsed = performance.now() - this._settleStartAt;
                const activeImg = this.getActivePhotoImg(true);
                let isStable = false;

                if (elapsed >= 140 && activeImg && activeImg.complete && activeImg.naturalWidth > 0) {
                    const r = activeImg.getBoundingClientRect();
                    if (r.width > 0 && r.height > 0) {
                        const gKey = `${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.width)},${Math.round(r.height)}`;
                        if (gKey === this._settleLastGeom) {
                            this._settleStableFrames++;
                        } else {
                            this._settleLastGeom = gKey;
                            this._settleStableFrames = 0;
                        }
                        if (this._settleStableFrames >= 3) {
                            isStable = true;
                        }
                    }
                }

                if (isStable || elapsed >= 550) {
                    this._isSettling = false;
                    this._settleRafId = null;
                    if (this._tagsVisible && Array.isArray(this._currentFaces) && this._currentFaces.length > 0) {
                        this.renderOverlay(true);
                    }
                    return;
                }

                this._settleRafId = requestAnimationFrame(step);
            };

            this._settleRafId = requestAnimationFrame(step);
        },

        tick: function () {
            const photoKey = this.getCurrentPhotoKey();
            if (!photoKey) {
                this.hideOverlay();
                this.removeAllToggleButtons();
                return;
            }
            if (photoKey !== this._currentPhotoKey) {
                this.onRouteChange();
                return;
            }
            this.harvestPeopleDomHrefs();
            this.syncToggleButton();
            if (!this._isSettling && this._tagsVisible && this._currentFaces && this._currentFaces.length > 0) {
                this.getActivePhotoImg(true);
                this.positionOverlay();
            }
        },

        // ── Active Photo / Video Detection ───────────────────────────
        getActivePhotoImg: function (forceRescan = false) {
            // Fast path during rAF zoom/pan loops: reuse cached img if still attached & visible
            if (!forceRescan && this._cachedActiveImg && document.body.contains(this._cachedActiveImg)) {
                const img = this._cachedActiveImg;
                if (!img.closest('[aria-hidden="true"]')) {
                    const rect = img.getBoundingClientRect();
                    if (rect.width > 0 && rect.height > 0) {
                        const cs = window.getComputedStyle(img);
                        if (cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) !== 0) {
                            return img;
                        }
                    }
                }
                this._cachedActiveImg = null;
            }

            const imgs = document.querySelectorAll('img.BiCYpc');
            for (const img of imgs) {
                if (img.closest('[aria-hidden="true"]')) continue;
                const rect = img.getBoundingClientRect();
                if (rect.width <= 0 || rect.height <= 0) continue;
                const cs = window.getComputedStyle(img);
                if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) continue;
                this._cachedActiveImg = img;
                return img;
            }
            this._cachedActiveImg = null;
            return null;
        },

        isActiveItemVideo: function (forceCheck = false) {
            const now = performance.now();
            if (!forceCheck && (now - this._lastVideoCheckAt) < 250) {
                return this._cachedIsVideo;
            }
            this._lastVideoCheckAt = now;

            const activeImg = this.getActivePhotoImg(!forceCheck ? false : true);
            // Check visible <video> overlapping main viewer stage
            const videos = document.querySelectorAll('video');
            for (const video of videos) {
                if (video.closest('[aria-hidden="true"]')) continue;
                const rect = video.getBoundingClientRect();
                if (rect.width <= 120 || rect.height <= 120 || rect.right <= 0 || rect.left >= window.innerWidth) continue;
                const cs = window.getComputedStyle(video);
                if (cs.visibility === 'hidden' || cs.display === 'none') continue;
                this._cachedIsVideo = true;
                return true;
            }

            // If no visible BiCYpc image exists, treat as non-photo (e.g. video player or loading)
            if (!activeImg) {
                this._cachedIsVideo = true;
                return true;
            }

            // Check for active video playback controls inside the same slide container
            const slide = activeImg.closest('div.yF8Bmb, c-wiz');
            if (slide) {
                const videoControls = slide.querySelector('video, [aria-label="Play video"], [aria-label="Pause video"]');
                if (videoControls) {
                    const vRect = videoControls.getBoundingClientRect();
                    if (vRect.width > 0 && vRect.height > 0) {
                        this._cachedIsVideo = true;
                        return true;
                    }
                }
            }

            this._cachedIsVideo = false;
            return false;
        },

        // ── People Info Panel DOM Matching & Toggle Injection ────────
        getActivePeopleSection: function () {
            const sections = document.querySelectorAll('div.rgXyU');
            for (const sec of sections) {
                if (sec.closest('[aria-hidden="true"]')) continue;
                const rect = sec.getBoundingClientRect();
                if (rect.width > 0 && rect.height > 0 && rect.right > 0 && rect.left < window.innerWidth) {
                    return sec;
                }
            }
            return null;
        },

        resolveSearchHref: function (rawHref) {
            if (!rawHref || typeof rawHref !== 'string') return null;
            const trimmed = rawHref.trim();
            if (/^https?:\/\//i.test(trimmed)) {
                return trimmed;
            }
            const accountMatch = window.location.pathname.match(/^(\/u\/\d+)/);
            const accountPrefix = accountMatch ? accountMatch[1] : '';
            const normalized = trimmed.replace(/^\.?\//, '');
            if (normalized.startsWith('search/')) {
                return `${window.location.origin}${accountPrefix}/${normalized}`;
            }
            try {
                return new URL(trimmed, `${window.location.origin}${accountPrefix}/`).href;
            } catch (_) {
                return null;
            }
        },

        harvestPeopleDomHrefs: function () {
            const section = this.getActivePeopleSection();
            if (!section) return false;

            let updated = false;
            const links = section.querySelectorAll('ul.cdLvR > li.nenVne > a.eNIBQd[data-id]');
            for (const link of links) {
                const clusterId = link.getAttribute('data-id');
                const rawHref = link.getAttribute('href');
                if (!clusterId || !rawHref) continue;
                const fullUrl = this.resolveSearchHref(rawHref);
                if (!fullUrl) continue;
                if (this._clusterHrefCache.get(clusterId) !== fullUrl) {
                    this._clusterHrefCache.set(clusterId, fullUrl);
                    updated = true;
                }
            }

            if (updated && this._currentFaces) {
                for (const face of this._currentFaces) {
                    if (face.clusterId && !face.href) {
                        face.href = this._clusterHrefCache.get(face.clusterId) || null;
                    }
                }
                if (this._tagsVisible) {
                    this.renderOverlay(true);
                }
            }
            return updated;
        },

        removeAllToggleButtons: function () {
            document.querySelectorAll('.gp-face-tags-toggle').forEach((btn) => btn.remove());
            document.querySelectorAll('.gp-face-tags-header').forEach((hdr) => hdr.classList.remove('gp-face-tags-header'));
        },

        syncToggleButton: function () {
            const section = this.getActivePeopleSection();
            if (!section) return;

            const header = section.querySelector('div.wiOkb');
            if (!header) return;

            const shouldShow = Boolean(
                this._settings.enableFaceTags !== false
                && this._currentPhotoKey
                && !this.isActiveItemVideo()
                && Array.isArray(this._currentFaces)
                && this._currentFaces.length > 0
            );

            let btn = header.querySelector('.gp-face-tags-toggle');
            if (!shouldShow) {
                if (btn) btn.remove();
                if (header.classList.contains('gp-face-tags-header')) {
                    header.classList.remove('gp-face-tags-header');
                }
                return;
            }

            if (!header.classList.contains('gp-face-tags-header')) {
                header.classList.add('gp-face-tags-header');
            }
            if (!btn) {
                btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'gp-face-tags-toggle';

                btn.addEventListener('click', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    e.stopImmediatePropagation();
                    this.toggleVisibility();
                });
                btn.addEventListener('mousedown', (e) => {
                    e.stopPropagation();
                });

                header.appendChild(btn);
            }

            const targetText = this._tagsVisible ? 'Hide face tags' : 'Show face tags';
            const targetState = this._tagsVisible ? 'visible' : 'hidden';
            const targetPressed = this._tagsVisible ? 'true' : 'false';
            if (btn.textContent !== targetText) btn.textContent = targetText;
            if (btn.getAttribute('data-state') !== targetState) btn.setAttribute('data-state', targetState);
            if (btn.getAttribute('aria-pressed') !== targetPressed) btn.setAttribute('aria-pressed', targetPressed);
        },

        toggleVisibility: function () {
            this._tagsVisible = !this._tagsVisible;
            this.saveSessionVisibility(this._tagsVisible);
            logger.log(`Face tags toggled: ${this._tagsVisible ? 'ON' : 'OFF'}`);
            this.syncToggleButton();
            if (this._tagsVisible) {
                this.renderOverlay(true);
            } else {
                this.hideOverlay();
            }
        },

        // ── fDcn4b Data Loading & 3-Level Join ───────────────────────
        loadFacesForPhoto: async function (photoKey) {
            if (!photoKey) return;
            if (this._inFlight.has(photoKey)) {
                return this._inFlight.get(photoKey);
            }

            const promise = (async () => {
                try {
                    if (!window.TimTools || !window.TimTools.API || typeof window.TimTools.API.makeRequest !== 'function') {
                        logger.warn('window.TimTools.API.makeRequest is not available');
                        return;
                    }

                    const payload = await window.TimTools.API.makeRequest('fDcn4b', [photoKey]);
                    const parsed = this.parseFaceData(payload);

                    // LRU cache insert
                    if (this._faceCache.size >= MAX_CACHE_ENTRIES) {
                        const oldestKey = this._faceCache.keys().next().value;
                        this._faceCache.delete(oldestKey);
                    }
                    this._faceCache.set(photoKey, parsed);

                    // Guard against race condition after rapid navigation
                    if (this._currentPhotoKey !== photoKey) return;

                    this._currentFaces = parsed.faces;
                    this._sourceDimensions = { width: parsed.width, height: parsed.height };
                    this.harvestPeopleDomHrefs();
                    this.syncToggleButton();

                    if (this._tagsVisible && !this._isSettling && parsed.faces.length > 0) {
                        this.renderOverlay(true);
                    } else if (!this._tagsVisible || parsed.faces.length === 0) {
                        this.hideOverlay();
                    }

                    logger.log(`Loaded ${parsed.faces.length} cluster face(s) for [${photoKey}]`);
                } catch (err) {
                    logger.warn(`Failed to fetch fDcn4b for [${photoKey}]:`, err);
                } finally {
                    this._inFlight.delete(photoKey);
                }
            })();

            this._inFlight.set(photoKey, promise);
            return promise;
        },

        // fDcn4b face schema (3-level join; face data is NOT at d[0][2][25]):
        //   root[6], root[7]  = EXIF-oriented width, height (px)
        //   root[18]          = recognized clusters (p[0][0]=39-char clusterId, p[0][1][1]=numericId,
        //                       p[1][0]=avatar base URL without suffix, p[1][3]=photoCount,
        //                       p[1][5]=name or null, p[7]=[2,1] named / [2] unnamed)
        //   root[20]          = join table (link[0][0]=clusterId, link[1][0]=56-char detectionId).
        //                       Each face usually has 2 links: primary 1677xxxx-1678xxxx + internal
        //                       3355xxxx-3356xxxx. Match only links whose clusterId exists in root[18].
        //   root[21]          = boxes (box[0][0]=detectionId, box[1]=[x1,y1,x2,y2] 0..1 EXIF-oriented).
        //                       Trailing [null,null,null,1] is identical across all 3 face tiers.
        // Notes:
        //   - Avatar URL tokens (AP1Gcz...) are pre-cropped server-side; even =s0 returns a face crop.
        //   - /search/<param> is URL-encoded Base64 protobuf whose Field 5 timestamp changes per render.
        //     Do not compare raw base64 strings; extract the 39-char AF1Qip... key from Field 4.2.1.1.1.2.
        parseFaceData: function (payload) {
            const root = payload && Array.isArray(payload[0]) ? payload[0] : null;
            if (!root) {
                return { faces: [], width: 0, height: 0 };
            }

            const width = typeof root[6] === 'number' ? root[6] : 0;
            const height = typeof root[7] === 'number' ? root[7] : 0;

            const clustersArr = Array.isArray(root[18]) ? root[18] : [];
            const linksArr = Array.isArray(root[20]) ? root[20] : [];
            const boxesArr = Array.isArray(root[21]) ? root[21] : [];

            // 1. Index recognized clusters (Tier 1 named + Tier 2 unnamed in d[0][18])
            const clustersById = new Map();
            for (const c of clustersArr) {
                const clusterId = c?.[0]?.[0];
                if (typeof clusterId !== 'string' || !clusterId) continue;

                const numericId = c?.[0]?.[1]?.[1] || null;
                const infoArr = Array.isArray(c?.[1]) ? c[1] : [];
                const avatarBaseUrl = typeof infoArr[0] === 'string' ? infoArr[0] : null;
                const photoCount = typeof infoArr[3] === 'number' ? infoArr[3] : null;
                const rawName = typeof infoArr[5] === 'string' ? infoArr[5].trim() : '';
                const isNamed = rawName.length > 0;

                clustersById.set(clusterId, {
                    clusterId,
                    numericId,
                    avatarBaseUrl,
                    photoCount,
                    name: isNamed ? rawName : null,
                    isNamed
                });
            }

            // 2. Map detectionId (56c) -> matching clusterId present in d[0][18]
            const clusterByDetectionId = new Map();
            for (const link of linksArr) {
                const clusterId = link?.[0]?.[0];
                const detectionId = link?.[1]?.[0];
                if (typeof clusterId !== 'string' || typeof detectionId !== 'string') continue;

                if (clustersById.has(clusterId)) {
                    clusterByDetectionId.set(detectionId, clusterId);
                }
            }

            // 3. Join boxes from d[0][21] (render only Tier 1 & Tier 2 clusters present in d[0][18])
            const faces = [];
            for (const boxEntry of boxesArr) {
                const detectionId = boxEntry?.[0]?.[0];
                const bbox = boxEntry?.[1];

                if (typeof detectionId !== 'string' || !Array.isArray(bbox) || bbox.length !== 4) continue;
                const isValidBbox = bbox.every(v => typeof v === 'number' && Number.isFinite(v) && v >= -0.05 && v <= 1.05);
                if (!isValidBbox || bbox[2] <= bbox[0] || bbox[3] <= bbox[1]) continue;

                const clusterId = clusterByDetectionId.get(detectionId);
                if (!clusterId) continue; // Skip Tier 3 unclustered background faces

                const cluster = clustersById.get(clusterId);
                if (!cluster) continue;

                faces.push({
                    detectionId,
                    clusterId: cluster.clusterId,
                    numericId: cluster.numericId,
                    bbox,
                    name: cluster.name,
                    isNamed: cluster.isNamed,
                    avatarBaseUrl: cluster.avatarBaseUrl,
                    photoCount: cluster.photoCount,
                    href: this._clusterHrefCache.get(cluster.clusterId) || null
                });
            }

            return { faces, width, height };
        },

        // ── Overlay Rendering & Zoom/Pan Sync (Option A) ─────────────
        ensureOverlayElements: function () {
            if (this._viewportEl && document.body.contains(this._viewportEl)) {
                return;
            }
            const vp = document.createElement('div');
            vp.className = 'gp-face-tags-viewport';
            vp.setAttribute('data-gp-timtools', 'face-tags');

            const layer = document.createElement('div');
            layer.className = 'gp-face-tags-layer';
            vp.appendChild(layer);

            document.body.appendChild(vp);
            this._viewportEl = vp;
            this._layerEl = layer;
        },

        getEffectiveOverlayZIndex: function (activeImg) {
            let maxZ = 0;
            let el = activeImg;
            while (el && el !== document.body && el !== document.documentElement) {
                const z = parseInt(window.getComputedStyle(el).zIndex, 10);
                if (Number.isFinite(z) && z > maxZ) {
                    maxZ = z;
                }
                el = el.parentElement;
            }
            if (maxZ >= 9999) {
                return Math.min(2147483000, maxZ + 1);
            }
            return Math.max(maxZ + 1, 2000);
        },

        getStageClipRect: function (activeImg) {
            // Clip overlay to the photo viewer stage so zoomed/panned boxes never bleed over Info panel or top bar
            const vpWidth = window.innerWidth;
            const vpHeight = window.innerHeight;
            let rightBound = vpWidth;

            // Respect ONLY genuinely visible right-side Info panel (.YW656b)
            const activePeople = this.getActivePeopleSection();
            const candidateSidebars = activePeople && activePeople.closest('.YW656b')
                ? [activePeople.closest('.YW656b')]
                : Array.from(document.querySelectorAll('.YW656b'));

            for (const sb of candidateSidebars) {
                if (!sb || sb.closest('[aria-hidden="true"]')) continue;
                const cs = window.getComputedStyle(sb);
                if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) continue;
                const sRect = sb.getBoundingClientRect();
                if (
                    sRect.width > 120
                    && sRect.height > 120
                    && sRect.left >= vpWidth * 0.4
                    && sRect.left < rightBound
                    && sRect.right > sRect.left
                ) {
                    rightBound = sRect.left;
                }
            }

            // Walk up to the actual viewer stage (div.VmkiKe / c-wiz.A7ANFe) so zoomed boxes
            // fill the entire photo stage without being chopped at the unzoomed portrait margins
            const stage = activeImg.closest('div.VmkiKe') || activeImg.closest('c-wiz.A7ANFe');
            if (stage) {
                const sRect = stage.getBoundingClientRect();
                if (sRect.width >= 100 && sRect.height >= 100) {
                    const left = Math.max(0, sRect.left);
                    const top = Math.max(0, sRect.top);
                    const right = Math.min(rightBound, sRect.right);
                    const bottom = Math.min(vpHeight, sRect.bottom);
                    if (right > left && bottom > top) {
                        return { left, top, right, bottom };
                    }
                }
            }

            return { left: 0, top: 0, right: rightBound, bottom: vpHeight };
        },

        renderOverlay: function (forceRebuild = false) {
            this.ensureOverlayElements();

            if (
                this._settings.enableFaceTags === false
                || !this._tagsVisible
                || this._isSettling
                || !this._currentPhotoKey
                || this.isActiveItemVideo()
                || !Array.isArray(this._currentFaces)
                || this._currentFaces.length === 0
            ) {
                this.hideOverlay();
                return;
            }

            const activeImg = this.getActivePhotoImg();
            if (!activeImg) {
                this.hideOverlay();
                return;
            }

            const renderSignature = JSON.stringify({
                photo: this._currentPhotoKey,
                count: this._currentFaces.length,
                hrefs: this._currentFaces.map(f => f.href || ''),
                s: {
                    clickable: this._settings.faceTagsClickableFaces,
                    newTab: this._settings.faceTagsOpenInNewTab,
                    colorMode: this._settings.faceTagsColorMode,
                    customColor: this._settings.faceTagsCustomColor,
                    frameStyle: this._settings.faceTagsFrameStyle,
                    frameWidth: this._settings.faceTagsFrameWidth,
                    labelPos: this._settings.faceTagsLabelPosition,
                    fontSize: this._settings.faceTagsLabelFontSize,
                    bgStyle: this._settings.faceTagsLabelBgStyle,
                    unlabeled: this._settings.faceTagsUnlabeledText,
                    theme: this._settings.appTheme,
                    overrideColors: this._settings.enableCustomIconColors,
                    darkAccent: this._settings.customIconColorDark,
                    lightAccent: this._settings.customIconColorLight
                }
            });

            if (forceRebuild || renderSignature !== this._renderedKey) {
                this._renderedKey = renderSignature;
                this._layerEl.innerHTML = '';

                const imgRect = activeImg.getBoundingClientRect();
                const clip = this.getStageClipRect(activeImg);
                const estLabelHeight = (Number(this._settings.faceTagsLabelFontSize) || 13) + 14;
                const pos = this._settings.faceTagsLabelPosition || 'top-center';

                this._currentFaces.forEach((face, idx) => {
                    const boxTopScreen = imgRect.top + face.bbox[1] * imgRect.height;
                    const boxBottomScreen = imgRect.top + face.bbox[3] * imgRect.height;

                    let isFlipped = false;
                    if (pos.startsWith('top-') && (boxTopScreen - clip.top) < estLabelHeight) {
                        isFlipped = true;
                    } else if (pos.startsWith('bottom-') && (clip.bottom - boxBottomScreen) < estLabelHeight) {
                        isFlipped = true;
                    }

                    const boxEl = createFaceBoxElement(face, this._settings, {
                        colorIndex: idx,
                        isFlipped
                    });
                    this._layerEl.appendChild(boxEl);
                });
            }

            this.positionOverlay();
        },

        getActiveZoomPlaneRect: function (baseImg) {
            const vm = baseImg.closest('div.VmkiKe') || document.querySelector('div.VmkiKe');
            if (!vm) return null;

            const baseRect = baseImg.getBoundingClientRect();
            if (baseRect.width <= 0 || baseRect.height <= 0) return null;

            // Google Photos deep-zoom tiled pyramid: largest visible img.XkWAb-Iak2Lc inside div.VmkiKe
            // (Lives inside an aria-hidden="true" layer; minimap is ~266x266 so skip <= 320px.)
            // Pyramid element is square (width ~= height) and photo is anchored at top-left (bestRect.left, bestRect.top).
            const pyramids = vm.querySelectorAll('img.XkWAb-Iak2Lc');
            let bestRect = null;
            let bestArea = 0;

            for (const el of pyramids) {
                const r = el.getBoundingClientRect();
                if (r.width <= 320 && r.height <= 320) continue;

                const cs = window.getComputedStyle(el);
                if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;

                // Ensure immediate tile container isn't hidden/faded out
                const p = el.parentElement;
                if (p) {
                    const pcs = window.getComputedStyle(p);
                    if (pcs.display === 'none' || pcs.visibility === 'hidden' || Number(pcs.opacity) === 0) continue;
                    const pp = p.parentElement;
                    if (pp && pp !== vm) {
                        const ppcs = window.getComputedStyle(pp);
                        if (ppcs.display === 'none' || ppcs.visibility === 'hidden' || Number(ppcs.opacity) === 0) continue;
                    }
                }

                const area = r.width * r.height;
                if (area > bestArea) {
                    bestArea = area;
                    bestRect = r;
                }
            }

            if (!bestRect) return null;

            // Only switch to zoom plane when actually zoomed larger than the base photo
            const isZoomed = bestRect.width > baseRect.width * 1.03 || bestRect.height > baseRect.height * 1.03;
            if (!isZoomed) return null;

            // Derive EXIF-oriented aspect ratio from fDcn4b (fallback to baseImg rect)
            const srcW = (this._sourceDimensions && this._sourceDimensions.width) || baseRect.width;
            const srcH = (this._sourceDimensions && this._sourceDimensions.height) || baseRect.height;
            if (srcW <= 0 || srcH <= 0) return null;
            const photoRatio = srcW / srcH;

            let virtualW;
            let virtualH;
            if (photoRatio >= 1) {
                virtualW = bestRect.width;
                virtualH = bestRect.width / photoRatio;
            } else {
                virtualH = bestRect.height;
                virtualW = bestRect.height * photoRatio;
            }

            return {
                left: bestRect.left,
                top: bestRect.top,
                width: virtualW,
                height: virtualH
            };
        },

        positionOverlay: function () {
            if (!this._viewportEl || !this._layerEl) return;
            if (
                this._settings.enableFaceTags === false
                || !this._tagsVisible
                || this._isSettling
                || !this._currentPhotoKey
                || this.isActiveItemVideo()
                || !Array.isArray(this._currentFaces)
                || this._currentFaces.length === 0
            ) {
                this.hideOverlay();
                return;
            }

            const activeImg = this.getActivePhotoImg();
            if (!activeImg) {
                this.hideOverlay();
                return;
            }

            const zoomRect = this.getActiveZoomPlaneRect(activeImg);
            const imgRect = zoomRect || activeImg.getBoundingClientRect();
            if (imgRect.width <= 0 || imgRect.height <= 0) {
                this.hideOverlay();
                return;
            }

            const clip = this.getStageClipRect(activeImg);
            const clipL = Math.round(clip.left);
            const clipT = Math.round(clip.top);
            const clipW = Math.round(Math.max(0, clip.right - clip.left));
            const clipH = Math.round(Math.max(0, clip.bottom - clip.top));
            if (clipW <= 0 || clipH <= 0) {
                this.hideOverlay();
                return;
            }

            const imgL = Math.round((imgRect.left - clip.left) * 10) / 10;
            const imgT = Math.round((imgRect.top - clip.top) * 10) / 10;
            const imgW = Math.round(imgRect.width * 10) / 10;
            const imgH = Math.round(imgRect.height * 10) / 10;

            const zIdx = String(this.getEffectiveOverlayZIndex(activeImg));
            const geomKey = `${clipL},${clipT},${clipW},${clipH}|${imgL},${imgT},${imgW},${imgH}|${zIdx}`;
            if (geomKey === this._lastGeomKey) {
                return;
            }
            this._lastGeomKey = geomKey;

            this._viewportEl.style.display = 'block';
            if (this._lastZIndex !== zIdx) {
                this._lastZIndex = zIdx;
                this._viewportEl.style.zIndex = zIdx;
            }
            this._viewportEl.style.left = `${clipL}px`;
            this._viewportEl.style.top = `${clipT}px`;
            this._viewportEl.style.width = `${clipW}px`;
            this._viewportEl.style.height = `${clipH}px`;

            this._layerEl.style.left = `${imgL}px`;
            this._layerEl.style.top = `${imgT}px`;
            this._layerEl.style.width = `${imgW}px`;
            this._layerEl.style.height = `${imgH}px`;
            if (!this._layerEl.classList.contains('is-ready')) {
                this._layerEl.classList.add('is-ready');
            }

            logger.log(`Overlay positioned: clip=[${clipL},${clipT},${clipW}x${clipH}] img=[${imgL},${imgT},${imgW}x${imgH}] z=${zIdx} boxes=${this._layerEl.children.length}`);
        },

        scheduleSyncBurst: function (durationMs = 200, forceRescan = false) {
            if (!this._tagsVisible || this._isSettling || !this._currentFaces || this._currentFaces.length === 0) return;
            if (forceRescan) {
                this._cachedActiveImg = null;
            }
            const targetTime = performance.now() + durationMs;
            if (targetTime > this._syncActiveUntil) {
                this._syncActiveUntil = targetTime;
            }
            if (this._syncRafId !== null) return;

            const step = () => {
                this.positionOverlay();
                if (performance.now() < this._syncActiveUntil) {
                    this._syncRafId = requestAnimationFrame(step);
                } else {
                    this._syncRafId = null;
                }
            };
            this._syncRafId = requestAnimationFrame(step);
        },

        hideOverlay: function () {
            if (this._layerEl && this._layerEl.classList.contains('is-ready')) {
                this._layerEl.classList.remove('is-ready');
            }
            if (this._viewportEl && this._viewportEl.style.display !== 'none') {
                this._viewportEl.style.display = 'none';
            }
            this._lastGeomKey = '';
        }
    };

    window.TimTools.Modules.FaceTags = FaceTags;
})();
