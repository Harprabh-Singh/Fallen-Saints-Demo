"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from "react";
import { WORLDS } from "@/lib/collections";
import { inr } from "@/lib/pieces";

type View = "shirt" | "model";
type Side = "front" | "back";
type Point = [number, number];

// The 40-frame turn film is laid out in eight columns.
const COLUMNS = 8;
const ROWS = 5;
const LAST = COLUMNS * ROWS - 1;
const LENS_ZOOM = 2.6;

type Art = {
  /** Which flat photo shows which side: catalogue/<id>.avif holds the art side. */
  flat: Record<Side, string>;
  /** The side the page opens on: always the one with the artwork. */
  opens: Side;
  /** Where the loose thread leaves the garment, as fractions of each image box. */
  thread: { shirt: Record<Side, Point>; model: Point };
  /** Halo centre (x, y) and width, as fractions of each image box. */
  halo: { shirt: [number, number, number]; model: [number, number, number] };
  /** Model photo aspect ratio. */
  ratio: number;
  /** Where the look-closer lens rests before a mouse moves it. */
  lens: Point;
};

const flat = (id: string, artOnFront: boolean) => artOnFront
  ? { front: "/catalogue/" + id, back: "/catalogue/" + id + "-reverse" }
  : { front: "/catalogue/" + id + "-reverse", back: "/catalogue/" + id };

const SHIRT_HALO: [number, number, number] = [.5, -.012, .3];

const ART: Record<string, Art> = {
  "bad-influence": { flat: flat("bad-influence", true), opens: "front", ratio: .5625, lens: [.68, .41],
    thread: { shirt: { front: [.81, .15], back: [.8, .13] }, model: [.764, .347] },
    halo: { shirt: SHIRT_HALO, model: [.527, .035, .32] } },
  "good-intentions": { flat: flat("good-intentions", false), opens: "back", ratio: 2 / 3, lens: [.42, .42],
    thread: { shirt: { front: [.79, .13], back: [.8, .13] }, model: [.8, .4] },
    halo: { shirt: SHIRT_HALO, model: [.5, .04, .3] } },
  "patron-of-nothing": { flat: flat("patron-of-nothing", false), opens: "back", ratio: 2 / 3, lens: [.5, .45],
    thread: { shirt: { front: [.79, .13], back: [.8, .12] }, model: [.8, .4] },
    halo: { shirt: SHIRT_HALO, model: [.5, .07, .28] } },
  "afterlife": { flat: flat("afterlife", false), opens: "back", ratio: 2 / 3, lens: [.48, .42],
    thread: { shirt: { front: [.9, .12], back: [.8, .12] }, model: [.8, .4] },
    halo: { shirt: SHIRT_HALO, model: [.506, .025, .3] } },
};

/** AVIF first, WebP for older phones without AVIF support. */
function Picture({ base, alt = "", className, priority }: { base: string; alt?: string; className?: string; priority?: boolean }) {
  return <picture className={className}>
    <source type="image/avif" srcSet={base + ".avif"} />
    <img src={base + ".webp"} alt={alt} draggable={false} decoding="async" fetchPriority={priority ? "high" : "auto"} />
  </picture>;
}

function rectIn(el: Element, origin: DOMRect) {
  const r = el.getBoundingClientRect();
  return { x: r.left - origin.left, y: r.top - origin.top, w: r.width, h: r.height };
}

const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const easeInOut = (k: number) => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
const easeOut = (k: number) => 1 - Math.pow(1 - k, 3);

/** Lengths along the thread where each stop starts and ends. */
type Stops = { halo: Point; lens: Point; total: number };
/** Stray further than this from the thread and the dot loses its grip and stays put. */
const GRIP = 70;
/** The thread stretches where it is grabbed: how far the bend reaches along it, and how far it gives (desktop, phone). */
const REACH = 120;
const GIVE = { wide: 64, phone: 42 };
/** How much of a bend shows at a given length along the thread: strongest at the grab, pinned at both ends. */
const weight = (at: number, grab: number, total: number) => Math.exp(-(((at - grab) / REACH) ** 2)) * Math.max(0, Math.min(1, at / 70, (total - at) / 70));

