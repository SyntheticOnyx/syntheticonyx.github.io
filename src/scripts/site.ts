const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s);
const $$ = <T extends Element = HTMLElement>(s: string) => [...document.querySelectorAll<T>(s)];
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

import { animateName } from "./name";
import { startSky } from "./skies";
import { startSpace } from "./space";
import { driftEgg } from "./easter-eggs";

/* language menu: closes on a click elsewhere or with Escape */
const langMenu = $<HTMLDetailsElement>(".lang");
addEventListener("click", (e) => {
  if (langMenu?.open && !langMenu.contains(e.target as Node)) langMenu.open = false;
});
addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || !langMenu?.open) return;
  langMenu.open = false;
  langMenu.querySelector("summary")!.focus();
});

/* a language picked by hand is remembered, and wins over the browser's (layouts/Base.astro) */
const rememberLang = (code: string) => {
  try { localStorage.setItem("lang", code); } catch {} // storage blocked: the choice just is not kept
};
for (const link of $$(".lang a")) link.addEventListener("click", () => rememberLang(link.dataset.lang!));

/* projects orbiting the name at the top of the home page */
const hub = $(".hub");
if (hub) {
  const bodies = $$(".orbit li");
  const wide = matchMedia("(min-width: 1000px)"); // narrower than this, the orbit would cross the text
  const TURN = 90000; // one lap, in ms
  let angle = Math.PI / 6, last = 0, held = false;

  /* narrow screens: the ring stays around the logo, with a few small bodies on it instead of the links.
     How many, how big, how far apart along the line and how fast is drawn again on every load */
  const halo = document.createElement("div");
  halo.className = "halo";
  halo.setAttribute("aria-hidden", "true");
  const count = 2 + Math.floor(Math.random() * 3); // two to four
  const moons = Array.from({ length: count }, (_, i) => {
    const dot = halo.appendChild(document.createElement("i"));
    dot.style.width = dot.style.height = `${6 + Math.round(Math.random() * 8)}px`;
    return { dot, from: ((i + Math.random() * 0.7) / count) * Math.PI * 2, pace: 1.2 + Math.random() * 1.4 };
  });
  hub.querySelector(".hub-name")!.append(halo);

  /* one spot on an ellipse; the lower half is closer to us */
  const put = (el: HTMLElement, a: number, rx: number, ry: number, smallest: number, faintest: number) => {
    const near = (Math.sin(a) + 1) / 2;
    el.style.transform = `translate(-50%, -50%) translate(${Math.cos(a) * rx}px, ${Math.sin(a) * ry}px) scale(${smallest + near * (1 - smallest)})`;
    el.style.opacity = `${faintest + near * (1 - faintest)}`;
  };
  const place = () => {
    hub.classList.toggle("orbiting", wide.matches);
    if (!wide.matches) {
      bodies.forEach((body) => (body.style.transform = body.style.opacity = "")); // keeps the project's colour, set in the same attribute
      const rx = halo.offsetWidth / 2 - 1, ry = halo.offsetHeight / 2 - 1; // the middle of the 2px line
      moons.forEach((m) => put(m.dot, m.from + angle * m.pace, rx, ry, 0.8, 1));
      return;
    }
    const rx = hub.clientWidth / 2 - 90, ry = hub.clientHeight / 2 - 24; // same ellipse as the drawn line
    bodies.forEach((body, i) => put(body, angle + (i * Math.PI * 2) / bodies.length, rx, ry, 0.86, 0.72));
  };
  const turn = (now: number) => {
    const aiming = held && wide.matches;
    if (last && !aiming) angle += (Math.min(now - last, 100) / TURN) * Math.PI * 2;
    last = now;
    if (!aiming) place();
    requestAnimationFrame(turn);
  };

  // stops while someone is aiming at a project
  for (const body of bodies) {
    body.addEventListener("pointerenter", () => (held = true));
    body.addEventListener("pointerleave", () => (held = false));
    body.addEventListener("focusin", () => (held = true));
    body.addEventListener("focusout", () => (held = false));
  }
  addEventListener("resize", place);
  place();
  if (!still) requestAnimationFrame(turn);
}

