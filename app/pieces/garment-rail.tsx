"use client";

/* eslint-disable @next/next/no-img-element -- The first paint uses the same compressed cutout as the interactive rail. */
import Link from "next/link";
import { useContext, useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { useBag } from "@/components/bag";
import { WORLDS, type CollectionId, type World } from "@/lib/collections";
import { inr } from "@/lib/pieces";
import { createRail } from "./rail-renderer";
import { createPosterWipe } from "./poster-wipe";
import { RailSelection } from "./(browse)/rail-selection";

const number = (n: number) => String(n).padStart(2, "0");

export function GarmentRail({ collection }: { collection: CollectionId }) {
  const worlds = WORLDS.filter(world => world.collection === collection);
  return <main className="rack" data-lp><Exhibition key={collection} worlds={worlds} /></main>;
}

function Exhibition({ worlds }: { worlds: World[] }) {
  const { open } = useBag();
  const [slot, setSlot] = useState(0);
  const [painted, setPainted] = useState(false);
  const active = ((slot % worlds.length) + worlds.length) % worlds.length;
  const { piece, collectionLabel } = worlds[active];
  const selectionRef = useContext(RailSelection);
  useLayoutEffect(() => { if (selectionRef) selectionRef.current = piece.id; }, [piece.id, selectionRef]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<ReturnType<typeof createRail>>(null);
  const gesture = useRef<{ id: number; x: number; y: number; start: number; locked: boolean } | null>(
    null,
  );
  const artwork = useRef<HTMLDivElement>(null);
  const initializingAt = useRef<number | null>(null);
  const initialIds = useRef(worlds.map((w) => w.piece.id));
  useEffect(() => {
    const requested = window.history.state?.railPiece ?? new URLSearchParams(window.location.search).get("piece");
    const restored = Math.max(0, initialIds.current.indexOf(requested));
    initializingAt.current = restored;
    let didPaint = false;
    const wipe = createPosterWipe(artwork.current!, initialIds.current, null);
    const rail = createRail(canvas.current!, initialIds.current, restored, () => {
      if (!didPaint) {
        didPaint = true;
        setSlot(restored);
        setPainted(true);
      }
    }, wipe.seek);
    renderer.current = rail;
    return () => {
      rail?.dispose();
      wipe.dispose();
      renderer.current = null;
    };
  }, []);
  useEffect(() => {
    if (initializingAt.current !== null && initializingAt.current !== slot) return;
    initializingAt.current = null;
    renderer.current?.settle(slot);
  }, [slot]);

  useEffect(() => {
    function key(event: KeyboardEvent) {
      if (
        open ||
        canvas.current?.closest("[inert]") ||
        document.querySelector("dialog[open]") ||
        worlds.length < 2 ||
        event.defaultPrevented ||
        event.altKey ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey
      )
        return;
      if (
        event.target instanceof HTMLElement &&
        event.target.closest("select,input,textarea,[contenteditable=true]")
      )
        return;
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      setSlot((old) => old + (event.key === "ArrowRight" ? 1 : -1));
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [open, worlds.length]);
  function begin(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || e.button !== 0 || worlds.length < 2) return;
    const start = renderer.current?.position ?? slot;
    renderer.current?.drag(start);
    gesture.current = { id: e.pointerId, x: e.clientX, y: e.clientY, start, locked: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    const dx = e.clientX - g.x,
      dy = e.clientY - g.y;
    if (!g.locked) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 5) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        gesture.current = null;
        renderer.current?.settle(slot);
        return;
      }
      g.locked = true;
    }
    const distance = e.currentTarget.clientWidth * 0.79;
    renderer.current?.drag(g.start - Math.max(-1, Math.min(1, dx / distance)));
  }
  function finish(e: PointerEvent<HTMLDivElement>) {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    gesture.current = null;
    const dx = e.clientX - g.x;
    const threshold = Math.min(72, e.currentTarget.clientWidth * 0.12);
    const target =
      e.type === "pointerup" && g.locked && Math.abs(dx) > threshold ? slot + (dx < 0 ? 1 : -1) : slot;
    if (target === slot) renderer.current?.settle(slot);
    else setSlot(target);
  }
  return (
    <section className="rack-set" data-collection={worlds[0].collection} data-rail-ready={painted || undefined} aria-label="Garment rail">
      <div
        className="rack-scene"
        onPointerDown={begin}
        onPointerMove={move}
        onPointerUp={finish}
        onPointerCancel={finish}
        onLostPointerCapture={finish}
      >
        <div className="rack-art" ref={artwork} aria-hidden="true">
          {worlds.map(({ piece: poster }) => (
            <div key={poster.id} data-poster={poster.id}
              style={{ visibility: poster.id === worlds[0].piece.id ? "visible" : "hidden" }}>
              <img className="rack-ink" src={`/rail/art/${poster.id}.avif`} alt=""
                width={623} height={623} draggable={false} decoding="async" />
            </div>
          ))}
        </div>
        {!painted && (
          <img
            className="rack-poster"
            src={"/catalogue/" + piece.id + ".avif"}
            alt=""
            fetchPriority="high"
            draggable={false}
          />
        )}
        <canvas ref={canvas} role="img" aria-label={piece.name + " on the chrome rail"} />
      </div>
      <div className="rack-caption" aria-live="polite" aria-atomic="true">
        <p>
          {collectionLabel} <i>/</i> Oversized tee
        </p>
        <h1 aria-label={piece.name} data-piece={piece.id}>
          <b>{piece.l1}</b>
          {piece.l2 && <em>{piece.l2}</em>}
        </h1>
      </div>
      <div className="rack-footer">
        {worlds.length > 1 && <div className="rack-picker" role="group" aria-label="Browse pieces">
          <button
            disabled={worlds.length < 2}
            onClick={() => setSlot(slot - 1)}
            aria-label="Previous piece"
          >
            ←
          </button>
        <span className="rack-count">
          {number(active + 1)} <i>/</i> {number(worlds.length)}
        </span>
          <div className="rack-marks">
            {worlds.map((w, i) => (
              <button
                key={w.piece.id}
                aria-label={"Show " + w.piece.name}
                aria-pressed={i === active}
                onClick={() => setSlot(slot + i - active)}
              >
                <span />
              </button>
            ))}
          </div>
          <button disabled={worlds.length < 2} onClick={() => setSlot(slot + 1)} aria-label="Next piece">
            →
          </button>
        </div>}
        <div className="rack-order">
          <strong>{inr(piece.price)}</strong>
          <Link prefetch={false} href={"/pieces/" + piece.id} onNavigate={() => {
            window.history.replaceState({ ...window.history.state, railPiece: piece.id }, "");
          }}>
            View on model <span aria-hidden>↗</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
