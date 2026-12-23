# AGENTS.md — Google Photos Tim Tools

Single source of truth for AI agents and developers. Follow every rule. Keep entries terse and current.

## 1. Developer Preferences & Working Rules

- Developer name: **Tim**.
- Chat language: **Ukrainian**.
- All code, comments, UI text, settings, docs, and commit messages: **English** only.
- Do **NOT** create or push git commits unless Tim explicitly asks.
- When Tim says **"запам'ятай це"**, **"поповни цим документацію"**, or similar -> record that specific rule/fact immediately (in `AGENTS.md` if project-wide, or as a concise code comment in the relevant module if single-module only).

### Self-Maintenance Rules

Update docs in the same task when you:
- Add, rename, or remove a module or setting -> update **Repo Map**, **Active Modules Registry**, and `README.md`.
- Discover or change a shared RPC schema, DOM selector, or SPA behavior -> update Sections **5–6**.
- Fix a non-obvious project-wide bug -> add one concise rule to **Section 5** or **Section 6** (put single-module details as comments inside that module).
- Change build commands or store metadata -> update **Section 8**.

**Editing rules:**
- Edit in-place. Replace or delete obsolete lines directly.
- Do NOT add changelogs, dates, version histories, or "previously..." notes.
- Write telegraphic imperative English (ASD-STE100): short sentences, active voice, one term = one meaning, minimal articles/filler.
- Keep `AGENTS.md` lean: move single-module details into comments inside that module's code.

---

## 2. Repo Map

Chrome Extension (Manifest V3). Scope: `*://photos.google.com/*`.

```text
manifest.json                         # Entry point, script load order, version, local key
scripts/build.js                      # Production ZIP builder (strips local "key")
build.ps1                             # PowerShell build wrapper
assets/icons/                         # 1:1 SVG masks (web-accessible)
assets/logo/                          # Extension PNG icons (16/32/48/128)
src/background/service_worker.js      # Background worker
src/core/
  logger.js                           # window.TimTools.Logger.create(name)
  settings.js                         # window.TimTools.Settings (chrome.storage.sync)
  dom_utils.js                        # window.TimTools.DOM (waitFor, createElement)
  theme.js                            # window.TimTools.Theme (dark/light html classes)
  api.js                              # window.TimTools.API (batchexecute + tokens)
src/content/
  main.js                             # Module boot + #gp-timtools-custom-colors generator
  styles.css                          # Shared content styles
  modules/<module_dir>/               # Feature modules (JS + CSS)
src/options/
  options.html                        # Settings cards UI
  options.js                          # Storage sync, live previews, custom controls
  styles.css                          # Options theme + icon mask classes
```

### Active Modules Registry

| Module | `settings.js` Key | Folder | RPCs | Summary |
|---|---|---|---|---|
| `DragInTime` | `enableDragInTime` | `drag_in_time/` | `DaSgWe` | Interactive timeline modal to drag/reorder photos and batch-update timestamps (templates in `templates/`) |
| `SmartArchiving` | `enableSmartArchiving` | `smart_archiving/` | `Z5xsfc`, `snAcKc`, `w7TP3c` | Per-account visibility filter albums with 1-click archive/unarchive toggles; includes `mobile_bookmarklet.js` |
| `KmlExport` | `enableKmlExport` | `kml_export/` | — | Extracts GPS & timestamps from selected photos into KML routes (`ui`, `extractor`, `generator`, `main`; `Modules.KmlExport.Controller`) |
| `FaceTags` | `enableFaceTags` | `face_tags/` | `fDcn4b`, `h0xYQd`, `EzkLib` | Face bounding boxes & name labels overlay with `Show/Hide face tags` in Info -> People, optional "wrong person" removal icon on tags, Info thumbnails, and selection toolbar (persistent selection tracking + scroll-preserving reload), broadcasts `FACES_REMOVED` via `BroadcastChannel('gp_timtools_face_sync')`, renderer reused in Options live preview |
| `FaceCropper` | `enableFaceCropper` | `face_cropper/` | `yQelMe`, `EzkLib`, `fDcn4b`, `h0xYQd`, `VrseUb`, `fJT8fe`, `XwAOJf`, `w7TP3c`, `Z5xsfc`, `E1Cajb` | `/people` toolbar button to select clusters, scan face boxes with pause/stop, cache metadata + `isArchived` in IndexedDB, 2D-virtualized Rows / lazy Grid viewer with customizable universal badge gradient (`faceCropperGradientPreset`, `faceCropperGradientReverse`, `faceCropperSizeScale`), `Hide archived` filter & `ARCH`/`LIB` badge, cross-tab + full sync, inline Rename/Merge (`fJT8fe`), and batch selection toolbar (Wrong person, Trash, Add to album, smart Archive/Unarchive) |
| `DateSearch` | `enableDateSearch` | `date_search/` | — | Search bar calendar picker + EN/UK/RU natural-language date parsing |
| `UpButton` | `enableUpButton` | `up_button/` | — | Viewer header button (`.rMGHCb`) that strips sub-context URL and jumps to main timeline (optional auto-close) |
| `DeleteShortcut` | `enableDeleteShortcut` | `delete_shortcut/` | — | Physical `Delete`/`Enter`/`Escape` photo deletion with input-field guard |
| `AlbumQuickRemove` | `enableAlbumQuickRemove` | `album_quick_remove/` | `snAcKc`, `VrseUb`, `ycV3Nd` | One-click `✕` button next to each album in Info sidebar (`.KlIBpb` / `li.hH3Q8d`) with optional confirm modal |

