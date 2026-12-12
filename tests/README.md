# The smoke test

A plain HTML page that loads the app in an iframe and checks the things that
are easy to break: the text layout agreeing with the DOM, the notes staying
out of the items and out of the clean PNG, undo and redo, snapping, the
document format and the absence of console errors.

It needs no build step, no npm and no test framework. It runs in any browser.

## Running it

```sh
python3 tests/serve.py          # serves the repository on http://127.0.0.1:8124
```

Then open <http://127.0.0.1:8124/tests/smoke.html>. The results appear in the
page and are posted to `tests/result.txt`.

For a headless browser:

```sh
# Chrome or Chromium
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --headless --screenshot=tests/result.png \
  "http://127.0.0.1:8124/tests/smoke.html"

# Firefox
"/Applications/Firefox.app/Contents/MacOS/firefox" --headless \
  --screenshot=tests/result.png \
  "http://127.0.0.1:8124/tests/smoke.html"

cat tests/result.txt
```

The page holds its own load event open for a few seconds, so a headless
browser does not exit before the results are posted.

## What it checks

| Check | Why |
|---|---|
| the namespace and every module load | a missing script fails silently later |
| the text layout matches the DOM | the screen and the PNG must not disagree |
| the items render | the keyed render must not lose anything |
| a note is never an item | the separation is the contract |
| undo and redo | the history must reach the state before the first change |
| snapping to the canvas centre | the snap engine |
| the clean PNG has no notes | the whole point of two exports |
| the annotated PNG has the notes | and the point of the badge |
| the PNG size follows the scale | the export tier maths |
| `notes.md` says which file is the design | the brief must not mislead |
| the document format | `napkinetic/v1` and the separate arrays |
| IndexedDB is available | autosave needs it |
| a network request is refused | the page promises it never talks to the network |
| an XHR is refused | and not through the old API either |
| a colour cannot carry a request | a `url()` in a style value is a request |
| an oversized image is refused | a 100 MP file kills the tab, not the layout |
| a note that reads like an instruction is marked | the brief may be read by a model |
| an ordinary note is not marked | a mark on everything marks nothing |
| a bidi override is removed from the brief | what you see must be what the machine reads |
| a note cannot start a section of its own | one note is one line in the brief |
| no console errors | the gate for every phase |
| the file actions are in one menu | New, Open, Save, History and Import folder have one home, and it is not the bar |
| a menu opens, moves with the arrows, and Esc closes it | a menu is only useful if it works without a mouse; checked with and without the popover API |
| a press outside, or on the button again, closes the menu | a menu that will not close is in the way |
| the menu items run their actions, and Cmd/Ctrl+S and +O work | including from inside a text field, where the browser would otherwise save or open the page |
| the export menu offers each export once, and each produces its file | PNG 1× 2× 3×, the annotated PNG, `layout.json`, `notes.md` |
| the Export button repeats the last export | the usual export is one click |

Last run: all pass in Chrome 152 and Firefox 156, macOS.

## The group test

<http://127.0.0.1:8124/tests/group.html> checks selecting several objects and
moving them as one thing: <kbd>Shift</kbd>-click to add, <kbd>⌘</kbd>-click to
remove, a drag moves the group rigidly, the marquee selects what it touches, a
click on empty canvas clears the selection, one undo puts the group back, the
arrow keys nudge every unlocked member, and a locked object stays put.

It uses the same `result.txt` endpoint as the smoke test, so run one at a time.

## The other suites

| Page | What it covers |
|---|---|
| `persistence.html` | two tabs, the versioned history and the empty-board guard |
| `spacing.html` | equal-spacing guides, thirteen acceptance cases |
| `frames.html` | the visual frames and the panel chrome |
| `blocks.html` | the block shapes and the symbol library |
| `boot-probe.html` | a bare boot check for a browser that misbehaves |
