/* eslint-disable @next/next/no-img-element -- Transparent product plates and sprite sheets are already encoded. */
import { useEffect, useEffectEvent, useRef, useState, type PointerEvent } from "react";
import type { Piece } from "@/lib/pieces";

export type View = "shirt" | "model" | "detail";
type Props = {
  piece: Piece; view: View; back: boolean; setBack: (value: boolean) => void;
  economy: boolean; changeView: (view: View) => void;
};
const LAST = 39;
const clamp = (n: number, max = 1) => Math.min(max, Math.max(0, n));
const zoom = 2.2;
type Point = { x: number; y: number };

export const modelSrc = (piece: Piece, back: boolean) =>
  "/catalogue/sleeves/" + piece.id + (back ? "-back.webp" : "-front.webp");

// The unqualified photo is the printed side, which is the back on three tees.
export function Shirt({ piece, back, priority = false }: { piece: Piece; back: boolean; priority?: boolean }) {
  const angel = piece.id === "bad-influence";
  const base = "/catalogue/" + piece.id + (back === angel ? "-reverse" : "");
  const photo = useRef<HTMLImageElement>(null);
  const [pending, setPending] = useState(priority);
  useEffect(() => {
    const img = photo.current;
    if (!img || !priority) return;
    // Cached photos can finish before hydration has attached any listeners.
    const finish = () => setPending(false);
    if (img.complete) { finish(); return; }
    img.addEventListener("load", finish);
    img.addEventListener("error", finish);
    return () => {
      img.removeEventListener("load", finish);
      img.removeEventListener("error", finish);
    };
  }, [priority]);
  return <span className="fit-shirt">
    {pending && <span className="fit-loading" aria-hidden="true">Getting dressed…</span>}
    <picture>
      <source type="image/avif" srcSet={base + ".avif"} />
      <img ref={photo} src={base + ".webp"} alt="" width="1024" height="1024" draggable={false}
        fetchPriority={priority ? "high" : "auto"} decoding="async" />
    </picture>
    {/* This reverse cutout is unprinted. Register the supplied back print to its shoulders. */}
    {angel && back && <img src="/lookbook/bad-influence-print.webp" className="fit-angel" alt="" draggable={false} />}
  </span>;
}

export function focalPoint(piece: Piece, back: boolean): Point {
  if (back) return { x: .5, y: piece.id === "afterlife" ? .5 : .42 };
  if (piece.id === "bad-influence") return { x: .59, y: .45 };
  if (piece.id === "afterlife") return { x: .55, y: .37 };
  if (piece.id === "patron-of-nothing") return { x: .5, y: .31 };
  return { x: .24, y: .38 }; // sleeve stitching on the otherwise plain front
}

function TurnScale({ value, continuous, turn, scrub }: {
  value: number; continuous: boolean; turn: (back: boolean) => void; scrub: (frame: number) => void;
}) {
  const x = value / LAST;
  const rise = (p: number) => 5 + 17 * (2 * p - 1) ** 2;
  return <div className="fit-turn">
    <button type="button" onClick={() => turn(false)} aria-pressed={value === 0}>Front</button>
    <div className="fit-dial">
      <svg aria-hidden viewBox="0 0 324 34" preserveAspectRatio="none">
        <path d="M6 22Q162 -12 318 22" fill="none" stroke="currentColor" />
        {Array.from({ length: 41 }, (_, i) => {
          const p = i / 40;
          return <path key={i} d={`M${6 + p * 312} ${rise(p)} l${(p - .5) * 2} ${i % 5 ? 4 : 8}`} stroke="currentColor" />;
        })}
        <g className="fit-marker" style={{ transform: `translate(${6 + x * 312}px, ${rise(x)}px)` }}>
          <path d="M-3 -4h6v15h-6z" fill="var(--accent)" />
        </g>
      </svg>
      <span>Drag to turn</span>
      <input type="range" min={0} max={continuous ? LAST : 1} value={continuous ? value : Math.round(x)}
        aria-label="Turn garment" aria-valuetext={value === 0 ? "Front" : value === LAST ? "Back" : "Turning " + Math.round(x * 100) + "%"}
        onChange={event => continuous ? scrub(event.currentTarget.valueAsNumber) : turn(Boolean(event.currentTarget.valueAsNumber))} />
    </div>
    <button type="button" onClick={() => turn(true)} aria-pressed={value === LAST}>Back</button>
  </div>;
}

