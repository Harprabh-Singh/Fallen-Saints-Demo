"use client";

import Link from "next/link";
import { createContext, useContext, useState, type ReactNode } from "react";
import { useBag } from "@/components/bag";
import { SIZES, type Piece, type Size } from "@/lib/pieces";

type Choices = { sizes: Record<string, Size>; select: (id: string, size: Size) => void };
const SizeChoices = createContext<Choices | null>(null);

export function CatalogueShell({ children, navigation }: { children: ReactNode; navigation?: ReactNode }) {
  const { count, setOpen } = useBag();
  const [sizes, setSizes] = useState<Record<string, Size>>({});
  const select = (id: string, size: Size) => setSizes(previous => ({ ...previous, [id]: size }));
  return <SizeChoices.Provider value={{ sizes, select }}>
    <div className="cat" data-lp>
      <header className="cat-head">
        <Link href="/" className="cat-brand">Fallen Saints</Link>
        <nav aria-label="Collection navigation">{navigation ?? <Link href="/pieces">All pieces</Link>}</nav>
        <button className="cat-bag" aria-label={"Open bag, " + count + " items"} onClick={() => setOpen(true)}>Bag <span>{count}</span></button>
      </header>
      {children}
    </div>
  </SizeChoices.Provider>;
}

export function Purchase({ piece, requireSelection = false, onAdded }: { piece: Piece; requireSelection?: boolean; onAdded?: () => void }) {
  const { commit, justAdded } = useBag();
  const choices = useContext(SizeChoices);
  if (!choices) throw new Error("Purchase requires the catalogue layout");
  const defaultSize = piece.out.includes("M") ? SIZES.find(s => !piece.out.includes(s)) : "M";
  const size = choices.sizes[piece.id] ?? (requireSelection ? undefined : defaultSize);
  const added = justAdded?.id === piece.id && justAdded.size === size;
  return <div className="cat-purchase">
    <div className="cat-sizes" role="group" aria-label={"Choose size for " + piece.name}>
      {SIZES.map(s => <button key={s} type="button" aria-pressed={size === s} disabled={piece.out.includes(s)}
        aria-label={s + (piece.out.includes(s) ? ", sold out" : "")} onClick={() => choices.select(piece.id, s)}>{s}</button>)}
    </div>
    <button className="cat-add" disabled={!size} onClick={() => {
      if (!size) return;
      commit(piece.id, size);
      onAdded?.();
    }} aria-live="polite">{added ? "Added ✓" : requireSelection && size ? "Add " + size + " to bag" : "Add to bag"}</button>
  </div>;
}
