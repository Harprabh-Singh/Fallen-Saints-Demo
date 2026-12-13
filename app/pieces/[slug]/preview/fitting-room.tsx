"use client";

/* eslint-disable @next/next/no-img-element -- Local transparent cutouts and title artwork. */
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useBag } from "@/components/bag";
import { WORLDS } from "@/lib/collections";
import { GUIDE, GSM, inr, SIZES, type Piece, type Size } from "@/lib/pieces";
import { Gallery, Shirt, focalPoint, modelSrc, type View } from "./gallery";

function Wordmark({ piece }: { piece: Piece }) {
  return <h1 className="fit-name" aria-label={piece.name}>
    {piece.id === "bad-influence" ? <>
      <img src="/catalogue/sleeves/bad.webp" alt="" width="490" height="568" />
      <img src="/catalogue/sleeves/influence.webp" alt="" width="571" height="285" />
    </> : <><b>{piece.l1}</b><em>{piece.l2}</em></>}
  </h1>;
}

function Purchase({ piece }: { piece: Piece }) {
  const { commit, setOpen, justAdded } = useBag();
  const [size, select] = useState<Size>();
  const sheet = useRef<HTMLDialogElement>(null);
  const added = justAdded?.id === piece.id;
  useLayoutEffect(() => {
    const dialog = sheet.current;
    return () => dialog?.close();
  }, []);

  return <>
    <button className="fit-buy" onClick={() => added ? setOpen(true) : sheet.current?.showModal()}
      aria-haspopup="dialog" aria-live="polite">
      {added ? "View bag" : "Select size"}<span aria-hidden>↗</span>
    </button>
    <dialog ref={sheet} className="fit-sheet" aria-label={"Choose size for " + piece.name}
      onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
      <div>
        <div className="fit-sheet-top">
          <p className="fit-label">{piece.name} &nbsp; / &nbsp; {inr(piece.price)}</p>
          <button aria-label="Close sizes" onClick={() => sheet.current?.close()}>×</button>
        </div>
        <h2>Select size</h2>
        <p>Garment measurements in inches</p>
        <div className="fit-size-row" aria-hidden="true"><span>Size</span><span>Chest</span><span>Length</span><span /></div>
        {SIZES.map(option => {
          const sold = piece.out.includes(option);
          const { chest, length } = GUIDE[option];
          return <button key={option} className="fit-size-row" disabled={sold} aria-pressed={size === option}
            aria-label={sold ? option + ", sold out" : option + ", chest " + chest + ", length " + length + " inches"}
            onClick={() => select(option)}>
            <b>{option}</b><span>{chest}</span><span>{length}</span>
            <span>{sold ? "Sold out" : size === option ? "✓" : "○"}</span>
          </button>;
        })}
        <button disabled={!size} className="fit-buy" onClick={() => {
          if (!size) return;
          commit(piece.id, size);
          sheet.current?.close();
          setOpen(true);
        }}>{size ? "Add " + size + " to bag" : "Add to bag"}<span aria-hidden>↗</span></button>
      </div>
    </dialog>
  </>;
}

function ViewButton({ number, title, onClick, children }: {
  number: string; title: string; onClick: () => void; children: React.ReactNode;
}) {
  return <button className="fit-view-button" onClick={onClick}>
    <span className="fit-sample" aria-hidden>{children}</span>
    <span className="fit-caption"><small aria-hidden>{number}</small>{title}<i aria-hidden>↗</i></span>
  </button>;
}

