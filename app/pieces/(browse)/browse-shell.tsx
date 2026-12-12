"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { COLLECTIONS, WORLDS, type CollectionId } from "@/lib/collections";
import { CatalogueShell } from "../../pieces-4/shop";
import { activePlate, showPlate } from "./catalogue-position";
import { clearCover, closeCover, preparePiece, reducedMotion, warmCovers } from "./collection-cover";
import { RailSelection } from "./rail-selection";

type Choice = "all" | CollectionId;
type Trip = {
  controller: AbortController;
  path: string;
  piece: string;
  open?: () => Promise<void>;
  ready?: Promise<boolean>;
};
const pathFor = (id: Choice) => id === "all" ? "/pieces" : "/pieces/collection/" + id;

export function BrowseShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const selected = COLLECTIONS.find(c => pathFor(c.id) === path)?.id ?? "all";
  const stage = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const job = useRef<Trip | null>(null);
  const historyReturn = useRef<string | undefined>(undefined);
  const lastRailPiece = useRef<string | undefined>(undefined);
  const [pending, setPending] = useState<Choice | null>(null);

  function reset() {
    job.current?.controller.abort();
    job.current = null;
    if (stage.current) clearCover(stage.current);
  }

  function restoreCatalogue() {
    const piece = historyReturn.current;
    if (!piece || location.pathname !== "/pieces" || !content.current?.querySelector("#catalogue")?.getClientRects().length) return;
    historyReturn.current = undefined;
    const url = new URL(location.href);
    url.searchParams.set("piece", piece);
    window.history.replaceState(null, "", url);
    showPlate(content.current, piece);
  }

  useEffect(() => {
    function cancel() {
      historyReturn.current = location.pathname === "/pieces" ? lastRailPiece.current : undefined;
      reset();
      setPending(null);
      requestAnimationFrame(restoreCatalogue);
    }
    window.addEventListener("popstate", cancel, true);
    return () => { reset(); window.removeEventListener("popstate", cancel, true); };
  }, []);

  useEffect(restoreCatalogue, [path]);

  async function choose(id: Choice) {
    if (id === selected || job.current) return;
    const root = content.current!;
    const candidates = WORLDS.filter(world => id === "all" || world.collection === id);
    const preferred = id === "all" ? lastRailPiece.current :
      selected === "all" ? activePlate(root) ?? new URLSearchParams(location.search).get("piece") : null;
    const world = candidates.find(item => item.piece.id === preferred) ?? candidates[0];
    const piece = world.piece.id;
    const trip: Trip = { controller: new AbortController(), path: pathFor(id), piece };
    const href = trip.path + "?piece=" + encodeURIComponent(piece);
    const signal = trip.controller.signal;
    job.current = trip;
    setPending(id);
    router.prefetch(href);
    try {
      if (!reducedMotion()) {
        trip.ready = preparePiece(piece, id === "all");
        trip.open = await closeCover(stage.current!, world.collection, signal);
      }
    } catch {
      if (!signal.aborted && stage.current) clearCover(stage.current);
    }
    if (!signal.aborted) router.push(href);
  }

  useEffect(() => {
    const trip = job.current;
    if (!trip || path !== trip.path) return;
    const root = content.current!;
    const signal = trip.controller.signal;
    const catalogue = path === "/pieces";
    let revealing = false;
    const observer = new MutationObserver(check);
    const fallback = setTimeout(reveal, 1800);
    async function reveal() {
      if (!trip || revealing || signal.aborted) return;
      revealing = true;
      observer.disconnect();
      clearTimeout(fallback);
      try {
        if (catalogue) showPlate(root, trip.piece);
        if (trip.open && !reducedMotion()) {
          await trip.ready;
          await trip.open();
        }
      } catch { /* Back/forward navigation can interrupt the reveal. */ }
      finally { if (!signal.aborted) { reset(); setPending(null); } }
    }
    function check() {
      const target = catalogue ? root.querySelector("#catalogue") :
        root.querySelector(`.rack-set[data-collection="${selected}"][data-rail-ready] h1[data-piece="${trip!.piece}"]`);
      if (target?.getClientRects().length) void reveal();
    }
    observer.observe(root, { attributes: true, childList: true, subtree: true, attributeFilter: ["data-rail-ready", "data-piece"] });
    check();
    return () => { observer.disconnect(); clearTimeout(fallback); };
  }, [path, selected]);

  return <div className="pieces-browse">
    <CatalogueShell navigation={<select aria-label="Collection" value={selected} disabled={pending !== null} onFocus={warmCovers}
      onChange={e => void choose(e.target.value as Choice)}>
      <option value="all">All collections</option>
      {COLLECTIONS.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
    </select>}>
      <div ref={content} aria-busy={pending !== null} inert={pending !== null}>
        <RailSelection.Provider value={lastRailPiece}>{children}</RailSelection.Provider>
      </div>
      <div ref={stage} className="collection-cover" aria-hidden="true" />
    </CatalogueShell>
  </div>;
}
