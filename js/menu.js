/* Napkinetic — menus.
   One menu button and the menu it opens. The File menu, the Export menu and
   the zoom and overflow menus to come all use this, so they open, take
   focus, move with the arrow keys and close the same way.

   The pattern is the WAI-ARIA menu button:
     - the button says aria-haspopup="menu" and aria-expanded;
     - opening moves focus to the first item;
     - ↑ ↓ Home End move between items, Enter runs one, Esc closes and
       returns focus to the button;
     - a press anywhere else closes the menu (light dismiss), and Tab out of
       it closes it too.

   The menu element is a direct child of <body>, not of the toolbar: the
   toolbar scrolls and is blurred, and either would clip or trap the menu.
   Where the popover API exists the menu is shown in the top layer; without
   it the same element is shown with a class. Everything else is the same
   code either way. */
(function (MN) {
  "use strict";

  const core = MN.core;

  /* One record per menu: { trigger, menu, suppress }. `suppress` swallows the
     click that follows the press that closed the menu on its own button, so
     the menu does not close and reopen in the same press. */
  const entries = [];

  const isOpen = function (entry) { return entry.menu.classList.contains("open"); };

  function canPopover(menu) {
    return typeof menu.showPopover === "function";
  }

  function liveItems(menu) {
    return core.$$('[role="menuitem"]', menu).filter(function (item) { return !item.disabled; });
  }

  function setExpanded(entry, open) {
    entry.trigger.setAttribute("aria-expanded", open ? "true" : "false");
  }

  function show(entry) {
    if (canPopover(entry.menu)) entry.menu.showPopover();
    entry.menu.classList.add("open");
    setExpanded(entry, true);
  }

  function hide(entry) {
    entry.menu.classList.remove("open");
    if (canPopover(entry.menu) && entry.menu.matches(":popover-open")) entry.menu.hidePopover();
    setExpanded(entry, false);
  }

  /* Under the button, left edges together. Near an edge of the window the
     menu moves in from that edge instead of running off it. */
  function place(entry) {
    const menu = entry.menu;
    const rect = entry.trigger.getBoundingClientRect();
    const width = menu.offsetWidth;
    const height = menu.offsetHeight;
    const margin = 8;

    let left = rect.left;
    if (left + width > window.innerWidth - margin) left = Math.max(margin, rect.right - width);

    let top = rect.bottom + 4;
    if (top + height > window.innerHeight - margin) top = Math.max(margin, rect.top - height - 4);

    menu.style.left = Math.round(left) + "px";
    menu.style.top = Math.round(top) + "px";
  }

  function open(entry, which) {
    entries.forEach(function (other) {
      if (other !== entry && isOpen(other)) hide(other);
    });
    /* Shown and placed in the same turn, so it is never painted in the
       wrong place. */
    show(entry);
    place(entry);

    const items = liveItems(entry.menu);
    const item = which === "last" ? items[items.length - 1] : items[0];
    if (item) item.focus();
  }

  function close(entry, refocus) {
    if (!isOpen(entry)) return;
    hide(entry);
    if (refocus) entry.trigger.focus();
  }

  /* Everything Tab can reach on the page, in page order. */
  function tabbables() {
    return core.$$("button, [href], input, select, textarea, [tabindex]").filter(function (el) {
      return !el.disabled && el.tabIndex >= 0 && el.getClientRects().length > 0 &&
        window.getComputedStyle(el).visibility !== "hidden";
    });
  }

  function neighbour(el, step) {
    const list = tabbables();
    const at = list.indexOf(el);
    return at < 0 ? null : (list[at + step] || null);
  }

  function wire(trigger, menu) {
    const entry = { trigger: trigger, menu: menu, suppress: false };
    entries.push(entry);

    trigger.addEventListener("click", function () {
      if (entry.suppress) {
        entry.suppress = false;
        return;
      }
      if (isOpen(entry)) close(entry, false);
      else open(entry);
    });

    /* ↓ and ↑ on the button open the menu, on its first or last item. */
    trigger.addEventListener("keydown", function (e) {
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault();
      if (!isOpen(entry)) open(entry, e.key === "ArrowUp" ? "last" : "first");
    });

    menu.addEventListener("keydown", function (e) {
      const items = liveItems(menu);
      const at = items.indexOf(document.activeElement);

      /* Esc closes the menu and nothing else. Stopped here so it does not
         also reach the canvas, where Esc clears the selection. */
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        close(entry, true);
        return;
      }

      /* Tab leaves the menu for the control after its button, or the one
         before it with Shift. Left alone, Tab would walk the items and then
         jump from the end of the page back to its start. */
      if (e.key === "Tab") {
        e.preventDefault();
        close(entry, false);
        const next = neighbour(entry.trigger, e.shiftKey ? -1 : 1);
        if (next) next.focus();
        return;
      }

      let next = null;
      if (e.key === "ArrowDown") next = (at + 1) % items.length;
      else if (e.key === "ArrowUp") next = at <= 0 ? items.length - 1 : at - 1;
      else if (e.key === "Home") next = 0;
      else if (e.key === "End") next = items.length - 1;
      if (next === null || !items.length) return;

      e.preventDefault();
      items[next].focus();
    });

    /* Running an item closes the menu. The item's own handler has already
       run by the time this hears the click. Focus goes back to the button,
       unless the item opened a dialog, which keeps the focus it took. */
    menu.addEventListener("click", function (e) {
      const item = e.target.closest('[role="menuitem"]');
      if (!item) return;
      close(entry, !core.$("dialog[open]"));
    });

    /* If the browser closes the popover itself, the open class follows. */
    menu.addEventListener("toggle", function (e) {
      if (e.newState === "closed") hide(entry);
    });

    return entry;
  }

  let wired = false;

  function listenOnce() {
    if (wired) return;
    wired = true;

    /* A press anywhere outside an open menu closes it. A press on the menu's
       own button only closes it: the click that follows is suppressed. */
    document.addEventListener("pointerdown", function (e) {
      entries.forEach(function (entry) {
        if (!isOpen(entry) || entry.menu.contains(e.target)) return;
        entry.suppress = entry.trigger.contains(e.target);
        close(entry, false);
      });
    }, true);

    /* Tab leaving the menu closes it. The menu handles Tab itself and moves
       the focus; this is for focus that leaves any other way. */
    document.addEventListener("focusin", function (e) {
      entries.forEach(function (entry) {
        if (isOpen(entry) && !entry.menu.contains(e.target)) close(entry, false);
      });
    });
  }

  MN.menu = {
    /* trigger: the button. menu: the element with role="menu". */
    wire: function (trigger, menu) {
      listenOnce();
      return wire(trigger, menu);
    },
  };
})(window.MN = window.MN || {});