export function PieceHero({ index, buyLabel, onBuy, onInspect, onComplete }: {
  index: number; buyLabel: string; onBuy: () => void; onInspect: (src: string, alt: string) => void;
  /** Called once the dot has been pulled all the way along the thread. */
  onComplete?: () => void;
}) {
  const { piece, collectionLabel } = WORLDS[index];
  const art = ART[piece.id] ?? ART["bad-influence"];
  const hasFilm = piece.id === "bad-influence";
  const [view, setView] = useState<View>("shirt");
  const [side, setSide] = useState<Side>(art.opens);
  const [frame, setFrame] = useState(art.opens === "back" ? LAST : 0);
  const [fetchFrames, setFetchFrames] = useState(false);
  const [ready, setReady] = useState(false);
  const [pull, setPull] = useState<Point | null>(null);

  const hero = useRef<HTMLElement>(null);
  const shirtBox = useRef<HTMLDivElement>(null);
  const modelBox = useRef<HTMLDivElement>(null);
  const lens = useRef<HTMLButtonElement>(null);
  const cta = useRef<HTMLButtonElement>(null);
  const thread = useRef<SVGPathElement>(null);
  const glow = useRef<SVGPathElement>(null);
  const lit = useRef<SVGPathElement>(null);
  const litGlow = useRef<SVGPathElement>(null);
  const probe = useRef<SVGPathElement>(null);
  const bead = useRef<SVGGElement>(null);
  const hit = useRef<SVGPathElement>(null);
  const position = useRef(frame);
  const animation = useRef(0);
  /** A press on the picture: "wait" until it either moves (a swipe) or stays still long enough (a hold, then a turn). */
  const drag = useRef<{ id: number; x: number; y: number; width: number; span: number; mode: "wait" | "slide" | "turn"; lastX: number; lastT: number; speed: number; from: number; timer: number } | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  /** Where the gallery track sits: 0 shows the shirt, 1 the model; in between while a finger drags it. */
  const slid = useRef(0);
  const slideTimer = useRef(0);
  const gliding = useRef(false);

  /* ---------- pulling the thread: a bead runs tear → halo → lens → buy ---------- */
  const stops = useRef<Stops | null>(null);
  const pulled = useRef(0);
  const pullFrame = useRef(0);
  const rewind = useRef(0);
  const hint = useRef(0);
  const hinted = useRef(false);
  const tug = useRef<{ id: number; x: number; y: number; moved: number } | null>(null);
  const tugged = useRef(false);
  const [ox, oy] = art.lens;
  const completed = useRef(onComplete);
  useEffect(() => { completed.current = onComplete; });

  /* ---------- a springy thread: grab it anywhere, stretch it a little, it wobbles back ---------- */
  const shape = useRef<{ xs: Float32Array; ys: Float32Array; step: number; d: string } | null>(null);
  const bend = useRef({ dx: 0, dy: 0, at: 0 });
  const pluck = useRef<{ id: number; x: number; y: number; at: number } | null>(null);
  const wobble = useRef(0);

  const place = useCallback((t: number) => {
    const s = stops.current, path = thread.current, root = hero.current;
    pulled.current = t = Math.max(0, Math.min(1, t));
    if (!s || !path || !root || !bead.current || !lit.current || !litGlow.current) return;
    const at = t * s.total, p = path.getPointAtLength(at);
    bead.current.setAttribute("transform", `translate(${p.x.toFixed(1)},${p.y.toFixed(1)})`);
    lit.current.style.strokeDashoffset = litGlow.current.style.strokeDashoffset = String(s.total - at);
    const stage = t >= 1 ? "end" : at >= s.lens[0] && at <= s.lens[1] ? "lens" : at >= s.halo[0] && at <= s.halo[1] ? "halo" : t > 0 ? "on" : "";
    // While the bead wraps the lens, the lens sweeps across the print.
    if (lens.current && stage === "lens") lens.current.style.setProperty("--lx", (.18 + .64 * (at - s.lens[0]) / (s.lens[1] - s.lens[0])).toFixed(3));
    else if (lens.current && root.dataset.pull === "lens") { lens.current.style.setProperty("--lx", String(ox)); lens.current.style.setProperty("--ly", String(oy)); }
    if (root.dataset.pull !== stage) root.dataset.pull = stage;
  }, [ox, oy]);

  const run = useCallback((to: number, duration: number, ease: (k: number) => number, done?: () => void) => {
    cancelAnimationFrame(pullFrame.current);
    const from = pulled.current;
    if (reducedMotion() || duration <= 0 || from === to) { place(to); done?.(); return; }
    const start = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / duration);
      place(from + (to - from) * ease(k));
      if (k < 1) pullFrame.current = requestAnimationFrame(step); else done?.();
    };
    pullFrame.current = requestAnimationFrame(step);
  }, [place]);

  // The bead lands in the button's dot: the whole thread is lit, the button gives a tug, then the thread winds back for another go.
  const land = useCallback(() => {
    clearTimeout(rewind.current);
    if (!reducedMotion()) cta.current?.animate([{ transform: "scale(1)" }, { transform: "scale(1.12)", offset: .3 }, { transform: "scale(1)" }],
      { duration: 800, easing: "cubic-bezier(.3,1.4,.5,1)" });
    rewind.current = window.setTimeout(() => run(0, 1300, easeInOut), 2600);
    window.setTimeout(() => completed.current?.(), reducedMotion() ? 0 : 650);
  }, [run]);

  // Redraw the thread pushed by (dx, dy) around the grab point; at rest it goes back to its exact curves.
  const bendTo = useCallback((dx: number, dy: number, grab: number) => {
    const sh = shape.current, st = stops.current, paths = [glow.current, thread.current, lit.current, litGlow.current];
    if (!sh || !st || !paths.every(Boolean)) return;
    const still = Math.abs(dx) < .3 && Math.abs(dy) < .3;
    bend.current = still ? { dx: 0, dy: 0, at: grab } : { dx, dy, at: grab };
    let d = sh.d;
    if (!still) {
      d = "";
      for (let i = 0; i < sh.xs.length; i++) {
        const w = weight(i * sh.step, grab, st.total);
        d += (i ? "L" : "M") + (sh.xs[i] + dx * w).toFixed(1) + "," + (sh.ys[i] + dy * w).toFixed(1);
      }
    }
    for (const p of paths) p!.setAttribute("d", d);
    // A bent thread is a touch longer than the dash that drew it in, so drop the dash until it settles.
    glow.current!.style.strokeDasharray = thread.current!.style.strokeDasharray = still ? String(st.total) : "none";
    place(pulled.current);
  }, [place]);

  const pinch = (e: PointerEvent<SVGPathElement>) => {
    if (!e.isPrimary || e.button !== 0 || !shape.current || !hero.current) return;
    cancelAnimationFrame(wobble.current);
    const o = hero.current.getBoundingClientRect(), x = e.clientX - o.left, y = e.clientY - o.top;
    const { xs, ys, step } = shape.current;
    let nearest = 0, best = Infinity;
    for (let i = 0; i < xs.length; i++) {
      const gap = (xs[i] - x) ** 2 + (ys[i] - y) ** 2;
      if (gap < best) { best = gap; nearest = i; }
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    pluck.current = { id: e.pointerId, x: e.clientX, y: e.clientY, at: nearest * step };
    hero.current.setAttribute("data-plucking", "");
  };
  const stretch = (e: PointerEvent<SVGPathElement>) => {
    const g = pluck.current;
    if (!g || g.id !== e.pointerId) return;
    let dx = e.clientX - g.x, dy = e.clientY - g.y;
    // It gives a little, then less and less: never more than GIVE however far you drag.
    const far = Math.hypot(dx, dy), give = (hero.current?.clientWidth ?? 1000) <= 760 ? GIVE.phone : GIVE.wide;
    if (far > 0) { const k = give * Math.tanh(far / give) / far; dx *= k; dy *= k; }
    bendTo(dx, dy, g.at);
  };
  const spring = (e: PointerEvent<SVGPathElement>) => {
    const g = pluck.current;
    if (!g || g.id !== e.pointerId) return;
    pluck.current = null;
    hero.current?.removeAttribute("data-plucking");
    const { dx, dy, at } = bend.current;
    if (reducedMotion()) { bendTo(0, 0, at); return; }
    const start = performance.now();
    const step = (now: number) => {
      const t = (now - start) / 1000, k = Math.exp(-t * 5.2) * Math.cos(t * Math.PI * 2 * 3.3);
      if (t > 1.5) { bendTo(0, 0, at); return; }
      bendTo(dx * k, dy * k, at);
      wobble.current = requestAnimationFrame(step);
    };
    wobble.current = requestAnimationFrame(step);
  };
  // Touching the thread on a phone plucks it instead of scrolling the page.
  useEffect(() => {
    const h = hit.current;
    if (!h) return;
    const hold = (e: TouchEvent) => e.preventDefault();
    h.addEventListener("touchstart", hold, { passive: false });
    return () => h.removeEventListener("touchstart", hold);
  }, []);

  // The dot slides a little way along the thread and back: a cue that it is meant to be pulled along.
  const nudge = useCallback((then?: () => void) => run(.09, 420, easeOut, () => run(0, 650, easeInOut, then)), [run]);

  const beckon = useCallback(() => {
    clearTimeout(hint.current);
    if (hinted.current || reducedMotion()) return;
    hinted.current = true;
    hint.current = window.setTimeout(() => nudge(() => { hint.current = window.setTimeout(() => nudge(), 260); }), 1900);
  }, [nudge]);

  const resetPull = useCallback(() => {
    cancelAnimationFrame(pullFrame.current);
    clearTimeout(rewind.current);
    clearTimeout(hint.current);
    tug.current = null;
    place(0);
  }, [place]);
  useEffect(() => () => { cancelAnimationFrame(pullFrame.current); cancelAnimationFrame(wobble.current); clearTimeout(rewind.current); clearTimeout(hint.current); }, []);

  const grab = (e: PointerEvent<HTMLButtonElement>) => {
    if (!e.isPrimary || e.button !== 0) return;
    cancelAnimationFrame(pullFrame.current);
    clearTimeout(rewind.current);
    clearTimeout(hint.current);
    hinted.current = true;
    tugged.current = false;
    e.currentTarget.setPointerCapture(e.pointerId);
    tug.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 };
    hero.current?.setAttribute("data-pulling", "");
  };
  // The dot follows the cursor along the thread, a short stretch at a time: it moves to the point the cursor is
  // closest to within a little way either side of where it is now, so the only way to the end is to trace the whole thread.
  const haul = (e: PointerEvent<HTMLButtonElement>) => {
    const g = tug.current, sh = shape.current, st = stops.current, root = hero.current;
    if (!g || g.id !== e.pointerId || !sh || !st || !root) return;
    const step = Math.hypot(e.clientX - g.x, e.clientY - g.y);
    g.moved += step; g.x = e.clientX; g.y = e.clientY;
    if (g.moved < 6) return;
    tugged.current = true;
    const o = root.getBoundingClientRect(), x = e.clientX - o.left, y = e.clientY - o.top;
    const gap = (i: number) => (sh.xs[i] - x) ** 2 + (sh.ys[i] - y) ** 2;
    const now = Math.round(pulled.current * st.total / sh.step), reach = Math.ceil((step * 1.6 + 36) / sh.step);
    let i = now;
    for (let j = Math.max(0, now - reach); j <= Math.min(sh.xs.length - 1, now + reach); j++) if (gap(j) < gap(i)) i = j;
    if (gap(i) > GRIP * GRIP) return;
    place(i * sh.step / st.total);
    if (pulled.current >= .995) { tug.current = null; root.removeAttribute("data-pulling"); run(1, 120, easeOut, land); }
  };
  const letGo = (e: PointerEvent<HTMLButtonElement>) => {
    const g = tug.current;
    if (!g || g.id !== e.pointerId) return;
    tug.current = null;
    hero.current?.removeAttribute("data-pulling");
    // A tap: the click nudges a resting dot; a dot caught part-way (or at the end) slides home.
    if (g.moved < 6) { if (pulled.current > 0) run(0, 450 + 900 * pulled.current, easeOut); return; }
    // Only the last few millimetres finish on their own; let go any earlier and the thread slides back.
    if (pulled.current >= .95) run(1, 220, easeOut, land);
    else run(0, 450 + 900 * pulled.current, easeOut);
  };
  const press = (e: MouseEvent<HTMLButtonElement>) => {
    if (tugged.current) { tugged.current = false; return; }
    clearTimeout(rewind.current);
    clearTimeout(hint.current);
    hinted.current = true;
    // A tap or click only nudges the dot; it has to be pulled along by hand.
    if (e.detail > 0) { if (pulled.current === 0) nudge(); return; }
    // From the keyboard (Enter or Space), it runs the whole way on its own.
    if (pulled.current >= 1) run(0, 1300, easeInOut);
    else run(1, 2100 * (1 - pulled.current), easeInOut, land);
  };

  /* ---------- the thread: tear → halo → lens → buy ---------- */
  const anchorSide: Side = view === "shirt" ? side : "front";
  const route = useCallback((animate: boolean) => {
    const root = hero.current, box = (view === "shirt" ? shirtBox : modelBox).current;
    if (!root || !box || !lens.current || !cta.current || !thread.current || !glow.current || !lit.current || !litGlow.current || !probe.current || !hit.current) return;
    const o = root.getBoundingClientRect();
    const b = rectIn(box, o), l = rectIn(lens.current, o), c = rectIn(cta.current, o);
    if (!b.w || !l.w || !c.w) return;
    // The gallery may still be sliding: place the thread where this picture will come to rest.
    if (track.current && stage.current) {
      const t = track.current.getBoundingClientRect(), g = stage.current.getBoundingClientRect();
      b.x += (view === "model" ? -g.width : 0) - (t.left - g.left);
    }
    const [sx, sy] = view === "shirt" ? art.thread.shirt[anchorSide] : art.thread.model;
    const [hx0, hy0, hw] = art.halo[view];
    const S: Point = [b.x + b.w * sx, b.y + b.h * sy];
    const rx = b.w * hw / 2, ry = Math.max(7, rx * .2);
    const hx = b.x + b.w * hx0, hy = b.y + b.h * hy0;
    const lx = l.x + l.w / 2, ly = l.y + l.h / 2, r = l.w / 2 + Math.max(8, l.w * .06);
    const LL: Point = [lx - r, ly], LB: Point = [lx, ly + r], LR: Point = [lx + r, ly];
    const f = (n: number) => n.toFixed(1);
    const start = [
      `M${f(S[0])},${f(S[1])}`,
      `C${f(S[0] + 34)},${f(S[1] - 30)} ${f(hx + rx + 46)},${f(hy + ry + 40)} ${f(hx + rx)},${f(hy)}`,
      `A${f(rx)},${f(ry)} 0 1 0 ${f(hx - rx)},${f(hy)}`,
      `A${f(rx)},${f(ry)} 0 1 0 ${f(hx + rx)},${f(hy)}`,
    ];
    let rest: string[];
    if (o.width <= 760) {
      // Phone: lens sits above the halo, buy bar is pinned below. Loop over the lens, then drop down the right edge.
      const E: Point = [c.x + c.w * .78, c.y - 3], dy = E[1] - LR[1];
      rest = [
        `C${f(hx + rx + 30)},${f(hy - 10)} ${f(LL[0] - 6)},${f(LL[1] + r * .9)} ${f(LL[0])},${f(LL[1])}`,
        `A${f(r)},${f(r)} 0 0 1 ${f(LR[0])},${f(LR[1])}`,
        `C${f(LR[0] + 4)},${f(LR[1] + dy * .45)} ${f(E[0] + 30)},${f(E[1] - dy * .3)} ${f(E[0])},${f(E[1])}`,
      ];
    } else {
      // Desktop: arc over to the lens, wrap under it, and come in to the button from the left.
      const E: Point = [c.x - 3, c.y + c.h / 2], dy = Math.abs(E[1] - LB[1]);
      rest = [
        `C${f(hx + rx + (LL[0] - hx - rx) * .55)},${f(Math.min(hy, LL[1]) - 70)} ${f(LL[0])},${f(LL[1] - r * 1.1)} ${f(LL[0])},${f(LL[1])}`,
        `A${f(r)},${f(r)} 0 0 0 ${f(LB[0])},${f(LB[1])}`,
        `C${f(LB[0] - r * 1.1)},${f(LB[1] + dy * .45)} ${f(E[0] - 90)},${f(E[1] - 20)} ${f(E[0])},${f(E[1])}`,
      ];
    }
    const d = [...start, ...rest].join(" ");
    cancelAnimationFrame(wobble.current);
    pluck.current = null;
    bend.current = { dx: 0, dy: 0, at: 0 };
    for (const p of [glow.current, thread.current, lit.current, litGlow.current, hit.current]) p.setAttribute("d", d);
    const length = thread.current.getTotalLength();
    // Points every ~6px along the thread, for bending it.
    const count = Math.max(2, Math.ceil(length / 6)), every = length / (count - 1);
    const xs = new Float32Array(count), ys = new Float32Array(count);
    for (let i = 0; i < count; i++) { const p = thread.current.getPointAtLength(i * every); xs[i] = p.x; ys[i] = p.y; }
    shape.current = { xs, ys, step: every, d };
    for (const p of [glow.current, thread.current]) {
      p.style.strokeDasharray = String(length);
      p.getAnimations().forEach(a => a.cancel());
      if (animate && !reducedMotion()) {
        p.animate([{ strokeDashoffset: length }, { strokeDashoffset: 0 }], { duration: 1700, easing: "cubic-bezier(.7,0,.2,1)", fill: "both" });
      } else p.style.strokeDashoffset = "0";
    }
    lit.current.style.strokeDasharray = litGlow.current.style.strokeDasharray = String(length);
    const measure = (parts: string[]) => { probe.current!.setAttribute("d", parts.join(" ")); return probe.current!.getTotalLength(); };
    stops.current = {
      halo: [measure(start.slice(0, 2)), measure(start)],
      lens: [measure([...start, rest[0]]), measure([...start, ...rest.slice(0, 2)])],
      total: length,
    };
    if (animate) { resetPull(); beckon(); } else place(pulled.current);
    setPull(S);
  }, [anchorSide, art, beckon, place, resetPull, view]);

  // Redraw (with the pull animation) whenever the thread's anchor moves: first paint, view swap, shirt flip.
  useEffect(() => {
    const raf = requestAnimationFrame(() => route(true));
    return () => cancelAnimationFrame(raf);
  }, [route]);

  useEffect(() => {
    const root = hero.current;
    if (!root) return;
    let raf = 0;
    const again = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => route(false)); };
    const observer = new ResizeObserver(again);
    observer.observe(root);
    if (cta.current) observer.observe(cta.current);
    void document.fonts?.ready.then(again);
    return () => { observer.disconnect(); cancelAnimationFrame(raf); };
  }, [route]);

  /* ---------- turning: hold, then drag. The flat shirt (and a model without a film) flips under the finger; the film model scrubs ---------- */
  const opensAt = art.opens === "back" ? 180 : 0;
  const shirtFlip = useRef<HTMLDivElement>(null);
  const modelFlip = useRef<HTMLDivElement>(null);
  const angles = useRef<Record<View, number>>({ shirt: opensAt, model: opensAt });
  const turnTimer = useRef(0);
  useEffect(() => () => clearTimeout(turnTimer.current), []);
  const setAngle = (v: View, deg: number, ease: boolean) => {
    angles.current[v] = deg;
    const el = (v === "shirt" ? shirtFlip : modelFlip).current;
    if (!el) return;
    el.style.transition = ease && !reducedMotion() ? "transform .6s cubic-bezier(.2,.8,.2,1)" : "none";
    el.style.transform = `rotateY(${deg}deg)`;
  };
  const sideAt = (deg: number): Side => ((Math.round(deg / 180) % 2) + 2) % 2 === 1 ? "back" : "front";
  const filmTurns = (v: View) => v === "model" && hasFilm && ready;

  const paint = useCallback((value: number) => {
    position.current = Math.max(0, Math.min(LAST, value));
    setFrame(Math.round(position.current));
  }, []);
  const stop = useCallback(() => cancelAnimationFrame(animation.current), []);
  useEffect(() => stop, [stop]);

  const turnTo = useCallback((to: Side) => {
    setSide(to);
    stop();
    const target = to === "front" ? 0 : LAST;
    const from = position.current;
    if (view !== "model" || !hasFilm || !ready || from === target || reducedMotion()) { paint(target); return; }
    const start = performance.now(), duration = 760 * Math.abs(target - from) / LAST;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      paint(from + (target - from) * (t * t * (3 - 2 * t)));
      if (t < 1) animation.current = requestAnimationFrame(step);
    };
    animation.current = requestAnimationFrame(step);
  }, [hasFilm, paint, ready, stop, view]);

  // Turn the picture in view to a side (keyboard), the short way round.
  const turn = (to: Side) => {
    if (filmTurns(view)) { turnTo(to); return; }
    const now = angles.current[view];
    let target = Math.round(now / 180) * 180;
    if (sideAt(target) !== to) target += now >= target ? 180 : -180;
    setAngle(view, target, true);
    setSide(to);
  };

  /* ---------- the gallery: swipe, drag or trackpad-scroll between the shirt and the model ---------- */
  // Past either end the track gives a little and no more.
  const band = (p: number) => p < 0 ? p * .25 : p > 1 ? 1 + (p - 1) * .25 : p;
  const setTrack = (p: number) => {
    slid.current = p;
    if (track.current) track.current.style.transform = `translate3d(${(-p * 100).toFixed(3)}%,0,0)`;
  };
  // Glide to a picture; the thread hides while the gallery moves and draws itself back in when it lands.
  const glide = useCallback((to: number) => {
    const t = track.current, root = hero.current;
    if (!t || !root) return;
    root.removeAttribute("data-dragging");
    // Already there (or already on its way there): nothing to start.
    if (slid.current === to) { if (!gliding.current) root.removeAttribute("data-sliding"); return; }
    clearTimeout(slideTimer.current);
    root.setAttribute("data-sliding", "");
    slid.current = to;
    gliding.current = true;
    t.style.transform = `translate3d(${-to * 100}%,0,0)`;
    const done = () => {
      clearTimeout(slideTimer.current);
      t.removeEventListener("transitionend", done);
      gliding.current = false;
      root.removeAttribute("data-sliding");
    };
    t.addEventListener("transitionend", done);
    slideTimer.current = window.setTimeout(done, reducedMotion() ? 0 : 750);
  }, []);
  useEffect(() => { glide(view === "model" ? 1 : 0); }, [glide, view]);
  useEffect(() => () => clearTimeout(slideTimer.current), []);

  // A quick swipe moves the gallery. Hold still for a moment first, and the same drag turns the picture instead.
  const HOLD = 260;
  const begin = (e: PointerEvent<HTMLDivElement>) => {
    if (!e.isPrimary || e.button !== 0) return;
    const el = e.currentTarget, id = e.pointerId, at = view;
    // How far a drag has to go for a half turn: the picture's width, not the whole (wide) stage.
    const g = { id, x: e.clientX, y: e.clientY, width: el.clientWidth, span: Math.min(el.clientWidth, 520), mode: "wait" as "wait" | "slide" | "turn", lastX: e.clientX, lastT: e.timeStamp, speed: 0, from: 0, timer: 0 };
    g.timer = window.setTimeout(() => {
      if (drag.current !== g || g.mode !== "wait") return;
      g.mode = "turn";
      stop();
      clearTimeout(turnTimer.current);
      g.from = filmTurns(at) ? position.current : angles.current[at];
      try { el.setPointerCapture(id); } catch { /* the pointer already left */ }
      hero.current?.setAttribute("data-holding", "");
      hero.current?.setAttribute("data-sliding", "");
      const nav = navigator as Navigator & { userActivation?: { hasBeenActive: boolean } };
      if (nav.userActivation?.hasBeenActive) nav.vibrate?.(8);
    }, HOLD);
    drag.current = g;
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    look(e);
    const g = drag.current;
    if (!g || g.id !== e.pointerId) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    const dt = Math.max(1, e.timeStamp - g.lastT);
    g.speed = .7 * ((e.clientX - g.lastX) / dt) + .3 * g.speed;
    g.lastX = e.clientX; g.lastT = e.timeStamp;
    if (g.mode === "wait") {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
      clearTimeout(g.timer);
      // Mostly vertical: it's a page scroll, let it be.
      if (Math.abs(dy) > Math.abs(dx)) { drag.current = null; return; }
      g.mode = "slide";
      e.currentTarget.setPointerCapture(e.pointerId);
      hero.current?.setAttribute("data-dragging", "");
      hero.current?.setAttribute("data-sliding", "");
    }
    if (g.mode === "slide") setTrack(band((view === "model" ? 1 : 0) - dx / g.width)); // the picture follows the finger
    else if (filmTurns(view)) {
      // The film only runs between front and back, so a drag either way turns her towards the other side.
      const k = Math.abs(dx) * LAST / (g.span * .68);
      paint(g.from < LAST / 2 ? g.from + k : g.from - k);
    }
    else setAngle(view, g.from + dx / g.span * 200, false); // the flip follows the finger
  };
  const end = (e: PointerEvent<HTMLDivElement>) => {
    const g = drag.current;
    if (!g || g.id !== e.pointerId) return;
    drag.current = null;
    clearTimeout(g.timer);
    hero.current?.removeAttribute("data-holding");
    if (g.mode === "slide") {
      const dx = e.clientX - g.x, from = view === "model" ? 1 : 0;
      // A fifth of the way across, or a quick flick, moves to the next picture; anything less settles back.
      let to = from;
      if (dx < -g.width * .2 || g.speed < -.45) to = 1;
      else if (dx > g.width * .2 || g.speed > .45) to = 0;
      if (to !== from) switchView(to === 1 ? "model" : "shirt");
      glide(to);
    } else if (g.mode === "turn") {
      // Settle on whichever side is nearer, or carry on round with a flick.
      if (filmTurns(view)) {
        let to: Side = position.current >= LAST / 2 ? "back" : "front";
        // A flick that's still moving outwards carries her all the way round.
        if (Math.abs(g.speed) > .5 && Math.sign(g.speed) === Math.sign(e.clientX - g.x)) to = g.from < LAST / 2 ? "back" : "front";
        turnTo(to);
      } else if (view === "model" && hasFilm) {
        // The film is still loading: a long enough drag swaps to the other still.
        if (Math.abs(e.clientX - g.x) > g.span * .15) turnTo(side === "front" ? "back" : "front");
      } else {
        const now = angles.current[view];
        let target = Math.round(now / 180) * 180;
        if (Math.abs(g.speed) > .5) target = (g.speed > 0 ? Math.ceil(now / 180) : Math.floor(now / 180)) * 180;
        setAngle(view, target, true);
        setSide(sideAt(target));
      }
      turnTimer.current = window.setTimeout(() => hero.current?.removeAttribute("data-sliding"), 650);
    }
  };

  // Two-finger swipes on a trackpad move the gallery too, without the browser treating them as back/forward.
  const go = useRef<(to: View) => void>(() => {});
  useEffect(() => {
    const s = stage.current;
    if (!s) return;
    let sum = 0, idle = 0, quietUntil = 0;
    const wheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      if (e.timeStamp < quietUntil) return;
      const from = hero.current?.dataset.view === "model" ? 1 : 0, width = s.clientWidth || 1;
      sum += e.deltaX;
      hero.current?.setAttribute("data-dragging", "");
      hero.current?.setAttribute("data-sliding", "");
      setTrack(band(from + sum / width));
      clearTimeout(idle);
      if (Math.abs(sum) > width * .2) {
        const to = sum > 0 ? 1 : 0;
        sum = 0;
        quietUntil = e.timeStamp + 800; // let the trackpad's momentum die down
        if (to !== from) go.current(to === 1 ? "model" : "shirt");
        glide(to);
      } else idle = window.setTimeout(() => { sum = 0; glide(from); }, 180);
    };
    s.addEventListener("wheel", wheel, { passive: false });
    return () => { s.removeEventListener("wheel", wheel); clearTimeout(idle); };
  }, [glide]);

  /* ---------- look closer: the lens follows a mouse over the shirt ---------- */
  const look = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || view !== "shirt" || !shirtBox.current || !lens.current) return;
    const r = shirtBox.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    if (x < 0 || x > 1 || y < 0 || y > 1) return;
    lens.current.style.setProperty("--lx", x.toFixed(3));
    lens.current.style.setProperty("--ly", y.toFixed(3));
  };

  const switchView = (to: View) => {
    if (to === view) return;
    // The picture coming in shows the same side as the one going out.
    setAngle(to, side === "back" ? 180 : 0, false);
    if (to === "model") {
      paint(side === "front" ? 0 : LAST);
      // Only fetch the heavy turn film once someone actually opens the model view.
      const network = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
      if (hasFilm && !network?.saveData) setFetchFrames(true);
    }
    setView(to);
  };
  useEffect(() => { go.current = switchView; });
  const filmVisible = view === "model" && hasFilm && ready && frame > 0 && frame < LAST;
  const lensSrc = art.flat[side];
  const modelSide = frame >= LAST / 2 ? "back" : "front";

  return <section ref={hero} className="pd-hero" data-view={view} data-side={side} aria-label={piece.name + " product view"}>
    <div className="pd-glow" aria-hidden />
    {hasFilm ? <Picture className="pd-motif" base="/catalogue/sleeves/crescent" /> :
      <Picture className="pd-print-motif" base={"/lookbook/" + piece.id + "-print"} />}

    <h1 className="pd-title" aria-label={piece.name}>
      {hasFilm ? <><Picture className="pd-bad" base="/catalogue/sleeves/bad" /><Picture className="pd-influence" base="/catalogue/sleeves/influence" /></> :
        <><b>{piece.l1}</b><em>{piece.l2}</em></>}
    </h1>

    <div ref={stage} className="pd-stage" onPointerDown={begin} onPointerMove={move} onPointerUp={end} onPointerCancel={end}
      // A finger is implicitly captured by the picture it lands on; only losing the stage's own capture ends a drag.
      onLostPointerCapture={e => { if (e.target === e.currentTarget) end(e); }}
      tabIndex={0} role="group" aria-roledescription="gallery"
      aria-label={piece.name + ", " + (view === "shirt" ? "the shirt" : "on model") + ", " + side + ". Left and right arrows switch pictures, Enter turns it."}
      onKeyDown={e => {
        if (e.key === "ArrowRight") switchView("model");
        else if (e.key === "ArrowLeft") switchView("shirt");
        else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); turn(side === "front" ? "back" : "front"); }
      }}>
      <div ref={track} className="pd-track">
      <div className="pd-slide">
      <div ref={shirtBox} className="pd-garment pd-shirt" aria-hidden={view !== "shirt"}>
        <div className="pd-float"><div ref={shirtFlip} className="pd-flip" style={{ transform: `rotateY(${opensAt}deg)` }}>
          <Picture className="pd-face" base={art.flat.front} priority={art.opens === "front"} />
          <Picture className="pd-face pd-face-back" base={art.flat.back} priority={art.opens === "back"} />
        </div></div>
      </div>
      </div>
      <div className="pd-slide pd-slide-model">
      <div ref={modelBox} className="pd-garment pd-model" aria-hidden={view !== "model"} style={{ "--ratio": art.ratio } as CSSProperties}>
        {hasFilm ? <>
        {/* The film has a see-through background, so the still steps out while it plays. */}
        <Picture className={"pd-still" + (filmVisible ? " pd-gone" : "")} base={"/catalogue/sleeves/" + piece.id + "-" + modelSide} />
        {fetchFrames && <picture className="pd-film" style={{ opacity: filmVisible ? 1 : 0 }}>
          <source media="(max-width: 640px)" type="image/avif" srcSet="/catalogue/sleeves/turn-mobile.avif" />
          <source media="(max-width: 640px)" srcSet="/catalogue/sleeves/turn-mobile.webp" />
          <source type="image/avif" srcSet="/catalogue/sleeves/turn-studio.avif" />
          <img alt="" draggable={false} decoding="async" src="/catalogue/sleeves/turn-studio.webp"
            onLoad={e => { void e.currentTarget.decode().then(() => setReady(true)).catch(() => setReady(false)); }}
            onError={() => setReady(false)}
            style={{ transform: `translate(${-(frame % COLUMNS) * 100 / COLUMNS}%, ${-Math.floor(frame / COLUMNS) * 100 / ROWS}%)` }} />
        </picture>}
        </> : <div ref={modelFlip} className="pd-flip" style={{ transform: `rotateY(${opensAt}deg)` }}>
          <Picture className="pd-face pd-still" base={"/catalogue/sleeves/" + piece.id + "-front"} />
          <Picture className="pd-face pd-face-back pd-still" base={"/catalogue/sleeves/" + piece.id + "-back"} />
        </div>}
      </div>
      </div>
      </div>
    </div>
    <div className="pd-pager">
      <button aria-label="Show the shirt" aria-pressed={view === "shirt"} onClick={() => switchView("shirt")}><i /></button>
      <button aria-label="Show it on model" aria-pressed={view === "model"} onClick={() => switchView("model")}><i /></button>
    </div>

    <svg className="pd-thread" aria-hidden>
      <path ref={probe} className="pd-probe" />
      <path ref={glow} className="pd-thread-glow" /><path ref={thread} /><path ref={litGlow} className="pd-thread-lit pd-thread-lit-glow" /><path ref={lit} className="pd-thread-lit" />
      <path ref={hit} className="pd-thread-hit" onPointerDown={pinch} onPointerMove={stretch} onPointerUp={spring} onPointerCancel={spring} />
      <g ref={bead} className="pd-bead" transform="translate(-99,-99)"><circle className="pd-bead-ring" r="16" /><circle className="pd-bead-glow" r="15" /><circle r="7.5" /><circle className="pd-bead-core" r="3" /></g>
    </svg>
    {pull && <button className="pd-pull" style={{ left: pull[0], top: pull[1] }} aria-label="Pull the thread"
      onPointerDown={grab} onPointerMove={haul} onPointerUp={letGo} onPointerCancel={letGo} onClick={press}>
      <span>pull the thread</span>
    </button>}

    <button ref={lens} className="pd-lens" onClick={() => onInspect(lensSrc, piece.name + " " + side + " detail")}
      style={{ "--lx": ox, "--ly": oy } as CSSProperties} aria-label={"Look closer at the " + side + " of " + piece.name}>
      <svg viewBox="0 0 220 220" aria-hidden><defs><path id={"pd-ring-" + piece.id} d="M110,110 m-96,0 a96,96 0 1,1 192,0 a96,96 0 1,1 -192,0" /></defs>
        <text><textPath href={"#pd-ring-" + piece.id}>Look closer ● {LENS_ZOOM}× ● The {side} ● Look closer ● {LENS_ZOOM}× ●</textPath></text></svg>
      <span className="pd-lens-glass"><Picture base={lensSrc} /></span>
    </button>

    <div className="pd-turn">
      <p className="pd-kicker">{collectionLabel} <span>/</span> {piece.no} · {piece.colour} · {piece.tech}</p>
      <p className="pd-kicker pd-hint">Hold &amp; drag to turn <span>·</span> {view === "shirt" ? "Swipe for the model" : "Swipe back to the shirt"}</p>
    </div>

    <div className="pd-buy">
      <div><span>Oversized tee</span><strong>{inr(piece.price)}</strong></div>
      <button ref={cta} onClick={onBuy}>{buyLabel}<i aria-hidden /></button>
    </div>
  </section>;
}
