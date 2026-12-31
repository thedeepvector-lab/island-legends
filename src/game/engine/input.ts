import type { Settings } from "@/shared/types";

/** Keyboard, mouse and touch input gathered into one simple state the game reads each frame. */
export class Input {
  keys = new Set<string>();
  stick = { x: 0, y: 0 };
  holding = false;         // interact key / action button held (used by the fishing game)
  dragDX = 0; dragDY = 0; wheel = 0;
  pointer = { x: 0, y: 0, moved: 0 };
  bindings: Settings["keys"];
  private dragging = false; private last = { x: 0, y: 0 }; private downAt = { x: 0, y: 0, t: 0 };
  private touches = new Map<number, { x: number; y: number }>(); private pinch = 0;
  private off: (() => void)[] = [];

  constructor(private el: HTMLElement, keys: Settings["keys"], private on: { key: (action: string, code: string) => void; tap: () => void; any: () => void }) {
    this.bindings = keys;
    const add = <K extends keyof WindowEventMap>(t: EventTarget, type: K | string, fn: (e: never) => void, opt?: AddEventListenerOptions) => { t.addEventListener(type, fn as EventListener, opt); this.off.push(() => t.removeEventListener(type, fn as EventListener, opt)); };
    add(window, "keydown", (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT")) return;
      this.on.any();
      // Stop the page scrolling, but leave Space/arrows alone when a button or slider has keyboard focus.
      if ((e.code === "Space" || e.code.startsWith("Arrow")) && (el === document.body || el === this.el)) e.preventDefault();
      if (el && el !== document.body && el !== this.el && (e.code === "Space" || e.code === "Enter" || (e.code.startsWith("Arrow") && el.closest(".veil, .talk")))) return;
      const first = !this.keys.has(e.code);
      this.keys.add(e.code);
      if (!first) return;
      const action = Object.entries(this.bindings).find(([, c]) => c === e.code)?.[0];
      if (action === "interact") this.holding = true;
      this.on.key(action ?? "", e.code);
    });
    add(window, "keyup", (e: KeyboardEvent) => { this.keys.delete(e.code); if (this.bindings.interact === e.code) this.holding = false; });
    add(window, "blur", () => { this.keys.clear(); this.holding = false; this.dragging = false; });
    add(el, "contextmenu", (e: Event) => e.preventDefault());
    add(el, "pointerdown", (e: PointerEvent) => {
      this.on.any();
      if (e.pointerType === "touch") { this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (this.touches.size === 2) this.pinch = this.pinchDist(); }
      if (e.pointerType !== "touch" && e.button === 0) this.holding = true;
      this.dragging = true; this.last = { x: e.clientX, y: e.clientY }; this.downAt = { x: e.clientX, y: e.clientY, t: performance.now() };
      try { el.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    });
    add(el, "pointermove", (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      this.pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1; this.pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1;
      if (e.pointerType !== "touch") this.pointer.moved = performance.now();
      if (e.pointerType === "touch" && this.touches.has(e.pointerId)) {
        this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (this.touches.size === 2) { const d = this.pinchDist(); this.wheel += (this.pinch - d) * 0.02; this.pinch = d; return; }
      }
      if (!this.dragging) return;
      this.dragDX += e.clientX - this.last.x; this.dragDY += e.clientY - this.last.y; this.last = { x: e.clientX, y: e.clientY };
    });
    const up = (e: PointerEvent) => {
      this.touches.delete(e.pointerId);
      if (e.pointerType !== "touch" && e.button === 0) this.holding = false;
      if (!this.dragging) return;
      this.dragging = this.touches.size > 0;
      const moved = Math.hypot(e.clientX - this.downAt.x, e.clientY - this.downAt.y);
      if (e.button === 0 && moved < 6 && performance.now() - this.downAt.t < 350 && e.pointerType !== "touch") this.on.tap();
    };
    add(el, "pointerup", up); add(el, "pointercancel", up);
    add(el, "wheel", (e: WheelEvent) => { e.preventDefault(); this.wheel += Math.sign(e.deltaY) * Math.min(3, Math.abs(e.deltaY) / 60); }, { passive: false });
  }
  private pinchDist() { const [a, b] = [...this.touches.values()]; return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; }
  /** Movement vector from keys or the virtual stick: x = right, y = forward. */
  move(): { x: number; y: number; run: boolean } {
    const b = this.bindings, k = this.keys;
    let x = (k.has(b.right) || k.has("ArrowRight") ? 1 : 0) - (k.has(b.left) || k.has("ArrowLeft") ? 1 : 0);
    let y = (k.has(b.up) || k.has("ArrowUp") ? 1 : 0) - (k.has(b.down) || k.has("ArrowDown") ? 1 : 0);
    let run = k.has(b.run) || k.has("ShiftRight");
    if (!x && !y && (this.stick.x || this.stick.y)) { x = this.stick.x; y = this.stick.y; run = Math.hypot(x, y) > 0.9; }
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    return { x, y, run };
  }
  dispose() { this.off.forEach((f) => f()); }
}
