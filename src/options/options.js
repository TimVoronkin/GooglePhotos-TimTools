document.addEventListener('DOMContentLoaded', () => {
    updateManifestVersion();
    initCustomDropdowns();
    initNumberSteppers();
    restoreOptions();
    initMobileBookmarklet();
});

function updateManifestVersion() {
    try {
        const versionEl = document.getElementById('appVersion') || document.querySelector('.version-tag');
        if (versionEl && typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getManifest) {
            const manifest = chrome.runtime.getManifest();
            if (manifest && manifest.version) {
                versionEl.textContent = `v${manifest.version}`;
            }
        }
    } catch (e) {
        logger.warn('Could not load version from manifest:', e);
    }
}

// Logger helper for options page
const logger = (window.TimTools && window.TimTools.Logger && window.TimTools.Logger.create)
    ? window.TimTools.Logger.create('Options')
    : {
        log: (...args) => console.log('[GP-TimTools][Options]', ...args),
        warn: (...args) => console.warn('[GP-TimTools][Options]', ...args),
        error: (...args) => console.error('[GP-TimTools][Options]', ...args)
    };

// Main toggles
const enableDragInTime = document.getElementById('enableDragInTime');
const enableSmartArchiving = document.getElementById('enableSmartArchiving');
const enableKmlExport = document.getElementById('enableKmlExport');
const enableFaceTags = document.getElementById('enableFaceTags');
const enableFaceCropper = document.getElementById('enableFaceCropper');
const faceCropperGradientPreset = document.getElementById('faceCropperGradientPreset');
const faceCropperGradientReverse = document.getElementById('faceCropperGradientReverse');
const faceCropperSizeScale = document.getElementById('faceCropperSizeScale');
const faceCropperSizeScaleHint = document.getElementById('faceCropperSizeScaleHint');
const faceCropperGradientBar = document.getElementById('faceCropperGradientBar');
const faceCropperGradientSamples = document.getElementById('faceCropperGradientSamples');

const FC_GRADIENT_PRESETS = {
    traffic: ['#FF5252', '#FFD600', '#66BB6A'],
    viridis: ['#7B52AB', '#3B82A6', '#21A68D', '#8ED156', '#FDE725'],
    ocean: ['#5C7CFA', '#38BDF8', '#22D3EE', '#34D399'],
    thermal: ['#7E57C2', '#EC407A', '#FF7043', '#FFEE58'],
    sunset: ['#E53935', '#FF7043', '#FFB74D', '#FFE082']
};

const FC_SCALE_HINTS = {
    percentile: 'Ignores extreme outliers (5% smallest / 5% largest) so typical faces use the full color range.',
    sqrt: 'Applies a square-root curve to expand detail among smaller/medium faces while keeping true min and max.',
    linear: 'Maps strictly from smallest to largest face px; one huge close-up can make most other faces shift to one end.'
};

function fcSampleGradient(t, presetKey, reverse) {
    const stops = FC_GRADIENT_PRESETS[presetKey] || FC_GRADIENT_PRESETS.traffic;
    let x = Math.max(0, Math.min(1, Number(t) || 0));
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
    const r = Math.round(a[0] + (b[0] - a[0]) * frac);
    const g = Math.round(a[1] + (b[1] - a[1]) * frac);
    const bl = Math.round(a[2] + (b[2] - a[2]) * frac);
    return `rgb(${r}, ${g}, ${bl})`;
}

function updateFaceCropperGradientPreview() {
    if (!faceCropperGradientBar || !faceCropperGradientSamples) return;
    const presetKey = faceCropperGradientPreset ? faceCropperGradientPreset.value : 'traffic';
    const reverse = faceCropperGradientReverse ? faceCropperGradientReverse.checked : false;
    const scaleMode = faceCropperSizeScale ? faceCropperSizeScale.value : 'percentile';

    const stops = FC_GRADIENT_PRESETS[presetKey] || FC_GRADIENT_PRESETS.traffic;
    const orderedStops = reverse ? [...stops].reverse() : stops;
    faceCropperGradientBar.style.background = `linear-gradient(90deg, ${orderedStops.join(', ')})`;

    if (faceCropperSizeScaleHint) {
        faceCropperSizeScaleHint.textContent = FC_SCALE_HINTS[scaleMode] || FC_SCALE_HINTS.percentile;
    }

    const samples = [
        { label: 'ARCH / +4 / 60px', t: 0 },
        { label: '140px', t: 0.35 },
        { label: '220px', t: 0.65 },
        { label: 'LIB / +0 / 420px', t: 1 }
    ];
    faceCropperGradientSamples.innerHTML = samples
        .map((s) => `<span class="fc-sample-badge" style="color:${fcSampleGradient(s.t, presetKey, reverse)}">${s.label}</span>`)
        .join('');
}
const enableDateSearch = document.getElementById('enableDateSearch');
const enableUpButton = document.getElementById('enableUpButton');
const enableDeleteShortcut = document.getElementById('enableDeleteShortcut');
const enableAlbumQuickRemove = document.getElementById('enableAlbumQuickRemove');
const albumQuickRemoveConfirm = document.getElementById('albumQuickRemoveConfirm');
const albumQuickRemoveSubSection = document.getElementById('album-quick-remove-sub-section');
const enableCustomIconColors = document.getElementById('enableCustomIconColors');
const enableDebugLogging = document.getElementById('enableDebugLogging');

// Nested controls
const upButtonClosePhoto = document.getElementById('upButtonClosePhoto');
const upButtonSubSection = document.getElementById('up-button-sub-section');

const kmlSection = document.getElementById('kml-section');
const kmlCreateSubfolder = document.getElementById('kmlCreateSubfolder');
const kmlFolderName = document.getElementById('kmlFolderName');
const kmlFilePrefix = document.getElementById('kmlFilePrefix');
const folderInputWrapper = document.getElementById('folderInputWrapper');

// Face Tags controls
const faceTagsSubSection = document.getElementById('face-tags-sub-section');
const faceTagsClickableFaces = document.getElementById('faceTagsClickableFaces');
const faceTagsOpenInNewTab = document.getElementById('faceTagsOpenInNewTab');
const faceTagsOpenInNewTabRow = document.getElementById('faceTagsOpenInNewTabRow');
const faceTagsColoringMode = document.getElementById('faceTagsColoringMode');
const faceTagsColoringModeRow = document.getElementById('faceTagsColoringModeRow');
const faceTagsSingleColorBlock = document.getElementById('faceTagsSingleColorBlock');
const faceTagsStatusColorsBlock = document.getElementById('faceTagsStatusColorsBlock');
const faceTagsPersonPaletteRow = document.getElementById('faceTagsPersonPaletteRow');
const faceTagsPersonPalette = document.getElementById('faceTagsPersonPalette');
const faceTagsPhotoStartColorBlock = document.getElementById('faceTagsPhotoStartColorBlock');
const faceTagsContrastWarning = document.getElementById('faceTagsContrastWarning');
const faceTagsContrastWarningText = document.getElementById('faceTagsContrastWarningText');
const faceTagsShowUnclustered = document.getElementById('faceTagsShowUnclustered');
const faceTagsStatusUnclusteredControls = document.getElementById('faceTagsStatusUnclusteredControls');

// Reusable color control descriptors (value can be 'accent' or '#RRGGBB')
const faceTagsColorState = {
    single: 'accent',
    statusNamed: 'accent',
    statusCurrent: '#FFD600',
    statusUnnamed: '#FF5252',
    statusUnclustered: '#9AA0A6',
    photoStart: '#FF5252'
};

