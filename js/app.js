/* Napkinetic — boot and wiring.
   Capabilities are flipped on as each slice lands, so a button that does not
   work yet is visibly disabled rather than quietly broken. */
(function (MN) {
  "use strict";

  const core = MN.core;
  const S = MN.state;
  const state = S.state;

  /* Which slices have landed. Each flag is turned on by the phase that
     implements it. */
  const CAPS = {
    zoom: true,
    zoomfit: true,
    import: true,
    aspect: true,
    snap: true,
    text: true,
    note: true,
    newProject: true,
    save: true,
    open: true,
    exportPng: true,
    handoff: true,
  };

  const ACT_CAP = {
    zoomout: "zoom",
    zoomin: "zoom",
    fit: "zoomfit",
    import: "import",
    addtext: "text",
    addnote: "note",
    new: "newProject",
    save: "save",
    open: "open",
    exportpng: "exportPng",
    handoff: "handoff",
  };

  const statusEl = core.$("#status");

  function setStatus(message) {
    if (statusEl) statusEl.textContent = message;
  }

  /* ---------- canvas controls ---------- */

  function applyCapabilities() {
    core.$$("[data-act]").forEach(function (btn) {
      const cap = ACT_CAP[btn.dataset.act];
      btn.disabled = !!(cap && !CAPS[cap]);
    });
    core.$$("[data-cap]").forEach(function (input) {
      const cap = input.dataset.cap;
      input.disabled = !!(cap && !CAPS[cap]);
    });
  }

  function renderCanvasControls() {
    /* The toolbar and the canvas panel show the same numbers. Whichever one
       you change, the other follows — but never fight the field you are
       typing in. */
    const active = document.activeElement;
    const set = function (el, value) {
      if (el && el !== active) el.value = value;
    };
    set(core.$("#c-width"), state.canvas.width);
    set(core.$("#c-height"), state.canvas.height);
    set(core.$("#c-unit"), state.canvas.unit);
    set(core.$("#c-scale"), core.fmtNum(state.canvas.scale, 4));
  }

  /* The board is drawn in pixels: canvas units x scale x zoom.
     stage.js owns that; this is only the empty-state bookkeeping. */
  function updateEmptyState() {
    const empty = core.$("#empty-state");
    if (!empty) return;
    empty.hidden = state.items.length > 0 || state.notes.length > 0;
  }

  function wireCanvasControls() {
    const widthInput = core.$("#c-width");
    const heightInput = core.$("#c-height");
    const unitSelect = core.$("#c-unit");
    const scaleInput = core.$("#c-scale");

    function setCanvas(patch, label) {
      Object.assign(state.canvas, patch);
      S.commit(label);
      renderCanvasControls();
      updateEmptyState();
    }

    widthInput.addEventListener("change", function () {
      const w = Math.max(0.01, core.num(widthInput.value));
      setCanvas({ width: w }, "canvas width");
    });

    heightInput.addEventListener("change", function () {
      const h = Math.max(0.01, core.num(heightInput.value));
      setCanvas({ height: h }, "canvas height");
    });

    unitSelect.addEventListener("change", function () {
      const next = unitSelect.value;
      const previous = state.canvas.unit;
      const patch = { unit: next };
      /* If the scale or the grid step was still the old unit's default, adopt
         the new unit's default. Anything else is a deliberate choice and is
         left alone. */
      if (state.canvas.scale === MN.units.UNITS[previous].defaultScale) {
        patch.scale = MN.units.UNITS[next].defaultScale;
      }
      if (state.view.gridSize === MN.units.UNITS[previous].defaultGrid) {
        state.view.gridSize = MN.units.UNITS[next].defaultGrid;
      }
      setCanvas(patch, "canvas unit");
    });

    scaleInput.addEventListener("change", function () {
      const s = Math.max(0.0001, core.num(scaleInput.value));
      setCanvas({ scale: s }, "canvas scale");
    });
  }

  /* ---------- view controls ---------- */

  function viewCentre() {
    const viewport = core.$("#viewport");
    const rect = viewport.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }

  function wireViewControls() {
    core.$('[data-act="addtext"]').addEventListener("click", function () {
      MN.interact.placeText();
    });
    core.$('[data-act="addnote"]').addEventListener("click", function () {
      MN.interact.placeNote();
    });
    core.$('[data-act="zoomin"]').addEventListener("click", function () {
      MN.stage.zoomIn(viewCentre());
    });
    core.$('[data-act="zoomout"]').addEventListener("click", function () {
      MN.stage.zoomOut(viewCentre());
    });
    core.$('[data-act="fit"]').addEventListener("click", function () {
      MN.stage.fit();
    });

    core.$("#gridToggle").addEventListener("change", function (e) {
      state.view.grid = e.target.checked;
      MN.stage.applyView();
      MN.project.touchView();
    });
    core.$("#snapToggle").addEventListener("change", function (e) {
      state.view.snap = e.target.checked;
    });
    core.$("#aspectToggle").addEventListener("change", function (e) {
      state.view.aspect = e.target.checked;
    });
  }

  /* ---------- project actions ---------- */

  /* An action can be offered in more than one place, so every element that
     carries it gets the same handler. */
  function onAct(act, handler) {
    core.$$('[data-act="' + act + '"]').forEach(function (el) {
      el.addEventListener("click", handler);
    });
  }

  function saveProject() {
    const dialog = core.$("#save-dialog");
    if (dialog && typeof dialog.showModal === "function") dialog.showModal();
    else MN.project.saveFile(false);
  }

  function openProject() {
    core.$("#json-input").click();
  }

  function wireProjectActions() {
    onAct("import", function () {
      MN.assets.openFolderPicker();
    });

    onAct("new", function () {
      if (state.items.length || state.notes.length) {
        const ok = window.confirm("Clear the board? The imported images stay in the tray, and the board you have now is kept in the history.");
        if (!ok) return;
      }
      state.items.length = 0;
      state.notes.length = 0;
      state.selection = [];
      S.commit("new board");
      /* The user asked for an empty board, so the empty board is allowed to
         replace the stored one. The old board is in the history. */
      MN.project.persist({ explicit: true, allowEmpty: true, label: "new board" })
        .catch(function () { /* the storage warning says it */ });
      setStatus("Board cleared. The images are still in the tray.");
    });

    onAct("save", saveProject);
    onAct("open", openProject);

    const jsonInput = core.$("#json-input");
    jsonInput.addEventListener("change", function (e) {
      const file = e.target.files && e.target.files[0];
      e.target.value = "";
      if (!file) return;
      MN.project.openFile(file).then(function (result) {
        setStatus("Opened " + file.name + " · " + state.items.length + " item" +
          (state.items.length === 1 ? "" : "s") + ", " + state.notes.length + " note" +
          (state.notes.length === 1 ? "" : "s") + ".");
        if (!result || !result.missing.length) setStatus("Opened " + file.name + ".");
      }).catch(function (err) {
        window.alert(err && err.message ? err.message : "That project could not be opened.");
      });
    });

    const saveDialog = core.$("#save-dialog");
    core.$("#save-small").addEventListener("click", function () {
      saveDialog.close();
      MN.project.saveFile(false);
    });
    core.$("#save-embedded").addEventListener("click", function () {
      saveDialog.close();
      MN.project.saveFile(true);
    });
    core.$("#close-save").addEventListener("click", function () { saveDialog.close(); });

    const missingDialog = core.$("#missing-dialog");
    core.$("#relink").addEventListener("click", function () {
      missingDialog.close();
      MN.assets.openFolderPicker();
    });
    core.$("#dismiss-missing").addEventListener("click", function () { missingDialog.close(); });
  }

  function wireShortcuts() {
    core.$('[data-act="undo"]').addEventListener("click", function () {
      if (S.undo()) setStatus("Undone");
    });
    core.$('[data-act="redo"]').addEventListener("click", function () {
      if (S.redo()) setStatus("Redone");
    });

    document.addEventListener("keydown", function (e) {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;
      const key = e.key.toLowerCase();

      /* Save and Open mean the same thing in a text field as out of one, and
         left alone the browser would save or open the page itself. */
      if (key === "s") {
        e.preventDefault();
        saveProject();
        return;
      }
      if (key === "o") {
        e.preventDefault();
        openProject();
        return;
      }

      if (key !== "z") return;
      const tag = (e.target && e.target.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      e.preventDefault();
      if (e.shiftKey) {
        if (S.redo()) setStatus("Redone");
      } else if (S.undo()) {
        setStatus("Undone");
      }
    });
  }

  /* ---------- export ---------- */

  /* The Export button runs whatever was exported last, so the usual export
     is one click. It starts as the clean PNG at 2×, the size the PNG button
     and its select used to start at. */
  let lastExport = { kind: "clean", tier: 2 };

  /* The PNG size the Handoff dialog is set to. */
  function exportTier() {
    return core.num(core.$("#export-tier").value) || 1;
  }

  /* A clean PNG named in the menu carries its own size; anything else takes
     the Handoff dialog's. */
  function exportSpec(kind, tier) {
    if (kind === "clean") return { kind: kind, tier: core.num(tier) || exportTier() };
    if (kind === "annotated") return { kind: kind, tier: exportTier() };
    return { kind: kind };
  }

  function exportLabel(spec) {
    if (spec.kind === "clean") return "PNG " + spec.tier + "×";
    if (spec.kind === "annotated") return "annotated PNG " + spec.tier + "×";
    return spec.kind === "json" ? "layout.json" : "notes.md";
  }

  function produceExport(spec) {
    const kind = spec.kind;
    return kind === "clean" ? MN.handoff.downloadCleanPng(spec.tier)
      : kind === "annotated" ? MN.handoff.downloadAnnotatedPng(spec.tier)
      : kind === "json" ? Promise.resolve(MN.handoff.downloadJson())
      : Promise.resolve(MN.handoff.downloadNotes());
  }

  function runExport(spec) {
    return Promise.resolve(produceExport(spec)).then(function (result) {
      lastExport = spec;
      renderExportButton();
      setStatus("Exported " + (result && result.name ? result.name : exportLabel(spec)) +
        (result && result.width ? " · " + result.width + " × " + result.height + " px" : ""));
    }).catch(function (err) {
      window.alert("That file could not be exported: " + (err && err.message ? err.message : "unknown error"));
    });
  }

  /* The Export button keeps its short name; what it will do is in its
     tooltip and its accessible name, and changes with the last export. */
  function renderExportButton() {
    const main = core.$("#export-main");
    if (!main) return;
    const label = "Export " + exportLabel(lastExport);
    main.setAttribute("aria-label", label);
    main.title = label + " — the same export as last time. The ▾ button lists every export.";
  }

  /* Every PNG in the menu says how many pixels it will be, so the size is
     never a guess. */
  function renderExportMenu() {
    core.$$("[data-export-size]").forEach(function (detail) {
      const own = detail.dataset.exportSize;
      const size = MN.exporter.canvasSizeFor(own === "annotated" ? exportTier() : core.num(own));
      detail.textContent = size.width + " × " + size.height + " px";
    });
  }

  function wireExport() {
    core.$("#export-main").addEventListener("click", function () {
      runExport(lastExport);
    });
    core.$$("#export-menu [data-export]").forEach(function (item) {
      item.addEventListener("click", function () {
        runExport(exportSpec(item.dataset.export, item.dataset.tier));
      });
    });
    core.$("#export-tier").addEventListener("change", renderExportMenu);
    renderExportButton();
    renderExportMenu();
  }

  /* ---------- the menus ---------- */

  function wireMenus() {
    MN.menu.wire(core.$("#app-menu-button"), core.$("#file-menu"));
    MN.menu.wire(core.$("#export-menu-button"), core.$("#export-menu"));

    /* A shortcut hint names the key this keyboard has. */
    const mac = /Mac/.test(navigator.platform || "");
    core.$$(".menu-key").forEach(function (hint) {
      hint.textContent = mac ? hint.dataset.mac : hint.dataset.other;
    });
  }

  /* ---------- the handoff ---------- */

  function wireHandoff() {
    const dialog = core.$("#handoff-dialog");

    function updateSize() {
      const tier = exportTier();
      const size = MN.exporter.canvasSizeFor(tier);
      const label = core.$("#handoff-size");
      if (label) {
        label.textContent = "PNGs at " + tier + "×: " + size.width + " × " + size.height + " px. " +
          state.items.length + " item" + (state.items.length === 1 ? "" : "s") + ", " +
          state.notes.length + " note" + (state.notes.length === 1 ? "" : "s") + ".";
      }
    }

    onAct("handoff", function () {
      updateSize();
      if (dialog && typeof dialog.showModal === "function") dialog.showModal();
    });
    core.$("#close-handoff").addEventListener("click", function () { dialog.close(); });
    core.$("#export-tier").addEventListener("change", updateSize);

    core.$$("#handoff-dialog [data-export]").forEach(function (button) {
      button.addEventListener("click", function () {
        runExport(exportSpec(button.dataset.export));
      });
    });

    core.$("#copy-handoff").addEventListener("click", function () {
      MN.handoff.copyBrief().then(function (ok) {
        setStatus(ok ? "Handoff brief copied to the clipboard." : "Could not reach the clipboard — use notes.md instead.");
      });
    });
  }

  /* ---------- history and recovery ---------- */

  function clockText(at) {
    const d = new Date(at);
    const pad = function (n) { return String(n).padStart(2, "0"); };
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) +
      " " + pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds());
  }

  function wireHistory() {
    const dialog = core.$("#history-dialog");
    const list = core.$("#history-list");

    core.$('[data-act="history"]').addEventListener("click", function () {
      MN.project.listHistory().then(function (entries) {
        list.textContent = "";
        for (const entry of entries) {
          const row = core.el("div", { class: "history-entry" }, [
            core.el("span", { class: "when", text: clockText(entry.at) }),
            core.el("span", {
              class: "what",
              text: entry.label + " · " + entry.itemCount + " item" + (entry.itemCount === 1 ? "" : "s") +
                ", " + entry.noteCount + " note" + (entry.noteCount === 1 ? "" : "s"),
            }),
          ]);
          const restore = core.el("button", { type: "button", text: "Restore" });
          restore.addEventListener("click", function () {
            MN.project.restoreEntry(entry.id).then(function () {
              dialog.close();
            }).catch(function (err) {
              window.alert(err && err.message ? err.message : "That snapshot could not be restored.");
            });
          });
          row.appendChild(restore);
          list.appendChild(row);
        }
        if (dialog && typeof dialog.showModal === "function") dialog.showModal();
      });
    });

    core.$("#close-history").addEventListener("click", function () { dialog.close(); });
  }

  /* ---------- another tab ---------- */

  function wireConflict() {
    const banner = core.$("#conflict-banner");
    const title = core.$("#conflict-title");
    const detail = core.$("#conflict-detail");

    function show(info) {
      if (!banner) return;
      if (!info) {
        banner.hidden = true;
        return;
      }
      banner.hidden = false;
      title.textContent = info.rev
        ? "Another tab saved a newer board."
        : "This board was updated in another tab.";
      detail.textContent = info.rev
        ? "The other tab's board has " + info.itemCount + " item" + (info.itemCount === 1 ? "" : "s") +
          ". Nothing has been overwritten. Reload to take it, or keep writing over it."
        : "Nothing has been overwritten. Reload to see the other tab's board.";
    }

    S.on("conflict", show);
    S.on("cross-tab", function () {
      if (MN.project.getConflict()) return;
      show({ rev: 0 });
    });

    core.$("#conflict-reload").addEventListener("click", function () {
      MN.project.reloadStored().then(function () { show(null); });
    });
    core.$("#conflict-overwrite").addEventListener("click", function () {
      MN.project.persist({ overwrite: true, force: true, label: "overwrite" }).then(function () {
        show(null);
      });
    });
    core.$("#conflict-dismiss").addEventListener("click", function () {
      show(null);
    });
  }

  function boot() {
    /* A board framed by another site is not usable: a click could land on it
       without the owner meaning it to. The same-origin frames the test pages
       use are unaffected. */
    if (MN.sanity && MN.sanity.framedByAnotherSite()) {
      MN.sanity.showFramedNotice();
      return;
    }
    applyCapabilities();
    renderCanvasControls();
    updateEmptyState();
    wireCanvasControls();
    wireViewControls();
    wireProjectActions();
    wireMenus();
    wireExport();
    wireHandoff();
    wireShortcuts();
    wireHistory();
    wireConflict();
    S.resetHistory();
    S.on("change", function () {
      updateEmptyState();
      renderCanvasControls();
      renderExportMenu();
    });
    setStatus("Ready — import a folder of images, then set the canvas.");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }

  MN.app = {
    setStatus: setStatus,
    CAPS: CAPS,
    applyCapabilities: applyCapabilities,
    renderCanvasControls: renderCanvasControls,
  };
})(window.MN = window.MN || {});