Options card order matches the table above, followed by `Theme & Accent Colors` and `Debug Logging`.

---

## 3. Core Namespace API

All runtime code attaches to `window.TimTools`:
- `Logger.create(name)` -> `{ log, warn, error }`. Prefix `[GP-TimTools][<name>]`. Silent when `enableDebugLogging === false`.
- `Settings.get(keys)` / `Settings.getAll()` / `Settings.set(items)` -> Promise wrappers over `chrome.storage.sync`, merged with `DEFAULTS`.
- `DOM.waitFor(selector, timeout)` / `DOM.createElement(tag, options)`.
- `Theme.isDark()` / `Theme.setTheme('dark'|'light')`. Sets `html.gp-theme-{dark|light}` and `html.gp-timtools-theme-{dark|light}`.
- `API.getSessionData(forceRefresh)` -> `{ at, fsid, bl, path, account }`. Parses `<script>` tags in isolated world.
- `API.makeRequest(rpcid, requestData, sourcePath)` -> Promise resolving parsed `wrb.fr` inner JSON (or `null`).

---

## 4. New Module Checklist

1. Create `src/content/modules/<snake_name>/<snake_name>.js` and `<snake_name>.css`.
2. Register on `window.TimTools.Modules.<PascalName>` with `init()`. Use `Logger.create('<PascalName>')` with console fallback.
3. Add JS before `src/content/main.js` and CSS in `manifest.json` -> `content_scripts[0]`.
4. Add `enable<PascalName>: true` (and sub-keys) to `DEFAULTS` in `src/core/settings.js`.
5. Update `src/options/options.html` (`<section class="feature-card" id="card-<camelName>">`), `src/options/styles.css` (`.icon-<kebab>` mask), and `src/options/options.js` (refs, `cards`, `checkableInputs`, `restoreOptions`, `saveOptions`).
6. Initialize in `src/content/main.js` -> `init()`.
7. Add icon/control color rules to `applyCustomIconColors()` in `src/content/main.js`.
8. Update **Active Modules Registry** here and module list in `README.md`.

---

## 5. Google Photos SPA & DOM Rules

### Common Verified Selectors

| Element | Selector | Filter Rule |
|---|---|---|
| Active photo `<img>` | `img.BiCYpc` | No `[aria-hidden="true"]` ancestor; `rect.width > 0`; `visibility !== 'hidden'`; `display !== 'none'`; `opacity !== 0` |
| Viewer top toolbar | `div.QtDoYb.MJvped[role="menubar"]` -> `div.c9yG5b` | Right-side action group |
| Info sidebar | `.YW656b` | No `[aria-hidden="true"]`; visible computed style; `rect.left >= innerWidth * 0.4` |
| People section | `div.rgXyU` (`div.wiOkb` header, `ul.cdLvR > li.nenVne > a.eNIBQd[data-id]`) | Visible rect; no `[aria-hidden="true"]`. Note: `li.nenVne` is `88×123px` (includes label space below `88×88px` `div.ixNDbb` thumbnail) |
| Albums list (Info) | `.KlIBpb` -> `li.hH3Q8d` -> `a.rugHuc` | Visible rect; no `[aria-hidden="true"]` |
| Grid scroll container | `c-wiz.B6Rt6d.zcLWac.eejsDc.eYBxsc` | Main scrollable container for cluster grids; `/people` uses `div.B6Rt6d.zcLWac.eejsDc` |
| `/people` toolbar | `div.ZM9jAb.P1YONb` -> `div.CW4hUc` | Prepend before visible `div.DNAsC.A1fzDc.Rrnmhc` (`Hide faces from memories` pill); ignore hidden mobile `div.DNAsC.G6iPcb.dC2eef` |
| `/people` tile | `div.rtIMgb` -> `div.kyXI1d` -> `a.p137Zd[aria-label]` + `div.RY3tic[data-latest-bg]` | Image is CSS `background-image` (not `<img>`); named label in `div.tM9Q7d`, unnamed has empty `<div></div>` and `aria-label="Unnamed face"` |