export function Gallery({ piece, view, back, setBack, economy, changeView }: Props) {
  const detail = view === "detail";
  const model = view === "model";
  const hasTurn = piece.id === "bad-influence";
  const [ready, setReady] = useState(false);
  const [angle, setAngle] = useState<number | null>(null);
  const [focus, setFocus] = useState<Point | null>(null);
  const surface = useRef<HTMLButtonElement>(null);
  // A partial turn belongs to the model only. Carry its nearest side, never
  // a stale intermediate frame or pan offset, to another viewing mode.
  const [lastView, setLastView] = useState(view);
  if (lastView !== view) {
    setLastView(view);
    setAngle(null);
    setFocus(null);
  }
  const drag = useRef<{ id: number; x: number; y: number; start: number; width: number; moved: boolean; focus: Point } | null>(null);
  const skipTap = useRef(false);
  const request = useRef(0);
  const continuous = model && ready && !economy && hasTurn;
  const frame = continuous && angle !== null ? angle : back ? LAST : 0;
  const turning = frame > 0 && frame < LAST;
  const start = focalPoint(piece, back);
  const point = detail && focus ? focus : start;
  const stop = () => cancelAnimationFrame(request.current);

  useEffect(() => {
    return () => { cancelAnimationFrame(request.current); drag.current = null; };
  }, [view, economy]);

  function scrub(next: number) {
    stop();
    setAngle(next);
    setBack(next >= LAST / 2);
  }

  function turn(toBack: boolean) {
    stop();
    const destination = toBack ? LAST : 0;
    if (!continuous || frame === destination) {
      setAngle(null);
      setFocus(null);
      setBack(toBack);
      return;
    }
    const then = performance.now();
    const duration = Math.max(130, Math.abs(destination - frame) / LAST * 780);
    const step = (time: number) => {
      const t = clamp((time - then) / duration);
      const next = Math.round(frame + (destination - frame) * t * t * (3 - 2 * t));
      setAngle(t === 1 ? null : next);
      setBack(next >= LAST / 2);
      if (t < 1) request.current = requestAnimationFrame(step);
    };
    request.current = requestAnimationFrame(step);
  }

  function begin(e: PointerEvent<HTMLButtonElement>) {
    if (!e.isPrimary || e.button !== 0) return;
    stop();
    skipTap.current = false;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, start: frame, moved: false,
      width: e.currentTarget.clientWidth, focus: point };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function pan(x: number, y: number) {
    const edge = .5 / (.96 * zoom);
    setFocus({ x: edge + clamp(x - edge, 1 - 2 * edge), y: edge + clamp(y - edge, 1 - 2 * edge) });
  }

  function move(e: PointerEvent<HTMLButtonElement>) {
    const g = drag.current;
    if (!g || g.id !== e.pointerId) return;
    const x = g.x - e.clientX, y = g.y - e.clientY;
    if (!g.moved && Math.max(Math.abs(x), Math.abs(y)) < 6) return;
    if (!g.moved && !detail && Math.abs(y) > Math.abs(x)) { drag.current = null; return; }
    g.moved = skipTap.current = true;
    if (detail) pan(g.focus.x + x / (g.width * zoom), g.focus.y + y / (g.width * zoom));
    else if (continuous) scrub(Math.round(clamp(g.start + x * LAST / (g.width * .6), LAST)));
    else if (!economy) e.currentTarget.style.transform = `translateX(${Math.max(-28, Math.min(28, -x * .16))}px)`;
  }

  function finish(e: PointerEvent<HTMLButtonElement>) {
    const g = drag.current;
    if (!g || e.pointerId !== g.id) return;
    e.currentTarget.style.transform = "";
    drag.current = null;
    if (e.type !== "pointerup" || !g.moved || detail) return;
    if (!continuous && Math.abs(e.clientX - g.x) > 30) turn(!back);
  }

  const key = useEffectEvent((event: KeyboardEvent) => {
    const button = surface.current;
    if (!button?.getClientRects().length || button.closest("[inert]") || event.defaultPrevented ||
        event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const target = event.target;
    if (target instanceof HTMLElement && (target.closest("dialog, input, select, textarea, [contenteditable=true]") ||
        (target !== document.body && !button.closest("main")?.contains(target)))) return;
    const k = event.key;
    if (detail && k === "Escape") { changeView("shirt"); return; }
    if (detail && ["ArrowLeft","ArrowRight","ArrowDown","ArrowUp"].includes(k)) {
      pan(point.x + (k === "ArrowRight" ? .08 : k === "ArrowLeft" ? -.08 : 0),
        point.y + (k === "ArrowDown" ? .08 : k === "ArrowUp" ? -.08 : 0));
    } else if (k === "ArrowRight" || k === "ArrowLeft") turn(k === "ArrowRight");
    else return;
    event.preventDefault();
  });
  useEffect(() => {
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  const side = back ? "back" : "front";
  const renderBoth = !economy;
  const initialBack = !hasTurn;
  return <>
    <div className="fit-stage" data-view={view} data-back={back} data-continuous={continuous}>
      {!economy && <span className="fit-halo" aria-hidden="true">
        <img alt="" src={hasTurn ? "/catalogue/sleeves/crescent.webp" : "/rail/art/" + piece.id + ".avif"}
          decoding="async" fetchPriority="low" />
      </span>}
      <button type="button" className="fit-surface" ref={surface}
        aria-label={piece.name + ", " + (turning ? "turning" : side) + (model ? " on model" : "") +
          (detail ? ". Arrow keys to pan. Close detail" : ". Swipe or use arrow keys to turn. Open detail")}
        onPointerDown={begin} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish}
        onLostPointerCapture={finish} onClick={event => {
          if (event.detail && skipTap.current) return;
          setFocus(null);
          changeView(detail ? "shirt" : "detail");
        }}>
        <span className="fit-flat" style={detail ? {
          transform: `scale(${zoom}) translate(${(0.5 - point.x) * 100}%,${(0.5 - point.y) * 100}%)`,
        } : undefined}>
          {[false, true].map(reverse => (renderBoth || back === reverse) &&
            <span key={String(reverse)} className="fit-side" data-visible={back === reverse}>
              <Shirt piece={piece} back={reverse} priority={reverse === initialBack} />
            </span>)}
        </span>
        {(!economy || model) && <span className="fit-body" data-turn={hasTurn}>
          {[false, true].map(reverse => (renderBoth || reverse === back) &&
            <img key={String(reverse)} className="fit-side" alt="" draggable={false} src={modelSrc(piece, reverse)}
              data-visible={!turning && reverse === back} decoding="async" />)}
          {(model || ready) && hasTurn && !economy && <picture className="fit-frames" style={{ opacity: turning ? 1 : 0 }}>
            <source media="(max-width: 700px)" srcSet="/catalogue/sleeves/turn-mobile.webp" />
            <img alt="" draggable={false} decoding="async" src="/catalogue/sleeves/turn-studio.webp"
              onLoad={e => { void e.currentTarget.decode().then(() => setReady(true), () => setReady(false)); }}
              onError={() => setReady(false)}
              style={{ transform: `translate(${-(frame % 8) * 12.5}%, ${-Math.floor(frame / 8) * 20}%)` }} />
          </picture>}
        </span>}
      </button>
    </div>
    {detail ? <div className="fit-zoom-bar">
      <button onClick={() => changeView("shirt")}>← Full view</button>
      <span>Drag to explore</span>
      <button onClick={() => turn(!back)}>See {back ? "front" : "back"} ↻</button>
    </div> : <TurnScale continuous={continuous} value={frame} turn={turn} scrub={scrub} />}
  </>;
}