/* drag with the mouse, for every row that a finger swipes: touch screens already do it on their own.
   "grab" runs when a drag starts; "release" lands a row of cards on one of them */
function dragScroll(list: HTMLElement, { grab, release }: { grab?: () => void; release?: (origin: number, moved: number) => void } = {}) {
  let from: number | null = null, origin = 0, dragged = false, settling = 0;
  list.addEventListener("pointerdown", (e) => {
    // only rows that scroll: the announcements on wide screens do not, even when a picture sticks out of them
    if (e.pointerType !== "mouse" || e.button !== 0 || list.scrollWidth <= list.clientWidth || getComputedStyle(list).overflowX === "visible") return;
    from = e.clientX;
    origin = list.scrollLeft;
    dragged = false;
  });
  addEventListener("pointermove", (e) => {
    if (from === null) return;
    if (!dragged) {
      if (Math.abs(e.clientX - from) <= 5) return;
      dragged = true;
      clearTimeout(settling);
      list.classList.add("dragging");
      grab?.();
    }
    list.scrollLeft = origin - (e.clientX - from);
  });
  addEventListener("pointerup", (e) => {
    if (from === null) return;
    const moved = e.clientX - from;
    from = null;
    if (!dragged) return;
    release?.(origin, moved);
    /* snapping comes back after the glide, or the row would jump */
    settling = window.setTimeout(() => list.classList.remove("dragging"), release ? 450 : 0);
  });
  /* letting go after a drag must not open whatever is under the cursor */
  list.addEventListener("click", (e) => {
    if (dragged) { e.preventDefault(); e.stopPropagation(); }
    dragged = false;
  }, true);
  list.addEventListener("dragstart", (e) => e.preventDefault());
}

/* the card a drag ends on: the neighbour, if it was pulled far enough */
function landing(origin: number, moved: number, step: number, last: number) {
  const pulled = Math.abs(moved) > 40 ? -Math.sign(moved) : 0;
  return Math.max(0, Math.min(last, Math.round(origin / step) + pulled));
}

