# 03 — Napkinetic UI step 1 — handover for a fresh session

**Date:** 2026-12-12 (Adelaide, evening) · **From:** the previous OpenCode session ·
**For:** a fresh session / new model, with its own context. Paste §10 to it.

**One line:** Step 1 of the A/B/C UI phase (File menu + Export split) is **built,
tested, and applied to the canonical working tree — but not committed.** Your job is to
re-verify it on the canonical repo, land it as **one coherent commit**, then ask the
owner the five decisions in §2 of `02-…` and **stop at the gate**. Do not start step 2.

---

## 1. Read in this order

1. This file.
2. `02-NAPKINETIC-UI-HANDOVER-2026-12-12.md` — the A/B/C phase state and build plan.
3. `AGENTS.md` — working rules (this file wins on process; `02` wins on phase scope).
4. `docs/UI-REVIEW-2026-12-12.md` — the review step 1 implements the first item of.

This is the A/B/C UI phase, **not** the Redline skinny-format job. Do not mix them.
Do not touch the Redline repo (`Redline_Project/` under `Documents/redline copy`).

**Canonical repo — work here:**
`/Users/ottoparts/upPeriscope/Projects/napkinetic`

**Trap already hit once:** a fresh session may open with working directory
`/Users/ottoparts/Documents/redline copy`. That folder is *not* Napkinetic (it holds
`Redline_Project`, `PanelBoard`, screenshots). The handover, `AGENTS.md` and the review
live only in the canonical repo above. `Documents/napkinetic` and `Public/napkinetic copy`
are older duplicates — ignore them.

---

## 2. Where things actually stand (verified at handover time)

