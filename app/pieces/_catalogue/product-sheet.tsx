"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useBag } from "@/components/bag";
import { WORLDS } from "@/lib/collections";
import { GUIDE, GSM, SIZES, inr } from "@/lib/pieces";
import { PieceHero } from "./piece-hero";
import { PieceLetter } from "./piece-letter";
import { Purchase } from "./shop";

export function ProductSheet({ index }: { index: number }) {
  const { piece, collectionLabel, story } = WORLDS[index];
  const { count, setOpen, justAdded } = useBag();
  const sizes = useRef<HTMLDialogElement>(null);
  const artwork = useRef<HTMLDialogElement>(null);
  const letter = useRef<HTMLDialogElement>(null);
  const [closeUp, setCloseUp] = useState<{ src: string; alt: string } | null>(null);
  const next = WORLDS[(index + 1) % WORLDS.length].piece;
  const print = "/lookbook/" + piece.id + "-print";
  const added = justAdded?.id === piece.id;
  const inspect = (src: string, alt: string) => { setCloseUp({ src, alt }); artwork.current?.showModal(); };
  const buy = () => added ? setOpen(true) : sizes.current?.showModal();

  return <main className="pd" data-piece={piece.id}>
    <div className="pd-cover">
      <header className="pd-nav">
        <Link href="/pieces" className="pd-return" aria-label="Back to all pieces"><span aria-hidden>⟵</span><small>All pieces</small></Link>
        <Link href="/" className="pd-brand">Fallen Saints</Link>
        <button className="pd-bag" onClick={() => setOpen(true)} aria-label={"Open bag, " + count + " items"}>
          <svg viewBox="0 0 26 29" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.35"><path d="M4 8h18l1.5 18h-21zM8.5 10V6a4.5 4.5 0 1 1 9 0v4" /></svg>
          {count > 0 && <b>{count}</b>}
        </button>
      </header>
      <PieceHero key={piece.id} index={index} buyLabel={added ? "View bag" : "Select size"}
        onBuy={buy} onInspect={inspect} onComplete={() => {
          const d = letter.current;
          // Focus the letter itself, not its close button, so no focus ring lands on the × for a finger or mouse.
          if (d && !d.open) { d.showModal(); d.focus(); }
        }} />
    </div>
    <section className="pd-notes" aria-labelledby="pd-notes-title">
      <button className="pd-plate" aria-label="Enlarge print artwork" onClick={() => inspect(print, piece.name + " print artwork")}>
        <picture><source type="image/avif" srcSet={print + ".avif"} /><img src={print + ".webp"} alt={piece.name + " print artwork"} loading="lazy" /></picture><span>Inspect print ↗</span>
      </button>
      <div className="pd-notes-copy">
        <p className="pd-collection">{collectionLabel} / {piece.no}</p>
        <h2 id="pd-notes-title">Construction</h2><p>{story}</p>
        <dl><div><dt>Colour</dt><dd>{piece.colour}</dd></div><div><dt>Cloth</dt><dd>{GSM} GSM cotton</dd></div><div><dt>Technique</dt><dd>{piece.tech}</dd></div></dl>
        <Link className="pd-next" href={"/pieces/" + next.id}><span>Next piece</span><em>{next.name} ↗</em></Link>
      </div>
    </section>
    <dialog className="pd-sheet" ref={sizes} aria-labelledby="pd-size-title" onClick={e => { if (e.target === sizes.current) sizes.current.close(); }}>
      <div>
        <header><div><p>{piece.name} · {inr(piece.price)}</p><h2 id="pd-size-title">Select size</h2></div><button aria-label="Close sizes" onClick={() => sizes.current?.close()}>×</button></header>
        <Purchase piece={piece} requireSelection onAdded={() => sizes.current?.close()} />
        <details><summary>Size guide</summary><table><caption>Garment measurements in inches</caption><thead><tr><th>Size</th><th>Chest</th><th>Length</th></tr></thead>
          <tbody>{SIZES.map(s => <tr key={s}><th>{s}</th><td>{GUIDE[s].chest}</td><td>{GUIDE[s].length}</td></tr>)}</tbody></table></details>
      </div>
    </dialog>
    <PieceLetter dialog={letter} piece={piece} collectionLabel={collectionLabel} buyLabel={added ? "View bag" : "Select size"} onBuy={buy} />
    <dialog className="pd-lightbox" ref={artwork} aria-label={closeUp?.alt ?? piece.name + " detail"} onClose={() => setCloseUp(null)}
      onClick={e => { if (e.target === artwork.current) artwork.current.close(); }}>
      {closeUp && <picture><source type="image/avif" srcSet={closeUp.src + ".avif"} /><img src={closeUp.src + ".webp"} alt={closeUp.alt} /></picture>}
      <button aria-label="Close" onClick={() => artwork.current?.close()}>×</button>
    </dialog>
  </main>;
}