/* announcements */
const stage = $("#stage");
if (stage) {
  const DURATION = 6000;
  const slides = $$(".slide"), tabs = $$(".tab"), bars = $$(".tab b"), pause = $("#pause")!;
  let current = 0, elapsed = 0, last = 0, hover = false, paused = still;
  /* narrow screens: the slides are a row of cards dragged with the finger (same width as in global.css) */
  const track = stage.querySelector<HTMLElement>(".track")!;
  const cards = matchMedia("(max-width: 900px)");
  let going: number | null = null; // the card the script itself is scrolling to
  const step = () => slides[0].offsetWidth + 10; // one card and its gap

  /* the frame, the arrows and the controls take the colour of the announcement on screen */
  const tint = () => stage.style.setProperty("--accent", slides[current].style.getPropertyValue("--accent"));
  tint();

  const mark = (i: number) => {
    current = i;
    elapsed = 0;
    tint();
    slides.forEach((el, n) => el.classList.toggle("on", n === current));
    tabs.forEach((el, n) => el.classList.toggle("on", n === current));
    bars.forEach((el, n) => (el.style.transform = `scaleX(${n === current && paused ? 1 : 0})`));
  };
  const show = (i: number) => {
    mark((i + slides.length) % slides.length);
    if (cards.matches && Math.abs(track.scrollLeft - current * step()) > 2) {
      going = current;
      track.scrollTo({ left: current * step(), behavior: still ? "auto" : "smooth" });
    }
  };
  const tick = (now: number) => {
    const dt = last ? Math.min(now - last, 1000) : 0;
    last = now;
    if (!paused && !hover && grabbedAt === null && !$("dialog[open]")) {
      elapsed += dt;
      bars[current].style.transform = `scaleX(${Math.min(elapsed / DURATION, 1)})`;
      if (elapsed >= DURATION) show(current + 1);
    }
    requestAnimationFrame(tick);
  };
  const setPaused = (value: boolean) => {
    paused = value;
    pause.textContent = paused ? "▶" : "❚❚";
  };

  tabs.forEach((tab, i) => (tab.onclick = () => show(i)));
  $("#prev")!.onclick = () => show(current - 1);
  $("#next")!.onclick = () => show(current + 1);
  setPaused(paused);
  pause.onclick = () => setPaused(!paused);

  /* dragging the cards takes over: they stop advancing by themselves until play is pressed */
  const takeOver = () => {
    if (!cards.matches) return;
    going = null;
    setPaused(true);
    bars[current].style.transform = "scaleX(1)";
  };
  track.addEventListener("scroll", () => {
    if (!cards.matches) return;
    const at = track.scrollLeft / step();
    if (going !== null) {
      if (Math.abs(at - going) < 0.02) going = null;
    } else if (Math.round(at) !== current) mark(Math.round(at));
  }, { passive: true });
  let startX = 0, startY = 0;
  track.addEventListener("touchstart", (e) => ([startX, startY] = [e.touches[0].clientX, e.touches[0].clientY]), { passive: true });
  track.addEventListener("touchmove", (e) => {
    const x = Math.abs(e.touches[0].clientX - startX);
    if (x > 10 && x > Math.abs(e.touches[0].clientY - startY)) takeOver(); // sideways, not just scrolling the page
  }, { passive: true });
  track.addEventListener("wheel", (e) => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) takeOver(); }, { passive: true });
  dragScroll(track, { grab: takeOver, release: (origin, moved) => show(landing(origin, moved, step(), slides.length - 1)) });
  cards.addEventListener("change", () => {
    going = null;
    track.scrollLeft = 0;
    show(current);
  });

  stage.onpointerenter = (e) => { if (e.pointerType === "mouse") hover = true; };
  stage.onpointerleave = () => {
    hover = false;
    stage.style.removeProperty("--px");
    stage.style.removeProperty("--py");
  };
  stage.onpointermove = (e) => {
    if (still || e.pointerType !== "mouse") return;
    const r = stage.getBoundingClientRect();
    stage.style.setProperty("--px", `${((e.clientX - r.left) / r.width - 0.5) * -22}px`);
    stage.style.setProperty("--py", `${((e.clientY - r.top) / r.height - 0.5) * -16}px`);
  };
  /* wide screens, with the mouse: the slides fade over each other, so a drag pulls the current one along
     a little, with a quiet arrow on the side it is heading to; from REACH on the arrow lights up and
     letting go changes the slide */
  const REACH = 50;
  let grabbedAt: number | null = null, pulled = false;
  const arrow = document.createElement("i");
  arrow.className = "drag-arrow";
  arrow.setAttribute("aria-hidden", "true");
  stage.append(arrow);
  const letGo = () => {
    grabbedAt = null;
    stage.classList.remove("dragging");
    stage.style.removeProperty("--drag");
  };
  stage.addEventListener("pointerdown", (e) => {
    pulled = false;
    if (cards.matches || e.pointerType !== "mouse" || e.button !== 0 || slides.length < 2) return;
    if (!(e.target as Element).closest(".dock")) grabbedAt = e.clientX;
  });
  addEventListener("pointermove", (e) => {
    if (grabbedAt === null) return;
    const d = e.clientX - grabbedAt;
    if (!pulled && Math.abs(d) <= 5) return;
    pulled = true;
    arrow.classList.toggle("next", d < 0);
    arrow.classList.toggle("prev", d > 0);
    arrow.classList.toggle("ready", Math.abs(d) >= REACH);
    stage.classList.add("dragging");
    stage.style.setProperty("--drag", `${d * 0.25}px`);
  });
  addEventListener("pointerup", (e) => {
    if (grabbedAt === null) return;
    const d = e.clientX - grabbedAt;
    letGo();
    if (pulled && Math.abs(d) >= REACH) show(current + (d < 0 ? 1 : -1));
  });
  addEventListener("pointercancel", letGo);
  stage.addEventListener("click", (e) => {
    if (pulled) { e.preventDefault(); e.stopPropagation(); } // letting go over a button must not open it
    pulled = false;
  }, true);
  stage.addEventListener("dragstart", (e) => e.preventDefault());

  /* wide touch screens keep the fading slides, so a swipe there changes them */
  let touchX = 0;
  stage.ontouchstart = (e) => (touchX = e.touches[0].clientX);
  stage.ontouchend = (e) => {
    const d = e.changedTouches[0].clientX - touchX;
    if (!cards.matches && Math.abs(d) > 50) show(current + (d < 0 ? 1 : -1));
  };

  show(0);
  requestAnimationFrame(tick);
}

