# 02 — Napkinetic UI directions A/B/C — handover

**Date:** 2026-12-12 (Adelaide) · **From:** OpenCode/DeepSeek · **For:** a fresh session
**One line:** The canvas and persistence fixes are done and pushed. The next phase is a
structural UI pass with **three switchable looks** — A native macOS, B pro tool, C hybrid —
built once and skinned, not forked.

The full review is in-repo at **`docs/UI-REVIEW-2026-12-12.md`** (copied from
`~/Downloads/Napkinetic UI review give the canvas the room.md`). Read it in full before
planning. This handover only records state, decisions and the build shape.

---

## 1. Current state (verified 2026-12-12, ~21:25)

| Check | Result |
|---|---|
| Canonical repo | `/Users/ottoparts/upPeriscope/Projects/napkinetic` |
| Git | `main` at `42b745e`, clean, equal to `origin/main` (`github.com/Roqett/napkinetic`) |
| Syntax | `node --check js/*.js` clean |
| Group | **18/18**, including pasteboard/off-canvas cases |
| Persistence | **13/13**, including embedded-asset revive and symbol-library cases |
| Smoke / spacing | **ALL PASS** |
| Servers | PID 3792 → `127.0.0.1:8123` (app), PID 4475 → `127.0.0.1:8124` (tests); both cwd canonical |

Recent commits to keep intact:

- `8b60327` marquee over a locked background; inspector shows one context at a time
- `eecf6fc` compact top strip and panels
- `e4c6e16` embedded project revives missing assets and keeps their blobs
- `fdcffbe` opening/restoring a project keeps the built-in symbol library
- `42b745e` off-canvas artwork visible/selectable on the pasteboard

### The board — do not lose it

- Live in the OpenCode browser at `http://localhost:8123/`: **51 items, 49 images**.
- Portable current file (51 items, images embedded):
  `/Users/ottoparts/Documents/redline copy/redline-panel-images-current.napkin.json`
- The owner also has the site open in their own Chrome. **Autosave/IndexedDB is broken
  there** (“database connection is closing”). Tell the owner to **Save** before any reload.
- Do not clear site data, do not delete the file above, and do not `Save` over it without
  checking the item count.

### Rules that still apply

- Read `AGENTS.md`, `01-NAPKINETIC-HANDOVER.md`, `docs/PLAN.md`, then the review.
- Static page, vanilla HTML/CSS/JS, no build step, no framework, no network after load.
- CSP is strict; icons must be inline SVG or a local sprite. No icon fonts/CDNs.
- Keep the keyboard path and `aria` labelling.
- One coherent commit per step. Stop at each gate and run the four suites.

---

## 2. The ask

Build three UI directions the owner can switch between and judge:

| | A · Native macOS 26 | B · Pro tool | C · Hybrid (recommended) |
|---|---|---|---|
| Structure | 52 px glass capsule bar, tools in the bar | 40 px flat bar, tools dock on the canvas | **B's structure** |
| Material | Glass capsules, floating panels | Flat, flush panels | **A's glass/material** |
| Controls | 30 × 28 inside 34 px capsules | 28 × 28 ghost icon buttons | B's controls |
| Type | 13 px SF Pro | 12 px system/Inter | B's type |
| Export | Glass capsule with label | **One accent Export split button** | B's export |
| Panels | Floating, 8 px in | Flush, collapsible | B's chrome + A's glass |