### Critical Project-Wide Gotchas

1. **DOM virtualization:** Google caches 9+ inactive slides in DOM and unmounts off-screen grid tiles (including **selected** tiles — toolbar keeps `"N selected"`, while `.rtIMgb.R1sU4e` drops to `0`). Never call bare `document.querySelector()` without checking rect geometry and `[aria-hidden="true"]`. Track selected grid keys persistently across scrolls.
2. **MutationObserver self-loop freeze:** When observing `document.body` with `attributes: ['class','style',...]`, ignore mutations on your own injected nodes, coalesce bursts with `requestAnimationFrame`, and cache last geometry/state before writing `style.*`. Otherwise style updates recurse infinitely and freeze the tab.
3. **Overlay stacking context & `z-index`:** Direct `<body>` children cannot sit between `img.BiCYpc` and the 3-dot menu / toolbar / minimap because `c-wiz.Cv8Rjc` traps the viewer at `z-index: 450` and `div.QtDoYb` (`height: 64px`, `pointer-events: auto` even at `opacity: 0`) traps the 3-dot menu (`z: 7001`) at `z-index: 200`. Mount viewer overlays inside `div.fzyONc` (NO `.QtVoBc` required — Google omits `.QtVoBc` when Info panel is closed!) at `z-index: 10`, or inside `div.LP85Mb > div.NF1Dnd` (`z-index: 1002`, before minimap `div.XkWAb-pVNTue` `z: 1003`) when zoomed. For exact zoomed photo bounds, use `div.LP85Mb > div.NF1Dnd > div.XkWAb-GfpNfc` (NOT `img.XkWAb-Iak2Lc`, which is the square power-of-two padded `z0` tile).
4. **Search URL encoding trap:** Build `${origin}${accountPrefix}/search/${token}` (preserving optional `/u/<n>`; never relative `./search/...` from `/photo/<id>`). Use **standard Base64** (`+`, `/`) wrapped with `encodeURIComponent(btoa(bin))` — NOT base64url (`-`, `_`), which fails Google's decoder and redirects to a text search (`ClBDZ0Fp...`).
5. **Event isolation (`jsaction`):** On injected buttons/clickable elements inside Google containers, call `e.preventDefault()`, `e.stopPropagation()`, `e.stopImmediatePropagation()` on `click`, and `e.stopPropagation()` on `mousedown`.
6. **SPA routing:** Combine `MutationObserver` + safety `setInterval(..., 500)` tracking `lastUrl = location.href`.
7. **Isolated world:** Content scripts cannot read `window.WIZ_global_data`. Always use `window.TimTools.API`.
8. **Idle grid spinner bug:** Google Photos leaves `.sqMJGc .aARzrd[aria-hidden="true"]` visible and animating behind grid tiles; hidden via `src/content/styles.css`.

---

## 6. Google Photos Internal RPC (`batchexecute`)

Endpoint: `POST https://photos.google.com${basePath}data/batchexecute?${params}`
Body: `f.req=${encodeURIComponent(JSON.stringify([[[rpcid, JSON.stringify(data), null, 'generic']]]))}&at=${encodeURIComponent(at)}&`
Response: strip `)]}'\n`, filter lines containing `wrb.fr`, parse `JSON.parse(line)[0][2]`.