/* project cards */
const detail = $<HTMLDialogElement>("#detail");
function openProject(id: string) {
  const template = $<HTMLTemplateElement>(`#project-${id}`);
  if (!detail || !template) return false;
  detail.replaceChildren(template.content.cloneNode(true));
  /* the pop-up wears the colour of its project, like the card */
  const tint = $(`.card[data-project="${id}"]`)?.style.getPropertyValue("--tint");
  if (tint) detail.style.setProperty("--accent", tint);
  else detail.style.removeProperty("--accent");
  detail.showModal();
  return true;
}
$$(".card").forEach((card) => {
  card.onclick = () => openProject(card.dataset.project!);
  card.onpointermove = (e) => {
    const r = card.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    card.style.setProperty("--mx", `${x}px`);
    card.style.setProperty("--my", `${y}px`);
    if (!still) card.style.transform = `perspective(800px) rotateX(${(0.5 - y / r.height) * 6}deg) rotateY(${(x / r.width - 0.5) * 6}deg)`;
  };
  card.onpointerleave = () => (card.style.transform = "");
});
/* the list shows what matches both the category chip and the name typed in the box */
const finder = $<HTMLInputElement>(".finder input");
const nothing = $("#projects .none");
const plain = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); // "jogo" finds "Jógo"
let category = "all";
const sift = () => {
  const wanted = plain(finder?.value.trim() ?? "");
  let shown = 0;
  $$("#projects .card").forEach((c) => {
    c.hidden = (category !== "all" && c.dataset.cat !== category) || !plain(c.querySelector("h3")!.textContent!).includes(wanted);
    if (!c.hidden) shown++;
  });
  if (nothing) {
    nothing.hidden = shown > 0;
    nothing.textContent = shown ? "" : (wanted ? nothing.dataset.nomatch! : nothing.dataset.empty!);
  }
  if (projectList) projectList.scrollLeft = 0; // the pages are laid out again by the observer below
};
finder?.addEventListener("input", sift);
$$("[data-filter]").forEach((button) => {
  button.onclick = () => {
    category = button.dataset.filter!;
    $$("[data-filter]").forEach((o) => o.setAttribute("aria-pressed", String(o === button)));
    sift();
  };
});

/* project list: pages swiped sideways, so it stays the same height however long it gets.
   The stylesheet says how many columns and rows make a page (--cols, --rows); here each card gets its place,
   filling a page left to right before the next one */