const faceTagsColorControls = {
    single: {
        picker: document.getElementById('faceTagsSingleColorPicker'),
        hex: document.getElementById('faceTagsSingleColorHex'),
        presets: document.querySelector('.ft-color-presets[data-target="single"]'),
        fallback: '#A8C7FA'
    },
    statusNamed: {
        picker: document.getElementById('faceTagsStatusNamedPicker'),
        hex: document.getElementById('faceTagsStatusNamedHex'),
        presets: document.querySelector('.ft-color-presets[data-target="statusNamed"]'),
        fallback: '#A8C7FA'
    },
    statusCurrent: {
        picker: document.getElementById('faceTagsStatusCurrentPicker'),
        hex: document.getElementById('faceTagsStatusCurrentHex'),
        presets: document.querySelector('.ft-color-presets[data-target="statusCurrent"]'),
        fallback: '#FFD600'
    },
    statusUnnamed: {
        picker: document.getElementById('faceTagsStatusUnnamedPicker'),
        hex: document.getElementById('faceTagsStatusUnnamedHex'),
        presets: document.querySelector('.ft-color-presets[data-target="statusUnnamed"]'),
        fallback: '#FF5252'
    },
    statusUnclustered: {
        picker: document.getElementById('faceTagsStatusUnclusteredPicker'),
        hex: document.getElementById('faceTagsStatusUnclusteredHex'),
        presets: document.querySelector('.ft-color-presets[data-target="statusUnclustered"]'),
        fallback: '#9AA0A6'
    },
    photoStart: {
        picker: document.getElementById('faceTagsPhotoStartPicker'),
        hex: document.getElementById('faceTagsPhotoStartHex'),
        presets: document.querySelector('.ft-color-presets[data-target="photoStart"]'),
        fallback: '#FF5252'
    }
};
const faceTagsFrameStyle = document.getElementById('faceTagsFrameStyle');
const faceTagsFrameWidthRow = document.getElementById('faceTagsFrameWidthRow');
const faceTagsFrameWidthRange = document.getElementById('faceTagsFrameWidthRange');
const faceTagsFrameWidthInput = document.getElementById('faceTagsFrameWidthInput');
const faceTagsLabelPosition = document.getElementById('faceTagsLabelPosition');
const faceTagsLabelFontSizeRow = document.getElementById('faceTagsLabelFontSizeRow');
const faceTagsLabelFontSizeRange = document.getElementById('faceTagsLabelFontSizeRange');
const faceTagsLabelFontSizeInput = document.getElementById('faceTagsLabelFontSizeInput');
const faceTagsLabelBgStyle = document.getElementById('faceTagsLabelBgStyle');
const faceTagsLabelBgStyleRow = document.getElementById('faceTagsLabelBgStyleRow');
const faceTagsUnlabeledText = document.getElementById('faceTagsUnlabeledText');
const faceTagsUnlabeledTextRow = document.getElementById('faceTagsUnlabeledTextRow');
const faceTagsShowRemoveOnTag = document.getElementById('faceTagsShowRemoveOnTag');
const faceTagsShowRemoveOnTagRow = document.getElementById('faceTagsShowRemoveOnTagRow');
const faceTagsShowRemoveOnTagHoverOnly = document.getElementById('faceTagsShowRemoveOnTagHoverOnly');
const faceTagsShowRemoveOnTagHoverOnlyRow = document.getElementById('faceTagsShowRemoveOnTagHoverOnlyRow');
const faceTagsShowRemoveInInfo = document.getElementById('faceTagsShowRemoveInInfo');
const faceTagsShowRemoveInToolbar = document.getElementById('faceTagsShowRemoveInToolbar');
const faceTagsRemoveConfirm = document.getElementById('faceTagsRemoveConfirm');
const faceTagsRemoveConfirmRow = document.getElementById('faceTagsRemoveConfirmRow');
const faceTagsPreviewCaption = document.getElementById('faceTagsPreviewCaption');
const faceTagsPreviewStage = document.getElementById('faceTagsPreviewStage');
const faceTagsPreviewOverlayCurrent = document.getElementById('faceTagsPreviewOverlayCurrent');
const faceTagsPreviewOverlayNamed = document.getElementById('faceTagsPreviewOverlayNamed');
const faceTagsPreviewOverlayUnnamed = document.getElementById('faceTagsPreviewOverlayUnnamed');
const faceTagsPreviewPalette = document.getElementById('faceTagsPreviewPalette');

const customColorsSubSection = document.getElementById('custom-colors-sub-section');
const customIconColorDarkPicker = document.getElementById('customIconColorDarkPicker');
const customIconColorDarkHex = document.getElementById('customIconColorDarkHex');
const customIconColorLightPicker = document.getElementById('customIconColorLightPicker');
const customIconColorLightHex = document.getElementById('customIconColorLightHex');

// Theme radios
const themeRadioDark = document.getElementById('themeRadioDark');
const themeRadioLight = document.getElementById('themeRadioLight');
const themeRadios = [themeRadioDark, themeRadioLight].filter(Boolean);

// Status indicator
const statusIndicator = document.getElementById('statusIndicator');
const statusText = document.getElementById('statusText');

// Cards for visual dimming
const cards = {
    dragInTime: { toggle: enableDragInTime, card: document.getElementById('card-dragInTime') },
    smartArchiving: { toggle: enableSmartArchiving, card: document.getElementById('card-smartArchiving') },
    kmlExport: { toggle: enableKmlExport, card: document.getElementById('card-kmlExport') },
    faceTags: { toggle: enableFaceTags, card: document.getElementById('card-faceTags') },
    faceCropper: { toggle: enableFaceCropper, card: document.getElementById('card-faceCropper') },
    dateSearch: { toggle: enableDateSearch, card: document.getElementById('card-dateSearch') },
    upButton: { toggle: enableUpButton, card: document.getElementById('card-upButton') },
    deleteShortcut: { toggle: enableDeleteShortcut, card: document.getElementById('card-deleteShortcut') },
    albumQuickRemove: { toggle: enableAlbumQuickRemove, card: document.getElementById('card-albumQuickRemove') },
    debugLogging: { toggle: enableDebugLogging, card: document.getElementById('card-debugLogging') }
};

// Checkbox and text inputs requiring auto-save
const checkableInputs = [
    enableDragInTime,
    enableSmartArchiving,
    enableKmlExport,
    enableFaceTags,
    enableFaceCropper,
    faceCropperGradientPreset,
    faceCropperGradientReverse,
    faceCropperSizeScale,
    faceTagsClickableFaces,
    faceTagsOpenInNewTab,
    faceTagsShowRemoveOnTag,
    faceTagsShowRemoveOnTagHoverOnly,
    faceTagsShowRemoveInInfo,
    faceTagsShowRemoveInToolbar,
    faceTagsRemoveConfirm,
    faceTagsColoringMode,
    faceTagsShowUnclustered,
    faceTagsPersonPalette,
    faceTagsFrameStyle,
    faceTagsLabelPosition,
    faceTagsLabelBgStyle,
    enableDateSearch,
    enableUpButton,
    enableDeleteShortcut,
    enableAlbumQuickRemove,
    albumQuickRemoveConfirm,
    enableCustomIconColors,
    enableDebugLogging,
    upButtonClosePhoto,
    kmlCreateSubfolder
].filter(Boolean);

checkableInputs.forEach(el => {
    el.addEventListener('change', () => {
        updateUI();
        debouncedSave();
    });
});

themeRadios.forEach(radio => {
    radio.addEventListener('change', () => {
        updateUI();
        debouncedSave();
    });
});

[kmlFolderName, kmlFilePrefix].filter(Boolean).forEach(el => {
    el.addEventListener('input', () => {
        adjustInputWidth(el);
        debouncedSave();
    });
});

// Face Tags unlabeled text input
if (faceTagsUnlabeledText) {
    faceTagsUnlabeledText.addEventListener('input', () => {
        updateFaceTagsPreview();
        debouncedSave();
    });
}

// Dual slider <-> number sync helper
function bindSliderAndNumber(rangeEl, numberEl, min, max, fallback) {
    if (!rangeEl || !numberEl) return;
    rangeEl.addEventListener('input', () => {
        numberEl.value = rangeEl.value;
        updateFaceTagsPreview();
        debouncedSave();
    });
    numberEl.addEventListener('input', () => {
        const val = parseFloat(numberEl.value);
        if (!isNaN(val)) {
            const clamped = Math.max(min, Math.min(max, val));
            rangeEl.value = String(clamped);
            updateFaceTagsPreview();
            debouncedSave();
        }
    });
    numberEl.addEventListener('blur', () => {
        const val = parseFloat(numberEl.value);
        const clamped = isNaN(val) ? fallback : Math.max(min, Math.min(max, val));
        numberEl.value = String(clamped);
        rangeEl.value = String(clamped);
        updateFaceTagsPreview();
        debouncedSave();
    });
}

