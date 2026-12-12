"use client";

/* eslint-disable @next/next/no-img-element -- The transparent garment plates are already compressed. */
import Link from "next/link";
import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { Purchase } from "./shop";
import { WORLDS } from "@/lib/collections";
import { inr, type Piece } from "@/lib/pieces";
import { showPlate } from "../pieces/(browse)/catalogue-position";

function GarmentPlate({ piece, collection }: { piece: Piece; collection: string }) {
  const [split, setSplit] = useState(72);
  const face = piece.id === "bad-influence" ? "Front" : "Back";
  const reverse = face === "Front" ? "Back" : "Front";
  return <div className="cat-plate" data-piece={piece.id} style={{ "--split": split + "%" } as CSSProperties}>
    <div className="cat-exposure"><img src={"/catalogue/" + piece.id + ".avif"} width={1024} height={1024} alt="" draggable={false} /><span className="cat-plate-label" aria-hidden>{piece.no} — {collection}</span></div>
    <div className="cat-exposure cat-reverse"><img src={"/catalogue/" + piece.id + "-reverse.avif"} width={1024} height={1024} alt="" draggable={false} /><span className="cat-plate-label" aria-hidden>{piece.no} — {collection}</span></div>
    <div className="cat-seam" aria-hidden="true"><span>‹ ›</span></div>
    <Link className="cat-open-model" href={"/pieces-4/" + piece.id} aria-label={"View " + piece.name + " on the model"}>
      <span className="cat-inspect">On model <b aria-hidden="true">＋</b></span>
    </Link>
    <input className="cat-split-control" type="range" min="0" max="100" value={split}
      aria-label={"Compare front and back of " + piece.name}
      aria-valuetext={face + " " + split + "%, " + reverse + " " + (100 - split) + "%"}
      onChange={event => setSplit(event.currentTarget.valueAsNumber)} />
    <span className="cat-face-key" aria-hidden="true">{split >= 50 ? face : reverse}</span>
  </div>;
}

export function Catalogue() {
  const [position, setPosition] = useState(0);
  const rail = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const piece = new URLSearchParams(window.location.search).get("piece");
    if (piece && rail.current && WORLDS.some(world => world.piece.id === piece))
      showPlate(rail.current, piece);
  }, []);
  const visible = WORLDS;
  const moveRail = (index: number) => {
    const container = rail.current;
    const target = container?.children[index] as HTMLElement | undefined;
    if (!container || !target) return;
    container.scrollTo({ left: target.offsetLeft - (container.firstElementChild as HTMLElement).offsetLeft,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  };
  const updatePosition = () => {
    const container = rail.current;
    if (!container?.firstElementChild) return;
    const items = Array.from(container.children) as HTMLElement[];
    const left = items[0].offsetLeft + container.scrollLeft;
    const closest = items.reduce((best, card, i) => Math.abs(card.offsetLeft-left) < Math.abs(items[best].offsetLeft-left) ? i : best, 0);
    setPosition(closest);
  };
  return <main>
    <section id="catalogue" className="cat-section" aria-labelledby="cat-title">
      <div className="cat-heading"><div><p><span>Ch. I</span> &nbsp; Drop 01</p><h1 id="cat-title">The <em>pieces.</em></h1></div>
        <span className="cat-count" aria-live="polite">{visible.length} {visible.length === 1 ? "piece" : "pieces"}</span>
      </div>
      <div className="cat-toolbar"><p className="cat-instruction">Slide the seam to compare both sides.</p></div>
      <div ref={rail} className="cat-rail" onScroll={updatePosition}>
        {visible.map((world) => <article key={world.piece.id} className="cat-card" aria-label={world.piece.name}>
          <GarmentPlate piece={world.piece} collection={world.collectionLabel} />
          <div className="cat-caption"><h2><Link href={"/pieces-4/" + world.piece.id}>{world.piece.name}</Link></h2><span>{inr(world.piece.price)}</span></div>
          <p className="cat-meta">{world.piece.colour} · Oversized tee</p>
          <Purchase piece={world.piece} />
        </article>)}
      </div>
      {visible.length > 1 && <div className="cat-pager" aria-label="Browse garments">
        <button aria-label="Previous garment" disabled={position === 0} onClick={() => moveRail(position - 1)}>Previous</button>
        <span>{String(position + 1).padStart(2, "0")} / {String(visible.length).padStart(2, "0")}</span>
        <button aria-label="Next garment" disabled={position >= visible.length - 1} onClick={() => moveRail(position + 1)}>Next</button>
      </div>}
    </section>
  </main>;
}
