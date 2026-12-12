const cardsIn = (rail: HTMLElement) => Array.from(rail.querySelectorAll<HTMLElement>(".cat-card"));

// The final card can't always reach the left snap line on a wide phone.
function snapPoint(rail: HTMLElement, card: HTMLElement) {
  const first = rail.firstElementChild as HTMLElement;
  return Math.min(rail.scrollWidth - rail.clientWidth, card.offsetLeft - first.offsetLeft);
}

export function activePlate(root: HTMLElement) {
  const rail = root.querySelector<HTMLElement>(".cat-rail");
  if (!rail || rail.scrollWidth <= rail.clientWidth + 1) return null;
  const distance = (card: HTMLElement) => Math.abs(snapPoint(rail, card) - rail.scrollLeft);
  const active = cardsIn(rail).sort((a, b) => distance(a) - distance(b))[0];
  return active?.querySelector<HTMLElement>(".cat-plate")?.dataset.piece;
}

export function showPlate(root: HTMLElement, piece: string) {
  const plate = root.querySelector<HTMLElement>(`.cat-plate[data-piece="${CSS.escape(piece)}"]`);
  const rail = plate?.closest<HTMLElement>(".cat-rail");
  const card = plate?.closest<HTMLElement>(".cat-card");
  if (!rail || !card || !plate?.getClientRects().length) return;
  const header = root.closest(".cat")?.querySelector(".cat-head")?.getBoundingClientRect().bottom ?? 0;
  const bounds = plate.getBoundingClientRect();
  if (bounds.top < header || bounds.top > innerHeight * .6)
    window.scrollTo({ top: window.scrollY + bounds.top - header - 12, behavior: "instant" });
  rail.scrollTo({ left: snapPoint(rail, card), behavior: "instant" });
}