bindSliderAndNumber(faceTagsFrameWidthRange, faceTagsFrameWidthInput, 1, 8, 2);
bindSliderAndNumber(faceTagsLabelFontSizeRange, faceTagsLabelFontSizeInput, 10, 24, 13);

// Resolve active accent hex for current Options theme preview
function getOptionsActiveAccentHex() {
    const isLight = Boolean(themeRadioLight && themeRadioLight.checked);
    const isCustom = Boolean(enableCustomIconColors && enableCustomIconColors.checked);
    if (isCustom) {
        const val = isLight
            ? (customIconColorDarkHex && customIconColorDarkHex.value)
            : (customIconColorLightHex && customIconColorLightHex.value);
        if (val && /^#[0-9A-Fa-f]{6}$/.test(val.trim())) return val.trim().toUpperCase();
    }
    return isLight ? '#0B57D0' : '#A8C7FA';
}

function syncFaceTagsColorControlsUI() {
    const accentHex = getOptionsActiveAccentHex();
    Object.keys(faceTagsColorControls).forEach((key) => {
        const ctrl = faceTagsColorControls[key];
        const stateVal = faceTagsColorState[key] || 'accent';
        const resolved = stateVal === 'accent' ? accentHex : stateVal.toUpperCase();

        if (ctrl.picker && /^#[0-9A-Fa-f]{6}$/.test(resolved)) {
            ctrl.picker.value = resolved;
        }
        if (ctrl.hex && document.activeElement !== ctrl.hex) {
            ctrl.hex.value = stateVal === 'accent' ? 'ACCENT' : resolved;
        }
        if (ctrl.presets) {
            ctrl.presets.querySelectorAll('.ft-preset-chip').forEach((chip) => {
                const chipVal = chip.getAttribute('data-value') || '';
                const isAccent = chipVal === 'accent';
                if (isAccent) {
                    const dot = chip.querySelector('.ft-preset-dot');
                    if (dot) dot.style.backgroundColor = accentHex;
                }
                const matches = isAccent
                    ? stateVal === 'accent'
                    : (stateVal !== 'accent' && stateVal.toUpperCase() === chipVal.toUpperCase());
                chip.classList.toggle('is-active', matches);
            });
        }
    });

    // Dim Unclustered color picker when its toggle checkbox is OFF
    const showUnclustered = Boolean(faceTagsShowUnclustered && faceTagsShowUnclustered.checked);
    if (faceTagsStatusUnclusteredControls) {
        faceTagsStatusUnclusteredControls.classList.toggle('is-disabled', !showUnclustered);
    }

    // Update distinctness warning for Mode 2 (By status)
    if (faceTagsContrastWarning && faceTagsContrastWarningText && window.TimTools?.Modules?.FaceTags?.getColorDeltaE) {
        const mode = faceTagsColoringMode ? faceTagsColoringMode.value : 'single';
        const threshold = window.TimTools.Modules.FaceTags.DISTINCT_WARNING_THRESHOLD || 38;
        if (mode !== 'status') {
            faceTagsContrastWarning.style.display = 'none';
            return;
        }
        const resolveHex = (k, fb) => (faceTagsColorState[k] === 'accent' ? accentHex : (faceTagsColorState[k] || fb));
        const entries = [
            { name: 'Named', hex: resolveHex('statusNamed', accentHex) },
            { name: 'Current', hex: resolveHex('statusCurrent', '#FFD600') },
            { name: 'Unnamed', hex: resolveHex('statusUnnamed', '#FF5252') }
        ];
        if (showUnclustered) {
            entries.push({ name: 'Unclustered', hex: resolveHex('statusUnclustered', '#9AA0A6') });
        }
        const closePairs = [];
        for (let i = 0; i < entries.length; i++) {
            for (let j = i + 1; j < entries.length; j++) {
                const dist = window.TimTools.Modules.FaceTags.getColorDeltaE(entries[i].hex, entries[j].hex);
                if (dist < threshold) {
                    closePairs.push(`${entries[i].name} & ${entries[j].name}`);
                }
            }
        }
        if (closePairs.length > 0) {
            faceTagsContrastWarningText.textContent = `Colors are too similar (${closePairs.join(', ')}).`;
            faceTagsContrastWarning.style.display = 'flex';
        } else {
            faceTagsContrastWarning.style.display = 'none';
        }
    }
}

// Bind all 5 Face Tags color picker + preset chip groups
Object.keys(faceTagsColorControls).forEach((key) => {
    const ctrl = faceTagsColorControls[key];
    if (ctrl.picker) {
        ctrl.picker.addEventListener('input', () => {
            const val = ctrl.picker.value.toUpperCase();
            faceTagsColorState[key] = val;
            if (ctrl.hex) ctrl.hex.value = val;
            syncFaceTagsColorControlsUI();
            updateFaceTagsPreview();
            debouncedSave();
        });
    }
    if (ctrl.hex) {
        ctrl.hex.addEventListener('input', () => {
            const raw = ctrl.hex.value.trim().toUpperCase();
            if (raw === 'ACCENT') {
                faceTagsColorState[key] = 'accent';
                syncFaceTagsColorControlsUI();
                updateFaceTagsPreview();
                debouncedSave();
            } else if (/^#[0-9A-F]{6}$/.test(raw)) {
                faceTagsColorState[key] = raw;
                if (ctrl.picker) ctrl.picker.value = raw;
                syncFaceTagsColorControlsUI();
                updateFaceTagsPreview();
                debouncedSave();
            }
        });
        ctrl.hex.addEventListener('blur', () => {
            syncFaceTagsColorControlsUI();
        });
    }
    if (ctrl.presets) {
        ctrl.presets.querySelectorAll('.ft-preset-chip').forEach((chip) => {
            chip.addEventListener('click', () => {
                const val = chip.getAttribute('data-value') || 'accent';
                faceTagsColorState[key] = val === 'accent' ? 'accent' : val.toUpperCase();
                syncFaceTagsColorControlsUI();
                updateFaceTagsPreview();
                debouncedSave();
            });
        });
    }
});

// Color picker synchronization (Dark accent color)
if (customIconColorDarkPicker && customIconColorDarkHex) {
    customIconColorDarkPicker.addEventListener('input', () => {
        customIconColorDarkHex.value = customIconColorDarkPicker.value.toUpperCase();
        updateUI();
        debouncedSave();
    });
    customIconColorDarkHex.addEventListener('input', () => {
        const val = customIconColorDarkHex.value.trim();
        if (/^#[0-9A-Fa-f]{6}$/.test(val)) {
            customIconColorDarkPicker.value = val;
            updateUI();
            debouncedSave();
        }
    });
}

// Color picker synchronization (Light accent color)
if (customIconColorLightPicker && customIconColorLightHex) {
    customIconColorLightPicker.addEventListener('input', () => {
        customIconColorLightHex.value = customIconColorLightPicker.value.toUpperCase();
        updateUI();
        debouncedSave();
    });
    customIconColorLightHex.addEventListener('input', () => {
        const val = customIconColorLightHex.value.trim();
        if (/^#[0-9A-Fa-f]{6}$/.test(val)) {
            customIconColorLightPicker.value = val;
            updateUI();
            debouncedSave();
        }
    });
}

let debounceTimer = null;
function debouncedSave() {
    setSavingState(true);
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
        saveOptions();
    }, 400);
}

function setSavingState(isSaving) {
    if (!statusIndicator || !statusText) return;
    if (isSaving) {
        statusIndicator.classList.add('saving');
        statusText.textContent = 'Saving...';
    } else {
        statusIndicator.classList.remove('saving');
        statusText.textContent = 'Saved';
    }
}