const projectList = $("#projects .grid");
if (projectList) {
  const pager = $(".pager")!, where = pager.querySelector("span")!;
  const [less, more] = $$<HTMLButtonElement>("[data-page]");
  const behavior: ScrollBehavior = still ? "auto" : "smooth";
  let pages = 1;
  /* from the start of one page to the start of the next */
  const step = () => {
    const leads = projectList.querySelectorAll<HTMLElement>(".card.page-start:not([hidden])");
    return leads.length > 1 ? leads[1].offsetLeft - leads[0].offsetLeft : projectList.clientWidth;
  };
  const update = () => {
    const rest = projectList.scrollWidth - projectList.clientWidth;
    const at = projectList.scrollLeft >= rest - 1 ? pages : Math.round(projectList.scrollLeft / step()) + 1;
    pager.hidden = pages <= 1;
    where.textContent = `${at} / ${pages}`;
    less.disabled = projectList.scrollLeft <= 1;
    more.disabled = projectList.scrollLeft >= rest - 1;
  };
  const arrange = () => {
    const style = getComputedStyle(projectList);
    const cols = Number(style.getPropertyValue("--cols")) || 1, rows = Number(style.getPropertyValue("--rows")) || 1;
    const cards = [...projectList.querySelectorAll<HTMLElement>(".card:not([hidden])")];
    pages = Math.max(1, Math.ceil(cards.length / (cols * rows)));
    cards.forEach((card, i) => {
      const sheet = Math.floor(i / (cols * rows)), slot = i % (cols * rows);
      card.style.gridColumn = String(sheet * cols + (slot % cols) + 1);
      card.style.gridRow = String(Math.floor(slot / cols) + 1);
      card.dataset.sheet = String(sheet);
      card.classList.toggle("page-start", slot === 0);
    });
    // the last page is as wide as the others; a single short row only takes the columns it uses, so it sits centred
    const used = pages > 1 ? pages * cols : Math.max(1, Math.min(cols, cards.length));
    projectList.style.setProperty("--columns", String(used));
    update();
  };
  [less, more].forEach((button) => {
    button.onclick = () => projectList.scrollBy({ left: Number(button.dataset.page) * step(), behavior });
  });
  projectList.addEventListener("scroll", update, { passive: true });
  /* the keyboard may reach a card on another page: show that page whole */
  projectList.addEventListener("focusin", (e) => {
    const card = e.target as HTMLElement;
    if (card.matches(".card:focus-visible")) projectList.scrollTo({ left: Number(card.dataset.sheet) * step(), behavior });
  });
  new ResizeObserver(arrange).observe(projectList);
  /* cards filtered out, added or replaced */
  new MutationObserver(arrange).observe(projectList, { childList: true, subtree: true, attributeFilter: ["hidden"] });
  dragScroll(projectList, {
    release: (origin, moved) => projectList.scrollTo({ left: landing(origin, moved, step(), pages - 1) * step(), behavior }),
  });
  arrange();
}

/* news timeline: the arrows only show when there is something to scroll to */
const timeline = $(".timeline");
if (timeline) {
  const arrows = $(".timeline-arrows")!;
  const [back, forward] = $$<HTMLButtonElement>("[data-scroll]");
  const update = () => {
    const rest = timeline.scrollWidth - timeline.clientWidth;
    arrows.hidden = rest <= 1;
    back.disabled = timeline.scrollLeft <= 1;
    forward.disabled = timeline.scrollLeft >= rest - 1;
  };
  [back, forward].forEach((button) => {
    button.onclick = () =>
      timeline.scrollBy({ left: Number(button.dataset.scroll) * timeline.firstElementChild!.clientWidth, behavior: still ? "auto" : "smooth" });
  });
  timeline.addEventListener("scroll", update, { passive: true });
  new ResizeObserver(update).observe(timeline);
  dragScroll(timeline);
}

/* enlarge screenshots */
const zoom = $<HTMLDialogElement>("#zoom");
if (zoom) {
  const image = zoom.querySelector("img")!;
  image.onclick = () => zoom.close();
  $$("[data-zoom]").forEach((shot) => {
    shot.onclick = () => {
      image.src = shot.dataset.zoom!;
      image.alt = shot.querySelector("img")?.alt ?? "";
      zoom.showModal();
    };
  });
}

