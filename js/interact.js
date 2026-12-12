/* Napkinetic — direct manipulation.
   Pointer events, not mouse events. The item's own box is the pointer capture
   target, so a fast drag never outruns the element. */
(function (MN) {
  "use strict";

  const core = MN.core;
  const S = MN.state;
  const state = S.state;

  const MIN_SIZE = 1;
  const ASSET_MIME = "application/x-napkinetic-asset";

  let drag = null;

  /* One rule, documented in SHORTCUTS.md: an item's centre stays within one
     canvas-width/height of the canvas, so it can be parked on the pasteboard
     beside the canvas without being lost. */
  function clampItem(item) {
    const c = state.canvas;
    item.w = core.clamp(item.w, MIN_SIZE, c.width * 4);
    item.h = core.clamp(item.h, MIN_SIZE, c.height * 4);
    const padX = c.width;
    const padY = c.height;
    item.x = core.clamp(item.x, -padX - item.w / 2, c.width + padX - item.w / 2);
    item.y = core.clamp(item.y, -padY - item.h / 2, c.height + padY - item.h / 2);
  }

  /* ---------- placement ---------- */

  /* The intrinsic size of an asset expressed in canvas units: its pixels
     divided by the canvas scale (how many pixels one unit is worth) and by
     the asset ratio, for artwork that is exported at twice the size. */
  function naturalSize(asset) {
    const s = (state.canvas.scale || 1) * (state.view.assetScale || 1);
    return { w: asset.width / s, h: asset.height / s };
  }

  function placeAsset(asset, x, y) {
    const size = naturalSize(asset);
    const item = S.newImageItem(asset, 0, 0);
    item.w = size.w;
    item.h = size.h;
    item.x = x - size.w / 2;
    item.y = y - size.h / 2;
    clampItem(item);
    state.items.push(item);
    S.commit("place image");
    S.select("item", item.id);
    MN.app.setStatus("Placed " + asset.name + " · " +
      core.fmtNum(item.w, 2) + " × " + core.fmtNum(item.h, 2) + " " +
      MN.units.unitOf(state.canvas.unit).label);
    return item;
  }

  function canvasCentre() {
    const c = state.canvas;
    return { x: c.width / 2, y: c.height / 2 };
  }

  /* A block: a placeholder that says what goes here. */
  function placeBlock(shapeId) {
    const item = S.newShapeItem(shapeId);
    const centre = canvasCentre();
    item.x = centre.x - item.w / 2;
    item.y = centre.y - item.h / 2;
    clampItem(item);
    state.items.push(item);
    S.commit("add block");
    S.select("item", item.id);
    MN.app.setStatus("Added a " + S.shapeSpec(shapeId).label + " block.");
    setTimeout(function () { MN.inspector.focusField("shape-text"); }, 0);
    return item;
  }

  /* ---------- text ---------- */

  function placeText(text) {
    const item = S.newTextItem(text == null ? "Text" : text);
    item.x = (state.canvas.width - item.w) / 2;
    item.y = (state.canvas.height - item.h) / 2;
    MN.items.syncTextHeight(item);
    state.items.push(item);
    S.commit("add text");
    S.select("item", item.id);
    MN.app.setStatus("Text added — type in the inspector.");
    setTimeout(function () { MN.inspector.focusField("text"); }, 0);
    return item;
  }

  /* A note is commentary. It lives in its own collection and never reaches
     the clean PNG. */
  function placeNote(text) {
    const note = S.newNote(text == null ? "Note" : text);
    note.x = (state.canvas.width - note.w) / 2;
    note.y = (state.canvas.height - note.h) / 2;
    MN.items.syncTextHeight(note);
    state.notes.push(note);
    S.commit("add note");
    S.select("note", note.id);
    MN.app.setStatus("Note added — commentary, never part of the clean PNG.");
    setTimeout(function () { MN.inspector.focusField("text"); }, 0);
    return note;
  }

  /* ---------- dragging ---------- */

  /* Items and notes are both canvas objects with the same fields. */
  function findObject(id) {
    return S.findItem(id) || S.findNote(id);
  }

  function objectType(obj) {
    return S.findItem(obj.id) ? "item" : "note";
  }

  /* The box around a set of objects. A group is moved by this box, so the
     guides show where the group lands, not where one of its pieces lands. */
  function groupBox(objects) {
    if (!objects.length) return null;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const obj of objects) {
      minX = Math.min(minX, obj.x);
      minY = Math.min(minY, obj.y);
      maxX = Math.max(maxX, obj.x + obj.w);
      maxY = Math.max(maxY, obj.y + obj.h);
    }
    return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
  }

  function startDrag(e, item, mode) {
    e.preventDefault();
    e.stopPropagation();
    if (item.locked) {
      S.select(objectType(item), item.id);
      MN.app.setStatus("Locked — unlock it in the inspector to move it.");
      return;
    }

    /* The group is whatever is selected, as long as the thing being dragged
       is part of it. Otherwise the drag is just that one thing. */
    let group = S.selectedObjects();
    if (!group.some(function (obj) { return obj.id === item.id; })) {
      S.select(objectType(item), item.id);
      group = [item];
    }
    /* Resizing and rotating are one object at a time. A locked object stays
       put, even when it is part of the selection. */
    if (mode !== "move") group = [item];
    else group = group.filter(function (obj) { return !obj.locked; });

    const p = MN.stage.toCanvas(e.clientX, e.clientY);
    const box = groupBox(group);

    drag = {
      id: item.id,
      mode: mode,
      p0: p,
      group: group.map(function (obj) { return { obj: obj, x0: obj.x, y0: obj.y }; }),
      box0: box,
      ids: group.map(function (obj) { return obj.id; }),
      x0: item.x, y0: item.y, w0: item.w, h0: item.h,
      rot0: item.rotation || 0,
      ratio: MN.items.ratioOf(item),
      centre: { x: item.x + item.w / 2, y: item.y + item.h / 2 },
      angle0: Math.atan2(p.y - (item.y + item.h / 2), p.x - (item.x + item.w / 2)),
    };

    const el = MN.items.elementFor(item.id);
    if (el && el.setPointerCapture) {
      try { el.setPointerCapture(e.pointerId); } catch (err) { /* not capturable */ }
    }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp, { once: true });
    window.addEventListener("pointercancel", onUp, { once: true });
  }

  function onMove(e) {
    if (!drag) return;
    const item = findObject(drag.id);
    if (!item) return;

    const p = MN.stage.toCanvas(e.clientX, e.clientY);
    const dx = p.x - drag.p0.x;
    const dy = p.y - drag.p0.y;

    /* A single rotated item follows the cursor in its own frame, so it does
       not slide sideways. A group moves in world space: the pieces keep the
       arrangement they had. */
    let lx = dx;
    let ly = dy;
    if (drag.group.length < 2) {
      const rad = -(drag.rot0 || 0) * Math.PI / 180;
      lx = dx * Math.cos(rad) - dy * Math.sin(rad);
      ly = dx * Math.sin(rad) + dy * Math.cos(rad);
    }

    if (drag.mode === "move") {
      const targetX = drag.box0.x + lx;
      const targetY = drag.box0.y + ly;
      const snapped = e.altKey
        ? { x: targetX, y: targetY, guides: [] }
        : MN.snap.snapMove(drag.box0, targetX, targetY, drag.ids);
      const moveX = snapped.x - drag.box0.x;
      const moveY = snapped.y - drag.box0.y;
      for (const member of drag.group) {
        member.obj.x = member.x0 + moveX;
        member.obj.y = member.y0 + moveY;
        MN.items.updateItem(member.obj);
      }
      drag.guides = snapped.guides;
    } else if (drag.mode === "resize") {
      if (item.kind !== "image" && item.autoHeight) {
        /* A text box resizes by its wrap width; the height follows the text. */
        item.w = Math.max(MIN_SIZE, drag.w0 + lx);
        MN.items.syncTextHeight(item);
      } else {
        let nw = drag.w0 + lx;
        let nh = drag.h0 + ly;
        const ratio = drag.ratio;
        if (state.view.aspect && ratio) {
          /* Whichever edge moved further is the one that drives. */
          if (Math.abs(nw - drag.w0) >= Math.abs(nh - drag.h0)) nh = nw / ratio;
          else nw = nh * ratio;
        }
        if (!e.altKey) {
          const snapped = MN.snap.snapResize(item, nw, nh);
          nw = snapped.w;
          nh = snapped.h;
          drag.guides = snapped.guides;
        }
        item.w = nw;
        item.h = nh;
      }
    } else if (drag.mode === "rotate") {
      const a = Math.atan2(p.y - drag.centre.y, p.x - drag.centre.x);
      let deg = drag.rot0 + (a - drag.angle0) * 180 / Math.PI;
      if (e.shiftKey) deg = Math.round(deg / 15) * 15;
      item.rotation = Math.round(deg * 10) / 10;
    }

    clampItem(item);
    MN.items.updateItem(item);
    MN.inspector.updateValues();
    /* The spans are drawn from the item's final position, so the label and
       the thing it measures agree. */
    MN.snap.renderGuides(drag.guides, item);
  }

  function onUp() {
    if (!drag) return;
    const mode = drag.mode;
    drag = null;
    window.removeEventListener("pointermove", onMove);
    MN.snap.clearGuides();
    S.commit(mode);
    MN.inspector.render();
  }

  /* ---------- keyboard ---------- */

  function onKeyDown(e) {
    const tag = (e.target && e.target.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select") return;

    if (!state.selection.length) return;
    const objects = S.selectedObjects();
    if (!objects.length) return;

    if (e.key === "Escape") {
      S.deselect();
      return;
    }
    if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      for (const obj of objects.slice()) {
        if (S.findNote(obj.id)) S.removeNote(obj.id); else S.removeItem(obj.id);
      }
      S.commit("delete");
      return;
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "d") {
      e.preventDefault();
      for (const obj of objects.slice()) {
        const result = S.duplicateObject(obj.id);
        if (result) {
          S.commit("duplicate");
          S.select(result.type, result.copy.id);
        }
      }
      return;
    }
    /* Any other shortcut belongs to the browser. */
    if (e.metaKey || e.ctrlKey || e.altKey) return;

    const step = e.shiftKey ? 10 : 1;
    const movable = objects.filter(function (obj) { return !obj.locked; });
    let handled = true;
    if (e.key === "ArrowLeft") { for (const obj of movable) obj.x -= step; }
    else if (e.key === "ArrowRight") { for (const obj of movable) obj.x += step; }
    else if (e.key === "ArrowUp") { for (const obj of movable) obj.y -= step; }
    else if (e.key === "ArrowDown") { for (const obj of movable) obj.y += step; }
    else handled = false;

    if (handled) {
      e.preventDefault();
      /* Every selected object is locked: the arrow key must not scroll the
         page, and it must not move anything. */
      if (!movable.length) return;
      for (const obj of movable) {
        clampItem(obj);
        MN.items.updateItem(obj);
      }
      MN.inspector.updateValues();
      /* Nudges coalesce: holding the arrow key is one undo step. */
      S.commit("nudge", { coalesce: "nudge" });
    }
  }

  /* ---------- the marquee ---------- */

  let marquee = null;

  function startMarquee(e, fallback) {
    const p = MN.stage.toCanvas(e.clientX, e.clientY);
    marquee = {
      x0: p.x, y0: p.y, x1: p.x, y1: p.y,
      additive: e.shiftKey || e.metaKey || e.ctrlKey,
      moved: false,
      /* A locked object cannot be dragged, so a press on one starts a
         marquee. A click that does not move still selects it, which is how
         a locked background is reached to unlock it. */
      fallback: fallback || null,
    };
    window.addEventListener("pointermove", onMarqueeMove);
    window.addEventListener("pointerup", onMarqueeUp, { once: true });
    window.addEventListener("pointercancel", onMarqueeUp, { once: true });
  }

  function onMarqueeMove(e) {
    if (!marquee) return;
    const p = MN.stage.toCanvas(e.clientX, e.clientY);
    marquee.x1 = p.x;
    marquee.y1 = p.y;
    if (Math.abs(marquee.x1 - marquee.x0) > 1 || Math.abs(marquee.y1 - marquee.y0) > 1) marquee.moved = true;
    drawMarquee();
  }

  function onMarqueeUp() {
    if (!marquee) return;
    const box = marquee;
    marquee = null;
    window.removeEventListener("pointermove", onMarqueeMove);
    drawMarquee();

    if (!box.moved) {
      /* A press on a locked object is still a click on that object. */
      if (box.fallback) {
        S.select(objectType(box.fallback), box.fallback.id);
        return;
      }
      /* A click on empty canvas clears the selection, unless it was an
         additive one. */
      if (!box.additive) S.deselect();
      return;
    }

    const left = Math.min(box.x0, box.x1);
    const right = Math.max(box.x0, box.x1);
    const top = Math.min(box.y0, box.y1);
    const bottom = Math.max(box.y0, box.y1);
    const inside = function (obj) {
      return obj.x + obj.w >= left && obj.x <= right && obj.y + obj.h >= top && obj.y <= bottom;
    };

    /* A locked object is pinned, not part of the move. Sweeping it into the
       selection would make the count lie and would sweep in a full-canvas
       locked ground every time. */
    const hits = state.items.filter(function (obj) {
      return !obj.locked && inside(obj);
    }).concat(state.notes.filter(inside));
    const ids = hits.map(function (obj) { return obj.id; });
    if (box.additive) {
      const next = S.selectedIds();
      for (const id of ids) if (next.indexOf(id) < 0) next.push(id);
      S.setSelection(next);
    } else {
      S.setSelection(ids);
    }
    if (ids.length) {
      MN.app.setStatus(ids.length + " item" + (ids.length === 1 ? "" : "s") + " selected.");
    }
  }

  function drawMarquee() {
    const layer = core.$("#marquee");
    if (!layer) return;
    if (!marquee) {
      layer.textContent = "";
      return;
    }
    const left = Math.min(marquee.x0, marquee.x1);
    const top = Math.min(marquee.y0, marquee.y1);
    const width = Math.abs(marquee.x1 - marquee.x0);
    const height = Math.abs(marquee.y1 - marquee.y0);
    const p = MN.stage.pxPerUnit();
    layer.textContent = "";
    const box = core.el("div", { class: "marquee-box" });
    box.style.left = left * p + "px";
    box.style.top = top * p + "px";
    box.style.width = width * p + "px";
    box.style.height = height * p + "px";
    layer.appendChild(box);
  }

  /* ---------- wiring ---------- */

  function wireBoardSelection() {
    const board = core.$("#board");
    if (!board) return;
    board.addEventListener("pointerdown", function (e) {
      const el = e.target.closest ? e.target.closest(".magnet") : null;
      if (!el) {
        /* Empty canvas: start a marquee. It becomes a plain click, and the
           selection is cleared, when the pointer does not move. Only the
           primary button draws one. */
        if (e.button !== 0) return;
        startMarquee(e);
        return;
      }
      const obj = findObject(el.dataset.id);
      if (!obj) return;

      /* Shift or Command adds to the selection instead of replacing it. */
      const additive = e.shiftKey || e.metaKey || e.ctrlKey;

      if (e.target.classList.contains("handle")) {
        if (S.selectedCount() < 2) startDrag(e, obj, "resize");
        return;
      }
      if (e.target.classList.contains("rot")) {
        if (S.selectedCount() < 2) startDrag(e, obj, "rotate");
        return;
      }
      if (additive) {
        S.toggleSelection(obj.id);
        return;
      }
      /* The full-canvas ground is locked. Dragging from it is a marquee, not
         a dead press; a click still selects it so it can be unlocked. */
      if (obj.locked) {
        startMarquee(e, obj);
        return;
      }
      startDrag(e, obj, "move");
    });

    /* The workspace around the board is a selection surface too. Artwork
       parked outside the canvas cannot be reached with a box that only
       starts on the canvas. */
    const viewport = core.$("#viewport");
    if (viewport) {
      viewport.addEventListener("pointerdown", function (e) {
        if (e.button !== 0) return;
        /* Space-drag pans; the rulers are chrome; the board (including every
           item, which is a DOM descendant) handles its own presses. */
        if (viewport.classList.contains("pannable")) return;
        const target = e.target;
        if (target === viewport && (e.offsetX >= viewport.clientWidth || e.offsetY >= viewport.clientHeight)) return;
        if (target.closest && (target.closest("#board") ||
            target.closest(".ruler") || target.closest("#ruler-corner"))) return;
        startMarquee(e);
      });
    }
  }

  function wireTray() {
    const tray = core.$("#tray-scroll");
    if (!tray) return;

    /* A double click should place one asset, not two. */
    let lastPlacement = null;

    function placeFromTray(asset) {
      const now = Date.now();
      if (lastPlacement && lastPlacement.assetId === asset.id && now - lastPlacement.at < 400) {
        lastPlacement.at = now;
        return null;
      }
      const item = placeAsset(asset, canvasCentre().x, canvasCentre().y);
      lastPlacement = { assetId: asset.id, itemId: item.id, at: now };
      return item;
    }

    tray.addEventListener("click", function (e) {
      const row = e.target.closest ? e.target.closest(".tray-item") : null;
      if (!row) return;
      const asset = S.findAsset(row.dataset.id);
      if (!asset) return;
      placeFromTray(asset);
    });

    /* The tray works from the keyboard too. */
    tray.addEventListener("keydown", function (e) {
      if (e.key !== "Enter" && e.key !== " " && e.key !== "Spacebar") return;
      const row = e.target.closest ? e.target.closest(".tray-item") : null;
      if (!row) return;
      e.preventDefault();
      const asset = S.findAsset(row.dataset.id);
      if (!asset) return;
      placeFromTray(asset);
    });

    tray.addEventListener("dragstart", function (e) {
      const row = e.target.closest ? e.target.closest(".tray-item") : null;
      if (!row) return;
      e.dataTransfer.setData(ASSET_MIME, row.dataset.id);
      e.dataTransfer.effectAllowed = "copy";
    });
  }

  function wireDropOnCanvas() {
    const board = core.$("#board");
    if (!board) return;

    board.addEventListener("dragover", function (e) {
      const types = e.dataTransfer && e.dataTransfer.types ? Array.from(e.dataTransfer.types) : [];
      if (types.indexOf(ASSET_MIME) < 0) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
    });

    board.addEventListener("drop", function (e) {
      const id = e.dataTransfer && e.dataTransfer.getData ? e.dataTransfer.getData(ASSET_MIME) : "";
      if (!id) return;
      e.preventDefault();
      e.stopPropagation();
      const asset = S.findAsset(id);
      if (!asset) return;
      const p = MN.stage.toCanvas(e.clientX, e.clientY);
      placeAsset(asset, p.x, p.y);
    });
  }

  function boot() {
    wireBoardSelection();
    wireTray();
    wireDropOnCanvas();
    document.addEventListener("keydown", onKeyDown);

    const board = core.$("#board");
    if (board) {
      board.addEventListener("dblclick", function (e) {
        const el = e.target.closest ? e.target.closest(".magnet") : null;
        if (!el) return;
        const obj = findObject(el.dataset.id);
        if (!obj) return;
        S.select(objectType(obj), obj.id);
        MN.inspector.focusField("text");
      });
    }
  }

  MN.interact = {
    placeAsset: placeAsset,
    placeText: placeText,
    placeNote: placeNote,
    placeBlock: placeBlock,
    clampItem: clampItem,
    naturalSize: naturalSize,
    isDragging: function () { return !!drag; },
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})(window.MN = window.MN || {});
