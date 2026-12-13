"use client";

/* eslint-disable @next/next/no-img-element -- Local art-directed plates are already encoded. */
import Link from "next/link";
import { useRef } from "react";
import { ModelPortrait } from "@/components/model-portrait";
import { useBag } from "@/components/bag";
import { WORLDS } from "@/lib/collections";
import { GUIDE, GSM, SIZES, inr } from "@/lib/pieces";
import { Purchase } from "./shop";

export function ProductSheet({ index }: { index: number }) {
  const { piece, collectionLabel, story } = WORLDS[index];
  const { count, setOpen, justAdded } = useBag();
  const sizes = useRef<HTMLDialogElement>(null);
  const artwork = useRef<HTMLDialogElement>(null);
  const next = WORLDS[(index + 1) % WORLDS.length].piece;
  const print = "/lookbook/" + piece.id + "-print.webp";
  const added = justAdded?.id === piece.id;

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
      <div className="pd-composition">
        <ModelPortrait key={piece.id} index={index} />
        <aside className="pd-liner">
          <p>{collectionLabel} <span>/</span> {piece.no}</p>
          <button onClick={() => artwork.current?.showModal()} aria-label={"Inspect " + piece.name + " print"}>
            <img src={print} alt="" /><span>Inspect print <i aria-hidden>↗</i></span>
          </button>
          <p>{piece.colour} · {GSM} GSM cotton</p>
        </aside>
      </div>
    </div>
    <div className="pd-buy">
      <div className="pd-buy-inner">
        <div><span>Oversized tee</span><strong>{inr(piece.price)}</strong></div>
        <button onClick={() => added ? setOpen(true) : sizes.current?.showModal()}>{added ? "View bag" : "Select size"} <i aria-hidden>↗</i></button>
      </div>
    </div>
    <section className="pd-notes" aria-labelledby="pd-notes-title">
      <button className="pd-plate" aria-label="Enlarge print artwork" onClick={() => artwork.current?.showModal()}>
        <img src={print} alt={piece.name + " back print"} loading="lazy" /><span>Inspect print ↗</span>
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
    <dialog className="pd-lightbox" ref={artwork} aria-label={piece.name + " print detail"} onClick={e => { if (e.target === artwork.current) artwork.current.close(); }}>
      <img src={print} alt={piece.name + " print detail"} loading="lazy" /><button aria-label="Close artwork" onClick={() => artwork.current?.close()}>×</button>
    </dialog>
  </main>;
}