| RPC ID | Purpose | Request Payload |
|---|---|---|
| `Z5xsfc` | List user albums | `[null, null, null, null, 1, null, null, 100, [2], 5]` |
| `snAcKc` | List items in album | `[albumMediaKey, pageId, null, null]` |
| `w7TP3c` | Archive / unarchive items | `[mappedKeys, null, 1]` (batch of 50) |
| `DaSgWe` | Batch edit timestamps/tz | `[[[dedupKey, timestampSec, timezoneSec], ...]]` |
| `VrseUb` | Item info (`dedupKey`, tz) — **no** face data | `[mediaKey, null, null, null, null]` |
| `ycV3Nd` | Remove item from album | `[[albumItemKey]]` (`source-path: /album/${albumKey}`) |
| `fDcn4b` | Photo metadata (`root[2]` = original filename, `root[11]` = `dedupKey`) + face boxes (3-level join documented in `face_tags.js`) | `[photoId]` |
| `h0xYQd` | Remove face result ("Wrong person" inline; batch arrays supported; returns `[]` on success, `null`/gRPC `[3]` on error; no refresh RPC or undo) | `[null, [...dedupKeys], [...photoKeys], [1, [[1]]], [null, [[[[[null, clusterId]]]]]]]` |
| `sCpehe` | Fetch cluster metadata before native "Remove results" dialog | `[[[clusterId]], [null, [null, [], [null, 1]]]]` |
| `EzkLib` | Paginate person cluster items (`parsed[0]` items, `parsed[1]` nextToken). Item: `[0]=mediaKey`, `[1]=[baseUrl,w,h]`, `[2]=tsMs`, `[3]=dedupKey`, `[4]=tzOffsetMs`, `[13]=isArchived` (boolean; verified — `entry[15]["163238866"]` is always `[false]`), `[15]["76647426"]`=video meta | `[null, null, pageTokenOrNull, null, pageTokenOrNull ? null : 50, null, 1, [null, [[[[[null, clusterId]]]]]], null, null, String(Date.now())]` |
| `yQelMe` | Paginate `/people` clusters (`parsed[0]` nextToken, `parsed[1][0][1]` array). Cluster: `[0][0]=clusterId`, `[0][1]=[accountId, numericClusterId]`, `[1][0]=avatarUrl`, `[1][2]=tsMs`, `[1][3]=count` (may differ from `EzkLib` total), `[1][5]=name`, `[4][0][0]=entityId` (named only) | `[pageTokenOrNull, null, null, [[1, null, 1]]]` (`source-path: /people`) |
| `fJT8fe` | Rename cluster or merge source cluster into target cluster (up to 6 `mediaKey`s). Merge verified live with `accountPair` from `yQelMe` `entry[0][1]` | Rename: `[[clusterId], newName, null, null, null, [[mediaKey], ...]]` · Merge: `[[sourceClusterId], null, null, [targetEntityId, accountPair], null, [[mediaKey], ...]]` |
| `XwAOJf` | Move items to Trash (verified live; check `res === null`) | `[null, 1, dedupKeys, 3]` |
| `E1Cajb` | Add items to album (verified live; check `res === null`) | `[mediaKeys, albumMediaKey]` |

**Critical key traps:**
- `ycV3Nd` requires per-album `albumItemKey` (`snAcKc` `item[0]`), NOT global `photoKey`/`dedupKey` (`item[3]`). Always map via `snAcKc` first.
- `h0xYQd` requires BOTH `dedupKeys` (`EzkLib` `item[3]`, `fDcn4b` `root[11]`, or `VrseUb` `info[0][3]`) and `photoKeys`, plus string `clusterId` (`data-id`). Passing `null` for `dedupKeys` fails with gRPC `[3]` on unnamed clusters (even in Google's native UI). Do NOT pass numeric pair, secondary `+2^24` key, or `detectionId`.

---

## 7. UI, Options & Asset Conventions

- **Themes:** Support dark (`#202124`) and light (`#ffffff`).
- **Default icon colors** (Override Accent Colors OFF): light `#444746`, dark `#C4C7C5`.
- **Accents:** Use `--gp-active-accent`, `--gp-active-accent-12`, `--gp-active-accent-20` (from `#gp-timtools-custom-colors` in `src/content/main.js`).
- **Dialogs:** Material 3 styling (`border-radius: 24px`, blurred backdrop). Trap `keydown`.
- **Options cards:** Keep nested sub-settings visible when module toggle is OFF; dim via `.feature-card.disabled` only.
- **Options controls:** Reuse `.ft-select` (animated themed dropdown) and `.ft-number-wrap` (dark-grey steppers) where applicable. Reuse module CSS/DOM builders directly for live previews.
- **SVG masks (`assets/icons/`):** Valid XML, 1:1 square `viewBox`, ~85–88% optical fill (Material 24×24 keyline).

---

## 8. Build, Verification & Store

- **Syntax check:** `node --check <file.js>`
- **Manifest check:** `node -e "JSON.parse(require('fs').readFileSync('manifest.json','utf8')); console.log('OK')"`
- **Build ZIP:** `npm run build` (or `.\build.ps1`). Outputs `dist/GooglePhotos-TimTools-v<version>.zip` and strips local `"key"`.
- **Version bump:** Update `"version"` in `manifest.json` before store release.
- **Chrome Web Store ID:** `jfbkeejcoccjomdfcnihgcohfmflaojn`
- **Store URL:** `https://chromewebstore.google.com/detail/jfbkeejcoccjomdfcnihgcohfmflaojn`
- **Reviews URL:** `https://chromewebstore.google.com/detail/jfbkeejcoccjomdfcnihgcohfmflaojn/reviews`
