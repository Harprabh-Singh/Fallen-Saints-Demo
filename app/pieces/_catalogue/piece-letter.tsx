"use client";

import type { CSSProperties, RefObject } from "react";
import type { Piece } from "@/lib/pieces";

/**
 * The letter each shirt sends to whoever pulls its thread all the way.
 * PLACEHOLDER COPY: written from each piece's artwork; replace with the founder's own words.
 */
const LETTERS: Record<string, string[]> = {
  "bad-influence": [
    "Every saint has a seam that gave way. This one runs corner to corner: an oxblood tear cut straight through the cloth, the way a night cuts through a promise.",
    "Underneath, the waves keep moving and the moon keeps watch. Nothing here is hidden. The damage is the design.",
    "Wear it for the nights you chose the wrong door on purpose.",
  ],
  "good-intentions": [
    "They say the road is paved with them. We printed one on your back instead: a creature with one open eye, and a skull that still remembers its halo.",
    "The front stays quiet. The back tells the truth.",
    "Wear it for everything you meant to do.",
  ],
  "patron-of-nothing": [
    "Devotion, undone. A dozen roses bound in a crown of thorns, kept under three words: beauty in chaos.",
    "A patron of nothing still keeps the faith, just not the rules. Quiet at the front, loud where it counts.",
    "Wear it like an offering you never meant to give.",
  ],
  "afterlife": [
    "A pomegranate, split open like a grenade: the oldest fruit of the underworld, and the last thing you hold before the pin.",
    "Even in ruin, something blooms. We put it on your back so you'd never have to remember it alone.",
    "Wear it for whatever comes after.",
  ],
};

const line = (i: number) => ({ "--i": i }) as CSSProperties;

export function PieceLetter({ dialog, piece, collectionLabel, buyLabel, onBuy }: {
  dialog: RefObject<HTMLDialogElement | null>; piece: Piece; collectionLabel: string; buyLabel: string; onBuy: () => void;
}) {
  const art = "/lookbook/" + piece.id + "-print";
  const close = () => dialog.current?.close();
  const body = LETTERS[piece.id] ?? [];
  return <dialog ref={dialog} className="pd-letter" aria-labelledby="pd-letter-title" tabIndex={-1}
    onClick={e => { if (e.target === e.currentTarget) close(); }}>
    <div className="pd-letter-art" aria-hidden><picture><source type="image/avif" srcSet={art + ".avif"} /><img src={art + ".webp"} alt="" /></picture></div>
    {/* First in order, so Tab reaches the way out first. */}
    <button className="pd-letter-close" aria-label="Close the letter" onClick={close}>×</button>
    <article className="pd-letter-paper">
      <p className="pd-letter-from" style={line(0)}>A letter from Fallen Saints <span>·</span> {collectionLabel}</p>
      <div className="pd-letter-plate" style={line(1)}>
        <picture><source type="image/avif" srcSet={art + ".avif"} /><img src={art + ".webp"} alt={piece.name + " artwork"} /></picture>
        <span className="pd-letter-seal" aria-hidden>{piece.no}</span>
      </div>
      <h2 id="pd-letter-title" style={line(2)}>{piece.l1} {piece.l2 && <em>{piece.l2}</em>}</h2>
      <p className="pd-letter-to" style={line(3)}>To the one who pulled the thread,</p>
      {body.map((text, i) => <p key={i} className="pd-letter-body" style={line(4 + i)}>{text}</p>)}
      <p className="pd-letter-sign" style={line(4 + body.length)}>Fallen Saints<small>Drop 01 · No. {piece.no}</small></p>
      <div className="pd-letter-actions" style={line(5 + body.length)}>
        <button className="pd-letter-buy" onClick={() => { close(); onBuy(); }}>{buyLabel}<i aria-hidden /></button>
        <button className="pd-letter-later" onClick={close}>Close the letter</button>
      </div>
    </article>
  </dialog>;
}
