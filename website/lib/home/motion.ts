/** Movement on the home page: scrolling flies the camera, the pointer or a finger moves the light, the ring turns by hand. */
import type { SceneCard, HomeScene } from './scene';

export type HomeMotion = { setVisible: (on: boolean) => void; dispose: () => void };
type Options = {
  root: HTMLElement;
  cards: SceneCard[];
  stops: number;
  pins: { lat: number; lng: number }[];
  rtl: boolean;
  phone: boolean;
  onPlace: (id: string) => void;
  onFail: () => void;
};

const parts = () => Promise.all([import('gsap'), import('gsap/ScrollTrigger'), import('./scene')]);
/** Starts downloading the 3D code before the places have arrived. */
export const warmHome = () => void parts().catch(() => {});

export async function startHome(o: Options): Promise<HomeMotion> {
  const { root } = o;
  const undo: (() => void)[] = [];
  let over = false;
  const motion: HomeMotion = {
    setVisible: (on) => { visible = on; update(); },
    dispose: () => { over = true; undo.splice(0).reverse().forEach((f) => f()); },
  };
  let visible = true, onStage = true, scene: HomeScene | null = null;
  const update = () => scene?.setRunning(visible && onStage && !document.hidden);
  const on = <K extends keyof HTMLElementEventMap>(el: HTMLElement | Window | Document, type: K | string, f: (e: never) => void, opts?: AddEventListenerOptions) => {
    el.addEventListener(type, f as EventListener, opts);
    undo.push(() => el.removeEventListener(type, f as EventListener));
  };

  try {
    const [{ gsap }, { ScrollTrigger }, { createScene }] = await parts();
    await window.__iris?.opening;
    if (over) return motion;
    gsap.registerPlugin(ScrollTrigger);
    const stage = root.querySelector<HTMLElement>('.stage')!;
    const canvas = stage.querySelector('canvas')!;
    scene = await createScene({ canvas, cards: o.cards, stops: o.stops, pins: o.pins, rtl: o.rtl, phone: o.phone });
    undo.push(() => scene?.dispose());
    if (over) { motion.dispose(); return motion; }
    const s = scene;

    /* Flight */
    const says = [...stage.querySelectorAll<HTMLElement>('.say')];
    const last = o.stops + 1;
    let at = 0;
    const speak = (u: number) => {
      const i = Math.round(u);
      const words = Math.abs(u - i) < 0.33 ? i : -1;
      if (words !== at) {
        says.forEach((x, n) => x.classList.toggle('now', n === words));
        at = words;
      }
    };
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        scroller: root, trigger: root.querySelector('.flight'), start: 'top top', end: 'bottom bottom',
        onUpdate: (t) => {
          s.setProgress(t.progress * last);
          speak(t.progress * last);
          stage.style.setProperty('--end', String(Math.max(0, t.progress * last - last + 0.4) * 2.5));
        },
      });
      for (const h of root.querySelectorAll('.rise'))
        gsap.from(h.querySelectorAll('.w > span'), { yPercent: 115, stagger: 0.07, duration: 1.1, ease: 'expo.out', scrollTrigger: { scroller: root, trigger: h, start: 'top 86%' } });
      root.querySelectorAll('.person').forEach((p, i) => {
        gsap.fromTo(p, { y: 60 + (i % 3) * 50 }, { y: (i % 3) * -28, ease: 'none', scrollTrigger: { scroller: root, trigger: p, start: 'top bottom', end: 'bottom top', scrub: 0.6 } });
        gsap.fromTo(p.querySelector('.shot > *'), { scale: 1.22 }, { scale: 1, ease: 'none', scrollTrigger: { scroller: root, trigger: p, start: 'top bottom', end: 'bottom top', scrub: 0.6 } });
      });
    }, root);
    undo.push(() => ctx.revert());

    const seen = new IntersectionObserver(([e]) => { onStage = e.isIntersecting; update(); }, { root });
    seen.observe(stage);
    const sized = new ResizeObserver(() => { s.resize(); ScrollTrigger.refresh(); });
    sized.observe(stage);
    undo.push(() => seen.disconnect(), () => sized.disconnect());
    on(document, 'visibilitychange', update);

    /* Pointer and finger */
    const where = (e: PointerEvent) => {
      const r = stage.getBoundingClientRect();
      return [((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1)] as const;
    };
    on(root, 'pointermove', (e: PointerEvent) => {
      const [x, y] = where(e);
      s.setPointer(Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y)));
      if (e.pointerType === 'mouse' && onStage) {
        const id = e.target === canvas ? s.hit(x, y) : null;
        s.setHover(id);
        canvas.style.cursor = id ? 'pointer' : '';
      }
    }, { passive: true });
    on(canvas, 'click', (e: PointerEvent) => {
      const id = s.hit(...where(e));
      if (id) o.onPlace(id);
    });

    const ring = root.querySelector<HTMLElement>('.ring');
    if (ring) undo.push(turnRing(ring, root, gsap.ticker));
    root.querySelectorAll<HTMLElement>('.person').forEach((p) => {
      const shot = p.querySelector<HTMLElement>('.shot')!;
      const rx = gsap.quickTo(shot, 'rotationX', { duration: 0.6, ease: 'power3' }), ry = gsap.quickTo(shot, 'rotationY', { duration: 0.6, ease: 'power3' });
      on(p, 'pointermove', (e: PointerEvent) => {
        const r = p.getBoundingClientRect();
        ry(((e.clientX - r.left) / r.width - 0.5) * 16);
        rx(((e.clientY - r.top) / r.height - 0.5) * -12);
      });
      on(p, 'pointerleave', () => { rx(0); ry(0); });
    });

    canvas.addEventListener('webglcontextlost', () => { if (!over) o.onFail(); }, { once: true });
    stage.classList.add('on');
    undo.push(() => stage.classList.remove('on'));
    update();
    ScrollTrigger.refresh();
  } catch (e) {
    console.warn('3D home not available', e);
    if (!over) { motion.dispose(); o.onFail(); }
  }
  return motion;
}

