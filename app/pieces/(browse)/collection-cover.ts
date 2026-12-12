import { COLLECTIONS, type CollectionId } from "@/lib/collections";

const coverURL = (id: CollectionId) =>
  `/rail/art/cover-${id}${matchMedia("(min-aspect-ratio: 13/20)").matches ? "-wide" : ""}.avif`;

export function reducedMotion() {
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// The native picker is open while the browser warms just this orientation.
export function warmCovers() {
  if (reducedMotion()) return;
  for (const { id } of COLLECTIONS) {
    const image = new Image();
    image.fetchPriority = "low";
    image.src = coverURL(id);
  }
}

async function within(promise: Promise<unknown>, limit: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise.then(() => true, () => false),
      new Promise<false>(resolve => { timer = setTimeout(() => resolve(false), limit); }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export function preparePiece(piece: string, catalogue: boolean) {
  const urls = [`/catalogue/${piece}.avif`, ...(catalogue
    ? [`/catalogue/${piece}-reverse.avif`]
    : [`/rail/art/${piece}.avif`, "/rail/hanger.webp"])];
  return within(Promise.all(urls.map(url => {
    const image = new Image();
    image.src = url;
    return image.decode();
  })), 1800);
}

export function clearCover(stage: HTMLElement) {
  stage.replaceChildren();
  delete stage.dataset.phase;
  delete stage.dataset.collection;
}

export async function closeCover(stage: HTMLElement, id: CollectionId, signal: AbortSignal) {
  const src = coverURL(id);
  const images = [new Image(), new Image()];
  for (const image of images) {
    image.alt = "";
    image.src = src;
  }
  // Use an opaque, typeset cover on slow connections rather than revealing
  // a partial image halfway across the screen.
  const ready = await within(Promise.all(images.map(image => image.decode())), 350);
  signal.throwIfAborted();
  const leaves = images.map(image => {
    const leaf = document.createElement("div");
    const print = document.createElement("div");
    leaf.className = "cover-leaf";
    print.className = "cover-print";
    if (ready) print.append(image);
    else print.textContent = COLLECTIONS.find(collection => collection.id === id)!.name;
    leaf.append(print);
    return leaf;
  });
  stage.dataset.collection = id;
  stage.replaceChildren(...leaves);

  // Only two compositor transforms move. Each leaf clips the same viewport-
  // sized print, including the lettering that crosses the centre seam.
  async function slide(closing: boolean, delay = 0) {
    signal.throwIfAborted();
    stage.dataset.phase = closing ? "closing" : "opening";
    const motions = leaves.map((leaf, i) => {
      const outside = { transform: `translate3d(${i ? 103 : -103}%,0,0)` };
      const joined = { transform: "translate3d(0,0,0)" };
      return leaf.animate(closing ? [outside, joined] : [joined, outside], {
        duration: closing ? 445 : 545,
        delay,
        easing: closing ? "cubic-bezier(.48,.02,.18,1)" : "cubic-bezier(.62,0,.2,1)",
        fill: "both",
      });
    });
    const cancel = () => motions.forEach(animation => animation.cancel());
    signal.addEventListener("abort", cancel, { once: true });
    try {
      await Promise.all(motions.map(animation => animation.finished));
    } finally {
      signal.removeEventListener("abort", cancel);
      cancel();
    }
  }

  await slide(true);
  stage.dataset.phase = "closed";
  const revealAt = performance.now() + 230;
  return () => slide(false, Math.max(0, revealAt - performance.now()));
}
