import { useEffect, useId, useState } from "react";
import { preload } from "react-dom";

const artwork = "/catalogue/fallen-halo.avif";

// The engraving, lettering and loose feathers share one image. These windows
// use its native coordinates so each feather can move without a second copy.
const feathers = [
  [1450, 480, 105, 50],
  [1535, 520, 144, 80],
  [1815, 456, 98, 66],
  [1958, 338, 96, 80],
];

function FallenHalo() {
  const id = useId();

  return (
    <svg className="cat-engraving" viewBox="0 0 2172 652" aria-hidden="true" focusable="false">
      <defs>
        <image id={id + "-plate"} href={artwork} width="2172" height="624" />
        {/* Keep the wing and fingertips above the back of the ring. Leave the
            last letter and loose feathers out of this stationary layer. */}
        <clipPath id={id + "-cut"}>
          <path d="M0 0H2172V330H1956V475H1914V453H1804V510H1620L1556 462H1410V534H1246
            L1217 523 1208 503 1201 527 1195 527 1199 497 1177 517 1170 515 1192 485 1205 475
            V375L1140 361H1050L1010 380V492H934V624H0Z" />
        </clipPath>
        <linearGradient id={id + "-gold"}>
          <stop stopColor="#8a5d1d" />
          <stop offset=".08" stopColor="#f7dda2" />
          <stop offset=".25" stopColor="#684111" />
          <stop offset=".48" stopColor="#cda255" />
          <stop offset=".68" stopColor="#fff0c6" />
          <stop offset=".87" stopColor="#825414" />
          <stop offset="1" stopColor="#e8be75" />
        </linearGradient>
        <radialGradient id={id + "-light"}>
          <stop stopColor="white" />
          <stop offset="1" stopColor="#ffe9b1" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* The end of the E, the S and the two gold arcs are drawn separately
          so the halo can pass in front of and behind the type. */}
      <path fill="#151413" d="M930 585Q993 585 1004 496L995 588H930Z" />
      <g className="cat-halo" fill={`url(#${id}-gold)`}>
        <g transform="rotate(11 1114 542)">
          <path d="M977 543A137 41 0 0 1 1251 543H1240A126 29 0 0 0 988 543Z" />
          <path d="M978 542A136 39 0 0 1 1250 542" fill="none" stroke="#755420" strokeWidth="1.5" />
        </g>
      </g>
      <use className="cat-ink" href={"#" + id + "-plate"} clipPath={`url(#${id}-cut)`} />
      <path className="cat-falling-s" fill="#151413" d="M1192 383L1183 465C1181 404 1151 367 1110 367
        C1083 367 1064 384 1064 413C1064 466 1173 491 1173 570
        C1173 614 1138 647 1090 647C1047 647 1011 608 997 624L1027 493
        C1003 600 1040 643 1083 643C1110 643 1125 624 1125 597
        C1125 527 1022 511 1022 435C1022 395 1062 364 1107 364
        C1146 364 1178 399 1192 383Z" />
      <g className="cat-halo">
        <g transform="rotate(11 1114 542)" fill="none">
          <path d="M977 542A137 40 0 0 0 1251 542H1240A126 29 0 0 1 988 542Z" fill={`url(#${id}-gold)`} />
          <path d="M981 542A133 33 0 0 0 1247 542" stroke="#fff2d6" strokeWidth="3" />
          <path d="M977 542A137 40 0 0 0 1251 542" stroke="#916728" strokeWidth="1.6" />
        </g>
        <g className="cat-glint">
          <circle cx="1243" cy="556" r="30" fill={`url(#${id}-light)`} />
          <path fill="white" d="M1243 522L1246 550 1261 539 1249 553 1276 556 1249 559 1261 573
            1246 562 1243 589 1240 562 1225 573 1237 559 1210 556 1237 553 1225 539 1240 550Z" />
        </g>
      </g>
      {feathers.map(([x, y, width, height]) => (
        <g key={x} className="cat-feather" style={{ transformOrigin: `${x + width / 2}px ${y + height / 2}px` }}>
          <svg className="cat-ink" x={x} y={y} width={width} height={height} viewBox={[x, y, width, height].join(" ")}>
            <use href={"#" + id + "-plate"} />
          </svg>
        </g>
      ))}
    </svg>
  );
}

export function FallenHeading({ count }: { count: number }) {
  const [ready, setReady] = useState(false);
  preload(artwork, { as: "image", type: "image/avif", fetchPriority: "high" });

  // Start the moving type and engraving together, even on a cold mobile load.
  useEffect(() => {
    const image = new Image();
    image.src = artwork;
    image.decode().then(() => setReady(true)).catch(() => {
      // The typeset title is also the fallback when images are unavailable.
    });
  }, []);

  return (
    <header className="cat-heading">
      <h1 id="cat-title">
        <span className={ready ? "sr-only" : "cat-title-text"}>The <em>Pieces</em></span>
        {ready && <FallenHalo />}
      </h1>
      <div className="cat-edition">
        <span>Ch. I <span aria-hidden="true">—</span> Drop 01</span>
        <p>
          <svg aria-hidden="true" viewBox="0 0 56 16" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M9 1L2 8L9 15M2 8H54M47 1L54 8L47 15" />
          </svg>
          Slide the seam to compare both sides.
        </p>
        <span>{String(count).padStart(2, "0")} {count === 1 ? "piece" : "pieces"}</span>
      </div>
    </header>
  );
}