function restoreOptions() {
    if (!window.TimTools || !window.TimTools.Settings) {
        logger.error('Settings module not loaded!');
        return;
    }

    window.TimTools.Settings.getAll().then(items => {
        const isLight = items.appTheme === 'light';
        if (themeRadioLight) themeRadioLight.checked = isLight;
        if (themeRadioDark) themeRadioDark.checked = !isLight;

        if (enableDragInTime) enableDragInTime.checked = items.enableDragInTime !== false;
        if (enableSmartArchiving) enableSmartArchiving.checked = items.enableSmartArchiving !== false;
        if (enableKmlExport) enableKmlExport.checked = items.enableKmlExport !== false;
        if (enableFaceTags) enableFaceTags.checked = items.enableFaceTags !== false;
        if (enableFaceCropper) enableFaceCropper.checked = items.enableFaceCropper !== false;
        if (faceCropperGradientPreset) faceCropperGradientPreset.value = items.faceCropperGradientPreset || 'traffic';
        if (faceCropperGradientReverse) faceCropperGradientReverse.checked = items.faceCropperGradientReverse === true;
        if (faceCropperSizeScale) faceCropperSizeScale.value = items.faceCropperSizeScale || 'percentile';
        if (faceTagsClickableFaces) faceTagsClickableFaces.checked = items.faceTagsClickableFaces !== false;
        if (faceTagsOpenInNewTab) faceTagsOpenInNewTab.checked = items.faceTagsOpenInNewTab === true;
        if (faceTagsColoringMode) faceTagsColoringMode.value = items.faceTagsColoringMode || 'single';
        if (faceTagsPersonPalette) faceTagsPersonPalette.value = items.faceTagsPersonPalette || 'all';

        faceTagsColorState.single = items.faceTagsSingleColor || 'accent';
        faceTagsColorState.statusNamed = items.faceTagsStatusNamedColor || 'accent';
        faceTagsColorState.statusCurrent = items.faceTagsStatusCurrentColor || '#FFD600';
        faceTagsColorState.statusUnnamed = items.faceTagsStatusUnnamedColor || '#FF5252';
        faceTagsColorState.statusUnclustered = items.faceTagsStatusUnclusteredColor || '#9AA0A6';
        faceTagsColorState.photoStart = items.faceTagsPhotoStartColor || '#FF5252';
        if (faceTagsShowUnclustered) faceTagsShowUnclustered.checked = items.faceTagsShowUnclustered === true;

        if (faceTagsFrameStyle) faceTagsFrameStyle.value = items.faceTagsFrameStyle || 'corners';
        const ftWidth = items.faceTagsFrameWidth !== undefined ? Number(items.faceTagsFrameWidth) : 2;
        if (faceTagsFrameWidthRange) faceTagsFrameWidthRange.value = String(ftWidth);
        if (faceTagsFrameWidthInput) faceTagsFrameWidthInput.value = String(ftWidth);

        if (faceTagsLabelPosition) faceTagsLabelPosition.value = items.faceTagsLabelPosition || 'top-center';
        const ftFontSize = items.faceTagsLabelFontSize !== undefined ? Number(items.faceTagsLabelFontSize) : 13;
        if (faceTagsLabelFontSizeRange) faceTagsLabelFontSizeRange.value = String(ftFontSize);
        if (faceTagsLabelFontSizeInput) faceTagsLabelFontSizeInput.value = String(ftFontSize);

        if (faceTagsLabelBgStyle) faceTagsLabelBgStyle.value = items.faceTagsLabelBgStyle || 'pill-dark';
        if (faceTagsUnlabeledText) {
            faceTagsUnlabeledText.value = items.faceTagsUnlabeledText !== undefined ? items.faceTagsUnlabeledText : 'no name';
        }
        if (faceTagsShowRemoveOnTag) faceTagsShowRemoveOnTag.checked = items.faceTagsShowRemoveOnTag === true;
        if (faceTagsShowRemoveOnTagHoverOnly) faceTagsShowRemoveOnTagHoverOnly.checked = items.faceTagsShowRemoveOnTagHoverOnly === true;
        if (faceTagsShowRemoveInInfo) faceTagsShowRemoveInInfo.checked = items.faceTagsShowRemoveInInfo === true;
        if (faceTagsShowRemoveInToolbar) faceTagsShowRemoveInToolbar.checked = items.faceTagsShowRemoveInToolbar === true;
        if (faceTagsRemoveConfirm) faceTagsRemoveConfirm.checked = items.faceTagsRemoveConfirm !== false;

        if (enableDateSearch) enableDateSearch.checked = items.enableDateSearch !== false;
        if (enableUpButton) enableUpButton.checked = items.enableUpButton !== false;
        if (enableDeleteShortcut) enableDeleteShortcut.checked = items.enableDeleteShortcut !== false;
        if (enableAlbumQuickRemove) enableAlbumQuickRemove.checked = items.enableAlbumQuickRemove !== false;
        if (albumQuickRemoveConfirm) albumQuickRemoveConfirm.checked = items.albumQuickRemoveConfirm !== false;
        if (enableCustomIconColors) enableCustomIconColors.checked = items.enableCustomIconColors === true;
        if (enableDebugLogging) enableDebugLogging.checked = items.enableDebugLogging === true;

        if (upButtonClosePhoto) upButtonClosePhoto.checked = items.upButtonClosePhoto !== false;
        if (kmlCreateSubfolder) kmlCreateSubfolder.checked = items.kmlCreateSubfolder !== false;
        if (kmlFolderName) kmlFolderName.value = items.kmlFolderName || 'GooglePhotosExports';
        if (kmlFilePrefix) kmlFilePrefix.value = items.kmlFilePrefix || 'MyExport_';

        const darkColor = items.customIconColorDark || '#709900';
        const lightColor = items.customIconColorLight || '#B8F500';

        if (customIconColorDarkPicker) customIconColorDarkPicker.value = darkColor;
        if (customIconColorDarkHex) customIconColorDarkHex.value = darkColor.toUpperCase();
        if (customIconColorLightPicker) customIconColorLightPicker.value = lightColor;
        if (customIconColorLightHex) customIconColorLightHex.value = lightColor.toUpperCase();

        updateUI();
        adjustInputWidth(kmlFolderName);
        adjustInputWidth(kmlFilePrefix);
    });
}