**Recommendation:** build **B as the structural baseline**, add A as a placement/material
skin, and define **C = B structure + A glass**. This is the review's own pick
(“B for the build, with A's glass panels if you like the look”).

### Decisions the owner still owns

1. Confirm C = B structure + A glass (or A structure + B styling).
2. Is the A/B/C switch permanent (a UI preference) or a temporary evaluation switch?
3. Does the top bar keep the brand/project name + canvas read-out chip?
4. Blocks: left-panel tab (B) or tool-palette flyout (A/C)?
5. Icons: build one local Lucide-style set, or keep the current text labels for A?

Do not invent answers. Ask these before the restyle.

---

## 3. Is this difficult?

**The three looks are not the hard part; the structural pass is.**

- A and B are **one DOM** plus a small placement switch (tools in the bar vs on the
  canvas) and token differences. C is the same DOM with B's placement and A's glass.
- Three **forks** would be a mistake: duplicated menus, three sets of shortcuts, three
  bugs. The owner has already paid for that lesson once (duplicate Redline folders and the
  lost marquee).
- The real work is the review's seven steps: menus/popovers, canvas fields moving into the
  inspector, the export split, the zoom pill, the tool palette, collapsible panels, and the
  inspector tidy. Each needs keyboard/ARIA coverage and a test.

Suggested shape:

1. Build **B** completely and test it. This is the baseline all three share.
2. Add the **A** skin: 52 px bar, glass capsules, tools mounted in the bar, floating
   panels. One mount-point switch, no logic fork.
3. Add **C**: B's placement + A's material. Usually a token set and a `data-ui` value.
4. Add a small **UI switch** (app menu or a query parameter) and persist the choice in view
   state. It must not touch the board document.

This is a **multi-session** job. A fresh session should land one or two of the seven steps,
not all three skins. The review's order is the right order.

---

## 4. Build plan (one commit each)

1. **Export split button + File menu.** File actions (New, Open, Save, History, Import
   folder) move into the app menu; one accent Export split (PNG 1/2/3×, annotated PNG,
   `layout.json`, `notes.md`, Handoff).
2. **Canvas fields into the inspector**, read-out chip in the top bar. This reverses
   `eecf6fc`'s strip-only choice; the inspector's “nothing selected” view is the single
   editor. Wire it in `inspector.js`, not `app.js`.
3. **Zoom pill + grid/snap toggles + shortcuts** (Cmd ±, Cmd 0, Shift 1; keep Cmd Z/D).
4. **Floating tool palette** (Select, Text T, Note N, Block flyout).
5. **Icon button restyle + tooltips with shortcuts.** One local SVG set; one accent.
6. **Collapsible side panels + Tab for full canvas.** Never let the top bar change height.
7. **Inspector tidy:** icon row for order/lock/duplicate/delete, breadcrumb
   “Canvas › Selected”, colour swatches in a popover, help into ⓘ tooltips.

Top-bar width rule: `flex-wrap: nowrap`, fixed height, and a “…” overflow menu below
~900 px. Delete the `@media (max-width: 1000px) { #toolbar { flex-wrap: wrap } }` rule.

**Progress**

- **Step 1 is done (2026-12-12):** the File menu (`js/menu.js`, shared by every menu to
  come) and the Export split. The bar went from 16 buttons to 10. **Not done in step 1,
  on purpose:** the one-row rule above. The canvas fields, the view controls, + Text,
  + Note and Undo/Redo are still in the bar, so the wrap rule stays until the “…” menu
  exists. Import folder is in the File menu only; the tray-header “+” from the review is
  left for the tool-palette step. The five owner decisions in §2 are still open.

---

## 5. Acceptance gates

- At 800 px wide, the bar is **one row**: 40 px (B/C) or 52 px (A); never two or three.
  Everything not visible is reachable from “…” or a menu.
- Canvas W/H/Unit/Scale are edited **only** in the inspector when nothing is selected;
  the top bar shows a read-only chip.
- Export is one menu; PNG 1/2/3×, annotated, JSON, notes, Handoff all work.
- Zoom, grid, snap, tools, undo/redo and menus work from the keyboard; menus use
  `role="menu"`, arrow keys, Esc and light dismiss.
- A/B/C switch changes the look **without a reload** and persists; the board document and
  view state are untouched.
- Existing suites: group, persistence, smoke, spacing all green; console clean; no network.
- Test on the real 51-item board **and** a clean board. Keep the marquee, pasteboard,
  symbols, embedded-asset revive and autosave behaviour.

---

## 6. Kickoff prompt for the new session

> Read `02-NAPKINETIC-UI-HANDOVER-2026-12-12.md`, then `AGENTS.md`, then
> `docs/UI-REVIEW-2026-12-12.md`. This is the A/B/C UI phase, not the Redline skinny
> format. Do **step 1 only** (Export split + File menu) as one coherent commit, with the
> existing four suites green. Do not fork the UI, do not touch the Redline repo, and do not
> lose the board at `http://localhost:8123`. Ask the five owner decisions in §2 before the
> restyle. Stop at the gate.

The Redline skinny-format job is separate and still blocked on the owner’s Napkinetic board
(170-ish wide, Dell-27 height, labels kept at 11–12 pt). Do not mix the two.
