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
const faceTagsColorMode = document.getElementById('faceTagsColorMode');
const faceTagsColorModeRow = document.getElementById('faceTagsColorModeRow');
const faceTagsCustomColorRow = document.getElementById('faceTagsCustomColorRow');
const faceTagsCustomColorPicker = document.getElementById('faceTagsCustomColorPicker');
const faceTagsCustomColorHex = document.getElementById('faceTagsCustomColorHex');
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
const faceTagsPreviewStage = document.getElementById('faceTagsPreviewStage');
const faceTagsPreviewOverlay = document.getElementById('faceTagsPreviewOverlay');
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
    faceTagsClickableFaces,
    faceTagsOpenInNewTab,
    faceTagsColorMode,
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

// Face Tags custom color picker synchronization
if (faceTagsCustomColorPicker && faceTagsCustomColorHex) {
    faceTagsCustomColorPicker.addEventListener('input', () => {
        faceTagsCustomColorHex.value = faceTagsCustomColorPicker.value.toUpperCase();
        updateFaceTagsPreview();
        debouncedSave();
    });
    faceTagsCustomColorHex.addEventListener('input', () => {
        const val = faceTagsCustomColorHex.value.trim();
        if (/^#[0-9A-Fa-f]{6}$/.test(val)) {
            faceTagsCustomColorPicker.value = val;
            updateFaceTagsPreview();
            debouncedSave();
        }
    });
}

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
        if (faceTagsClickableFaces) faceTagsClickableFaces.checked = items.faceTagsClickableFaces !== false;
        if (faceTagsOpenInNewTab) faceTagsOpenInNewTab.checked = items.faceTagsOpenInNewTab === true;
        if (faceTagsColorMode) faceTagsColorMode.value = items.faceTagsColorMode || 'accent';

        const ftCustomColor = items.faceTagsCustomColor || '#00E5FF';
        if (faceTagsCustomColorPicker) faceTagsCustomColorPicker.value = ftCustomColor;
        if (faceTagsCustomColorHex) faceTagsCustomColorHex.value = ftCustomColor.toUpperCase();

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
        faceTagsColorMode: faceTagsColorMode ? faceTagsColorMode.value : 'accent',
        faceTagsCustomColor: faceTagsCustomColorHex ? faceTagsCustomColorHex.value : '#00E5FF',
        faceTagsFrameStyle: faceTagsFrameStyle ? faceTagsFrameStyle.value : 'corners',
        faceTagsFrameWidth: faceTagsFrameWidthInput ? Number(faceTagsFrameWidthInput.value) || 2 : 2,
        faceTagsLabelPosition: faceTagsLabelPosition ? faceTagsLabelPosition.value : 'top-center',
        faceTagsLabelFontSize: faceTagsLabelFontSizeInput ? Number(faceTagsLabelFontSizeInput.value) || 13 : 13,
        faceTagsLabelBgStyle: faceTagsLabelBgStyle ? faceTagsLabelBgStyle.value : 'pill-dark',
        faceTagsUnlabeledText: faceTagsUnlabeledText ? faceTagsUnlabeledText.value : 'no name'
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
        trigger.setAttribute('aria-haspopup', 'listbox');
        trigger.setAttribute('aria-expanded', 'false');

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

    // Shared color active whenever either frame or label is shown
    if (faceTagsColorModeRow && faceTagsColorMode) {
        faceTagsColorModeRow.classList.toggle('is-disabled', !hasAnyVisual);
        faceTagsColorMode.disabled = !hasAnyVisual;
    }

    const colorMode = faceTagsColorMode ? faceTagsColorMode.value : 'accent';
    if (faceTagsCustomColorRow) {
        faceTagsCustomColorRow.style.display = (colorMode === 'custom') ? 'flex' : 'none';
        faceTagsCustomColorRow.classList.toggle('is-disabled', !hasAnyVisual);
    }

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

    syncCustomDropdowns();
    updateFaceTagsPreview();
}

function updateFaceTagsPreview() {
    if (!faceTagsPreviewOverlay || !window.TimTools?.Modules?.FaceTags?.createFaceBoxElement) return;

    const previewSettings = getFaceTagsPreviewSettings();
    const isLight = previewSettings.appTheme === 'light';
    if (faceTagsPreviewStage) {
        faceTagsPreviewStage.classList.toggle('is-light-theme', isLight);
    }

    const sampleFace = {
        clusterId: 'preview-cluster-1',
        detectionId: 'preview-det-1',
        bbox: [0, 0, 1, 1],
        name: 'Alex',
        isNamed: true,
        href: null
    };

    // Temporarily align accent resolution with selected theme radio inside options preview
    const prevLight = document.documentElement.classList.contains('gp-theme-light');
    document.documentElement.classList.toggle('gp-theme-light', isLight);

    faceTagsPreviewOverlay.innerHTML = '';
    const boxEl = window.TimTools.Modules.FaceTags.createFaceBoxElement(sampleFace, previewSettings, {
        preview: true,
        colorIndex: 0
    });
    faceTagsPreviewOverlay.appendChild(boxEl);

    document.documentElement.classList.toggle('gp-theme-light', prevLight);

    // Show bright distinct palette swatch dots when "distinct" mode is active
    if (faceTagsPreviewPalette) {
        const isDistinct = previewSettings.faceTagsColorMode === 'distinct';
        faceTagsPreviewPalette.style.display = isDistinct ? 'flex' : 'none';
        if (isDistinct && faceTagsPreviewPalette.children.length === 0) {
            const palette = window.TimTools.Modules.FaceTags.DISTINCT_PALETTE || [];
            palette.slice(0, 8).forEach((hex) => {
                const dot = document.createElement('span');
                dot.className = 'ft-palette-dot';
                dot.style.backgroundColor = hex;
                faceTagsPreviewPalette.appendChild(dot);
            });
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
        faceTagsColorMode: faceTagsColorMode ? faceTagsColorMode.value : 'accent',
        faceTagsCustomColor: faceTagsCustomColorHex ? faceTagsCustomColorHex.value : '#00E5FF',
        faceTagsFrameStyle: faceTagsFrameStyle ? faceTagsFrameStyle.value : 'corners',
        faceTagsFrameWidth: faceTagsFrameWidthInput ? Math.max(1, Math.min(8, Number(faceTagsFrameWidthInput.value) || 2)) : 2,
        faceTagsLabelPosition: faceTagsLabelPosition ? faceTagsLabelPosition.value : 'top-center',
        faceTagsLabelFontSize: faceTagsLabelFontSizeInput ? Math.max(10, Math.min(24, Number(faceTagsLabelFontSizeInput.value) || 13)) : 13,
        faceTagsLabelBgStyle: faceTagsLabelBgStyle ? faceTagsLabelBgStyle.value : 'pill-dark',
        faceTagsUnlabeledText: faceTagsUnlabeledText ? faceTagsUnlabeledText.value : 'no name',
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