type Ticker = { add: (f: (time: number, dt: number) => void) => unknown; remove: (f: (time: number, dt: number) => void) => void };

/** A drum of photos: drag it, or let scrolling push it. It keeps turning for a moment, like the real thing. */
function turnRing(ring: HTMLElement, root: HTMLElement, ticker: Ticker): () => void {
  const drum = ring.querySelector<HTMLElement>('.drum')!;
  const items = [...drum.children] as HTMLElement[];
  const step = 360 / items.length;
  let radius = 0, angle = 0, v = -7, down: { x: number; id: number } | null = null, moved = 0, seen = false, before = root.scrollTop, focused = false;
  const place = () => {
    radius = Math.round((items[0].offsetWidth * 1.1) / 2 / Math.tan(Math.PI / items.length));
    items.forEach((a, i) => { a.style.transform = `rotateY(${i * step}deg) translateZ(${radius}px)`; });
  };
  const tick = (_: number, ms: number) => {
    if (!seen) { before = root.scrollTop; return; }
    const dt = Math.min(0.05, ms / 1000);
    const pushed = root.scrollTop - before;
    before = root.scrollTop;
    if (!down && !focused) {
      v += pushed * -0.35;
      v += (-7 - v) * Math.min(1, dt * 1.6); // settles into a slow turn
      angle += v * dt;
    }
    drum.style.transform = `translateZ(${-radius}px) rotateX(-5deg) rotateY(${angle}deg)`;
    items.forEach((a, i) => {
      const front = Math.cos(((i * step + angle) * Math.PI) / 180);
      a.style.setProperty('--dim', String(Math.min(0.78, Math.max(0, 0.72 - front * 0.8))));
      a.style.pointerEvents = front > 0.35 ? 'auto' : 'none';
    });
  };
  const press = (e: PointerEvent) => { down = { x: e.clientX, id: e.pointerId }; moved = 0; v = 0; };
  const move = (e: PointerEvent) => {
    if (!down || e.pointerId !== down.id) return;
    const dx = e.clientX - down.x;
    down.x = e.clientX;
    moved += Math.abs(dx);
    const turn = (dx / radius) * 57.3;
    angle += turn;
    v = v * 0.7 + turn * 60 * 0.3;
  };
  const release = () => { down = null; setTimeout(() => { moved = 0; }, 0); }; // after the click that ends a drag
  const click = (e: MouseEvent) => { if (moved > 8) { e.preventDefault(); e.stopPropagation(); } };
  // With the keyboard, the chosen photo turns to the front and waits.
  const focus = (e: FocusEvent) => {
    const a = e.target as HTMLElement;
    if (!a.matches(':focus-visible')) return;
    focused = true;
    angle = -items.indexOf(a) * step;
    ring.scrollLeft = 0;
  };
  const blur = () => { focused = false; };
  const look = new IntersectionObserver(([e]) => { seen = e.isIntersecting; }, { root, rootMargin: '10%' });
  look.observe(ring);
  const size = new ResizeObserver(place);
  size.observe(ring);
  place();
  ticker.add(tick);
  ring.addEventListener('pointerdown', press);
  window.addEventListener('pointermove', move, { passive: true });
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  ring.addEventListener('click', click, true);
  ring.addEventListener('focusin', focus);
  ring.addEventListener('focusout', blur);
  return () => {
    ticker.remove(tick);
    look.disconnect(); size.disconnect();
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', release);
    window.removeEventListener('pointercancel', release);
    ring.removeEventListener('pointerdown', press);
    ring.removeEventListener('click', click, true);
    ring.removeEventListener('focusin', focus);
    ring.removeEventListener('focusout', blur);
  };
}