function hexToRgba(hex, alpha) {
    if (!hex) return `rgba(138, 180, 248, ${alpha})`;
    hex = hex.replace('#', '');
    if (hex.length === 3) {
        hex = hex.split('').map(c => c + c).join('');
    }
    const num = parseInt(hex, 16);
    if (isNaN(num)) return `rgba(138, 180, 248, ${alpha})`;
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function applyOptionsTheme() {
    const isCustom = enableCustomIconColors && enableCustomIconColors.checked;
    const lightColor = customIconColorLightHex ? customIconColorLightHex.value : '#8AB4F8';
    const lightAlpha12 = hexToRgba(lightColor, 0.12);

    if (isCustom) {
        document.documentElement.style.setProperty('--accent-blue', lightColor);
        document.documentElement.style.setProperty('--accent-blue-hover', lightColor);
        document.documentElement.style.setProperty('--switch-on', lightColor);

        document.querySelectorAll('.card-icon').forEach(el => {
            el.style.backgroundColor = lightColor;
        });
        document.querySelectorAll('.card-icon-wrapper').forEach(el => {
            el.style.background = lightAlpha12;
            el.style.color = lightColor;
        });
        const vTag = document.querySelector('.version-tag');
        if (vTag) {
            vTag.style.color = lightColor;
            vTag.style.background = lightAlpha12;
        }

        document.querySelectorAll('.intro-btn-icon').forEach(el => {
            el.style.backgroundColor = lightColor;
        });

        document.querySelectorAll('.intro-btn-support, .intro-btn-rate').forEach(btn => {
            btn.style.borderColor = hexToRgba(lightColor, 0.32);
            btn.style.backgroundColor = hexToRgba(lightColor, 0.08);
        });
    } else {
        document.documentElement.style.removeProperty('--accent-blue');
        document.documentElement.style.removeProperty('--accent-blue-hover');
        document.documentElement.style.removeProperty('--switch-on');

        document.querySelectorAll('.card-icon').forEach(el => {
            el.style.backgroundColor = '';
        });
        document.querySelectorAll('.card-icon-wrapper').forEach(el => {
            el.style.background = '';
            el.style.color = '';
        });
        const vTag = document.querySelector('.version-tag');
        if (vTag) {
            vTag.style.color = '';
            vTag.style.background = '';
        }

        document.querySelectorAll('.intro-btn-icon').forEach(el => {
            el.style.backgroundColor = '';
        });

        document.querySelectorAll('.intro-btn-support, .intro-btn-rate').forEach(btn => {
            btn.style.borderColor = '';
            btn.style.backgroundColor = '';
        });
    }
}

function updateUI() {
    // 1. Update dimmed appearance of cards based on toggle state
    Object.values(cards).forEach(({ toggle, card }) => {
        if (toggle && card) {
            card.classList.toggle('disabled', !toggle.checked);
        }
    });

    // 2. Toggle folder input visibility inside KML Export
    if (folderInputWrapper && kmlCreateSubfolder) {
        folderInputWrapper.style.display = kmlCreateSubfolder.checked ? 'inline-flex' : 'none';
    }

    // 3. Toggle Custom Colors sub-section visibility
    if (customColorsSubSection && enableCustomIconColors) {
        customColorsSubSection.style.display = enableCustomIconColors.checked ? 'block' : 'none';
    }

    // 4. Toggle Album Quick Remove sub-section visibility
    if (albumQuickRemoveSubSection && enableAlbumQuickRemove) {
        albumQuickRemoveSubSection.style.display = enableAlbumQuickRemove.checked ? 'block' : 'none';
    }

    // 5. Update options page accent colors dynamically
    applyOptionsTheme();
    updateFaceCropperGradientPreview();

    // 6. Update Face Tags dependent controls and live preview
    updateFaceTagsUI();
}

function getFaceTagsPreviewSettings() {
    const isLight = Boolean(themeRadioLight && themeRadioLight.checked);
    const isCustomAccent = Boolean(enableCustomIconColors && enableCustomIconColors.checked);
    return {
        appTheme: isLight ? 'light' : 'dark',
        enableCustomIconColors: isCustomAccent,
        customIconColorDark: customIconColorDarkHex ? customIconColorDarkHex.value : '#709900',
        customIconColorLight: customIconColorLightHex ? customIconColorLightHex.value : '#B8F500',
        faceTagsClickableFaces: faceTagsClickableFaces ? faceTagsClickableFaces.checked : true,
        faceTagsOpenInNewTab: faceTagsOpenInNewTab ? faceTagsOpenInNewTab.checked : false,
        faceTagsColoringMode: faceTagsColoringMode ? faceTagsColoringMode.value : 'single',
        faceTagsSingleColor: faceTagsColorState.single || 'accent',
        faceTagsStatusNamedColor: faceTagsColorState.statusNamed || 'accent',
        faceTagsStatusCurrentColor: faceTagsColorState.statusCurrent || '#FFD600',
        faceTagsStatusUnnamedColor: faceTagsColorState.statusUnnamed || '#FF5252',
        faceTagsShowUnclustered: faceTagsShowUnclustered ? faceTagsShowUnclustered.checked : false,
        faceTagsStatusUnclusteredColor: faceTagsColorState.statusUnclustered || '#9AA0A6',
        faceTagsPersonPalette: faceTagsPersonPalette ? faceTagsPersonPalette.value : 'all',
        faceTagsPhotoStartColor: faceTagsColorState.photoStart || '#FF5252',
        faceTagsFrameStyle: faceTagsFrameStyle ? faceTagsFrameStyle.value : 'corners',
        faceTagsFrameWidth: faceTagsFrameWidthInput ? Number(faceTagsFrameWidthInput.value) || 2 : 2,
        faceTagsLabelPosition: faceTagsLabelPosition ? faceTagsLabelPosition.value : 'top-center',
        faceTagsLabelFontSize: faceTagsLabelFontSizeInput ? Number(faceTagsLabelFontSizeInput.value) || 13 : 13,
        faceTagsLabelBgStyle: faceTagsLabelBgStyle ? faceTagsLabelBgStyle.value : 'pill-dark',
        faceTagsUnlabeledText: faceTagsUnlabeledText ? faceTagsUnlabeledText.value : 'no name',
        faceTagsShowRemoveOnTag: faceTagsShowRemoveOnTag ? faceTagsShowRemoveOnTag.checked : false,
        faceTagsShowRemoveOnTagHoverOnly: faceTagsShowRemoveOnTagHoverOnly ? faceTagsShowRemoveOnTagHoverOnly.checked : false
    };
}

// Custom themed dropdowns enhancing all .ft-select elements
const customDropdownRegistry = [];

function closeAllCustomDropdowns(except = null) {
    customDropdownRegistry.forEach((entry) => {
        if (entry !== except) {
            entry.wrapper.classList.remove('is-open');
            entry.row?.classList.remove('is-dropdown-open');
            entry.trigger.setAttribute('aria-expanded', 'false');
        }
    });
}

function syncCustomDropdowns() {
    customDropdownRegistry.forEach((entry) => {
        const { select, valueEl, wrapper, items } = entry;
        const selectedOption = select.options[select.selectedIndex] || select.options[0];
        valueEl.textContent = selectedOption ? selectedOption.textContent : '';
        wrapper.classList.toggle('is-disabled', Boolean(select.disabled));
        entry.trigger.disabled = Boolean(select.disabled);
        items.forEach(({ li, value }) => {
            li.classList.toggle('is-selected', value === select.value);
            li.setAttribute('aria-selected', value === select.value ? 'true' : 'false');
        });
    });
}

function initCustomDropdowns() {
    const selects = document.querySelectorAll('select.ft-select');
    if (selects.length === 0) return;

    selects.forEach((select) => {
        if (select.dataset.enhanced === '1') return;
        select.dataset.enhanced = '1';
        select.classList.add('ft-native-select');
        select.tabIndex = -1;
        select.setAttribute('aria-hidden', 'true');

        const wrapper = document.createElement('div');
        wrapper.className = 'ft-dropdown';
        const row = select.closest('.ft-setting-row');

        const trigger = document.createElement('button');
        trigger.type = 'button';
        trigger.className = 'ft-dropdown-trigger';
        if (select.id) {
            trigger.id = `${select.id}Trigger`;
        }
        trigger.setAttribute('aria-haspopup', 'listbox');
        trigger.setAttribute('aria-expanded', 'false');

        // Re-bind matching <label for="..."> to the custom trigger so clicking the title opens our styled dropdown (never native <select>)
        if (select.id) {
            const labelEl = document.querySelector(`label[for="${select.id}"]`);
            if (labelEl) {
                labelEl.htmlFor = trigger.id;
                labelEl.addEventListener('click', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    trigger.click();
                });
            }
        }

        const valueEl = document.createElement('span');
        valueEl.className = 'ft-dropdown-value';

        const chevron = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        chevron.setAttribute('viewBox', '0 0 24 24');
        chevron.setAttribute('class', 'ft-dropdown-chevron');
        chevron.setAttribute('fill', 'none');
        chevron.setAttribute('stroke', 'currentColor');
        chevron.setAttribute('stroke-width', '2.2');
        chevron.setAttribute('stroke-linecap', 'round');
        chevron.setAttribute('stroke-linejoin', 'round');
        chevron.innerHTML = '<polyline points="6 9 12 15 18 9"></polyline>';

        trigger.appendChild(valueEl);
        trigger.appendChild(chevron);

        const menu = document.createElement('ul');
        menu.className = 'ft-dropdown-menu';
        menu.setAttribute('role', 'listbox');

        const items = [];
        let focusedIndex = -1;

        const updateFocus = (newIndex) => {
            if (items.length === 0) return;
            focusedIndex = (newIndex + items.length) % items.length;
            items.forEach((it, idx) => it.li.classList.toggle('is-focused', idx === focusedIndex));
        };

        const chooseValue = (value) => {
            if (select.value !== value) {
                select.value = value;
                select.dispatchEvent(new Event('change', { bubbles: true }));
            }
            closeAllCustomDropdowns();
            syncCustomDropdowns();
            trigger.focus();
        };

        Array.from(select.options).forEach((opt) => {
            const li = document.createElement('li');
            li.className = 'ft-dropdown-option';
            li.setAttribute('role', 'option');

            const label = document.createElement('span');
            label.textContent = opt.textContent;

            const check = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            check.setAttribute('viewBox', '0 0 24 24');
            check.setAttribute('class', 'ft-dropdown-check');
            check.setAttribute('fill', 'none');
            check.setAttribute('stroke', 'currentColor');
            check.setAttribute('stroke-width', '2.6');
            check.setAttribute('stroke-linecap', 'round');
            check.setAttribute('stroke-linejoin', 'round');
            check.innerHTML = '<polyline points="20 6 9 17 4 12"></polyline>';

            li.appendChild(label);
            li.appendChild(check);

            li.addEventListener('click', (e) => {
                e.stopPropagation();
                chooseValue(opt.value);
            });

            menu.appendChild(li);
            items.push({ li, value: opt.value });
        });

        const entry = { select, wrapper, trigger, valueEl, row, items };
        customDropdownRegistry.push(entry);

        trigger.addEventListener('click', (e) => {
            e.stopPropagation();
            if (select.disabled) return;
            const willOpen = !wrapper.classList.contains('is-open');
            closeAllCustomDropdowns(willOpen ? entry : null);
            wrapper.classList.toggle('is-open', willOpen);
            row?.classList.toggle('is-dropdown-open', willOpen);
            trigger.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
            if (willOpen) {
                const currentIdx = items.findIndex((it) => it.value === select.value);
                updateFocus(currentIdx >= 0 ? currentIdx : 0);
            }
        });

        trigger.addEventListener('keydown', (e) => {
            if (select.disabled) return;
            const isOpen = wrapper.classList.contains('is-open');
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                if (!isOpen) {
                    trigger.click();
                } else {
                    updateFocus(focusedIndex + (e.key === 'ArrowDown' ? 1 : -1));
                }
            } else if (e.key === 'Enter' || e.key === ' ') {
                if (isOpen && focusedIndex >= 0) {
                    e.preventDefault();
                    chooseValue(items[focusedIndex].value);
                }
            } else if (e.key === 'Escape' && isOpen) {
                e.preventDefault();
                closeAllCustomDropdowns();
            }
        });

        wrapper.appendChild(trigger);
        wrapper.appendChild(menu);
        select.parentNode.insertBefore(wrapper, select.nextSibling);
    });

    document.addEventListener('click', () => closeAllCustomDropdowns());
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeAllCustomDropdowns();
    });

    syncCustomDropdowns();
}