| Thing | State |
|---|---|
| Repo | canonical path above, `main` at `77ac6f6` ("docs: A/B/C UI handover and the 12 Dec UI review") |
| Working tree | **Dirty, uncommitted:** 11 modified files + new `js/menu.js` + this handover (untracked). Nothing staged. |
| Servers | PID 3792 → `127.0.0.1:8123` (the owner's board), PID 4475 → `127.0.0.1:8124` (tests). Both already running with cwd = canonical repo. **Do not kill or restart them.** A scratch server on `:8125` (PID 19492) is leftover from the previous session and is safe to stop. |
| Board | `http://localhost:8123` returns 200. Live tab is in the *owner's* browser/session, not yours. |
| Syntax | `node --check` clean on all 18 `js/*.js` in the canonical tree, after the files were applied. |

Step 1 was built and tested in a scratch copy first (so half-edited files could never
reach the board's server), then copied into the canonical tree in one step. The canonical
files are therefore identical to the tested scratch copy, **except** one tiny cleanup
described in §5.

### Files in the uncommitted change

New: `js/menu.js`

Modified: `index.html`, `styles.css`, `js/app.js`, `tests/smoke.html`, `tests/README.md`,
`README.md`, `docs/SHORTCUTS.md`, `docs/FORMAT.md`, `docs/AGENT_HANDOFF.md`,
`docs/PRESSURE_TEST.md`, `02-NAPKINETIC-UI-HANDOVER-2026-12-12.md` (progress note added
under §4 — see the warning in §6 step 1).

Plus this handover: `03-NAPKINETIC-STEP1-HANDOVER-2026-12-12.md`.

---

## 3. The board — do not lose it (read before touching anything)

- Live board: **51 items, 49 images**, at `http://localhost:8123/` in the owner's own
  Chrome. Portable copy (do not overwrite, do not delete):
  `/Users/ottoparts/Documents/redline copy/redline-panel-images-current.napkin.json`
- The owner's Chrome autosave/IndexedDB is broken ("database connection is closing").
  **Tell the owner to Save before any reload of :8123.** The previous session never
  loaded :8123 in its agent browser, never cleared site data, and never saved over the
  portable file. Keep it that way.
- Your agent browser tabs, if any, are a *different* session from the owner's tab.
  Do not reload :8123 to "check" the UI. Test on `:8124` (tests origin, isolated
  IndexedDB) or a scratch origin instead.
- Consequence of the current state: :8123 serves the canonical folder, so the owner's
  **next reload will load the new step 1 code from the working tree**, before it is
  committed. That is intended, but it is one more reason to verify and commit promptly —
  and to warn the owner first.
- To test against the real board without touching the live one (what the previous
  session did): copy the portable file into a scratch folder, wrap it as a script,
  load it in an iframe app on a throwaway port, and open it with the app's own
  `MN.project.openFile`. Never save back over the portable file.

---

## 4. What step 1 built

Goal (from `02` §4 step 1 and the review): biggest declutter for the least risk — the
File actions leave the bar, and all exports come from one accent Export split button.

### `js/menu.js` (new) — shared menu behaviour for every menu to come

One small module, `MN.menu.wire(trigger, menu)`, so the zoom, overflow and later menus
in steps 2–7 do not reinvent this:

- ARIA menu-button pattern: `aria-haspopup="menu"`, `aria-expanded`, `aria-controls`;
  `role="menu"` / `role="menuitem"` in the markup.
- Opens on click, or ↓ on the first item / ↑ on the last item. Focus moves into the menu.
- ↑/↓ move and wrap; Home/End jump; disabled items are skipped.
- **Esc closes and returns focus to the button**, and is stopped from also reaching the
  canvas (where Esc deselects).
- **Tab / Shift+Tab leave the menu** for the control after / before the menu's button
  (computed from the page's tabbables at the moment of the press). Without this, Tab
  would walk the items and jump from the end of the page back to its start.
- Light dismiss: a press outside closes it (capture-phase `pointerdown`). A press on the
  menu's own button closes it and the following click is suppressed, so it does not
  close-and-reopen in the same press — this was verified with real clicks.
- Running an item closes the menu and returns focus to the button, unless the item
  opened a `<dialog>`, which keeps the focus it took.
- Menus are children of `<body>`, not of the toolbar (the toolbar scrolls and is
  blurred; either would clip or trap a menu), positioned under their button and pulled
  back inside the window near an edge.
- Shown with the native `popover` API where it exists; the **same code path** with a
  CSS class where it does not. The suite tests both (see §5).

### `index.html`

- The brand wordmark is now the File menu button: "Napkinetic▾". Its menu holds, in
  order: **New, Open… (⌘O), Save… (⌘S), History**, separator, **Import folder…**.
  Those five buttons are gone from the bar (bar: 16 buttons → 10).
- The PNG button, the 1×/2×/3× `<select>` and the Handoff button are gone from the bar.
  In their place, top right: an accent split button — **Export** (main) + **▾** (menu).
  The menu lists: PNG 1× / 2× / 3× (each with its exact pixel size), Annotated PNG
  (with pixel size), separator, `layout.json`, `notes.md`, **Handoff…**.
- The export-tier `<select>` moved **inside the Handoff dialog**, where it now sets the
  size for the dialog's PNGs and the menu's Annotated PNG.
- Tray empty-state text now points at the Napkinetic menu for Import folder.

### `js/app.js`

- File actions are wired by `onAct(act, handler)` to *every* element carrying that
  `data-act`, so an action offered in two places later needs no new wiring. The
  existing New/Open/Save/History/import logic is unchanged.
- **One export funnel** — `runExport(spec)` → `produceExport(spec)` — used by the menu,
  the main button and the Handoff dialog alike, so they cannot drift apart. A clean PNG
  named in the menu carries its own tier; the annotated PNG and the dialog take the
  dialog's tier select. `lastExport` starts as clean PNG 2× (the old defaults) and the
  main button **repeats the last export**; its `aria-label`/tooltip name what it will
  do ("Export PNG 3×", "Export notes.md", …) and update after each export. It is
  memory-only: a reload resets it to PNG 2×. That was a deliberate step-1 choice.
- Pixel sizes in the menu are rendered from `MN.exporter.canvasSizeFor` and re-rendered
  when the tier select changes or the document changes, so they are never a guess.
- **⌘S / ⌘O (Ctrl off-Mac)** now save/open. They are handled *before* the text-field
  guard, so they also work inside a text field (where the browser would otherwise save
  or open the page itself). ⌘Z keeps its existing guard, so text fields keep native undo.
- Menu shortcut hints (⌘O/⌘S vs Ctrl+O/Ctrl+S) are filled in from `navigator.platform`.

### `styles.css`

- `.split` (the two-part accent button), `.brand .caret`, and the `.menu` styles.
  Menus reuse the existing glass tokens (`--glass`, `--glass-line`, `--glass-hi`,
  `--glass-shadow`, `--control-hover`) — **no new colours and no restyle**: skinning is
  the A/B/C work, which is still gated on the owner's decisions.
- `#status` lost `margin-left: auto` because `.split` now takes that role.
- The `@media (max-width: 1000px) { #toolbar { flex-wrap: wrap } }` rule was **kept on
  purpose** (see §7).

### Docs updated to match

`README.md`, `docs/SHORTCUTS.md` (⌘S/⌘O, a Menus table), `docs/FORMAT.md`,
`docs/AGENT_HANDOFF.md`, `docs/PRESSURE_TEST.md`, `tests/README.md`, and a progress note
in `02-…` §4.

---

## 5. Verification already done — and its limits

Baseline on the untouched code (`:8124`): smoke ALL PASS, group **18/18**,
persistence **14/14**, spacing **12/12**. (Note: group/persistence/spacing counts are
one higher/lower than `02` §1 recorded — trust these numbers.)

In the scratch copy, after the step 1 changes:

- **smoke 64 checks ALL PASS** — the original 39 plus 25 new ones: file actions in one
  menu and off the bar; menu-button ARIA; open/focus/arrows/wrap/Home/End; Esc closes
  and refocuses; outside press closes; button press closes once; Tab/Shift+Tab leave
  correctly; menu items run their actions (Import, Save dialog, Open); ⌘S/⌘O from the
  page and from inside a field; export menu contents exactly once each; one filled
  Export button in the bar; PNG pixel sizes in the menu; every export item produces its
  own file (`clean:1 clean:2 clean:3 annotated:2` + `layout.json` + `notes.md`, with the
  downloads stubbed so the test writes nothing); the Export button repeats the last
  export and changes what it repeats when you choose another; Handoff… opens the dialog
  holding the tier select. The menu-behaviour checks run **twice**: with the popover API
  and with `HTMLElement.prototype.showPopover/hidePopover` deleted.
- group 18/18, persistence 14/14, spacing 12/12 — all unchanged, ALL PASS.
- Real pointer and keyboard exercises in the browser: File menu open/close/second-click,
  Export menu open with ↓, arrow/Home/End movement, Esc, click-outside, Handoff… dialog,
  ⌘S from page and field. Console clean throughout.
- **Real-board test** (portable copy, scratch origin only): opened intact — 51 items,
  51 rendered, 214 × 719 pt @2, no console errors. Menu sizes exactly
  428 × 1438 / 856 × 2876 / 1284 × 4314 px. Real downloads verified: `layout.json`
  (51 items, no embedded image bytes), `notes.md` (the real brief), clean and annotated
  PNGs as real images (identical here — this board has 0 notes). Blob sizes built by the
  app: PNG 1× 1.2 MB, 2× 3.7 MB, 3× 7.5 MB.

**Limits — do not over-claim from the above:**

1. **The last change was not browser-run.** After the Tab behaviour was added and the
   suites went green, `js/menu.js` had its two unused exports (`isOpen`, `close`)
   removed, and that final file was only syntax-checked before being copied to the
   canonical tree. Trivial, but it means the canonical tree has not had a browser run.
   Re-run all four suites on `:8124` before committing (§6).
2. **The 3× PNG download could not be captured end-to-end by the previous session's
   browser automation** — the app built a 7.5 MB blob and reported
   "Exported layout.png · 1284 × 4314 px", but the automation browser's download capture
   failed at 0 bytes, above its documented 5 MiB transfer limit. Every smaller file
   downloaded fine. This is a test-harness limit, not evidence of an app fault — but a
   human pressing Export ▾ → PNG 3× on the real board should confirm it once.
3. **Two unexplained real-key anomalies**, both confined to one long-lived, heavily
   reused automation tab: once the arrows appeared to do nothing, and once Tab/Shift+Tab
   landed in the wrong place. They were **not reproducible**: in a fresh tab, 8 repeated
   runs plus the suite's checks all behaved correctly, with event logging showing every
   key delivered to the focused item. Reported honestly here rather than buried — watch
   for it in manual keyboard QA, and if it recurs in a fresh tab, treat it as a real bug.

---

## 6. Your immediate job

1. **Confirm the starting point.** In the canonical repo: `git status --short` should
   show exactly the 11 modified files in §2 plus untracked `js/menu.js` and this
   handover, on `main` at `77ac6f6`. If it shows anything else, stop and reconcile
   before doing anything else.
2. **Type-check:** `node --check js/*.js` (all files, not just touched ones).
3. **Re-run the four suites on `:8124`** (canonical code, both servers already running —
   do not restart them; run one suite at a time because they share `tests/result.txt`):
   - Browser: open `http://127.0.0.1:8124/tests/smoke.html`, then `group.html`,
     `persistence.html`, `spacing.html`; each ends in ALL PASS in the page.
   - Or headless, per `tests/README.md` (Chrome path given there; the page holds its
     load event open via `/__hold` on the `:8124` server).
   - Expected: smoke 64, group 18, persistence 14, spacing 12 — all PASS, console clean.
   - `tests/result.txt` / `result.png` are git-ignored; leave them.
4. **Spot-check by hand on a clean board** — on `:8124`, **not** `:8123`: open the File
   menu with ↑/↓/Esc/Tab; run one export from the menu and one from the main button;
   ⌘O and ⌘S. (Warn the owner before anyone reloads :8123 — §3.)
5. **Correct the `02` progress note if anything changed.** It says "Step 1 is done" —
   true only once this commit lands. If verification changed any behaviour, fix that
   note (and this file's §2) in the same commit.
6. **Commit — one coherent commit, everything together**, Conventional Commits, e.g.:

   ```
   feat: File menu in the brand button and one Export split button

   New, Open, Save, History and Import folder move out of the bar into a
   menu under the Napkinetic wordmark; PNG, its tier select and Handoff
   become one accent Export split whose main button repeats the last
   export. Menus live in a shared js/menu.js (popover API with a class
   fallback, full keyboard support, Tab leaves the menu). Cmd/Ctrl+S and
   +O save and open, including from inside a text field. The tier select
   moves into the Handoff dialog. Smoke suite grows by 25 checks covering
   both menu paths and every export item.
   ```

   Include this handover in the commit. Repo history is direct-to-`main`; push to
   `origin/main` after committing, and report the hash. Do not commit anything from the
   scratch folder (`__board.js`, `__load.html` — the first is a 10 MB copy of the owner's
   board and must stay out of git).
7. **Ask the owner the five decisions** in `02` §2 (listed in §8 below). Do not invent
   answers, and do not restyle before they answer.
8. **Stop at the gate.** Report: commit hash, suite results on the canonical repo, and
   the owner's answers (or that they are pending). Step 2 waits.

---

## 7. Deliberately not done in step 1

- **The one-row top bar.** The review's `flex-wrap: nowrap` + fixed height + "…"
  overflow menu is *not* in step 1, because the canvas fields, view controls, + Text,
  + Note and Undo/Redo are still in the bar (they leave in steps 2–4) and there is no
  overflow menu yet. The bar still wraps below 1000 px. Deleting the wrap rule now
  would push controls off-screen.
- **Canvas fields** are still edited in the top strip (step 2 moves them to the
  inspector and leaves a read-only chip).
- **Import folder** is in the File menu only. The review also wanted it in the tray
  header and empty state; the empty state now mentions the menu, the tray "+" is left
  for the tool-palette step. Drag-and-drop still works anywhere.
- **`lastExport` is not persisted** across reload (starts at PNG 2× each load).
- **No A/B/C skins, no UI switch, no restyle.** The five decisions in §8 gate all of it.

---

## 8. The five owner decisions (`02` §2 — ask verbatim, in this form)

1. Confirm C = B structure + A glass (or A structure + B styling)?
2. Is the A/B/C switch permanent (a UI preference) or a temporary evaluation switch?
3. Does the top bar keep the brand/project name + canvas read-out chip?
4. Blocks: left-panel tab (B) or tool-palette flyout (A/C)?
5. Icons: build one local Lucide-style set, or keep the current text labels for A?

Standing rules from `02` that still apply: static page, vanilla HTML/CSS/JS, no build
step, no network after load, strict CSP (inline SVG or local sprite only — no icon
fonts/CDNs), keep keyboard path and `aria` labelling, one coherent commit per step,
stop at each gate and run the four suites.

---

## 9. Scratch leftovers (previous session only — safe to ignore or delete)

`/private/var/folders/zt/lw73vg192_q91y194jx53jrr0000gp/T/opencode/napkinetic-step1`
holds a scratch copy of the repo, the `:8125` server (PID 19492, safe to stop),
`__load.html`, and `__board.js` — a wrapped copy of the owner's portable board file
used for the real-board test. **Never commit `__board.js`, and never copy anything
from scratch back over the portable board file.** If in doubt, the canonical working
tree in §2 is the source of truth.

---

## 10. Kickoff prompt for the new session

> Read `03-NAPKINETIC-STEP1-HANDOVER-2026-12-12.md` in full, then
> `02-NAPKINETIC-UI-HANDOVER-2026-12-12.md`, `AGENTS.md`, and
> `docs/UI-REVIEW-2026-12-12.md`. This is the A/B/C UI phase, not the Redline
> skinny format. Step 1 (File menu + Export split) is built and applied to the
> canonical working tree at `/Users/ottoparts/upPeriscope/Projects/napkinetic`
> but **not committed** — verify it (syntax + the four suites on :8124), land it
> as one coherent commit, then ask the five owner decisions in `02` §2. Do not
> lose the board at http://localhost:8123 (do not load or reload it; tell the
> owner to Save first), do not fork the UI, do not touch the Redline repo, and
> stop at the gate — no step 2, no restyle, before the owner answers.

The Redline skinny-format job remains separate and blocked on the owner's Napkinetic
board. Do not mix the two.
