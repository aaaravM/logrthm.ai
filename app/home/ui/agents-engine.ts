// Cursor springs after Smooth Cursor (Magic UI, MIT); status typing after Typing Animation (Magic UI, MIT).
import type { AgentId } from "./CursorFace";

export type { AgentId };
export type Pt = { x: number; y: number };

/** Bubble rules: ≤ 32 characters, ~45 a second, ≥ 1.2 s on screen after typing. */
const CPS = 45;
const HOLD_MS = 1200;
const EASE = "cubic-bezier(.45,.05,.25,1)";

export class Aborted extends Error {}

type Target = Pt | Element | (() => Pt);

/**
 * Drives up to four named cursors over one host element. Moves use the Web
 * Animations API and the status types itself in CSS, so a build never
 * re-renders React. Every method resolves at once when `instant` is set
 * (Skip, reduced motion, hidden agents).
 */
export class Agents {
  private pos: Record<AgentId, Pt> = { layout: { x: 0, y: 0 }, type: { x: 0, y: 0 }, paint: { x: 0, y: 0 }, check: { x: 0, y: 0 } };
  private holdUntil: Record<AgentId, number> = { layout: 0, type: 0, paint: 0, check: 0 };
  private followers = new Map<AgentId, number>();
  instant = false;
  /** Scales every wait, move and typed line (1 = the storyboard as written). */
  tempo = 1;

  constructor(
    private host: HTMLElement,
    private els: Partial<Record<AgentId, HTMLElement | null>>,
    private signal: AbortSignal,
  ) {}

  sleep(ms: number) {
    if (this.instant) return Promise.resolve();
    return new Promise<void>((res, rej) => {
      if (this.signal.aborted) return rej(new Aborted());
      const t = window.setTimeout(res, ms * this.tempo);
      this.signal.addEventListener("abort", () => {
        window.clearTimeout(t);
        rej(new Aborted());
      });
    });
  }

  /** A target in host px: a point, an element's centre, or a moving point. */
  resolve(t: Target, offset: Pt = { x: 0, y: 0 }): Pt {
    if (typeof t === "function") return t();
    if (t instanceof Element) {
      const h = this.host.getBoundingClientRect();
      const r = t.getBoundingClientRect();
      return { x: r.left - h.left + r.width / 2 + offset.x, y: r.top - h.top + r.height / 2 + offset.y };
    }
    return { x: t.x + offset.x, y: t.y + offset.y };
  }

  /** Where an element's edge is, in host px. */
  edge(el: Element, fx: number, fy: number): Pt {
    const h = this.host.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    return { x: r.left - h.left + r.width * fx, y: r.top - h.top + r.height * fy };
  }

  private place(a: AgentId, p: Pt) {
    const el = this.els[a];
    this.pos[a] = p;
    if (!el) return;
    el.style.transform = `translate3d(${p.x}px, ${p.y}px, 0)`;
    // Near the right edge the chip sits to the left of the pointer, so it never runs off screen.
    const flip = p.x > this.host.clientWidth - 240 ? "1" : "0";
    if (el.dataset.flip !== flip) el.dataset.flip = flip;
  }

  show(a: AgentId, at?: Pt) {
    if (at) this.place(a, at);
    const el = this.els[a];
    if (el && !this.instant) el.dataset.on = "1";
  }

  async move(a: AgentId, t: Target, ms = 700, offset?: Pt) {
    this.unfollow(a);
    const to = this.resolve(t, offset);
    const el = this.els[a];
    if (this.instant || !el) {
      this.place(a, to);
      return;
    }
    const from = this.pos[a];
    el.dataset.on = "1";
    const anim = el.animate([{ transform: `translate3d(${from.x}px, ${from.y}px, 0)` }, { transform: `translate3d(${to.x}px, ${to.y}px, 0)` }], {
      duration: ms * this.tempo,
      easing: EASE,
    });
    this.place(a, to);
    const done = anim.finished.then(() => undefined).catch(() => undefined);
    this.signal.addEventListener("abort", () => anim.cancel());
    await done;
    if (this.signal.aborted) throw new Aborted();
  }

  /** Stick to a moving point (the brush tip) until unfollow. */
  follow(a: AgentId, fn: () => Pt) {
    this.unfollow(a);
    const tick = () => {
      const p = fn();
      const c = this.pos[a];
      this.place(a, { x: c.x + (p.x - c.x) * 0.35, y: c.y + (p.y - c.y) * 0.35 });
      this.followers.set(a, requestAnimationFrame(tick));
    };
    this.followers.set(a, requestAnimationFrame(tick));
  }

  unfollow(a: AgentId) {
    const id = this.followers.get(a);
    if (id) cancelAnimationFrame(id);
    this.followers.delete(a);
  }

  busy(a: AgentId, on: boolean) {
    const el = this.els[a];
    if (el) el.dataset.busy = on ? "1" : "0";
  }

  /**
   * Type a status into the chip. Waits for the previous one's 1.2 s first.
   * Often fired and forgotten (`void ag.say(...)`), so a Skip mid-sentence
   * just stops it: it never rejects (the script's next await does).
   */
  async say(a: AgentId, text: string) {
    try {
      await this.sayNow(a, text);
    } catch (e) {
      if (!(e instanceof Aborted)) throw e;
    }
  }

  private async sayNow(a: AgentId, text: string) {
    const el = this.els[a]?.querySelector<HTMLElement>("[data-say]");
    if (!el) return;
    const line = text.slice(0, 32);
    if (this.instant) {
      el.textContent = line;
      return;
    }
    const wait = this.holdUntil[a] - performance.now();
    if (wait > 0) await this.sleep(wait / this.tempo);
    const ms = (line.length / CPS) * 1000;
    el.textContent = line;
    el.style.setProperty("--n", String(line.length));
    el.style.setProperty("--ms", `${Math.round(ms * this.tempo)}ms`);
    el.classList.remove("va-typing");
    void el.offsetWidth; // restart the typing animation
    el.classList.add("va-typing");
    this.holdUntil[a] = performance.now() + (ms + HOLD_MS) * this.tempo;
    await this.sleep(ms);
  }

  async leave(a: AgentId, to?: Pt) {
    this.unfollow(a);
    const el = this.els[a];
    if (to && !this.instant) await this.move(a, to, 600).catch(() => undefined);
    if (el) el.dataset.on = "0";
  }

  /** Stop everything and take the cursors off the page. */
  dispose() {
    for (const a of [...this.followers.keys()]) this.unfollow(a);
    for (const el of Object.values(this.els)) if (el) el.dataset.on = "0";
  }
}