// Custom dark-grey stepper arrows inside .ft-number-wrap
function initNumberSteppers() {
    document.querySelectorAll('.ft-number-wrap').forEach((wrap) => {
        if (wrap.dataset.stepperInit === '1') return;
        const input = wrap.querySelector('.ft-number-input');
        if (!input) return;
        wrap.dataset.stepperInit = '1';

        const steppers = document.createElement('div');
        steppers.className = 'ft-number-steppers';

        const makeBtn = (dir) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'ft-step-btn';
            btn.tabIndex = -1;
            btn.setAttribute('aria-label', dir > 0 ? 'Increase value' : 'Decrease value');
            btn.innerHTML = dir > 0
                ? '<svg viewBox="0 0 12 8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="2 6 6 2 10 6"></polyline></svg>'
                : '<svg viewBox="0 0 12 8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="2 2 6 6 10 2"></polyline></svg>';

            btn.addEventListener('click', (e) => {
                e.preventDefault();
                if (input.disabled) return;
                const step = parseFloat(input.step) || 1;
                const min = input.min !== '' ? parseFloat(input.min) : -Infinity;
                const max = input.max !== '' ? parseFloat(input.max) : Infinity;
                const current = parseFloat(input.value);
                const base = isNaN(current) ? (isFinite(min) ? min : 0) : current;
                const decimals = (String(step).split('.')[1] || '').length;
                const next = Math.max(min, Math.min(max, Number((base + dir * step).toFixed(decimals))));
                input.value = String(next);
                input.dispatchEvent(new Event('input', { bubbles: true }));
            });
            return btn;
        };

        steppers.appendChild(makeBtn(1));
        steppers.appendChild(makeBtn(-1));

        const unit = wrap.querySelector('.ft-unit');
        wrap.insertBefore(steppers, unit || null);
    });
}

function updateFaceTagsUI() {
    // Keep settings visible when module toggle is OFF (matches all other modules: card just dims via .disabled)
    if (faceTagsSubSection) {
        faceTagsSubSection.style.display = 'block';
    }

    const clickable = faceTagsClickableFaces ? faceTagsClickableFaces.checked : true;
    if (faceTagsOpenInNewTabRow && faceTagsOpenInNewTab) {
        faceTagsOpenInNewTabRow.classList.toggle('is-disabled', !clickable);
        faceTagsOpenInNewTab.disabled = !clickable;
    }

    const frameStyle = faceTagsFrameStyle ? faceTagsFrameStyle.value : 'corners';
    const hasFrame = frameStyle !== 'none';
    const labelPos = faceTagsLabelPosition ? faceTagsLabelPosition.value : 'top-center';
    const hasLabel = labelPos !== 'none';
    const hasAnyVisual = hasFrame || hasLabel;

    // Shared coloring controls active whenever either frame or label is shown
    if (faceTagsColoringModeRow && faceTagsColoringMode) {
        faceTagsColoringModeRow.classList.toggle('is-disabled', !hasAnyVisual);
        faceTagsColoringMode.disabled = !hasAnyVisual;
    }

    const coloringMode = faceTagsColoringMode ? faceTagsColoringMode.value : 'single';
    if (faceTagsSingleColorBlock) {
        faceTagsSingleColorBlock.style.display = (coloringMode === 'single') ? 'flex' : 'none';
        faceTagsSingleColorBlock.classList.toggle('is-disabled', !hasAnyVisual);
    }
    if (faceTagsStatusColorsBlock) {
        faceTagsStatusColorsBlock.style.display = (coloringMode === 'status') ? 'flex' : 'none';
        faceTagsStatusColorsBlock.classList.toggle('is-disabled', !hasAnyVisual);
    }
    if (faceTagsPersonPaletteRow && faceTagsPersonPalette) {
        faceTagsPersonPaletteRow.style.display = (coloringMode === 'per-person') ? 'flex' : 'none';
        faceTagsPersonPaletteRow.classList.toggle('is-disabled', !hasAnyVisual);
        faceTagsPersonPalette.disabled = !hasAnyVisual;
    }
    if (faceTagsPhotoStartColorBlock) {
        faceTagsPhotoStartColorBlock.style.display = (coloringMode === 'per-photo') ? 'flex' : 'none';
        faceTagsPhotoStartColorBlock.classList.toggle('is-disabled', !hasAnyVisual);
    }

    syncFaceTagsColorControlsUI();

    // Frame-dependent controls
    if (faceTagsFrameWidthRow) {
        faceTagsFrameWidthRow.classList.toggle('is-disabled', !hasFrame);
    }
    if (faceTagsFrameWidthRange) faceTagsFrameWidthRange.disabled = !hasFrame;
    if (faceTagsFrameWidthInput) faceTagsFrameWidthInput.disabled = !hasFrame;

    // Label-dependent controls
    if (faceTagsLabelFontSizeRow) {
        faceTagsLabelFontSizeRow.classList.toggle('is-disabled', !hasLabel);
    }
    if (faceTagsLabelFontSizeRange) faceTagsLabelFontSizeRange.disabled = !hasLabel;
    if (faceTagsLabelFontSizeInput) faceTagsLabelFontSizeInput.disabled = !hasLabel;

    if (faceTagsLabelBgStyleRow && faceTagsLabelBgStyle) {
        faceTagsLabelBgStyleRow.classList.toggle('is-disabled', !hasLabel);
        faceTagsLabelBgStyle.disabled = !hasLabel;
    }

    if (faceTagsUnlabeledTextRow && faceTagsUnlabeledText) {
        faceTagsUnlabeledTextRow.classList.toggle('is-disabled', !hasLabel);
        faceTagsUnlabeledText.disabled = !hasLabel;
    }

    if (faceTagsShowRemoveOnTagRow && faceTagsShowRemoveOnTag) {
        faceTagsShowRemoveOnTagRow.classList.toggle('is-disabled', !hasLabel);
        faceTagsShowRemoveOnTag.disabled = !hasLabel;
    }

    const canHoverOnly = Boolean(hasLabel && faceTagsShowRemoveOnTag && faceTagsShowRemoveOnTag.checked);
    if (faceTagsShowRemoveOnTagHoverOnlyRow && faceTagsShowRemoveOnTagHoverOnly) {
        faceTagsShowRemoveOnTagHoverOnlyRow.classList.toggle('is-disabled', !canHoverOnly);
        faceTagsShowRemoveOnTagHoverOnly.disabled = !canHoverOnly;
    }

    const hasAnyRemoveBtn = Boolean(
        canHoverOnly
        || (faceTagsShowRemoveInInfo && faceTagsShowRemoveInInfo.checked)
        || (faceTagsShowRemoveInToolbar && faceTagsShowRemoveInToolbar.checked)
    );
    if (faceTagsRemoveConfirmRow && faceTagsRemoveConfirm) {
        faceTagsRemoveConfirmRow.classList.toggle('is-disabled', !hasAnyRemoveBtn);
        faceTagsRemoveConfirm.disabled = !hasAnyRemoveBtn;
    }

    if (faceTagsPreviewCaption) {
        const hoverModeActive = Boolean(
            canHoverOnly
            && faceTagsShowRemoveOnTagHoverOnly
            && faceTagsShowRemoveOnTagHoverOnly.checked
        );
        faceTagsPreviewCaption.textContent = hoverModeActive ? 'Live preview (hover to test)' : 'Live preview';
    }

    syncCustomDropdowns();
    updateFaceTagsPreview();
}