/* highlight the menu item of the section in view */
if (stage) {
  const sections = ["projects", "news", "about", "contact"];
  /* a click on the menu marks its item at once and keeps it: the sections passed on the way must not light up,
     and the last ones share the bottom of the page. It lets go when the visitor moves on by hand */
  let asked = "";
  let arrived: number | undefined; // where the scroll of that click came to rest
  let waiting = 0;
  const arrive = () => {
    if (asked && arrived === undefined) arrived = scrollY;
  };
  // already there: no scroll, so no "scrollend". Counted in frames: a stutter delays the scroll and this alike
  const waitStill = (frames: number) => {
    waiting = requestAnimationFrame(() => (frames ? waitStill(frames - 1) : arrive()));
  };
  const mark = () => {
    if (asked && arrived !== undefined && Math.abs(scrollY - arrived) > 40) asked = "";
    let here = asked;
    if (!here) {
      here = "top";
      sections.forEach((id) => {
        if (document.getElementById(id)!.getBoundingClientRect().top < innerHeight * 0.4) here = id;
      });
      if (innerHeight + scrollY >= document.body.scrollHeight - 4) here = "contact";
    }
    $$("nav a").forEach((a) => a.classList.toggle("on", a.dataset.section === here));
  };
  const ask = (id: string) => {
    asked = id === "top" || sections.includes(id) ? id : "";
    arrived = undefined;
    cancelAnimationFrame(waiting);
    waitStill(30);
    mark();
  };
  $$("nav a").forEach((a) => a.addEventListener("click", () => ask(a.dataset.section!)));
  addEventListener("hashchange", () => ask(location.hash.slice(1)));
  // coming from another page, the browser may only scroll to the section once everything has loaded
  addEventListener("load", () => asked && ask(asked));
  for (const type of ["wheel", "touchstart"]) addEventListener(type, () => (asked = ""), { passive: true });
  addEventListener("scrollend", arrive);
  addEventListener("scroll", () => {
    cancelAnimationFrame(waiting);
    mark();
  }, { passive: true });
  ask(location.hash.slice(1));
}

/* fade content in while scrolling */
const seen = new IntersectionObserver(
  (entries) =>
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add("seen");
      seen.unobserve(e.target);
    }),
  { threshold: 0.15 },
);
$$(".reveal").forEach((el) => seen.observe(el));

/* command palette */
type Command = { label: string; href: string; project?: string; lang?: string };
const commands: Command[] = JSON.parse($("#commands")!.textContent!);
const palette = $<HTMLDialogElement>("#palette")!;
const search = $<HTMLInputElement>("#search")!;
let matches: Command[] = [], selected = 0;

function run(command?: Command) {
  if (!command) return;
  palette.close();
  if (command.lang) rememberLang(command.lang);
  if (command.project && openProject(command.project)) return;
  location.assign(command.href);
}
function list() {
  const q = search.value.toLowerCase();
  matches = commands.filter((c) => c.label.toLowerCase().includes(q));
  selected = Math.max(0, Math.min(selected, matches.length - 1));
  $("#results")!.replaceChildren(
    ...matches.map((c, i) => {
      const b = document.createElement("button");
      b.textContent = c.label;
      b.className = i === selected ? "sel" : "";
      b.onclick = () => run(c);
      return b;
    }),
  );
}
function openPalette() {
  if ($("dialog[open]")) return;
  search.value = "";
  selected = 0;
  list();
  palette.showModal();
}
$("#openPalette")!.onclick = openPalette;
search.oninput = () => { selected = 0; list(); };
search.onkeydown = (e) => {
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    selected = (selected + (e.key === "ArrowDown" ? 1 : matches.length - 1)) % (matches.length || 1);
    list();
  }
  if (e.key === "Enter") {
    e.preventDefault();
    run(matches[selected]);
  }
};
addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    openPalette();
  }
});
$$<HTMLDialogElement>("dialog").forEach((d) =>
  d.addEventListener("click", (e) => { if (e.target === d) d.close(); }),
);

