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

    const BROWSER_VISIBLE_KEY = 'gp_timtools_face_tags_visible';
    const RELOAD_STATE_KEY = 'gp_timtools_ft_reload_state';
    const MAX_CACHE_ENTRIES = 150;
    const DISTINCT_WARNING_THRESHOLD = 38;

    const PERSON_OFF_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M19.78,22.63L17.15,20H4V17.2q0-0.85 0.44-1.56q0.44-0.71 1.16-1.09q1.13-0.57 2.29-0.92q1.16-0.35 2.36-0.53L1.38,4.22L2.8,2.8L21.2,21.2l-1.43,1.43ZM6,18h9.15l-3-3q-0.05,0-0.07,0T12,15q-1.4,0-2.78,0.34T6.5,16.35Q6.28,16.48 6.14,16.7Q6,16.93 6,17.2V18Zm12.4-3.45q0.72,0.35 1.15,1.06q0.43,0.71 0.45,1.54L16.65,13.8q0.45,0.18 0.89,0.35q0.44,0.18 0.86,0.4Zm-4.2-3.2L12.73,9.88q0.57-0.23 0.92-0.74T14,8q0-0.82-0.59-1.41T12,6q-0.63,0-1.14,0.35T10.13,7.27L8.65,5.8Q9.23,4.95 10.1,4.47T12,4q1.65,0 2.83,1.18T16,8q0,1.02-0.47,1.9T14.2,11.35ZM15.15,18H6q0,0 0.14,0T6.5,18q0.68,0 1.4,0t1.71,0t2.32,0q1.34,0 3.21,0ZM11.43,8.57Z"/></svg>`;

    const SPINNER_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M12 4V2C6.48 2 2 6.48 2 12h2c0-4.41 3.59-8 8-8zm0 16c4.41 0 8-3.59 8-8h2c0 5.52-4.48 10-10 10v-2z"/></svg>`;

    const DEFAULT_SETTINGS = {
        enableFaceTags: true,
        faceTagsClickableFaces: true,
        faceTagsOpenInNewTab: false,
        faceTagsColoringMode: 'single',
        faceTagsSingleColor: 'accent',
        faceTagsStatusNamedColor: 'accent',
        faceTagsStatusCurrentColor: '#FFD600',
        faceTagsStatusUnnamedColor: '#FF5252',
        faceTagsShowUnclustered: false,
        faceTagsStatusUnclusteredColor: '#9AA0A6',
        faceTagsPersonPalette: 'all',
        faceTagsPhotoStartColor: '#FF5252',
        faceTagsFrameStyle: 'corners',
        faceTagsFrameWidth: 2,
        faceTagsLabelPosition: 'top-center',
        faceTagsLabelFontSize: 13,
        faceTagsLabelBgStyle: 'pill-dark',
        faceTagsUnlabeledText: 'no name',
        faceTagsShowRemoveOnTag: false,
        faceTagsShowRemoveOnTagHoverOnly: true,
        faceTagsShowRemoveInInfo: false,
        faceTagsShowRemoveInToolbar: false,
        faceTagsRemoveConfirm: true,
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

    function rgbToLab(rgb) {
        if (!rgb) return { L: 0, a: 0, b: 0 };
        let R = rgb.r / 255;
        let G = rgb.g / 255;
        let B = rgb.b / 255;
        R = R > 0.04045 ? Math.pow((R + 0.055) / 1.055, 2.4) : R / 12.92;
        G = G > 0.04045 ? Math.pow((G + 0.055) / 1.055, 2.4) : G / 12.92;
        B = B > 0.04045 ? Math.pow((B + 0.055) / 1.055, 2.4) : B / 12.92;

        const X = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047;
        const Y = R * 0.2126 + G * 0.7152 + B * 0.0722;
        const Z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
        const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
        const fx = f(X);
        const fy = f(Y);
        const fz = f(Z);
        return { L: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz) };
    }

    function getColorDeltaE(hexA, hexB) {
        const rgbA = parseHexColor(hexA);
        const rgbB = parseHexColor(hexB);
        if (!rgbA || !rgbB) return 999;
        const c1 = rgbToLab(rgbA);
        const c2 = rgbToLab(rgbB);
        return Math.hypot(c1.L - c2.L, c1.a - c2.a, c1.b - c2.b);
    }

    function hslToHex(h, s, l) {
        const hue = ((h % 360) + 360) % 360;
        const sat = Math.max(0, Math.min(100, s)) / 100;
        const lig = Math.max(0, Math.min(100, l)) / 100;
        const k = (n) => (n + hue / 30) % 12;
        const a = sat * Math.min(lig, 1 - lig);
        const f = (n) => lig - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
        const toHex = (x) => Math.round(255 * x).toString(16).padStart(2, '0');
        return `#${toHex(f(0))}${toHex(f(8))}${toHex(f(4))}`.toUpperCase();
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

    // Strong 32-bit FNV-1a + Murmur3 finalizer for uniform deterministic person colors
    function hashString32(str) {
        let h = 2166136261 >>> 0;
        const s = String(str || '');
        for (let i = 0; i < s.length; i++) {
            h ^= s.charCodeAt(i);
            h = Math.imul(h, 16777619);
        }
        h ^= h >>> 16;
        h = Math.imul(h, 0x85ebca6b);
        h ^= h >>> 13;
        h = Math.imul(h, 0xc2b2ae35);
        h ^= h >>> 16;
        return h >>> 0;
    }

    function generatePersonColor(clusterId, paletteStyle = 'all') {
        const h1 = hashString32(clusterId || 'unknown');
        const h2 = hashString32(`${clusterId || 'unknown'}:s`);
        const h3 = hashString32(`${clusterId || 'unknown'}:l`);

        const hue = (h1 % 3600) / 10;
        if (paletteStyle === 'vivid') {
            const s = 86 + (h2 % 12); // 86..97%
            const l = 54 + (h3 % 14); // 54..67%
            return hslToHex(hue, s, l);
        }
        if (paletteStyle === 'pastel') {
            const s = 54 + (h2 % 20); // 54..73%
            const l = 74 + (h3 % 12); // 74..85%
            return hslToHex(hue, s, l);
        }
        // 'all' — full visible spectrum across saturation & lightness
        const s = 48 + (h2 % 48); // 48..95%
        const l = 50 + (h3 % 30); // 50..79%
        return hslToHex(hue, s, l);
    }

    let cachedPhotoCandidates = null;
    function getPhotoColorCandidates() {
        if (cachedPhotoCandidates) return cachedPhotoCandidates;
        const list = [];
        for (let h = 0; h < 360; h += 5) {
            list.push(hslToHex(h, 92, 58));
            list.push(hslToHex(h, 88, 72));
        }
        list.push('#FFFFFF', '#FFD600', '#00E676', '#2979FF', '#FF1744', '#D500F9', '#00E5FF', '#FF9100');
        cachedPhotoCandidates = list.map((hex) => ({ hex, lab: rgbToLab(parseHexColor(hex)) }));
        return cachedPhotoCandidates;
    }

    // Greedy max-min CIE Lab perceptual distance sequence starting from startHex
    function generateDistinctPhotoColors(startHex, count) {
        const total = Math.max(0, Number(count) || 0);
        if (total === 0) return [];
        const safeStart = parseHexColor(startHex) ? startHex.toUpperCase() : '#FF5252';
        const chosen = [{ hex: safeStart, lab: rgbToLab(parseHexColor(safeStart)) }];
        if (total === 1) return [safeStart];

        const candidates = getPhotoColorCandidates();
        for (let k = 1; k < total; k++) {
            let best = candidates[0];
            let bestMinDist = -1;
            for (let i = 0; i < candidates.length; i++) {
                const c = candidates[i];
                let minDist = Infinity;
                for (let j = 0; j < chosen.length; j++) {
                    const u = chosen[j].lab;
                    const dist = Math.hypot(c.lab.L - u.L, c.lab.a - u.a, c.lab.b - u.b);
                    if (dist < minDist) minDist = dist;
                    if (minDist <= bestMinDist) break;
                }
                if (minDist > bestMinDist) {
                    bestMinDist = minDist;
                    best = c;
                }
            }
            chosen.push(best);
        }
        return chosen.map((c) => c.hex);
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

    function resolveSettingColorHex(value, settings, fallbackHex = '#FFFFFF') {
        if (!value || value === 'accent') {
            return resolveActiveAccentHex(settings);
        }
        return parseHexColor(value) ? value.toUpperCase() : fallbackHex;
    }

    function resolveFaceColor(settings, faceKey, index, context = {}) {
        const mode = settings.faceTagsColoringMode || 'single';
        switch (mode) {
            case 'status': {
                if (context.isUnclustered) {
                    return resolveSettingColorHex(settings.faceTagsStatusUnclusteredColor, settings, '#9AA0A6');
                }
                if (context.isCurrentPerson) {
                    return resolveSettingColorHex(settings.faceTagsStatusCurrentColor, settings, '#FFD600');
                }
                if (context.isNamed === false) {
                    return resolveSettingColorHex(settings.faceTagsStatusUnnamedColor, settings, '#FF5252');
                }
                return resolveSettingColorHex(settings.faceTagsStatusNamedColor, settings, resolveActiveAccentHex(settings));
            }
            case 'per-person': {
                return generatePersonColor(faceKey, settings.faceTagsPersonPalette || 'all');
            }
            case 'per-photo': {
                if (Array.isArray(context.photoColors) && typeof index === 'number' && context.photoColors[index]) {
                    return context.photoColors[index];
                }
                const startHex = resolveSettingColorHex(settings.faceTagsPhotoStartColor, settings, '#FF5252');
                const seq = generateDistinctPhotoColors(startHex, Math.max(1, (typeof index === 'number' ? index : 0) + 1));
                return seq[typeof index === 'number' ? index : 0] || startHex;
            }
            case 'single':
            default: {
                return resolveSettingColorHex(settings.faceTagsSingleColor, settings, resolveActiveAccentHex(settings));
            }
        }
    }

    // ── Google Photos /search/<base64-protobuf> Encoder/Decoder ──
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

    function buildPersonSearchUrl(clusterId) {
        if (!clusterId || typeof clusterId !== 'string') return null;
        // Google Photos expects STANDARD Base64 (+ and /, URL-encoded via encodeURIComponent), NOT base64url (- and _).
        // Using base64url causes Google's strict decoder to fail and wrap the token as a plain text search (ClBDZ0Fp...).
        // Protobuf layout: Field 1="", Field 4.2.1.1.1.2=clusterId, Field 5=timestampMs.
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
        const accountMatch = window.location.pathname.match(/^(\/u\/\d+)/);
        const accountPrefix = accountMatch ? accountMatch[1] : '';
        return `${window.location.origin}${accountPrefix}/search/${encoded}`;
    }

    function extractCurrentSearchClusterId() {
        const match = window.location.pathname.match(/\/search\/([^/]+)/);
        if (!match || !match[1]) return null;
        const decoded = base64ToString(match[1]);
        if (!decoded) return null;
        const keyMatch = decoded.match(/AF1Qip[A-Za-z0-9_-]{30,50}/);
        return keyMatch ? keyMatch[0] : null;
    }

    // Crosshair SVG: circle diameter = longer side (r=100 in 300x300 viewBox), ticks = R/3 inward & outward
    function createCrosshairSvg() {
        const ns = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(ns, 'svg');
        svg.setAttribute('viewBox', '0 0 300 300');
        svg.setAttribute('class', 'gp-ft-crosshair-svg');
        svg.setAttribute('aria-hidden', 'true');

        const circle = document.createElementNS(ns, 'circle');
        circle.setAttribute('cx', '150');
        circle.setAttribute('cy', '150');
        circle.setAttribute('r', '100');
        svg.appendChild(circle);

        const ticks = [
            [150, 16.67, 150, 83.33],   // top
            [150, 216.67, 150, 283.33], // bottom
            [16.67, 150, 83.33, 150],   // left
            [216.67, 150, 283.33, 150]  // right
        ];
        ticks.forEach(([x1, y1, x2, y2]) => {
            const line = document.createElementNS(ns, 'line');
            line.setAttribute('x1', String(x1));
            line.setAttribute('y1', String(y1));
            line.setAttribute('x2', String(x2));
            line.setAttribute('y2', String(y2));
            svg.appendChild(line);
        });

        return svg;
    }

    // ── Shared DOM Builder (also usable by Options live preview) ─
    function createFaceBoxElement(face, settings, options = {}) {
        const color = options.resolvedColor || resolveFaceColor(
            settings,
            face.clusterId || face.detectionId || face.name || '',
            options.colorIndex,
            {
                isNamed: face.isNamed,
                isUnclustered: Boolean(face.isUnclustered),
                isCurrentPerson: Boolean(options.isCurrentPerson),
                photoColors: options.photoColors
            }
        );
        const contrastText = getContrastTextColor(color);
        const frameStyle = settings.faceTagsFrameStyle || 'corners';
        const frameWidth = Math.max(1, Math.min(8, Number(settings.faceTagsFrameWidth) || 2));
        const labelPos = settings.faceTagsLabelPosition || 'top-center';
        const fontSize = Math.max(10, Math.min(24, Number(settings.faceTagsLabelFontSize) || 13));
        const bgStyle = settings.faceTagsLabelBgStyle || 'pill-dark';

        const splitLayers = Boolean(options.splitLayers);
        const applyBoxProps = (el) => {
            el.style.setProperty('--ft-color', color);
            el.style.setProperty('--ft-stroke-width', `${frameWidth}px`);
            el.style.setProperty('--ft-font-size', `${fontSize}px`);
            el.style.setProperty('--ft-contrast-text', contrastText);
            el.style.setProperty('--ft-label-gap', `${Math.max(5, Math.round(frameWidth + 3))}px`);
            if (Array.isArray(face.bbox) && face.bbox.length === 4) {
                const [x1, y1, x2, y2] = face.bbox;
                el.style.left = `${x1 * 100}%`;
                el.style.top = `${y1 * 100}%`;
                el.style.width = `${(x2 - x1) * 100}%`;
                el.style.height = `${(y2 - y1) * 100}%`;
                el.dataset.bw = String(x2 - x1);
                el.dataset.bh = String(y2 - y1);
            }
        };

        const box = document.createElement('div');
        box.className = 'gp-face-box';
        applyBoxProps(box);

        let labelAnchor = box;
        if (splitLayers) {
            labelAnchor = document.createElement('div');
            labelAnchor.className = 'gp-ft-label-anchor';
            applyBoxProps(labelAnchor);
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
            } else if (frameStyle === 'crosshair') {
                frame.appendChild(createCrosshairSvg());
                if (options.preview) {
                    box.style.setProperty('--ft-crosshair-size', '150%');
                    box.style.setProperty('--ft-crosshair-gap-y', '18px');
                    if (splitLayers) {
                        labelAnchor.style.setProperty('--ft-crosshair-size', '150%');
                        labelAnchor.style.setProperty('--ft-crosshair-gap-y', '18px');
                    }
                }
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

        const isUnclustered = Boolean(face.isUnclustered);
        const hasLabelText = !isUnclustered && labelText.length > 0;
        const showRemoveIcon = !isUnclustered && Boolean(settings.faceTagsShowRemoveOnTag && (face.clusterId || options.preview));

        let labelEl = null;
        if (labelPos !== 'none' && (hasLabelText || showRemoveIcon)) {
            const label = document.createElement('div');
            label.className = `gp-ft-label pos-${labelPos} bg-${bgStyle}`;
            if (options.isFlipped) {
                label.classList.add('is-flipped');
            }
            if (!hasLabelText && showRemoveIcon) {
                label.classList.add('is-icon-only');
            }

            if (hasLabelText) {
                const textSpan = document.createElement('span');
                textSpan.className = 'gp-ft-label-text';
                textSpan.textContent = labelText;
                label.appendChild(textSpan);
            }

            if (showRemoveIcon) {
                const isHoverOnly = settings.faceTagsShowRemoveOnTagHoverOnly === true;
                if (isHoverOnly) {
                    box.classList.add('is-remove-hover-only');
                    labelAnchor.classList.add('is-remove-hover-only');
                    label.classList.add('is-remove-hover-only');
                }

                const removeBtn = document.createElement('button');
                removeBtn.type = 'button';
                removeBtn.className = 'gp-ft-label-remove-btn';
                removeBtn.setAttribute('aria-label', labelText ? `Remove ${labelText} (wrong person)` : 'Remove wrong person');
                removeBtn.setAttribute('title', 'Wrong person — remove from results');
                removeBtn.innerHTML = PERSON_OFF_SVG;

                if (options.preview) {
                    removeBtn.classList.add('is-preview');
                    removeBtn.tabIndex = -1;
                    removeBtn.setAttribute('aria-hidden', 'true');
                } else if (typeof options.onRemoveClick === 'function') {
                    const handleRemove = (e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        e.stopImmediatePropagation();
                        options.onRemoveClick(removeBtn);
                    };
                    removeBtn.addEventListener('click', handleRemove);
                    removeBtn.addEventListener('mousedown', (e) => {
                        e.stopPropagation();
                    });
                    removeBtn.addEventListener('keydown', (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                            handleRemove(e);
                        }
                    });
                }

                label.appendChild(removeBtn);
            }

            labelAnchor.appendChild(label);
            labelEl = label;
        }

        // Link hover state between split frame box and label anchor so hovering either highlights frame & reveals remove icon
        if (splitLayers) {
            const setHovered = (on) => {
                box.classList.toggle('is-hovered', on);
                labelAnchor.classList.toggle('is-hovered', on);
            };
            box.addEventListener('mouseenter', () => setHovered(true));
            box.addEventListener('mouseleave', () => setHovered(false));
            if (labelEl) {
                labelEl.addEventListener('mouseenter', () => setHovered(true));
                labelEl.addEventListener('mouseleave', () => setHovered(false));
            }
        }

        // Clickability: unclustered faces have no cluster page, so they are frame-only
        const targetHref = isUnclustered ? null : (face.href || buildPersonSearchUrl(face.clusterId));
        if (!isUnclustered && settings.faceTagsClickableFaces && targetHref && !options.preview) {
            const wireNavigation = (el) => {
                el.classList.add('is-clickable');
                el.setAttribute('role', 'link');
                el.setAttribute('tabindex', '0');
                el.setAttribute('aria-label', labelText ? `Open ${labelText}` : 'Open person');

                const navigate = (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    e.stopImmediatePropagation();
                    if (settings.faceTagsOpenInNewTab) {
                        window.open(targetHref, '_blank', 'noopener,noreferrer');
                        return;
                    }
                    // Use Google's native SPA link when visible in Info panel for instant navigation
                    if (face.clusterId) {
                        const nativeLink = document.querySelector(`div.rgXyU a.eNIBQd[data-id="${CSS.escape(face.clusterId)}"]`);
                        if (nativeLink && !nativeLink.closest('[aria-hidden="true"]')) {
                            nativeLink.click();
                            return;
                        }
                    }
                    window.location.href = targetHref;
                };

                el.addEventListener('click', navigate);
                el.addEventListener('mousedown', (e) => {
                    e.stopPropagation();
                });
                el.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        navigate(e);
                    }
                });
            };

            wireNavigation(box);
            if (splitLayers && labelEl) {
                wireNavigation(labelAnchor);
            }
        }

        return splitLayers ? { box, labelAnchor } : box;
    }

    // ── Module Implementation ────────────────────────────────────
    const FaceTags = {
        _settings: { ...DEFAULT_SETTINGS },
        _tagsVisible: false,
        _observer: null,
        _intervalId: null,
        _lastUrl: '',
        _currentPhotoKey: null,
        _currentDedupKey: null,
        _currentFaces: null,
        _currentUnclusteredFaces: null,
        _sourceDimensions: null,
        _faceCache: new Map(),         // photoId -> { faces, width, height, dedupKey }
        _inFlight: new Map(),          // photoId -> Promise
        _removingClusters: new Set(),  // clusterId currently executing h0xYQd
        _clusterHrefCache: new Map(),  // clusterId -> full URL string
        _clusterItemsCache: new Map(), // clusterId -> { items: Array<{mediaKey, dedupKey, timestampMs, tzOffsetMs}>, fetchedAt }
        _trackedClusterId: null,
        _trackedSelectedKeys: new Set(),
        _lastSelectedGridKey: null,
        _scrollSyncRafId: null,
        _viewportEl: null,
        _layerEl: null,
        _framesLayerEl: null,
        _labelsLayerEl: null,
        _mountMode: '',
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

        // Expose helpers for Options live preview & controls
        createFaceBoxElement,
        resolveFaceColor,
        resolveSettingColorHex,
        getContrastTextColor,
        getColorDeltaE,
        generatePersonColor,
        generateDistinctPhotoColors,
        buildPersonSearchUrl,
        extractCurrentSearchClusterId,
        DISTINCT_WARNING_THRESHOLD,

        init: async function () {
            if (this._initialized) return;
            this._initialized = true;
            logger.log('Init FaceTags');

            // Load browser-wide toggle state
            this._tagsVisible = await this.loadVisibility();

            // Load initial settings
            await this.loadSettings();

            // React live to settings changes from Options and toggle state across tabs
            if (chrome.storage && chrome.storage.onChanged) {
                chrome.storage.onChanged.addListener((changes, area) => {
                    if (area === 'sync') {
                        this.loadSettings().then(() => {
                            this.syncToggleButton();
                            this.syncInfoRemoveButtons();
                            this.syncToolbarRemoveButton();
                            this.renderOverlay(true);
                        });
                    } else if (area === 'local' && changes[BROWSER_VISIBLE_KEY]) {
                        const nextVisible = changes[BROWSER_VISIBLE_KEY].newValue === true;
                        if (nextVisible !== this._tagsVisible) {
                            this._tagsVisible = nextVisible;
                            this.syncToggleButton();
                            if (this._tagsVisible) {
                                this.renderOverlay(true);
                            } else {
                                this.hideOverlay();
                            }
                        }
                    }
                });
            }

            this.ensureOverlayElements();
            this.attachGlobalListeners();
            this.restoreReloadState();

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
                        if (!this._currentPhotoKey) {
                            this.syncToolbarRemoveButton();
                            return;
                        }
                        this.harvestPeopleDomHrefs();
                        this.syncToggleButton();
                        this.syncInfoRemoveButtons();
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
            // Our injected toggle button, info remove button, toolbar button, modal, or toast
            if (el.classList && (
                el.classList.contains('gp-face-tags-toggle')
                || el.classList.contains('gp-ft-info-remove-btn')
                || el.classList.contains('gp-ft-toolbar-remove-container')
                || el.classList.contains('gp-ft-toolbar-remove-btn')
                || el.classList.contains('gp-ft-modal-overlay')
                || el.classList.contains('gp-ft-toast')
                || el.closest?.('.gp-ft-modal-overlay')
            )) {
                return true;
            }
            // Class mutations caused by our own injected classes on People header / list items
            if (record.type === 'attributes' && record.attributeName === 'class' && el.classList && (
                el.classList.contains('wiOkb')
                || el.classList.contains('nenVne')
            )) {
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
                        || n.classList?.contains('gp-ft-info-remove-btn')
                        || n.classList?.contains('gp-ft-toolbar-remove-container')
                        || n.classList?.contains('gp-ft-toolbar-remove-btn')
                        || n.classList?.contains('gp-ft-modal-overlay')
                        || n.classList?.contains('gp-ft-toast')
                    ))
                )) {
                    return true;
                }
            }
            return false;
        },

        loadVisibility: function () {
            return new Promise((resolve) => {
                if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                    chrome.storage.local.get([BROWSER_VISIBLE_KEY], (items) => {
                        if (chrome.runtime && chrome.runtime.lastError) {
                            logger.warn('Failed to read face tags visibility from storage.local:', chrome.runtime.lastError.message);
                            resolve(false);
                            return;
                        }
                        if (items && typeof items[BROWSER_VISIBLE_KEY] === 'boolean') {
                            resolve(items[BROWSER_VISIBLE_KEY]);
                            return;
                        }
                        try {
                            resolve(localStorage.getItem(BROWSER_VISIBLE_KEY) === '1');
                        } catch (_) {
                            resolve(false);
                        }
                    });
                    return;
                }
                try {
                    resolve(localStorage.getItem(BROWSER_VISIBLE_KEY) === '1');
                } catch (_) {
                    resolve(false);
                }
            });
        },

        saveVisibility: function (visible) {
            const flag = Boolean(visible);
            if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                chrome.storage.local.set({ [BROWSER_VISIBLE_KEY]: flag }, () => {
                    if (chrome.runtime && chrome.runtime.lastError) {
                        logger.warn('Failed to save face tags visibility to storage.local:', chrome.runtime.lastError.message);
                    }
                });
            }
            try {
                localStorage.setItem(BROWSER_VISIBLE_KEY, flag ? '1' : '0');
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

            // Track selected photo keys across virtualized scrolling & Shift+Click ranges on person grids
            document.addEventListener('scroll', () => {
                if (!this.isPersonGridPage() || !this._settings.faceTagsShowRemoveInToolbar) return;
                if (this._scrollSyncRafId !== null) return;
                this._scrollSyncRafId = requestAnimationFrame(() => {
                    this._scrollSyncRafId = null;
                    this.syncTrackedSelection();
                    this.syncToolbarRemoveButton();
                });
            }, { passive: true, capture: true });

            document.addEventListener('click', (e) => {
                if (!this.isPersonGridPage() || !this._settings.faceTagsShowRemoveInToolbar) return;
                const clearBtn = e.target.closest?.('button[aria-label="Clear selection"], [aria-label="Clear selection"]');
                if (clearBtn) {
                    this.resetTrackedSelection();
                    return;
                }
                const checkbox = e.target.closest?.('.rtIMgb [role="checkbox"]');
                if (!checkbox) return;
                const tile = checkbox.closest('.rtIMgb');
                const mediaKey = this.extractMediaKeyFromTile(tile);
                if (!mediaKey) return;

                const clusterId = extractCurrentSearchClusterId();
                if (clusterId && clusterId !== this._trackedClusterId) {
                    this.resetTrackedSelection(clusterId);
                }

                const prevKey = this._lastSelectedGridKey;
                const isShift = Boolean(e.shiftKey);
                const wasChecked = checkbox.getAttribute('aria-checked') === 'true';

                setTimeout(() => {
                    if (!this.isPersonGridPage()) return;
                    const nowChecked = checkbox.getAttribute('aria-checked') === 'true' || tile.classList.contains('R1sU4e');
                    if (nowChecked) {
                        this._trackedSelectedKeys.add(mediaKey);
                        this._lastSelectedGridKey = mediaKey;
                        if (isShift && prevKey && prevKey !== mediaKey && clusterId) {
                            this.fillShiftClickRange(clusterId, prevKey, mediaKey);
                        }
                    } else if (wasChecked || !nowChecked) {
                        this._trackedSelectedKeys.delete(mediaKey);
                        if (this._lastSelectedGridKey === mediaKey) {
                            this._lastSelectedGridKey = null;
                        }
                    }
                    this.syncTrackedSelection();
                    this.syncToolbarRemoveButton();
                }, 40);
            }, true);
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
                this._currentDedupKey = null;
                this._currentFaces = null;
                this._currentUnclusteredFaces = null;
                this._sourceDimensions = null;
                this._renderedKey = '';
                this.hideOverlay();
                this.removeAllToggleButtons();
                this.removeAllInfoRemoveButtons();
                this.syncToolbarRemoveButton();
                return;
            }

            if (photoKey !== this._currentPhotoKey) {
                this._currentPhotoKey = photoKey;
                this._currentDedupKey = null;
                this._currentFaces = null;
                this._currentUnclusteredFaces = null;
                this._sourceDimensions = null;
                this._renderedKey = '';
                this._lastGeomKey = '';
                this._cachedActiveImg = null;
                this._lastVideoCheckAt = 0;
                this.hideOverlay();
                this.removeToolbarRemoveButton();
                this.syncToggleButton();
                this.syncInfoRemoveButtons();

                // Gate reveal until Google Photos slide transition finishes
                this.beginRouteSettle();

                clearTimeout(this._fetchDebounceId);
                const cached = this._faceCache.get(photoKey);
                if (cached) {
                    this._currentFaces = cached.faces;
                    this._currentUnclusteredFaces = cached.unclusteredFaces || [];
                    this._currentDedupKey = cached.dedupKey || null;
                    this._sourceDimensions = { width: cached.width, height: cached.height };
                    this.harvestPeopleDomHrefs();
                    this.syncToggleButton();
                    this.syncInfoRemoveButtons();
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
                this.removeAllInfoRemoveButtons();
                this.syncTrackedSelection();
                this.syncToolbarRemoveButton();
                return;
            }
            if (photoKey !== this._currentPhotoKey) {
                this.onRouteChange();
                return;
            }
            this.harvestPeopleDomHrefs();
            this.syncToggleButton();
            this.syncInfoRemoveButtons();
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

        removeAllInfoRemoveButtons: function () {
            document.querySelectorAll('.gp-ft-info-remove-btn').forEach((btn) => btn.remove());
            document.querySelectorAll('li.nenVne.gp-ft-person-item').forEach((li) => li.classList.remove('gp-ft-person-item'));
        },

        // ── Selection Toolbar "Wrong person" Button (person search grid only) ──
        isPersonGridPage: function () {
            if (this.getCurrentPhotoKey()) return false;
            return Boolean(extractCurrentSearchClusterId());
        },

        getGridScrollContainer: function () {
            return document.querySelector('c-wiz.B6Rt6d.zcLWac.eejsDc.eYBxsc')
                || document.querySelector('c-wiz.B6Rt6d.zcLWac.eejsDc')
                || document.scrollingElement;
        },

        extractMediaKeyFromTile: function (el) {
            if (!el) return null;
            const link = el.querySelector('a[href*="/photo/"]');
            const href = link?.getAttribute('href') || '';
            const m = href.match(/\/photo\/([A-Za-z0-9_-]+)/);
            return m && m[1] ? m[1] : null;
        },

        resetTrackedSelection: function (nextClusterId = null) {
            this._trackedClusterId = nextClusterId;
            this._trackedSelectedKeys.clear();
            this._lastSelectedGridKey = null;
        },

        // Reads native selection counter (e.g. "12 selected") from the selection toolbar even when tiles are virtualized out
        getNativeToolbarSelectedCount: function () {
            const targetContainer = this.findSelectionToolbarContainer();
            if (!targetContainer) return 0;
            const clearBtn = document.querySelector('button[aria-label="Clear selection"], [aria-label="Clear selection"]');
            const bar = (clearBtn && clearBtn.closest('[role="menubar"], .QtDoYb, header, div.yDSiEe'))
                || targetContainer.closest('[role="menubar"], header, .QtDoYb, .c9yG5b')?.parentElement
                || targetContainer.parentElement
                || document;
            const text = (bar.textContent || '').replace(/\s+/g, ' ').trim();
            const m = text.match(/(\d+)\s+(?:selected|вибрано|выбрано)/i)
                || text.match(/(?:^|\s)(\d+)\s*$/);
            return m ? parseInt(m[1], 10) : 0;
        },

        // Synchronizes visible DOM selection state into _trackedSelectedKeys so virtualized off-screen selections survive scrolling
        syncTrackedSelection: function () {
            const clusterId = extractCurrentSearchClusterId();
            if (!clusterId || this.getCurrentPhotoKey()) {
                if (this._trackedSelectedKeys.size > 0 || this._trackedClusterId !== null) {
                    this.resetTrackedSelection(null);
                }
                return;
            }
            if (clusterId !== this._trackedClusterId) {
                this.resetTrackedSelection(clusterId);
            }

            const hasToolbar = Boolean(this.findSelectionToolbarContainer());
            const mountedTiles = document.querySelectorAll('.rtIMgb');
            let mountedSelectedCount = 0;

            for (const tile of mountedTiles) {
                const mk = this.extractMediaKeyFromTile(tile);
                if (!mk) continue;
                const isSelected = tile.classList.contains('R1sU4e')
                    || Boolean(tile.querySelector('[role="checkbox"][aria-checked="true"]'));
                if (isSelected) {
                    mountedSelectedCount++;
                    this._trackedSelectedKeys.add(mk);
                } else {
                    this._trackedSelectedKeys.delete(mk);
                }
            }

            if (!hasToolbar && mountedSelectedCount === 0 && this._trackedSelectedKeys.size > 0) {
                this.resetTrackedSelection(clusterId);
            }
        },

        // Fetches all media items (mediaKey, dedupKey, timestampMs, tzOffsetMs) for a cluster via EzkLib
        fetchClusterItems: async function (clusterId, forceRefresh = false) {
            if (!clusterId) return [];
            const cached = this._clusterItemsCache.get(clusterId);
            if (!forceRefresh && cached && (Date.now() - cached.fetchedAt) < 5 * 60 * 1000) {
                return cached.items;
            }

            const items = [];
            const seen = new Set();
            let pageToken = null;
            const MAX_PAGES = 40;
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
                    items.push({
                        mediaKey,
                        dedupKey: typeof entry?.[3] === 'string' && entry[3] ? entry[3] : null,
                        timestampMs: typeof entry?.[2] === 'number' ? entry[2] : 0,
                        tzOffsetMs: typeof entry?.[4] === 'number' ? entry[4] : 0
                    });
                }
                const nextToken = typeof resp?.[1] === 'string' && resp[1] ? resp[1] : null;
                if (!nextToken || list.length === 0) break;
                pageToken = nextToken;
            }

            this._clusterItemsCache.set(clusterId, { items, fetchedAt: Date.now() });
            return items;
        },

        fillShiftClickRange: async function (clusterId, fromKey, toKey) {
            try {
                const items = await this.fetchClusterItems(clusterId);
                const idxA = items.findIndex((it) => it.mediaKey === fromKey);
                const idxB = items.findIndex((it) => it.mediaKey === toKey);
                if (idxA === -1 || idxB === -1) return;
                const start = Math.min(idxA, idxB);
                const end = Math.max(idxA, idxB);
                for (let i = start; i <= end; i++) {
                    this._trackedSelectedKeys.add(items[i].mediaKey);
                }
                this.syncToolbarRemoveButton();
            } catch (err) {
                logger.warn('Failed to resolve Shift+Click range via EzkLib:', err);
            }
        },

        getSelectedGridPhotos: function () {
            this.syncTrackedSelection();
            const keys = Array.from(this._trackedSelectedKeys);
            const elements = [];
            const selectedSet = new Set(keys);
            const mountedTiles = document.querySelectorAll('.rtIMgb');
            for (const el of mountedTiles) {
                const mk = this.extractMediaKeyFromTile(el);
                if (mk && selectedSet.has(mk)) {
                    elements.push(el);
                }
            }
            return { keys, elements };
        },

        saveReloadState: function (clusterId, toastText) {
            try {
                const scroller = this.getGridScrollContainer();
                const scrollTop = scroller ? scroller.scrollTop : 0;
                sessionStorage.setItem(RELOAD_STATE_KEY, JSON.stringify({
                    clusterId,
                    scrollTop,
                    toast: toastText,
                    savedAt: Date.now()
                }));
            } catch (_) {
                // Ignore sessionStorage errors
            }
        },

        restoreReloadState: function () {
            let raw = null;
            try {
                raw = sessionStorage.getItem(RELOAD_STATE_KEY);
            } catch (_) {
                return;
            }
            if (!raw) return;

            let state = null;
            try {
                state = JSON.parse(raw);
            } catch (_) {
                sessionStorage.removeItem(RELOAD_STATE_KEY);
                return;
            }
            if (!state || (Date.now() - (state.savedAt || 0)) > 30000) {
                sessionStorage.removeItem(RELOAD_STATE_KEY);
                return;
            }

            const currentClusterId = extractCurrentSearchClusterId();
            if (!currentClusterId || currentClusterId !== state.clusterId) return;

            sessionStorage.removeItem(RELOAD_STATE_KEY);
            if (state.toast) {
                this.showToast(state.toast);
            }

            const targetScroll = Math.max(0, Number(state.scrollTop) || 0);
            if (targetScroll <= 0) return;

            let attempts = 0;
            const MAX_ATTEMPTS = 40;
            const tryRestore = () => {
                attempts++;
                const scroller = this.getGridScrollContainer();
                if (scroller && scroller.scrollHeight >= targetScroll + 80) {
                    scroller.scrollTop = targetScroll;
                    if (Math.abs(scroller.scrollTop - targetScroll) <= 40 || attempts >= MAX_ATTEMPTS) {
                        return;
                    }
                }
                if (attempts < MAX_ATTEMPTS) {
                    setTimeout(tryRestore, 150);
                }
            };
            tryRestore();
        },

        findSelectionToolbarContainer: function () {
            let target = document.querySelector('div[jscontroller="MHDZYd"]');
            if (!target) {
                target = document.querySelector('.c9yG5b.txMZRd');
            }
            if (!target) {
                const buttons = document.querySelectorAll('div[role="button"]');
                for (const btn of buttons) {
                    const label = btn.getAttribute('aria-label');
                    const text = (btn.innerText || '').trim();
                    if (text === 'Share' || label === 'Share' || label === 'Поділитися') {
                        target = btn.parentElement;
                        break;
                    }
                }
            }
            return target;
        },

        removeToolbarRemoveButton: function () {
            document.querySelectorAll('.gp-ft-toolbar-remove-container').forEach((el) => el.remove());
        },

        syncToolbarRemoveButton: function () {
            const shouldCheck = Boolean(
                this._settings.enableFaceTags !== false
                && this._settings.faceTagsShowRemoveInToolbar === true
                && this.isPersonGridPage()
            );
            if (!shouldCheck) {
                this.removeToolbarRemoveButton();
                return;
            }

            const targetContainer = this.findSelectionToolbarContainer();
            if (!targetContainer) {
                this.removeToolbarRemoveButton();
                return;
            }

            this.syncTrackedSelection();
            const trackedCount = this._trackedSelectedKeys.size;
            const nativeCount = this.getNativeToolbarSelectedCount();
            if (trackedCount === 0 && nativeCount === 0) {
                this.removeToolbarRemoveButton();
                return;
            }

            let container = targetContainer.querySelector('.gp-ft-toolbar-remove-container');
            if (!container) {
                container = document.createElement('div');
                container.className = 'DNAsC G6iPcb gp-ft-toolbar-remove-container';

                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'pYTkkf-Bz112c-LgbsSe pYTkkf-Bz112c-LgbsSe-OWXEXe-SfQLQb-suEOdc gp-ft-toolbar-remove-btn';
                btn.innerHTML = PERSON_OFF_SVG;

                btn.addEventListener('click', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    e.stopImmediatePropagation();
                    this.handleToolbarRemoveSelected(btn);
                });
                btn.addEventListener('mousedown', (e) => {
                    e.stopPropagation();
                });

                container.appendChild(btn);
                targetContainer.prepend(container);
            }

            const btn = container.querySelector('.gp-ft-toolbar-remove-btn');
            if (btn) {
                const label = (nativeCount > trackedCount)
                    ? `Remove ${trackedCount} of ${nativeCount} selected photos (wrong person) — scroll past missing selection to capture all`
                    : `Remove ${trackedCount} selected photo${trackedCount === 1 ? '' : 's'} (wrong person)`;
                if (btn.getAttribute('title') !== label) btn.setAttribute('title', label);
                if (btn.getAttribute('aria-label') !== label) btn.setAttribute('aria-label', label);
            }
        },

        getCurrentPersonDisplayName: function () {
            const heading = document.querySelector('h1, input[aria-label="Name"], [jsname="YASyvd"]');
            const txt = heading ? (heading.value || heading.textContent || '').trim() : '';
            if (txt && txt.length <= 60 && !/^(select|selected|search|photos)/i.test(txt)) {
                return txt;
            }
            return '';
        },

        handleToolbarRemoveSelected: async function (btn) {
            const clusterId = extractCurrentSearchClusterId();
            if (!clusterId) return;

            const { keys } = this.getSelectedGridPhotos();
            const nativeCount = this.getNativeToolbarSelectedCount();
            if (keys.length === 0) {
                this.showToast('No selected photo keys captured — scroll over selected items first', true);
                return;
            }

            const personName = this.getCurrentPersonDisplayName();
            const needConfirm = this._settings.faceTagsRemoveConfirm !== false;
            if (needConfirm) {
                const confirmed = await this.showConfirmModal(personName, keys.length, nativeCount);
                if (!confirmed) return;
            }

            if (btn) {
                btn.classList.add('is-loading');
                btn.innerHTML = SPINNER_SVG;
            }

            try {
                // Bulk-resolve dedupKeys via EzkLib (1-2 RPC calls) before falling back to per-photo fDcn4b/VrseUb
                const dedupByMediaKey = new Map();
                try {
                    const clusterItems = await this.fetchClusterItems(clusterId);
                    for (const it of clusterItems) {
                        if (it.dedupKey) dedupByMediaKey.set(it.mediaKey, it.dedupKey);
                    }
                } catch (err) {
                    logger.warn('EzkLib bulk dedupKey fetch failed, falling back to per-photo lookup:', err);
                }

                const dedupKeys = [];
                const validPhotoKeys = [];
                const skippedKeys = [];
                for (const pk of keys) {
                    const dk = dedupByMediaKey.get(pk) || await this.resolveDedupKey(pk);
                    if (dk) {
                        dedupKeys.push(dk);
                        validPhotoKeys.push(pk);
                    } else {
                        skippedKeys.push(pk);
                        logger.warn(`Could not resolve dedupKey for [${pk}], skipping.`);
                    }
                }

                if (validPhotoKeys.length === 0) {
                    throw new Error('Could not resolve dedupKey for any selected photo');
                }

                // Batch h0xYQd requests in chunks of 25 and verify non-null response (gRPC errors return null)
                const BATCH_SIZE = 25;
                let removedCount = 0;
                let failedCount = 0;
                for (let i = 0; i < validPhotoKeys.length; i += BATCH_SIZE) {
                    const batchDedup = dedupKeys.slice(i, i + BATCH_SIZE);
                    const batchPhoto = validPhotoKeys.slice(i, i + BATCH_SIZE);
                    const requestData = [
                        null,
                        batchDedup,
                        batchPhoto,
                        [1, [[1]]],
                        [null, [[[[[null, clusterId]]]]]]
                    ];
                    const res = await window.TimTools.API.makeRequest('h0xYQd', requestData);
                    if (res === null) {
                        logger.error(`h0xYQd batch [${i}..${i + batchPhoto.length - 1}] returned null (RPC error).`);
                        failedCount += batchPhoto.length;
                    } else {
                        removedCount += batchPhoto.length;
                    }
                }

                if (removedCount === 0) {
                    throw new Error(`Server rejected removal for all ${failedCount} photo(s)`);
                }

                this._clusterItemsCache.delete(clusterId);
                this.resetTrackedSelection(clusterId);
                this.broadcastFaceRemoval(clusterId, validPhotoKeys.slice(0, removedCount));

                const targetText = personName ? ` from "${personName}"` : '';
                const extras = [];
                if (skippedKeys.length > 0) extras.push(`${skippedKeys.length} skipped`);
                if (failedCount > 0) extras.push(`${failedCount} failed`);
                const suffix = extras.length > 0 ? ` (${extras.join(', ')})` : '';
                const toastMsg = `Removed ${removedCount} photo${removedCount === 1 ? '' : 's'}${targetText} (wrong person)${suffix}`;

                // Reload page while preserving scrollTop so Google Photos rebuilds masonry grid & date headers cleanly
                this.saveReloadState(clusterId, toastMsg);
                window.location.reload();
            } catch (err) {
                logger.error('Failed to batch remove selected photos as wrong person:', err);
                this.showToast(`Failed to remove selected photos: ${err.message || err}`, true);
            } finally {
                if (btn && document.body.contains(btn)) {
                    btn.classList.remove('is-loading');
                    btn.innerHTML = PERSON_OFF_SVG;
                }
            }
        },

        // Inject/sync bottom-right "wrong person" buttons on each face card in Info -> People
        // Note: intentionally shown on videos too (Google Photos supports removing person from videos via h0xYQd).
        syncInfoRemoveButtons: function () {
            const shouldShow = Boolean(
                this._settings.enableFaceTags !== false
                && this._settings.faceTagsShowRemoveInInfo === true
                && this._currentPhotoKey
            );

            if (!shouldShow) {
                this.removeAllInfoRemoveButtons();
                return;
            }

            const section = this.getActivePeopleSection();
            if (!section) return;

            const items = section.querySelectorAll('ul.cdLvR > li.nenVne');
            for (const li of items) {
                const link = li.querySelector('a.eNIBQd[data-id]');
                const clusterId = link?.getAttribute('data-id');
                if (!clusterId) continue;

                if (!li.classList.contains('gp-ft-person-item')) {
                    li.classList.add('gp-ft-person-item');
                }

                // Resolve person display name from DOM label, data-name, or parsed face data
                const labelEl = li.querySelector('.Y8X4Pc');
                const personName = (labelEl && labelEl.textContent.trim())
                    || (link.getAttribute('data-name') || '').trim()
                    || (this._currentFaces?.find(f => f.clusterId === clusterId)?.name || '');

                // Anchor inside the 88x88 thumbnail (li.nenVne is 123px tall to reserve label space)
                const thumb = li.querySelector('.ixNDbb');
                const thumbHeight = (thumb && thumb.offsetHeight > 40) ? thumb.offsetHeight : 88;
                const targetTop = `${Math.max(4, thumbHeight - 26 - 3)}px`;

                let btn = li.querySelector('.gp-ft-info-remove-btn');
                if (!btn) {
                    btn = document.createElement('button');
                    btn.type = 'button';
                    btn.className = 'gp-ft-info-remove-btn';
                    btn.setAttribute('data-cluster-id', clusterId);
                    btn.innerHTML = PERSON_OFF_SVG;

                    btn.addEventListener('click', (e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        e.stopImmediatePropagation();
                        const cid = btn.getAttribute('data-cluster-id');
                        const currentLabel = li.querySelector('.Y8X4Pc')?.textContent?.trim()
                            || link.getAttribute('data-name')?.trim()
                            || (this._currentFaces?.find(f => f.clusterId === cid)?.name || '');
                        this.handleRemoveFace(cid, currentLabel, btn, li);
                    });
                    btn.addEventListener('mousedown', (e) => {
                        e.stopPropagation();
                    });

                    li.appendChild(btn);
                }

                if (btn.getAttribute('data-cluster-id') !== clusterId) {
                    btn.setAttribute('data-cluster-id', clusterId);
                }
                const titleText = personName
                    ? `Remove ${personName} (wrong person)`
                    : 'Remove face result (wrong person)';
                if (btn.getAttribute('title') !== titleText) btn.setAttribute('title', titleText);
                if (btn.getAttribute('aria-label') !== titleText) btn.setAttribute('aria-label', titleText);
                if (btn.style.top !== targetTop) btn.style.top = targetTop;

                const isLoading = this._removingClusters.has(clusterId);
                if (isLoading && !btn.classList.contains('is-loading')) {
                    btn.classList.add('is-loading');
                    btn.innerHTML = SPINNER_SVG;
                } else if (!isLoading && btn.classList.contains('is-loading')) {
                    btn.classList.remove('is-loading');
                    btn.innerHTML = PERSON_OFF_SVG;
                }
            }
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
            this.saveVisibility(this._tagsVisible);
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
                    this._currentUnclusteredFaces = parsed.unclusteredFaces || [];
                    this._currentDedupKey = parsed.dedupKey || null;
                    this._sourceDimensions = { width: parsed.width, height: parsed.height };
                    this.harvestPeopleDomHrefs();
                    this.syncToggleButton();
                    this.syncInfoRemoveButtons();

                    const hasVisibleFaces = parsed.faces.length > 0 || (
                        this._settings.faceTagsColoringMode === 'status'
                        && this._settings.faceTagsShowUnclustered === true
                        && this._currentUnclusteredFaces.length > 0
                    );
                    if (this._tagsVisible && !this._isSettling && hasVisibleFaces) {
                        this.renderOverlay(true);
                    } else if (!this._tagsVisible || !hasVisibleFaces) {
                        this.hideOverlay();
                    }

                    logger.log(`Loaded ${parsed.faces.length} cluster face(s) and ${this._currentUnclusteredFaces.length} unclustered face(s) for [${photoKey}]`);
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
        //   root[11]          = photo dedupKey (required by h0xYQd wrong-person removal RPC)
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
                return { faces: [], unclusteredFaces: [], width: 0, height: 0, dedupKey: null };
            }

            const width = typeof root[6] === 'number' ? root[6] : 0;
            const height = typeof root[7] === 'number' ? root[7] : 0;
            const dedupKey = typeof root[11] === 'string' && root[11] ? root[11] : null;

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

            // 3. Join boxes from d[0][21] (clustered Tier 1/2 + optional Tier 3 unclustered detections)
            const faces = [];
            const unclusteredFaces = [];
            for (const boxEntry of boxesArr) {
                const detectionId = boxEntry?.[0]?.[0];
                const bbox = boxEntry?.[1];

                if (typeof detectionId !== 'string' || !Array.isArray(bbox) || bbox.length !== 4) continue;
                const isValidBbox = bbox.every(v => typeof v === 'number' && Number.isFinite(v) && v >= -0.05 && v <= 1.05);
                if (!isValidBbox || bbox[2] <= bbox[0] || bbox[3] <= bbox[1]) continue;

                const clusterId = clusterByDetectionId.get(detectionId);
                if (!clusterId) {
                    unclusteredFaces.push({
                        detectionId,
                        clusterId: null,
                        numericId: null,
                        bbox,
                        name: null,
                        isNamed: false,
                        isUnclustered: true,
                        avatarBaseUrl: null,
                        photoCount: null,
                        href: null
                    });
                    continue;
                }

                const cluster = clustersById.get(clusterId);
                if (!cluster) continue;

                faces.push({
                    detectionId,
                    clusterId: cluster.clusterId,
                    numericId: cluster.numericId,
                    bbox,
                    name: cluster.name,
                    isNamed: cluster.isNamed,
                    isUnclustered: false,
                    avatarBaseUrl: cluster.avatarBaseUrl,
                    photoCount: cluster.photoCount,
                    href: this._clusterHrefCache.get(cluster.clusterId) || null
                });
            }

            return { faces, unclusteredFaces, width, height, dedupKey };
        },

        // ── Remove Face Result ("Wrong person" -> h0xYQd) ────────────
        handleRemoveFace: async function (clusterId, personName, triggerBtn, infoLi) {
            const photoKey = this._currentPhotoKey;
            if (!photoKey || !clusterId) return;
            if (this._removingClusters.has(clusterId)) return;

            const needConfirm = this._settings.faceTagsRemoveConfirm !== false;
            if (needConfirm) {
                const confirmed = await this.showConfirmModal(personName);
                if (!confirmed) return;
            }

            this._removingClusters.add(clusterId);

            // Show loading spinner on trigger button (tag or info) and any matching info button
            const infoBtn = (infoLi && infoLi.querySelector('.gp-ft-info-remove-btn'))
                || document.querySelector(`.gp-ft-info-remove-btn[data-cluster-id="${CSS.escape(clusterId)}"]`);
            const setSpinner = (btn, loading) => {
                if (!btn) return;
                btn.classList.toggle('is-loading', loading);
                btn.innerHTML = loading ? SPINNER_SVG : PERSON_OFF_SVG;
            };
            setSpinner(triggerBtn, true);
            if (infoBtn && infoBtn !== triggerBtn) setSpinner(infoBtn, true);

            try {
                await this.removeFaceWrongPerson(photoKey, clusterId);

                // Drop removed cluster from current faces & cache
                const cached = this._faceCache.get(photoKey);
                if (cached && Array.isArray(cached.faces)) {
                    cached.faces = cached.faces.filter(f => f.clusterId !== clusterId);
                }
                if (this._currentPhotoKey === photoKey && Array.isArray(this._currentFaces)) {
                    this._currentFaces = this._currentFaces.filter(f => f.clusterId !== clusterId);
                    this.syncToggleButton();
                    if (this._tagsVisible && this._currentFaces.length > 0) {
                        this.renderOverlay(true);
                    } else {
                        this.hideOverlay();
                    }
                }

                // Animate removal of matching Info -> People item if visible
                const targetLi = infoLi || (infoBtn && infoBtn.closest('li.nenVne'));
                if (targetLi && document.body.contains(targetLi)) {
                    targetLi.classList.add('gp-ft-removing');
                    requestAnimationFrame(() => {
                        targetLi.classList.add('is-hidden');
                    });
                    setTimeout(() => {
                        targetLi.remove();
                    }, 260);
                }

                const displayLabel = personName ? `"${personName}"` : 'this person';
                this.showToast(`Removed ${displayLabel} (wrong person)`);
            } catch (err) {
                logger.error(`Failed to remove face [${clusterId}] from [${photoKey}]:`, err);
                setSpinner(triggerBtn, false);
                if (infoBtn && infoBtn !== triggerBtn) setSpinner(infoBtn, false);
                this.showToast(`Failed to remove face: ${err.message || err}`, true);
            } finally {
                this._removingClusters.delete(clusterId);
            }
        },

        resolveDedupKey: async function (photoKey) {
            if (this._currentPhotoKey === photoKey && this._currentDedupKey) {
                return this._currentDedupKey;
            }
            const cached = this._faceCache.get(photoKey);
            if (cached && cached.dedupKey) {
                return cached.dedupKey;
            }

            // Ensure fDcn4b has been fetched (root[11] holds dedupKey)
            await this.loadFacesForPhoto(photoKey);
            const afterLoad = this._faceCache.get(photoKey);
            if (afterLoad && afterLoad.dedupKey) {
                return afterLoad.dedupKey;
            }

            // Fallback: VrseUb item info returns dedupKey at info[0][3]
            if (window.TimTools && window.TimTools.API && typeof window.TimTools.API.makeRequest === 'function') {
                const info = await window.TimTools.API.makeRequest('VrseUb', [photoKey, null, null, null, null]);
                const fallbackKey = info?.[0]?.[3];
                if (typeof fallbackKey === 'string' && fallbackKey) {
                    return fallbackKey;
                }
            }
            return null;
        },

        // Executes Google Photos "Remove results" -> "Wrong person" RPC (h0xYQd).
        // Payload schema captured via live network trace:
        //   [null, [dedupKey], [photoKey], [1, [[1]]], [null, [[[[[null, clusterId]]]]]]]
        //   - Reason "Wrong person" ([1, [[1]]]) is sent inline; no follow-up RPC or undo exists.
        //   - Uses cluster mediaKey directly (not numeric ID, paired secondary key, or detectionId).
        removeFaceWrongPerson: async function (photoKey, clusterId) {
            if (!window.TimTools || !window.TimTools.API || typeof window.TimTools.API.makeRequest !== 'function') {
                throw new Error('window.TimTools.API.makeRequest is not available');
            }

            const dedupKey = await this.resolveDedupKey(photoKey);
            if (!dedupKey) {
                throw new Error('Could not resolve photo dedupKey');
            }

            const requestData = [
                null,
                [dedupKey],
                [photoKey],
                [1, [[1]]],
                [null, [[[[[null, clusterId]]]]]]
            ];

            logger.log(`Sending h0xYQd (wrong person) for photo [${photoKey}] dedup [${dedupKey}] cluster [${clusterId}]...`);
            const result = await window.TimTools.API.makeRequest('h0xYQd', requestData);
            if (result === null) {
                throw new Error('Server rejected wrong-person removal (null RPC response)');
            }
            logger.log('RPC h0xYQd completed. Result:', result);
            this.broadcastFaceRemoval(clusterId, [photoKey]);
            return result;
        },

        // Notify other extension tabs (e.g. FaceCropper) immediately after h0xYQd succeeds
        broadcastFaceRemoval: function (clusterId, mediaKeys) {
            if (!clusterId || !Array.isArray(mediaKeys) || mediaKeys.length === 0) return;
            const payload = {
                type: 'FACES_REMOVED',
                clusterId,
                mediaKeys,
                ts: Date.now()
            };
            try {
                if (typeof BroadcastChannel !== 'undefined') {
                    const ch = new BroadcastChannel('gp_timtools_face_sync');
                    ch.postMessage(payload);
                    ch.close();
                }
            } catch (_) {
                // Ignore BroadcastChannel errors
            }
            try {
                if (chrome.storage && chrome.storage.local) {
                    chrome.storage.local.set({ gp_timtools_face_sync_event: payload });
                }
            } catch (_) {
                // Ignore storage errors
            }
        },

        // Material 3 confirmation modal with full keydown trap (Tab cycle, Escape cancel, Enter confirm)
        showConfirmModal: function (personName, count = 1, totalSelected = 0) {
            return new Promise((resolve) => {
                const existing = document.querySelector('.gp-ft-modal-overlay');
                if (existing) existing.remove();

                const previouslyFocused = document.activeElement;
                const displayName = personName ? `"${this.escapeHtml(personName)}"` : 'this unrecognized person';
                const isBatch = count > 1;
                const mismatchNote = (totalSelected > count)
                    ? `<span class="gp-ft-modal-subtext">Note: Google Photos shows <b>${totalSelected}</b> selected, but only <b>${count}</b> were captured in memory (off-screen virtualized tiles must be scrolled into view before removal).</span>`
                    : '';
                const bodyTarget = isBatch
                    ? `Remove <b>${count} selected photos</b> from <span class="gp-ft-modal-target-person">${displayName}</span> as <b>Wrong person</b>?`
                    : `Remove this photo from <span class="gp-ft-modal-target-person">${displayName}</span> as <b>Wrong person</b>?`;

                const overlay = document.createElement('div');
                overlay.className = 'gp-ft-modal-overlay';
                overlay.innerHTML = `
                    <div class="gp-ft-modal-box" role="dialog" aria-modal="true" aria-labelledby="gp-ft-modal-title">
                        <div class="gp-ft-modal-header">
                            <div class="gp-ft-modal-icon-wrapper">
                                ${PERSON_OFF_SVG}
                            </div>
                            <h2 class="gp-ft-modal-title" id="gp-ft-modal-title">Wrong person?</h2>
                        </div>
                        <div class="gp-ft-modal-body">
                            ${bodyTarget}
                            ${mismatchNote}
                            <span class="gp-ft-modal-subtext">Google Photos has no undo for this action. On European accounts, a removed face cannot be manually re-added to the cluster.</span>
                        </div>
                        <div class="gp-ft-modal-footer">
                            <button type="button" class="gp-ft-modal-btn gp-ft-modal-cancel-btn">Cancel</button>
                            <button type="button" class="gp-ft-modal-btn gp-ft-modal-confirm-btn">Remove</button>
                        </div>
                    </div>
                `;

                const cancelBtn = overlay.querySelector('.gp-ft-modal-cancel-btn');
                const confirmBtn = overlay.querySelector('.gp-ft-modal-confirm-btn');
                const focusable = [cancelBtn, confirmBtn];

                let resolved = false;
                const cleanup = (result) => {
                    if (resolved) return;
                    resolved = true;
                    window.removeEventListener('keydown', handleKeyDown, true);
                    overlay.remove();
                    if (previouslyFocused && typeof previouslyFocused.focus === 'function' && document.body.contains(previouslyFocused)) {
                        try { previouslyFocused.focus(); } catch (_) {}
                    }
                    resolve(result);
                };

                const handleKeyDown = (e) => {
                    if (e.key === 'Tab') {
                        e.preventDefault();
                        e.stopPropagation();
                        const idx = focusable.indexOf(document.activeElement);
                        const nextIdx = e.shiftKey
                            ? (idx <= 0 ? focusable.length - 1 : idx - 1)
                            : (idx === -1 || idx >= focusable.length - 1 ? 0 : idx + 1);
                        focusable[nextIdx].focus();
                    } else if (e.key === 'Escape') {
                        e.preventDefault();
                        e.stopPropagation();
                        cleanup(false);
                    } else if (e.key === 'Enter') {
                        e.preventDefault();
                        e.stopPropagation();
                        cleanup(document.activeElement === confirmBtn);
                    } else if (e.key === ' ') {
                        if (document.activeElement === cancelBtn) {
                            e.preventDefault();
                            e.stopPropagation();
                            cleanup(false);
                        } else if (document.activeElement === confirmBtn) {
                            e.preventDefault();
                            e.stopPropagation();
                            cleanup(true);
                        }
                    } else {
                        // Trap keyboard shortcuts from bubbling to Google Photos viewer
                        e.stopPropagation();
                    }
                };

                window.addEventListener('keydown', handleKeyDown, true);

                cancelBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    cleanup(false);
                });

                confirmBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    cleanup(true);
                });

                overlay.addEventListener('click', (e) => {
                    if (e.target === overlay) {
                        cleanup(false);
                    }
                });

                document.body.appendChild(overlay);
                // Default focus on Remove so Enter confirms immediately
                confirmBtn.focus();
            });
        },

        showToast: function (message, isError = false) {
            const existing = document.querySelector('.gp-ft-toast');
            if (existing) existing.remove();

            const toast = document.createElement('div');
            toast.className = isError ? 'gp-ft-toast is-error' : 'gp-ft-toast';
            toast.textContent = message;
            document.body.appendChild(toast);

            setTimeout(() => {
                toast.classList.add('is-leaving');
                setTimeout(() => toast.remove(), 250);
            }, isError ? 4200 : 3000);
        },

        escapeHtml: function (str) {
            return String(str || '')
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');
        },

        // ── Overlay Rendering & Zoom/Pan Sync (Option A) ─────────────
        ensureOverlayElements: function () {
            if (this._viewportEl && this._layerEl && this._framesLayerEl && this._labelsLayerEl && document.body.contains(this._viewportEl)) {
                return;
            }
            const vp = document.createElement('div');
            vp.className = 'gp-face-tags-viewport is-body-fallback';
            vp.setAttribute('data-gp-timtools', 'face-tags');

            const layer = document.createElement('div');
            layer.className = 'gp-face-tags-layer';

            const framesLayer = document.createElement('div');
            framesLayer.className = 'gp-ft-frames-layer';

            const labelsLayer = document.createElement('div');
            labelsLayer.className = 'gp-ft-labels-layer';

            layer.appendChild(framesLayer);
            layer.appendChild(labelsLayer);
            vp.appendChild(layer);

            document.body.appendChild(vp);
            this._viewportEl = vp;
            this._layerEl = layer;
            this._framesLayerEl = framesLayer;
            this._labelsLayerEl = labelsLayer;
            this._mountMode = 'body';
            this._renderedKey = '';
            this._lastGeomKey = '';
        },

        // Helper: check whether an element has a non-unit CSS transform scale (e.g. zoom layer during scale animation)
        getElementScale: function (el) {
            if (!el) return { sx: 1, sy: 1, isUnit: true };
            const r = el.getBoundingClientRect();
            const ow = el.offsetWidth;
            const oh = el.offsetHeight;
            if (ow > 0 && oh > 0 && r.width > 0 && r.height > 0) {
                const sx = r.width / ow;
                const sy = r.height / oh;
                const isUnit = Math.abs(sx - 1) < 0.005 && Math.abs(sy - 1) < 0.005;
                return { sx, sy, isUnit };
            }
            return { sx: 1, sy: 1, isUnit: true };
        },

        // Mount overlay inside Google Photos' viewer stacking context so top toolbar, 3-dot menu,
        // Info panel, and zoom minimap always render above face tags — without ever mounting inside
        // a scaled ancestor (which would double-scale boxes, borders, and label font sizes).
        syncOverlayMount: function (activeImg, isZoomed) {
            if (!this._viewportEl) return;

            if (isZoomed) {
                const vm = activeImg?.closest('div.VmkiKe') || document.querySelector('div.VmkiKe');
                const lp = vm?.querySelector('div.LP85Mb');
                const zoomInner = lp?.querySelector('div.NF1Dnd');
                if (lp && zoomInner && this.getElementScale(lp).isUnit && this.getElementScale(zoomInner).isUnit) {
                    const minimap = zoomInner.querySelector('div.XkWAb-pVNTue');
                    if (this._mountMode !== 'zoom' || this._viewportEl.parentElement !== zoomInner) {
                        this._viewportEl.classList.remove('is-body-fallback');
                        if (minimap) {
                            zoomInner.insertBefore(this._viewportEl, minimap);
                        } else {
                            zoomInner.appendChild(this._viewportEl);
                        }
                        this._mountMode = 'zoom';
                        this._lastGeomKey = '';
                    }
                    this._viewportEl.style.zIndex = '1002';
                    this._lastZIndex = '1002';
                    return;
                }
            }

            // When Info panel is closed, Google removes .QtVoBc and leaves bare div.fzyONc.
            // Never require .QtVoBc here, or overlay falls back to body z:449 behind c-wiz.Cv8Rjc (z:450)!
            const viewerRoot = activeImg?.closest('div.fzyONc') || document.querySelector('div.fzyONc');
            if (viewerRoot && this.getElementScale(viewerRoot).isUnit) {
                const infoPanel = viewerRoot.querySelector('div.Q77Pt');
                if (this._mountMode !== 'viewer' || this._viewportEl.parentElement !== viewerRoot) {
                    this._viewportEl.classList.remove('is-body-fallback');
                    if (infoPanel) {
                        viewerRoot.insertBefore(this._viewportEl, infoPanel);
                    } else {
                        viewerRoot.appendChild(this._viewportEl);
                    }
                    this._mountMode = 'viewer';
                    this._lastGeomKey = '';
                }
                this._viewportEl.style.zIndex = '10';
                this._lastZIndex = '10';
                return;
            }

            if (this._mountMode !== 'body' || this._viewportEl.parentElement !== document.body) {
                this._viewportEl.classList.add('is-body-fallback');
                document.body.appendChild(this._viewportEl);
                this._mountMode = 'body';
                this._lastGeomKey = '';
            }
            this._viewportEl.style.zIndex = '449';
            this._lastZIndex = '449';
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

            const includeUnclustered = Boolean(
                this._settings.faceTagsColoringMode === 'status'
                && this._settings.faceTagsShowUnclustered === true
            );
            const unclusteredList = (includeUnclustered && Array.isArray(this._currentUnclusteredFaces))
                ? this._currentUnclusteredFaces
                : [];
            const clusteredList = Array.isArray(this._currentFaces) ? this._currentFaces : [];

            if (
                this._settings.enableFaceTags === false
                || !this._tagsVisible
                || this._isSettling
                || !this._currentPhotoKey
                || this.isActiveItemVideo()
                || (clusteredList.length === 0 && unclusteredList.length === 0)
            ) {
                this.hideOverlay();
                return;
            }

            const activeImg = this.getActivePhotoImg();
            if (!activeImg) {
                this.hideOverlay();
                return;
            }

            const currentClusterId = extractCurrentSearchClusterId();
            const renderSignature = JSON.stringify({
                photo: this._currentPhotoKey,
                count: clusteredList.length,
                unclusteredCount: unclusteredList.length,
                hrefs: clusteredList.map(f => f.href || ''),
                currentClusterId: currentClusterId || '',
                s: {
                    clickable: this._settings.faceTagsClickableFaces,
                    newTab: this._settings.faceTagsOpenInNewTab,
                    coloringMode: this._settings.faceTagsColoringMode,
                    singleColor: this._settings.faceTagsSingleColor,
                    namedColor: this._settings.faceTagsStatusNamedColor,
                    currentColor: this._settings.faceTagsStatusCurrentColor,
                    unnamedColor: this._settings.faceTagsStatusUnnamedColor,
                    showUnclustered: this._settings.faceTagsShowUnclustered,
                    unclusteredColor: this._settings.faceTagsStatusUnclusteredColor,
                    personPalette: this._settings.faceTagsPersonPalette,
                    photoStartColor: this._settings.faceTagsPhotoStartColor,
                    frameStyle: this._settings.faceTagsFrameStyle,
                    frameWidth: this._settings.faceTagsFrameWidth,
                    labelPos: this._settings.faceTagsLabelPosition,
                    fontSize: this._settings.faceTagsLabelFontSize,
                    bgStyle: this._settings.faceTagsLabelBgStyle,
                    unlabeled: this._settings.faceTagsUnlabeledText,
                    showRemoveOnTag: this._settings.faceTagsShowRemoveOnTag,
                    showRemoveOnTagHoverOnly: this._settings.faceTagsShowRemoveOnTagHoverOnly,
                    theme: this._settings.appTheme,
                    overrideColors: this._settings.enableCustomIconColors,
                    darkAccent: this._settings.customIconColorDark,
                    lightAccent: this._settings.customIconColorLight
                }
            });

            if (forceRebuild || renderSignature !== this._renderedKey) {
                this._renderedKey = renderSignature;
                this._framesLayerEl.innerHTML = '';
                this._labelsLayerEl.innerHTML = '';

                const imgRect = activeImg.getBoundingClientRect();
                const clip = this.getStageClipRect(activeImg);
                const estLabelHeight = (Number(this._settings.faceTagsLabelFontSize) || 13) + 14;
                const pos = this._settings.faceTagsLabelPosition || 'top-center';

                // Deterministic left-to-right ordering for per-photo unique coloring
                const sortedFaces = [...clusteredList].sort((a, b) => {
                    const ax = Array.isArray(a.bbox) ? a.bbox[0] : 0;
                    const bx = Array.isArray(b.bbox) ? b.bbox[0] : 0;
                    if (Math.abs(ax - bx) > 0.005) return ax - bx;
                    const ay = Array.isArray(a.bbox) ? a.bbox[1] : 0;
                    const by = Array.isArray(b.bbox) ? b.bbox[1] : 0;
                    return ay - by;
                });

                const photoColors = (this._settings.faceTagsColoringMode === 'per-photo')
                    ? generateDistinctPhotoColors(
                        resolveSettingColorHex(this._settings.faceTagsPhotoStartColor, this._settings, '#FF5252'),
                        sortedFaces.length
                    )
                    : null;

                // Render unclustered Tier 3 frames first (behind clustered frames, frame-only)
                unclusteredList.forEach((face) => {
                    const resolvedColor = resolveSettingColorHex(
                        this._settings.faceTagsStatusUnclusteredColor,
                        this._settings,
                        '#9AA0A6'
                    );
                    const { box } = createFaceBoxElement(face, this._settings, {
                        splitLayers: true,
                        resolvedColor
                    });
                    this._framesLayerEl.appendChild(box);
                });

                sortedFaces.forEach((face, idx) => {
                    const boxTopScreen = imgRect.top + face.bbox[1] * imgRect.height;
                    const boxBottomScreen = imgRect.top + face.bbox[3] * imgRect.height;

                    let isFlipped = false;
                    if (pos.startsWith('top-') && (boxTopScreen - clip.top) < estLabelHeight) {
                        isFlipped = true;
                    } else if (pos.startsWith('bottom-') && (clip.bottom - boxBottomScreen) < estLabelHeight) {
                        isFlipped = true;
                    }

                    const isCurrentPerson = Boolean(currentClusterId && face.clusterId === currentClusterId);
                    const resolvedColor = resolveFaceColor(
                        this._settings,
                        face.clusterId || face.detectionId || face.name || '',
                        idx,
                        { isNamed: face.isNamed, isCurrentPerson, photoColors }
                    );

                    const { box, labelAnchor } = createFaceBoxElement(face, this._settings, {
                        splitLayers: true,
                        colorIndex: idx,
                        isFlipped,
                        isCurrentPerson,
                        photoColors,
                        resolvedColor,
                        onRemoveClick: (removeBtn) => {
                            this.handleRemoveFace(face.clusterId, face.name || '', removeBtn, null);
                        }
                    });
                    this._framesLayerEl.appendChild(box);
                    this._labelsLayerEl.appendChild(labelAnchor);
                });
            }

            this.positionOverlay();
        },

        // Returns bottom Y of the visible photo viewer top toolbar/gradient bar (div.QtDoYb.MJvped, 64px, z:200, pointer-events:auto even at opacity:0)
        getTopToolbarSafeY: function (activeImg, clipTop) {
            const viewerRoot = activeImg?.closest('div.fzyONc') || document.querySelector('div.fzyONc');
            if (viewerRoot) {
                const bars = viewerRoot.querySelectorAll('div.QtDoYb.MJvped');
                for (const bar of bars) {
                    const r = bar.getBoundingClientRect();
                    if (r.width > 100 && r.height > 20 && r.bottom > clipTop) {
                        return r.bottom;
                    }
                }
            }
            return clipTop + 64;
        },

        // Push/flip labels out from behind the 64px top toolbar (div.QtDoYb.MJvped) and bottom edge
        adjustLabelsForSafeBounds: function (imgRect, clip, activeImg) {
            if (!this._labelsLayerEl) return;
            const pos = this._settings.faceTagsLabelPosition || 'top-center';
            if (pos === 'none') return;

            const topSafeY = this.getTopToolbarSafeY(activeImg, clip.top);
            const estLabelHeight = (Number(this._settings.faceTagsLabelFontSize) || 13) + 14;
            const anchors = this._labelsLayerEl.children;

            for (let i = 0; i < anchors.length; i++) {
                const anchor = anchors[i];
                const label = anchor.querySelector('.gp-ft-label');
                if (!label) continue;

                const by1 = parseFloat(anchor.style.top || '0') / 100;
                const bh = parseFloat(anchor.style.height || '0') / 100;
                const boxTopScreen = imgRect.top + by1 * imgRect.height;
                const boxBottomScreen = boxTopScreen + bh * imgRect.height;

                // Clear any previous inline clamp override
                label.style.removeProperty('top');
                label.style.removeProperty('bottom');

                let shouldFlip = false;
                if (pos.startsWith('top-') && (boxTopScreen - topSafeY) < estLabelHeight) {
                    shouldFlip = true;
                } else if (pos.startsWith('bottom-') && (clip.bottom - boxBottomScreen) < estLabelHeight) {
                    shouldFlip = true;
                }
                label.classList.toggle('is-flipped', shouldFlip);

                // If a flipped top-* label still sits inside the 64px top toolbar hit zone, push it just below topSafeY
                if (pos.startsWith('top-') && shouldFlip) {
                    const labelTopScreen = boxTopScreen + 4;
                    if (labelTopScreen < topSafeY + 4) {
                        const offsetInsideBox = Math.round(topSafeY + 4 - boxTopScreen);
                        label.style.top = `${offsetInsideBox}px`;
                        label.style.bottom = 'auto';
                    }
                }
            }
        },

        getActiveZoomPlaneRect: function (baseImg) {
            const vm = baseImg.closest('div.VmkiKe') || document.querySelector('div.VmkiKe');
            if (!vm) return null;

            const baseRect = baseImg.getBoundingClientRect();
            if (baseRect.width <= 0 || baseRect.height <= 0) return null;

            // Primary exact source of truth: Google Photos' deep-zoom stage wrapper (div.LP85Mb > div.NF1Dnd > div.XkWAb-GfpNfc).
            // Unlike img.XkWAb-Iak2Lc (which is the power-of-two square-padded z0 tile, e.g. 1826x1826 for 1797x1348),
            // div.XkWAb-GfpNfc matches the EXACT transformed photo bounds and aspect ratio at all zoom/pan levels.
            const zoomPlanes = vm.querySelectorAll('div.LP85Mb > div.NF1Dnd > div.XkWAb-GfpNfc');
            for (const plane of zoomPlanes) {
                if (plane.closest('.XkWAb-pVNTue')) continue;
                const lp = plane.closest('div.LP85Mb');
                if (lp) {
                    const lpCs = window.getComputedStyle(lp);
                    if (lpCs.display === 'none' || lpCs.visibility === 'hidden' || Number(lpCs.opacity) === 0) continue;
                }
                const cs = window.getComputedStyle(plane);
                if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;
                const r = plane.getBoundingClientRect();
                if (r.width <= 0 || r.height <= 0) continue;
                if (r.width > baseRect.width * 1.03 || r.height > baseRect.height * 1.03) {
                    return { left: r.left, top: r.top, width: r.width, height: r.height };
                }
            }

            // Fallback: check img.XkWAb-Iak2Lc only when GfpNfc is not yet mounted during zoom-in transition
            const srcW = (this._sourceDimensions && this._sourceDimensions.width) || baseRect.width;
            const srcH = (this._sourceDimensions && this._sourceDimensions.height) || baseRect.height;
            if (srcW <= 0 || srcH <= 0) return null;
            const photoRatio = srcW / srcH;

            const pyramids = vm.querySelectorAll('img.XkWAb-Iak2Lc');
            let bestRect = null;
            let bestArea = 0;

            for (const el of pyramids) {
                if (el.closest('.XkWAb-pVNTue')) continue;
                const r = el.getBoundingClientRect();
                if (r.width <= 320 && r.height <= 320) continue;
                const cs = window.getComputedStyle(el);
                if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;
                const area = r.width * r.height;
                if (area > bestArea) {
                    bestArea = area;
                    bestRect = r;
                }
            }

            if (!bestRect) return null;
            if (bestRect.width <= baseRect.width * 1.03 && bestRect.height <= baseRect.height * 1.03) return null;

            const rectRatio = bestRect.width / bestRect.height;
            if (Math.abs(rectRatio - photoRatio) < 0.06) {
                return { left: bestRect.left, top: bestRect.top, width: bestRect.width, height: bestRect.height };
            }
            return null;
        },

        positionOverlay: function () {
            if (!this._viewportEl || !this._layerEl) return;
            const hasClustered = Array.isArray(this._currentFaces) && this._currentFaces.length > 0;
            const hasUnclustered = Boolean(
                this._settings.faceTagsColoringMode === 'status'
                && this._settings.faceTagsShowUnclustered === true
                && Array.isArray(this._currentUnclusteredFaces)
                && this._currentUnclusteredFaces.length > 0
            );
            if (
                this._settings.enableFaceTags === false
                || !this._tagsVisible
                || this._isSettling
                || !this._currentPhotoKey
                || this.isActiveItemVideo()
                || (!hasClustered && !hasUnclustered)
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
            this.syncOverlayMount(activeImg, Boolean(zoomRect));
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

            let vpL = clipL;
            let vpT = clipT;
            let vpW = clipW;
            let vpH = clipH;
            let sx = 1;
            let sy = 1;
            if (this._mountMode !== 'body') {
                const offsetParent = this._viewportEl.offsetParent;
                if (offsetParent) {
                    const pRect = offsetParent.getBoundingClientRect();
                    const scale = this.getElementScale(offsetParent);
                    sx = scale.sx || 1;
                    sy = scale.sy || 1;
                    vpL = Math.round(((clip.left - pRect.left) / sx) * 10) / 10;
                    vpT = Math.round(((clip.top - pRect.top) / sy) * 10) / 10;
                    vpW = Math.round((clipW / sx) * 10) / 10;
                    vpH = Math.round((clipH / sy) * 10) / 10;
                }
            }

            const imgL = Math.round(((imgRect.left - clip.left) / sx) * 10) / 10;
            const imgT = Math.round(((imgRect.top - clip.top) / sy) * 10) / 10;
            const imgW = Math.round((imgRect.width / sx) * 10) / 10;
            const imgH = Math.round((imgRect.height / sy) * 10) / 10;

            const geomKey = `${this._mountMode}|${vpL},${vpT},${vpW},${vpH}|${imgL},${imgT},${imgW},${imgH}|${this._lastZIndex}`;
            if (geomKey === this._lastGeomKey) {
                return;
            }
            this._lastGeomKey = geomKey;

            this._viewportEl.style.display = 'block';
            this._viewportEl.style.left = `${vpL}px`;
            this._viewportEl.style.top = `${vpT}px`;
            this._viewportEl.style.width = `${vpW}px`;
            this._viewportEl.style.height = `${vpH}px`;

            this._layerEl.style.left = `${imgL}px`;
            this._layerEl.style.top = `${imgT}px`;
            this._layerEl.style.width = `${imgW}px`;
            this._layerEl.style.height = `${imgH}px`;

            // Keep crosshair circle pixel-round (diameter = longer bbox side) and label clear of outer ticks
            if (this._settings.faceTagsFrameStyle === 'crosshair') {
                const syncCrosshairVars = (container) => {
                    if (!container) return;
                    const items = container.children;
                    for (let i = 0; i < items.length; i++) {
                        const el = items[i];
                        const bw = parseFloat(el.dataset.bw || '0') * imgW;
                        const bh = parseFloat(el.dataset.bh || '0') * imgH;
                        if (bw > 0 && bh > 0) {
                            const diameter = Math.max(bw, bh);
                            const svgSize = diameter * 1.5;
                            const outerHalfY = diameter * (2 / 3);
                            const gapExtraY = Math.max(0, outerHalfY - bh * 0.5);
                            el.style.setProperty('--ft-crosshair-size', `${Math.round(svgSize * 10) / 10}px`);
                            el.style.setProperty('--ft-crosshair-gap-y', `${Math.round(gapExtraY * 10) / 10}px`);
                        }
                    }
                };
                syncCrosshairVars(this._framesLayerEl);
                syncCrosshairVars(this._labelsLayerEl);
            }

            if (!this._layerEl.classList.contains('is-ready')) {
                this._layerEl.classList.add('is-ready');
            }

            this.adjustLabelsForSafeBounds(imgRect, clip, activeImg);

            logger.log(`Overlay positioned: mount=${this._mountMode} vp=[${vpL},${vpT},${clipW}x${clipH}] img=[${imgL},${imgT},${imgW}x${imgH}] z=${this._lastZIndex} boxes=${this._framesLayerEl.children.length}`);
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