function updateFaceTagsPreview() {
    if (!window.TimTools?.Modules?.FaceTags?.createFaceBoxElement) return;
    if (!faceTagsPreviewOverlayCurrent || !faceTagsPreviewOverlayNamed || !faceTagsPreviewOverlayUnnamed) return;

    const ft = window.TimTools.Modules.FaceTags;
    const previewSettings = getFaceTagsPreviewSettings();
    const isLight = previewSettings.appTheme === 'light';
    if (faceTagsPreviewStage) {
        faceTagsPreviewStage.classList.toggle('is-light-theme', isLight);
    }

    const previewFaces = [
        {
            overlay: faceTagsPreviewOverlayCurrent,
            face: { clusterId: 'preview-cluster-1', detectionId: 'preview-det-1', bbox: [0, 0, 1, 1], name: 'Alex', isNamed: true, href: null },
            isCurrentPerson: true,
            colorIndex: 0
        },
        {
            overlay: faceTagsPreviewOverlayNamed,
            face: { clusterId: 'preview-cluster-petryk', detectionId: 'preview-det-2', bbox: [0, 0, 1, 1], name: 'Petryk', isNamed: true, href: null },
            isCurrentPerson: false,
            colorIndex: 1
        },
        {
            overlay: faceTagsPreviewOverlayUnnamed,
            face: { clusterId: 'preview-cluster-unnamed', detectionId: 'preview-det-3', bbox: [0, 0, 1, 1], name: null, isNamed: false, href: null },
            isCurrentPerson: false,
            colorIndex: 2
        }
    ];

    // Temporarily align accent resolution with selected theme radio inside options preview
    const prevLight = document.documentElement.classList.contains('gp-theme-light');
    document.documentElement.classList.toggle('gp-theme-light', isLight);

    const photoColors = (previewSettings.faceTagsColoringMode === 'per-photo' && typeof ft.generateDistinctPhotoColors === 'function')
        ? ft.generateDistinctPhotoColors(
            ft.resolveSettingColorHex(previewSettings.faceTagsPhotoStartColor, previewSettings, '#FF5252'),
            previewFaces.length
        )
        : null;

    previewFaces.forEach(({ overlay, face, isCurrentPerson, colorIndex }) => {
        overlay.innerHTML = '';
        const boxEl = ft.createFaceBoxElement(face, previewSettings, {
            preview: true,
            colorIndex,
            isCurrentPerson,
            photoColors
        });

        // Compute exact pixel-round crosshair geometry for rectangular preview wraps
        if (previewSettings.faceTagsFrameStyle === 'crosshair') {
            const w = overlay.clientWidth || overlay.parentElement?.offsetWidth || 68;
            const h = overlay.clientHeight || overlay.parentElement?.offsetHeight || 88;
            const diameter = Math.max(w, h);
            const svgSize = diameter * 1.5;
            const outerHalfY = diameter * (2 / 3);
            const gapExtraY = Math.max(0, outerHalfY - h * 0.5);
            boxEl.style.setProperty('--ft-crosshair-size', `${Math.round(svgSize * 10) / 10}px`);
            boxEl.style.setProperty('--ft-crosshair-gap-y', `${Math.round(gapExtraY * 10) / 10}px`);
        }

        overlay.appendChild(boxEl);
    });

    document.documentElement.classList.toggle('gp-theme-light', prevLight);

    // Render adaptive palette / status / sequence legend below the preview stage
    if (faceTagsPreviewPalette) {
        const ft = window.TimTools.Modules.FaceTags;
        const mode = previewSettings.faceTagsColoringMode || 'single';
        faceTagsPreviewPalette.innerHTML = '';

        if (mode === 'status') {
            faceTagsPreviewPalette.style.display = 'flex';
            const items = [
                { label: 'Named', hex: ft.resolveSettingColorHex(previewSettings.faceTagsStatusNamedColor, previewSettings, getOptionsActiveAccentHex()) },
                { label: 'Current', hex: ft.resolveSettingColorHex(previewSettings.faceTagsStatusCurrentColor, previewSettings, '#FFD600') },
                { label: 'Unnamed', hex: ft.resolveSettingColorHex(previewSettings.faceTagsStatusUnnamedColor, previewSettings, '#FF5252') }
            ];
            if (previewSettings.faceTagsShowUnclustered) {
                items.push({ label: 'Unclustered', hex: ft.resolveSettingColorHex(previewSettings.faceTagsStatusUnclusteredColor, previewSettings, '#9AA0A6') });
            }
            items.forEach(({ label, hex }) => {
                const wrap = document.createElement('span');
                wrap.className = 'ft-palette-status-item';
                const dot = document.createElement('span');
                dot.className = 'ft-palette-dot';
                dot.style.backgroundColor = hex;
                const text = document.createElement('span');
                text.textContent = label;
                wrap.appendChild(dot);
                wrap.appendChild(text);
                faceTagsPreviewPalette.appendChild(wrap);
            });
        } else if (mode === 'per-person' && typeof ft.generatePersonColor === 'function') {
            faceTagsPreviewPalette.style.display = 'flex';
            const sampleIds = [
                'preview-cluster-1', 'cluster-alpha', 'cluster-beta', 'cluster-gamma',
                'cluster-delta', 'cluster-epsilon', 'cluster-zeta', 'cluster-eta'
            ];
            sampleIds.forEach((id) => {
                const dot = document.createElement('span');
                dot.className = 'ft-palette-dot';
                dot.style.backgroundColor = ft.generatePersonColor(id, previewSettings.faceTagsPersonPalette || 'all');
                faceTagsPreviewPalette.appendChild(dot);
            });
        } else if (mode === 'per-photo' && typeof ft.generateDistinctPhotoColors === 'function') {
            faceTagsPreviewPalette.style.display = 'flex';
            const startHex = ft.resolveSettingColorHex(previewSettings.faceTagsPhotoStartColor, previewSettings, '#FF5252');
            const seq = ft.generateDistinctPhotoColors(startHex, 6);
            seq.forEach((hex, idx) => {
                const badge = document.createElement('span');
                badge.className = 'ft-palette-indexed';
                badge.style.backgroundColor = hex;
                badge.style.color = ft.getContrastTextColor(hex);
                badge.textContent = String(idx + 1);
                faceTagsPreviewPalette.appendChild(badge);
            });
        } else {
            faceTagsPreviewPalette.style.display = 'none';
        }
    }
}