/* starfield: stars twinkle, shift in layers with mouse and scroll, and now and then one shoots by */
const canvas = $<HTMLCanvasElement>("#stars")!;
const ctx = canvas.getContext("2d")!;
const accent = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim();
let width = 0, height = 0, stars: { x: number; y: number; depth: number; phase: number; gold: boolean }[] = [];
let lean = { x: 0, y: 0 };
let shot: { x: number; y: number; age: number } | null = null;
let wait = 2500, before = 0;

function paint(now: number) {
  const dt = before ? Math.min(now - before, 100) : 0;
  before = now;
  ctx.clearRect(0, 0, width, height);
  for (const s of stars) {
    /* nearer stars (higher depth) are bigger and move more */
    const x = (((s.x + lean.x * s.depth * 18 + now * 0.0022 * s.depth) % width) + width) % width;
    const y = (((s.y + lean.y * s.depth * 12 - scrollY * s.depth * 0.12) % height) + height) % height;
    const light = still ? 1 : 0.7 + 0.3 * Math.sin(now * 0.0012 * (0.5 + s.depth) + s.phase);
    const r = 0.35 + s.depth * s.depth * 1.3;
    ctx.fillStyle = s.gold ? accent : "#e9e6dc";
    ctx.globalAlpha = (0.2 + s.depth * 0.6) * light;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 7);
    ctx.fill();
    if (s.depth > 0.93) {
      /* the few closest ones get a four-point glint */
      ctx.globalAlpha *= 0.5;
      ctx.fillRect(x - r * 4, y - 0.4, r * 8, 0.8);
      ctx.fillRect(x - 0.4, y - r * 4, 0.8, r * 8);
    }
  }
  if (!still) {
    wait -= dt;
    if (!shot && wait <= 0) shot = { x: width * (0.25 + Math.random() * 0.7), y: height * Math.random() * 0.4, age: 0 };
    if (shot) {
      shot.age += dt / 900;
      const x = shot.x - shot.age * 340, y = shot.y + shot.age * 170;
      const trail = ctx.createLinearGradient(x, y, x + 110, y - 55);
      trail.addColorStop(0, accent);
      trail.addColorStop(1, "transparent");
      ctx.strokeStyle = trail;
      ctx.lineWidth = 1.4;
      ctx.globalAlpha = Math.max(0, Math.sin(shot.age * Math.PI));
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 110, y - 55);
      ctx.stroke();
      if (shot.age >= 1) { shot = null; wait = 4000 + Math.random() * 6000; }
    }
    driftEgg(lean.x, lean.y);
    requestAnimationFrame(paint);
  }
}
function fit() {
  const ratio = Math.min(devicePixelRatio || 1, 2);
  width = innerWidth;
  height = innerHeight;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  stars = Array.from({ length: Math.min(260, Math.round((width * height) / 6000)) }, () => ({
    x: Math.random() * width, y: Math.random() * height,
    depth: Math.random(), phase: Math.random() * 7, gold: Math.random() < 0.12,
  }));
  if (still) paint(0);
}
/* the home page draws its space in lines (space.ts), a project may have a sky of its own (skies.ts),
   and any other page keeps the plain starfield */
if ($(".hub")) startSpace(canvas, still, accent, driftEgg);
else if (!startSky(canvas, canvas.dataset.sky ?? "", still, accent, driftEgg)) {
  fit();
  addEventListener("resize", fit);
  if (!still) {
    addEventListener("pointermove", (e) => (lean = { x: 0.5 - e.clientX / width, y: 0.5 - e.clientY / height }));
    requestAnimationFrame(paint);
  }
}

/* the name on the home page */
const hubName = $<HTMLHeadingElement>(".hub h1");
if (hubName && !still) animateName(hubName);