export function FittingRoom({ index }: { index: number }) {
  const { piece, collectionLabel, story } = WORLDS[index];
  const next = WORLDS[(index + 1) % WORLDS.length].piece;
  const { count, open, setOpen } = useBag();
  const [back, setBack] = useState(piece.id !== "bad-influence");
  const [view, setView] = useState<View>("shirt");
  const [economy, setEconomy] = useState(true);
  const onBody = view === "model";
  const close = view === "detail";
  const focus = focalPoint(piece, back);
  const gallery = useRef<HTMLDivElement>(null);
  const notes = useRef<HTMLElement>(null);

  useEffect(() => {
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setEconomy(reduce.matches || Boolean(connection?.saveData));
    update();
    reduce.addEventListener("change", update);
    return () => reduce.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const section = notes.current;
    if (!section || economy || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || !section.getClientRects().length) return;
      section.dataset.revealed = "true";
      observer.disconnect();
    });
    observer.observe(section);
    return () => observer.disconnect();
  }, [economy]);

  function changeView(mode: View) {
    setView(mode);
    const stage = gallery.current;
    if (stage && stage.getBoundingClientRect().top < 0)
      stage.scrollIntoView({ block: "center", behavior: economy ? "instant" : "smooth" });
  }

  return <main className="fit-root" data-piece={piece.id} data-economy={economy} inert={open}>
    <div className="fit-cover">
      <header className="fit-nav">
        <Link className="fit-return" href={"/pieces?piece=" + piece.id} aria-label="All pieces">
          <svg aria-hidden viewBox="0 0 34 16" width="34" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M9 1 2 8l7 7M2 8h31" /></svg>
          <span className="fit-label">All pieces</span>
        </Link>
        <Link className="fit-brand" href="/">Fallen Saints</Link>
        <button className="fit-bag" onClick={() => setOpen(true)} aria-label={"Open bag, " + count + " items"}>
          <svg viewBox="0 0 26 29" width="21" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M4 8h18l1.5 18h-21zM8.5 10V6a4.5 4.5 0 1 1 9 0v4"/></svg>
          <span>{count}</span>
        </button>
      </header>
      <div className="fit-layout">
        <div className="fit-gallery" ref={gallery}>
          <Gallery piece={piece} view={view} back={back} setBack={setBack}
            economy={economy} changeView={changeView} />
        </div>
        <div className="fit-identity">
          <p className="fit-label">{collectionLabel} <i>/</i> {piece.no}</p>
          <Wordmark piece={piece} />
        </div>
        <div className="fit-offer">
          <div>
            <p className="fit-cut">Oversized tee</p>
            <p className="fit-fabric">{piece.colour} <span>·</span> {GSM} GSM cotton</p>
          </div>
          <strong>{inr(piece.price)}</strong>
        </div>
        <div className="fit-views">
          <ViewButton title={onBody ? "Shirt only" : "On model"} number="01"
            onClick={() => changeView(onBody ? "shirt" : "model")}>
            {onBody ? <Shirt piece={piece} back={back} /> :
              <img className="fit-portrait" src={modelSrc(piece, back)} alt="" decoding="async" />}
          </ViewButton>
          <ViewButton number="02" title={close ? "Full view" : !back && piece.id === "good-intentions" ? "Inspect stitch" : "Inspect print"}
            onClick={() => changeView(close ? "shirt" : "detail")}>
            <span className={close ? "fit-full" : "fit-macro"}
              style={close ? undefined : { transform: `translate(${-focus.x * 100}%,${-focus.y * 100}%)` }}>
              <Shirt piece={piece} back={back} />
            </span>
          </ViewButton>
        </div>
        <div className="fit-purchase"><Purchase piece={piece} /></div>
      </div>
    </div>
    <section className="fit-notes" aria-label="Piece details" ref={notes}>
      <div className="fit-print">
        <img src={"/lookbook/" + piece.id + "-print.webp"} loading="lazy" alt={piece.name + " back print detail"} />
      </div>
      <div>
        <p className="fit-label">{collectionLabel} <i>/</i> {piece.code}</p>
        <h2>Construction</h2>
        <p>{story}</p>
        <dl>
          <div><dt>Colour</dt><dd>{piece.colour}</dd></div>
          <div><dt>Cloth</dt><dd>{GSM} GSM cotton</dd></div>
          <div><dt>Technique</dt><dd>{piece.tech}</dd></div>
        </dl>
        <Link className="fit-next" prefetch={false} href={"/pieces/" + next.id + "/preview"}>
          <span className="fit-label">Next piece</span><em>{next.name} ↗</em>
        </Link>
      </div>
    </section>
  </main>;
}