function adjustInputWidth(input) {
    if (!input) return;
    const span = document.createElement('span');
    span.style.font = window.getComputedStyle(input).font;
    span.style.visibility = 'hidden';
    span.style.position = 'absolute';
    span.style.whiteSpace = 'pre';
    span.textContent = input.value || input.placeholder || '';

    document.body.appendChild(span);
    const width = span.offsetWidth;
    document.body.removeChild(span);

    input.style.width = `${Math.max(width + 12, 50)}px`;
}

function saveOptions() {
    if (!window.TimTools || !window.TimTools.Settings) return;

    const selectedTheme = themeRadioLight && themeRadioLight.checked ? 'light' : 'dark';

    window.TimTools.Settings.set({
        appTheme: selectedTheme,
        enableDragInTime: enableDragInTime ? enableDragInTime.checked : true,
        enableSmartArchiving: enableSmartArchiving ? enableSmartArchiving.checked : true,
        enableKmlExport: enableKmlExport ? enableKmlExport.checked : true,
        enableFaceTags: enableFaceTags ? enableFaceTags.checked : true,
        faceTagsClickableFaces: faceTagsClickableFaces ? faceTagsClickableFaces.checked : true,
        faceTagsOpenInNewTab: faceTagsOpenInNewTab ? faceTagsOpenInNewTab.checked : false,
        faceTagsColoringMode: faceTagsColoringMode ? faceTagsColoringMode.value : 'single',
        faceTagsSingleColor: faceTagsColorState.single || 'accent',
        faceTagsStatusNamedColor: faceTagsColorState.statusNamed || 'accent',
        faceTagsStatusCurrentColor: faceTagsColorState.statusCurrent || '#FFD600',
        faceTagsStatusUnnamedColor: faceTagsColorState.statusUnnamed || '#FF5252',
        faceTagsShowUnclustered: faceTagsShowUnclustered ? faceTagsShowUnclustered.checked : false,
        faceTagsStatusUnclusteredColor: faceTagsColorState.statusUnclustered || '#9AA0A6',
        faceTagsPersonPalette: faceTagsPersonPalette ? faceTagsPersonPalette.value : 'all',
        faceTagsPhotoStartColor: faceTagsColorState.photoStart || '#FF5252',
        faceTagsFrameStyle: faceTagsFrameStyle ? faceTagsFrameStyle.value : 'corners',
        faceTagsFrameWidth: faceTagsFrameWidthInput ? Math.max(1, Math.min(8, Number(faceTagsFrameWidthInput.value) || 2)) : 2,
        faceTagsLabelPosition: faceTagsLabelPosition ? faceTagsLabelPosition.value : 'top-center',
        faceTagsLabelFontSize: faceTagsLabelFontSizeInput ? Math.max(10, Math.min(24, Number(faceTagsLabelFontSizeInput.value) || 13)) : 13,
        faceTagsLabelBgStyle: faceTagsLabelBgStyle ? faceTagsLabelBgStyle.value : 'pill-dark',
        faceTagsUnlabeledText: faceTagsUnlabeledText ? faceTagsUnlabeledText.value : 'no name',
        faceTagsShowRemoveOnTag: faceTagsShowRemoveOnTag ? faceTagsShowRemoveOnTag.checked : false,
        faceTagsShowRemoveOnTagHoverOnly: faceTagsShowRemoveOnTagHoverOnly ? faceTagsShowRemoveOnTagHoverOnly.checked : false,
        faceTagsShowRemoveInInfo: faceTagsShowRemoveInInfo ? faceTagsShowRemoveInInfo.checked : false,
        faceTagsShowRemoveInToolbar: faceTagsShowRemoveInToolbar ? faceTagsShowRemoveInToolbar.checked : false,
        faceTagsRemoveConfirm: faceTagsRemoveConfirm ? faceTagsRemoveConfirm.checked : true,
        enableFaceCropper: enableFaceCropper ? enableFaceCropper.checked : true,
        faceCropperGradientPreset: faceCropperGradientPreset ? faceCropperGradientPreset.value : 'traffic',
        faceCropperGradientReverse: faceCropperGradientReverse ? faceCropperGradientReverse.checked : false,
        faceCropperSizeScale: faceCropperSizeScale ? faceCropperSizeScale.value : 'percentile',
        enableDateSearch: enableDateSearch ? enableDateSearch.checked : true,
        enableUpButton: enableUpButton ? enableUpButton.checked : true,
        enableDeleteShortcut: enableDeleteShortcut ? enableDeleteShortcut.checked : true,
        enableAlbumQuickRemove: enableAlbumQuickRemove ? enableAlbumQuickRemove.checked : true,
        albumQuickRemoveConfirm: albumQuickRemoveConfirm ? albumQuickRemoveConfirm.checked : true,
        enableCustomIconColors: enableCustomIconColors ? enableCustomIconColors.checked : false,
        enableDebugLogging: enableDebugLogging ? enableDebugLogging.checked : false,
        upButtonClosePhoto: upButtonClosePhoto ? upButtonClosePhoto.checked : true,
        kmlCreateSubfolder: kmlCreateSubfolder ? kmlCreateSubfolder.checked : true,
        kmlFolderName: kmlFolderName ? kmlFolderName.value : 'GooglePhotosExports',
        kmlFilePrefix: kmlFilePrefix ? kmlFilePrefix.value : 'MyExport_',
        customIconColorDark: customIconColorDarkHex ? customIconColorDarkHex.value : '#709900',
        customIconColorLight: customIconColorLightHex ? customIconColorLightHex.value : '#B8F500'
    }).then(() => {
        setSavingState(false);
    });
}

async function initMobileBookmarklet() {
    const dragLink = document.getElementById('dragBookmarkletLink');
    const copyBtn = document.getElementById('copyBookmarkletBtn');

    let bookmarkletCode = '';
    try {
        const fileUrl = chrome.runtime.getURL('src/content/modules/smart_archiving/mobile_bookmarklet.js');
        const res = await fetch(fileUrl);
        if (res.ok) {
            bookmarkletCode = (await res.text()).trim();
        }
    } catch (e) {
        logger.warn('Could not load mobile bookmarklet file:', e);
    }

    if (dragLink && bookmarkletCode) {
        dragLink.href = bookmarkletCode;

        const BOOKMARK_TITLE = 'TimTools - Smart Archiving';
        const BUTTON_LABEL = 'Drag to Bookmarks Bar';

        dragLink.title = BOOKMARK_TITLE;

        const setDragTitle = () => {
            const label = dragLink.querySelector('.bookmarklet-drag-label');
            if (label) label.textContent = BOOKMARK_TITLE;
        };

        const resetLabel = () => {
            const label = dragLink.querySelector('.bookmarklet-drag-label');
            if (label) label.textContent = BUTTON_LABEL;
        };

        // Must change BEFORE drag initialization starts (pointerdown / mousedown)
        dragLink.addEventListener('pointerdown', setDragTitle);
        dragLink.addEventListener('mousedown', setDragTitle);

        dragLink.addEventListener('dragstart', (e) => {
            setDragTitle();
            if (e.dataTransfer) {
                try {
                    e.dataTransfer.setData('text/plain', BOOKMARK_TITLE);
                } catch (_) {}
            }
        });

        dragLink.addEventListener('dragend', resetLabel);
        dragLink.addEventListener('mouseup', resetLabel);

        dragLink.addEventListener('click', (e) => {
            e.preventDefault();
            resetLabel();
            alert('To save this bookmarklet:\n\n1. Simply drag and drop this button onto your Chrome Bookmarks Bar (press Ctrl+Shift+B if the bar is hidden).\n\n2. Or click "Copy Bookmarklet Code" to copy the script and paste it into a new bookmark manually.');
        });
    }

    if (copyBtn) {
        copyBtn.addEventListener('click', async () => {
            if (bookmarkletCode) {
                try {
                    await navigator.clipboard.writeText(bookmarkletCode);
                    const span = copyBtn.querySelector('span');
                    const origText = span ? span.textContent : copyBtn.textContent;
                    if (span) span.textContent = 'Copied to clipboard!';
                    copyBtn.classList.add('copied');
                    setTimeout(() => {
                        if (span) span.textContent = origText;
                        copyBtn.classList.remove('copied');
                    }, 2200);
                } catch (err) {
                    logger.error('Failed to copy to clipboard:', err);
                }
            }
        });
    }
}
