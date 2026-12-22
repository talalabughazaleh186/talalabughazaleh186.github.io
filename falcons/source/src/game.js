// The Drive area. The campus driving game runs in its own frame, so it cannot slow down or break the rest of the page.
// The game sleeps when the visitor leaves the Drive area and wakes up when they come back.
export class Game {
  constructor(box) { this.box = box; this.frame = null; this.on = false; }
  get win() { try { return this.frame && this.frame.contentWindow; } catch { return null; } }
  get api() { try { return this.win && this.win.UBF; } catch { return null; } }
  enter() {
    if (!this.frame) {
      const f = document.createElement('iframe'); f.title = 'Campus Drive, a driving game with the UBFalcons car'; f.allow = 'fullscreen; gamepad; autoplay';
      f.addEventListener('load', () => { if (this.on) this.focus(); else this.sleep(); }); f.src = 'drive/' + (this.box.dataset.v ? '?v=' + this.box.dataset.v : ''); this.box.append(f); this.frame = f;      // the number in the address changes with every new version of the game, so nobody gets an old copy
    }
    this.on = true; this.box.hidden = false; try { const w = this.win; if (w) { w.__sleep = false; w.UBF?.wake(); } } catch { } this.focus();
  }
  leave() { this.on = false; this.sleep(); this.box.hidden = true; }
  sleep() { try { const w = this.win; if (w) { w.__sleep = true; w.UBF?.sleep(); } } catch { } }
  focus() { try { this.frame.focus({ preventScroll: true }); this.win?.focus(); } catch { } }
  mode() { try { return this.on ? String(this.api?.mode() || '') : ''; } catch { return ''; } }      // what the visitor is doing in the game, for the AI helper
  full() { try { const d = document; if (d.fullscreenElement) d.exitFullscreen(); else this.frame.requestFullscreen?.().then(() => this.focus()).catch(() => { }); } catch { } }
}
