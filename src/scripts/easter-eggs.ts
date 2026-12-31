/* Easter eggs: something may show up in the sky behind the Perseid page (the project's, not its news).
   Each load draws once between the five eggs and an empty sky, all six equally likely.
   While developing, ?egg=planet, ship, satellite, ufo or whale in the address calls one. */
/* the whale is full of stars: scattered at random, and cut to the shape of its body */
const stars = Array.from({ length: 110 }, () => {
  const x = 100 + Math.random() * 470, y = 52 + Math.random() * 150, r = Math.random() ** 3 * 2.4 + 0.5;
  return `<circle class="${Math.random() < 0.4 ? "star twinkle" : "star"}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" style="animation-delay:-${(Math.random() * 3).toFixed(1)}s" />`;
}).join("");
const body = "M110 118C170 105 230 60 340 55C450 50 540 90 566 130C560 152 520 186 430 196C330 206 230 176 170 150C145 140 125 132 110 130Z";

/* colours come from CSS variables, so each drawing takes the colour of its page */
const eggs = {
  whale: `<svg viewBox="0 0 600 260">
    <defs>
      <linearGradient id="egg-whale-skin" x1="1" y1="0" x2="0" y2="1">
        <stop offset="0" style="stop-color: var(--accent); stop-opacity: .34" />
        <stop offset="1" style="stop-color: var(--accent); stop-opacity: .07" />
      </linearGradient>
      <clipPath id="egg-whale-shape"><path d="${body}" /></clipPath>
    </defs>
    <g class="whale-tail">
      <path class="skin" d="M116 116C92 114 70 94 20 68C34 100 46 112 62 123C44 134 32 152 20 182C70 162 92 138 116 131Z" />
      <circle class="star twinkle" cx="52" cy="99" r="1.6" /><circle class="star" cx="78" cy="118" r="1.1" /><circle class="star twinkle" cx="50" cy="152" r="1.4" />
    </g>
    <path class="skin" d="M262 68C246 52 228 48 212 54C228 62 236 74 238 84Z" />
    <path class="skin" d="${body}" />
    <g clip-path="url(#egg-whale-shape)">${stars}</g>
    <path class="groove" d="M548 150C500 178 436 186 372 182M530 166C490 188 436 196 392 194M562 135C524 150 476 152 428 140" />
    <circle class="eye" cx="494" cy="126" r="4" />
    <path class="skin whale-fin" d="M384 166C374 204 334 240 270 252C292 226 312 190 342 170Z" />
  </svg>`,
  planet: `<svg viewBox="0 0 120 80">
    <defs><radialGradient id="egg-globe" cx=".35" cy=".3" r=".75">
      <stop offset="0" style="stop-color: color-mix(in srgb, var(--accent) 85%, var(--text))" />
      <stop offset=".55" style="stop-color: color-mix(in srgb, var(--accent) 45%, var(--bg))" />
      <stop offset="1" style="stop-color: var(--bg)" />
    </radialGradient></defs>
    <path class="ring" d="M8 46C8 34 112 20 112 34" />
    <circle cx="60" cy="40" r="28" fill="url(#egg-globe)" />
    <path class="ring" d="M112 34C112 46 8 60 8 46" />
  </svg>`,
  ship: `<svg viewBox="0 0 120 48">
    <path class="flame" d="M30 18L2 24L30 30Z" />
    <path class="trim" d="M44 16L32 3H52L66 16ZM44 32L32 45H52L66 32Z" />
    <path class="hull" d="M28 17Q70 8 112 24Q70 40 28 31Z" />
    <circle class="glass" cx="82" cy="23" r="5" />
  </svg>`,
  satellite: `<svg viewBox="0 0 120 70">
    <path class="panel-wing" d="M4 24H42V46H4ZM78 24H116V46H78Z" />
    <path class="grid-line" d="M17 24V46M29 24V46M4 35H42M91 24V46M103 24V46M78 35H116" />
    <path class="strut" d="M42 35H48M72 35H78M60 22V12" />
    <rect class="hull" x="48" y="22" width="24" height="26" rx="3" />
    <path class="trim" d="M50 8Q60 18 70 8Z" />
    <circle class="blink" cx="60" cy="35" r="3" />
  </svg>`,
  ufo: `<svg viewBox="0 0 120 80">
    <path class="beam" d="M45 46L28 80H92L75 46Z" />
    <path class="glass" d="M40 34Q42 10 60 10T80 34Z" />
    <ellipse class="hull" cx="60" cy="38" rx="52" ry="12" />
    <ellipse class="trim" cx="60" cy="42" rx="30" ry="6" />
    <circle class="blink" cx="24" cy="39" r="3" /><circle class="blink" cx="60" cy="47" r="3" /><circle class="blink" cx="96" cy="39" r="3" />
  </svg>`,
};

type Egg = keyof typeof eggs;
const eggNames = Object.keys(eggs) as Egg[];
/* how near each one is, on the same scale as the stars: nearer things move more */
const depth: Record<Egg, number> = { planet: 0.35, whale: 0.5, satellite: 0.6, ufo: 0.8, ship: 0.95 };

/* how far each one's own animation takes it above and below its spot, in pixels */
const sway: Record<Egg, [number, number]> = { planet: [10, 0], whale: [10, 0], satellite: [30, 85], ufo: [12, 16], ship: [10, 0] };

let sky: HTMLDivElement | null = null;
let near = 0, from = 0;

/* puts one egg in the background, replacing the one that was there */
function showEgg(egg: Egg) {
  if (!sky) {
    sky = document.createElement("div");
    sky.id = "eggs";
    sky.setAttribute("aria-hidden", "true");
    /* a visit happens once: when it is over, the sky is plain again (the planet just stays) */
    sky.addEventListener("animationend", (e) => {
      if (["egg-cross", "egg-drift", "egg-visit", "egg-swim"].includes(e.animationName)) sky!.replaceChildren();
    });
    document.body.append(sky);
  }
  const side = Math.random() < 0.5 ? " left" : "";
  sky.innerHTML = `<div class="egg-layer"><div class="egg egg-${egg}${side}">${eggs[egg]}</div></div>`;
  /* any height of the visible page: between the header and the bottom edge, leaving room for how it moves */
  const body = sky.querySelector<HTMLElement>(".egg")!;
  const [rise, fall] = sway[egg];
  const min = (document.querySelector("header")?.offsetHeight ?? 0) + rise;
  const max = innerHeight - body.offsetHeight - fall;
  body.style.top = `${min + Math.random() * Math.max(0, max - min)}px`;
  near = depth[egg];
  from = scrollY;
}

/* called by the starfield on every frame with its own values, so both move together */
export function driftEgg(leanX: number, leanY: number) {
  const layer = sky?.firstElementChild as HTMLElement | undefined;
  if (layer) layer.style.transform = `translate(${leanX * near * 18}px, ${leanY * near * 12 - (scrollY - from) * near * 0.12}px)`;
}

if (/\/projects\/perseid\/?$/.test(location.pathname)) {
  const asked = import.meta.env.DEV ? (new URLSearchParams(location.search).get("egg") as Egg | null) : null;
  /* one number past the last egg means nothing this time */
  const drawn = asked && eggNames.includes(asked) ? asked : eggNames[Math.floor(Math.random() * (eggNames.length + 1))];
  if (drawn) showEgg(drawn);
}