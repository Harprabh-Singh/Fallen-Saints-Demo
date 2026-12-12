// All coordinates are CSS pixels. Only the fluted edge is copied for refraction.
export function createRail(
  canvas: HTMLCanvasElement,
  ids: string[],
  initial: number,
  ready: () => void,
  updateArtwork: (position: number) => void,
) {
  const ctx = canvas.getContext("2d");
  const glass = document.createElement("canvas");
  const copy = glass.getContext("2d");
  if (!ctx || !copy) return null;
  const context = ctx;
  const sample = copy;
  let width = 0,
    height = 0,
    density = 1,
    narrow = false;
  let position = initial,
    frame = 0,
    disposed = false;
  const media = matchMedia("(prefers-reduced-motion: reduce)");

  function picture(src: string) {
    const image = new Image();
    image.decoding = "async";
    image.onload = repaint;
    image.src = src;
    return image;
  }
  const shirts = ids.map((id) => picture("/catalogue/" + id + ".avif"));
  const hanger = picture("/rail/hanger.webp");
  const shadows = new Map<HTMLImageElement, HTMLCanvasElement>();

  function wallShadow(image: HTMLImageElement) {
    const existing = shadows.get(image);
    if (existing) return existing;
    const mask = document.createElement("canvas");
    mask.width = mask.height = 256;
    const brush = mask.getContext("2d")!;
    brush.filter = "blur(4px)";
    brush.drawImage(image, 8, 8, 240, 240);
    brush.filter = "none";
    brush.globalCompositeOperation = "source-in";
    brush.fillStyle = "rgba(44, 36, 25, .31)";
    brush.fillRect(0, 0, 256, 256);
    shadows.set(image, mask);
    return mask;
  }

  function repaint() {
    if (!disposed && !frame)
      frame = requestAnimationFrame(() => {
        frame = 0;
        paint();
      });
  }
  function railY(x: number) {
    return height * (0.16 - 0.44 * (x / width - 0.54) ** 2);
  }

  function chrome() {
    const radius = Math.max(3.4, Math.min(8, width * 0.007));
    // Concentric highlight and shadow bands follow the same curved steel pipe.
    const bands: [number, number, string][] = [
      [2, 2.65, "#24191470"],
      [0, 2.25, "#39312c"],
      [-0.13, 1.92, "#cfbda7"],
      [0.1, 1.42, "#59483e"],
      [0.29, 0.84, "#1f1a19"],
      [-0.43, 0.52, "#f7e6c8"],
      [-0.64, 0.17, "#fff7ea"],
    ];
    for (const [dy, thickness, color] of bands) {
      const y = (x: number) => railY(x) + dy * radius;
      context.beginPath();
      context.moveTo(0, y(0));
      context.quadraticCurveTo(width / 2, 2 * y(width / 2) - (y(0) + y(width)) / 2, width, y(width));
      context.strokeStyle = color;
      context.lineWidth = thickness * radius;
      context.stroke();
    }
  }
  function prism() {
    const edge = width * (narrow ? 0.915 : 0.885);
    const inset = Math.max(0, Math.floor(edge - 18));
    const span = width - inset;
    sample.clearRect(0, 0, glass.width, glass.height);
    sample.drawImage(
      canvas,
      inset * density,
      0,
      span * density,
      height * density,
      0,
      0,
      glass.width,
      glass.height,
    );
    context.save();
    context.beginPath();
    context.moveTo(edge + 13, 0);
    context.lineTo(width, 0);
    context.lineTo(width, height);
    context.lineTo(edge, height);
    context.closePath();
    context.clip();
    context.clearRect(edge, 0, width - edge, height);
    const pitch = narrow ? 9 : 13;
    const sourceScale = glass.width / span;
    for (let x = edge; x < width; x += pitch) {
      // Stretch the center of each flute and compress its shoulder.
      const source = Math.max(0, (x - inset - 4) * sourceScale);
      context.drawImage(
        glass,
        source,
        0,
        pitch * 0.49 * sourceScale,
        glass.height,
        x,
        0,
        pitch * 0.7 + 0.3,
        height,
      );
      context.drawImage(
        glass,
        source + pitch * 0.49 * sourceScale,
        0,
        pitch * sourceScale,
        glass.height,
        x + pitch * 0.7,
        0,
        pitch * 0.3 + 0.4,
        height,
      );
    }
    const flute = context.createLinearGradient(0, 0, pitch, 0);
    flute.addColorStop(0, "#fff6dd88");
    flute.addColorStop(0.12, "#e8d3b843");
    flute.addColorStop(0.36, "#c0bdb214");
    flute.addColorStop(0.72, "#18181c28");
    flute.addColorStop(0.92, "#12131869");
    flute.addColorStop(1, "#d4d3ce68");
    context.translate(edge, 0);
    for (let x = 0; x < width - edge; x += pitch) {
      context.save();
      context.translate(x, 0);
      context.fillStyle = flute;
      context.fillRect(0, 0, pitch, height);
      context.restore();
    }
    context.restore();
    context.beginPath();
    context.moveTo(edge + 13, 0);
    context.lineTo(edge, height);
    context.strokeStyle = "#f8e5c8aa";
    context.lineWidth = 1.3;
    context.stroke();
  }

  function paint() {
    if (disposed || !width || !height) return;
    const center = width * (narrow ? 0.48 : 0.68);
    const size = Math.min(width * (narrow ? 0.87 : 0.54), height * 0.72);
    const leftStep = width * (narrow ? 0.79 : 0.96);
    const rightStep = width * (narrow ? 0.79 : 0.42);
    context.setTransform(density, 0, 0, density, 0, 0);
    context.clearRect(0, 0, width, height);
    updateArtwork(position);
    chrome();
    // Draw the far hangers first so the selected garment occludes them.
    const closest = Math.round(position);
    const slots: number[] = [];
    const margin = size * 0.56;
    const first = ids.length === 1 ? closest : Math.ceil(position - (center + margin) / leftStep);
    const last = ids.length === 1 ? closest : Math.floor(position + (width - center + margin) / rightStep);
    for (let slot = first; slot <= last; slot++) slots.push(slot);
    slots.sort((a, b) => Math.abs(b - position) - Math.abs(a - position));
    for (const slot of slots) {
      const offset = slot - position;
      const index = ((slot % ids.length) + ids.length) % ids.length;
      const shirt = shirts[index];
      const scale = 1 - Math.min(Math.abs(offset), 1) * 0.26;
      const w = size * scale,
        x = center + offset * (offset < 0 ? leftStep : rightStep),
        y = railY(x) - 4;
      const hangerWidth = w * 0.58;
      const collarY = y + hangerWidth * 0.18;
      context.save();
      context.translate(x, y);
      if (!media.matches) context.rotate(Math.max(-1, Math.min(1, offset)) * 0.036);
      if (shirt.naturalWidth)
        context.drawImage(wallShadow(shirt), -w * 0.60, collarY - y, w * 1.07, w * 1.07);
      if (hanger.naturalWidth)
        context.drawImage(hanger, -hangerWidth / 2, 0, hangerWidth, hangerWidth * 0.4);
      if (shirt.naturalWidth) context.drawImage(shirt, -w / 2, collarY - y, w, w);
      context.restore();
    }
    prism();
    if (shirts[((closest % ids.length) + ids.length) % ids.length].naturalWidth && hanger.naturalWidth)
      ready();
  }

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    narrow = getComputedStyle(canvas).getPropertyValue("--stacked-rail").trim() === "1";
    density = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    glass.width = Math.ceil((width * 0.24 + 20) * density);
    glass.height = canvas.height;
    repaint();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  let tween = 0;
  function stop() {
    cancelAnimationFrame(tween);
  }
  return {
    get position() {
      return position;
    },
    drag(value: number) {
      stop();
      position = value;
      repaint();
    },
    settle(value: number) {
      stop();
      if (media.matches || Math.abs(value - position) < 0.001) {
        position = value;
        repaint();
        return;
      }
      const start = performance.now(),
        from = position;
      // Keep the poster wipe and its rotating disc legible when a finger lifts
      // close to the next stop; distance-only timing made that handoff snap on
      // mobile after a confident swipe.
      const duration = Math.max(600, 200 + 460 * Math.min(1, Math.abs(value - from)));
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        position = from + (value - from) * (t * t * (3 - 2 * t));
        paint();
        if (t < 1) tween = requestAnimationFrame(tick);
      };
      tween = requestAnimationFrame(tick);
    },
    dispose() {
      disposed = true;
      stop();
      cancelAnimationFrame(frame);
      observer.disconnect();
      for (const image of [...shirts, hanger]) image.onload = null;
    },
  };
}
