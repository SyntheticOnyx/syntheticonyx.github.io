/* The preview: the real pages of the site, in a frame, with what is being edited written over them.
   Nothing is saved. Each "view" says which page to load and how to rewrite it.
   The markup built here follows the .astro files: when a design changes there, change it here too. */
import { el, button } from "./ui.js";
import { previewOf } from "./images.js";

const DEVICES = { desktop: ["Computador", 1280], phone: ["Celular", 390] };
const home = (lang) => (lang === "en" ? "" : `${lang}/`);

export function openPreview(languages, views) {
  let view = views[0];
  let lang = Object.keys(languages)[0];
  let device = innerWidth < 800 ? "phone" : "desktop";

  const frame = el("iframe", { title: "Prévia do site" });
  const screen = el("div", { className: "preview-screen" }, frame);
  const note = el("p", { className: "preview-note" });

  const choices = (entries, current, pick) => {
    const buttons = entries.map(([id, name]) => button(name, () => { pick(id); load(); }));
    const mark = () => buttons.forEach((b, i) => b.setAttribute("aria-pressed", String(entries[i][0] === current())));
    return { node: el("span", { className: "segmented" }, buttons), mark };
  };
  const pages = choices(views.map((v, i) => [i, v.name]), () => views.indexOf(view), (i) => (view = views[i]));
  const sizes = choices(Object.entries(DEVICES).map(([id, [name]]) => [id, name]), () => device, (id) => (device = id));
  const language = el("select", { ariaLabel: "Idioma da prévia" }, Object.entries(languages).map(([id, name]) => el("option", { value: id, textContent: name })));
  language.onchange = () => { lang = language.value; load(); };

  const dialog = el("dialog", { className: "preview-window" },
    el("header", {},
      views.length > 1 && pages.node,
      sizes.node,
      language,
      button("Fechar", () => dialog.close(), { symbol: "close", kind: "close" }),
    ),
    note,
    screen,
  );

  /* the page is drawn at the width of the chosen device and scaled to fit */
  const fit = () => {
    const width = DEVICES[device][1];
    const scale = Math.min(1, screen.clientWidth / width);
    frame.style.width = `${width}px`;
    frame.style.height = `${screen.clientHeight / scale}px`;
    frame.style.transform = `scale(${scale})`;
    frame.style.left = `${Math.max(0, (screen.clientWidth - width * scale) / 2)}px`;
  };

  function load() {
    pages.mark();
    sizes.mark();
    note.textContent = "Carregando...";
    frame.classList.remove("ready");
    fit();
    frame.contentWindow.location.replace(`../${home(lang)}${view.path?.(lang) ?? ""}`);
  }

  frame.onload = () => {
    const doc = frame.contentDocument;
    if (!doc || doc.location.href === "about:blank") return;
    try {
      if (!doc.querySelector("main")) throw new Error("a página ainda não está publicada.");
      calm(doc);
      view.apply(doc, lang);
      note.textContent = view.note ?? "Só uma prévia: nada é salvo, e os links não abrem.";
    } catch (error) {
      note.textContent = `Não foi possível montar a prévia: ${error.message}`;
    }
    frame.classList.add("ready");
  };

  addEventListener("resize", fit);
  dialog.addEventListener("close", () => {
    removeEventListener("resize", fit);
    dialog.remove();
  });
  document.body.append(dialog);
  dialog.showModal();
  load();
}

/* ---------- shared pieces ---------- */

/* removes what would get in the way: scroll animations, developer tools and leaving the page */
function calm(doc) {
  const style = doc.createElement("style");
  style.textContent = "astro-dev-toolbar { display: none !important; }";
  doc.head.append(style);
  doc.querySelectorAll(".reveal").forEach((node) => node.classList.remove("reveal"));
  doc.addEventListener("click", (event) => {
    const link = event.target.closest?.("a");
    if (!link) return;
    event.preventDefault();
    /* links to a part of the same page still take you there, as they will on the site */
    const address = link.getAttribute("href");
    if (/^#[\w-]+$/.test(address)) doc.querySelector(address)?.scrollIntoView({ behavior: "smooth" });
  }, true);
}

/* an element of the framed page */
function make(doc, tag, props = {}, ...children) {
  const node = doc.createElement(tag);
  for (const [key, value] of Object.entries(props)) if (value !== undefined && value !== false) node.setAttribute(key, value);
  node.append(...children.flat(Infinity).filter((child) => child || child === 0));
  return node;
}

/* shows just these parts of the page */
function only(doc, selector) {
  for (const part of doc.querySelector("main").children) if (!part.matches(selector)) part.style.display = "none";
}

const write = (root, selector, value) => root.querySelectorAll(selector).forEach((node) => (node.textContent = value));
const parts = (doc) => doc.querySelector("#preview-parts");

const drawing = (doc, name, className) => {
  const art = parts(doc).content.querySelector(`[data-art="${name}"]`);
  return make(doc, "div", { class: className }, art && [...art.cloneNode(true).childNodes]);
};

/* sets a colour variable on an element of the framed page, or clears it */
const paint = (node, name, colour) => (colour ? node.style.setProperty(name, colour) : node.style.removeProperty(name));

/* a small reader for the Markdown of news and projects */
const INLINE = /!\[([^\]]*)\]\(([^)\s]+)\)|\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*|`([^`]+)`/g;
const safe = (address) => /^https:\/\/|^mailto:/.test(address) || !/^\s*[a-z][a-z0-9+.-]*:/i.test(address);

function inline(doc, text) {
  const out = [];
  let from = 0;
  for (const match of text.matchAll(INLINE)) {
    const [whole, alt, image, linkText, link, bold, italic, code] = match;
    out.push(text.slice(from, match.index));
    if (image !== undefined) out.push(safe(image) ? make(doc, "img", { src: previewOf(image), alt }) : whole);
    else if (link !== undefined) out.push(safe(link) ? make(doc, "a", { href: link }, inline(doc, linkText)) : whole);
    else if (bold !== undefined) out.push(make(doc, "strong", {}, inline(doc, bold)));
    else if (italic !== undefined) out.push(make(doc, "em", {}, inline(doc, italic)));
    else out.push(make(doc, "code", {}, code));
    from = match.index + whole.length;
  }
  out.push(text.slice(from));
  return out;
}

function markdown(doc, text) {
  return text.trim().split(/\n\s*\n/).map((block) => {
    const lines = block.split("\n");
    const title = block.match(/^(#{1,6})\s+(.*)$/);
    if (block.startsWith("```")) return make(doc, "pre", {}, make(doc, "code", {}, lines.filter((l) => !l.startsWith("```")).join("\n")));
    if (title) return make(doc, `h${title[1].length}`, {}, inline(doc, title[2]));
    for (const [tag, mark] of [["ul", /^\s*[-*+]\s+/], ["ol", /^\s*\d+[.)]\s+/]])
      if (mark.test(lines[0])) return make(doc, tag, {}, lines.map((line) => make(doc, "li", {}, inline(doc, line.replace(mark, "")))));
    if (lines[0].startsWith(">")) return make(doc, "blockquote", {}, make(doc, "p", {}, inline(doc, lines.map((l) => l.replace(/^>\s?/, "")).join(" "))));
    return make(doc, "p", {}, inline(doc, lines.join(" ")));
  });
}

/* the layout of a news page and of a simple project page: a sheet with a picture on top */
function article(doc, listName, picture, body, toProject) {
  const back = make(doc, "a", { class: "chip", href: `#${listName}` }, `← ${parts(doc).dataset.back}`);
  const sheet = make(doc, "article", { class: "sheet" }, picture, make(doc, "div", { class: "sheet-body" }, body));
  const main = make(doc, "main", { class: "wrap page" }, make(doc, "div", { class: "page-top" }, back, toProject), sheet);
  doc.querySelector("main").replaceWith(main);
}

/* "2026-12-31T12:00:00Z" as the news page writes it, in the language of the framed page */
function longDate(doc, iso) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat(doc.documentElement.lang, { dateStyle: "long", timeZone: "UTC" }).format(date);
}

/* ---------- one function per section of the panel ---------- */

export function announcementViews(slides, current) {
  return [{
    name: "Carrossel",
    apply(doc, lang) {
      only(doc, "#stage");
      const old = doc.querySelector("#stage");
      const stage = old.cloneNode(false); // the site's own script keeps animating the old one
      const art = current.montage === "image"
        ? make(doc, "div", { class: "montage image" }, current.image && make(doc, "img", { class: "single", src: previewOf(current.image), alt: "" }))
        : parts(doc).content.querySelector(`.${current.montage}`)?.cloneNode(true) ?? make(doc, "div", { class: "montage" });
      const text = current[lang];
      /* the colour of the project (or of the news' project) the announcement leads to, read from its card */
      const paintFor = (slide, node) => {
        const [, kind, name] = slide.href.match(/^(projects|news)\/([^/]+)/) ?? [];
        const cards = [...doc.querySelectorAll("#projects .card")].filter((c) => (kind === "news" ? `${name}-`.startsWith(`${c.dataset.project}-`) : c.dataset.project === name));
        const card = cards.sort((a, b) => b.dataset.project.length - a.dataset.project.length)[0];
        paint(node, "--accent", card?.style.getPropertyValue("--tint"));
        return node;
      };
      paintFor(current, stage);
      const dock = old.querySelector(".dock").cloneNode(true);
      const controls = dock.querySelector(".ctrl");
      dock.replaceChildren(
        ...slides.map((slide) => {
          const bar = make(doc, "b");
          if (slide === current) bar.style.transform = "scaleX(1)";
          return paintFor(slide, make(doc, "button", { class: slide === current ? "tab on" : "tab" }, make(doc, "i", {}, bar), make(doc, "span", {}, slide[lang].title)));
        }),
        controls,
      );
      stage.append(
        make(doc, "div", { class: "track" },
          make(doc, "div", { class: "slide on" }, art,
            make(doc, "div", { class: "copy" },
              make(doc, "div", {}, make(doc, "span", { class: "badge mono" }, text.tag)),
              make(doc, "h2", {}, text.title),
              make(doc, "p", {}, text.text),
              make(doc, "div", {}, make(doc, "a", { class: "btn", href: "#" }, text.cta)),
            ),
          ),
        ),
        dock,
      );
      old.replaceWith(stage);
    },
  }];
}

export function aboutViews(data) {
  return [{
    name: "Sobre mim",
    apply(doc, lang) {
      only(doc, "#about");
      const panel = doc.querySelector("#about .panel");
      write(doc, "#about h2", data[lang].title);
      write(panel, ".role", data[lang].role);
      write(panel, ".about-name", data.name);
      panel.querySelector(".aka").replaceChildren(...data.aliases.map((alias) => make(doc, "li", {}, alias)));
      panel.querySelector(".story").replaceChildren(...data[lang].text.split(/\n\s*\n/).map((paragraph) => make(doc, "p", {}, paragraph)));
      panel.querySelector(".crafts").replaceChildren(...data[lang].groups.map((group) =>
        make(doc, "div", { class: "craft" }, make(doc, "h3", {}, group.title), make(doc, "ul", {}, group.items.map((item) => make(doc, "li", {}, item))))));
    },
  }];
}

export function contactViews(data) {
  return [{
    name: "Contato",
    apply(doc, lang) {
      only(doc, "#contact");
      const section = doc.querySelector("#contact");
      write(section, ".eyebrow", data[lang].eyebrow);
      write(section, "h2", data[lang].title);
      write(section, "h2 + p", data[lang].text);
      section.querySelector(".contacts").replaceChildren(
        ...data.links.filter((link) => /^(https:\/\/|mailto:)/.test(link.address)).map((link) =>
          make(doc, "li", {}, make(doc, "a", { href: link.address },
            make(doc, "b", {}, link.label),
            make(doc, "span", {}, link.address.replace(/^mailto:|^https:\/\/(www\.)?|\/$/g, "")),
          )),
        ),
      );
    },
  }];
}

const TEXT_PLACES = {
  contact: 'nav a[data-section="contact"]',
  heroTagline: ".hub-name p",
  explore: ".explore .label",
  home: 'nav a[data-section="top"]',
  projects: 'nav a[data-section="projects"], #projects h2',
  news: 'nav a[data-section="news"], #news h2',
  about: 'nav a[data-section="about"]',
  portfolio: "#projects .eyebrow",
  all: '[data-filter="all"]', apps: '[data-filter="apps"]', web: '[data-filter="web"]', tools: '[data-filter="tools"]', games: '[data-filter="games"]',
  latest: ".timeline .badge",
  who: "#about .eyebrow",
};

export function textViews(data) {
  return [{
    name: "Página principal",
    note: "Os textos da busca, dos botões sem rótulo e das outras páginas não aparecem aqui.",
    apply(doc, lang) {
      for (const [key, selector] of Object.entries(TEXT_PLACES)) write(doc, selector, data[lang][key]);
    },
  }];
}

/* entry(lang) -> { data, body } of what is being edited; order: project ids as the list will be;
   auto: the colour the project wears when it has none of its own */
export function projectViews({ id, entry, order, hasPage, auto }) {
  const colourOf = (data) => (/^#[0-9a-f]{6}$/i.test(data.color) ? data.color : auto);
  const cover = (doc, data, className) =>
    data.cover
      ? make(doc, "span", { class: `${className} ${data.coverFit}${data.icon ? " has-mini" : ""}` },
          make(doc, "img", { src: previewOf(data.cover), alt: "" }),
          data.icon && make(doc, "img", { class: "mini", src: previewOf(data.icon), alt: "" }),
        )
      : drawing(doc, data.art, className);

  const onHome = {
    name: "Na página principal",
    apply(doc, lang) {
      const { data } = entry(lang);
      only(doc, ".hub, #projects");

      const grid = doc.querySelector("#projects .grid");
      const card = make(doc, "button", { class: "card", "data-project": id },
        cover(doc, data, "cover"),
        make(doc, "div", { class: "body" },
          make(doc, "h3", {}, data.title),
          make(doc, "p", {}, data.summary),
          make(doc, "div", { class: "meta mono" }, make(doc, "span", {}, data.tech), make(doc, "span", {}, data.status)),
        ),
      );
      paint(card, "--tint", colourOf(data));
      const old = grid.querySelector(`[data-project="${id}"]`);
      if (old) old.replaceWith(card);
      else grid.append(card);
      for (const each of order()) {
        const found = grid.querySelector(`[data-project="${each}"]`);
        if (found) grid.append(found);
      }

      /* the orbit: a still copy, so the site's script does not move it away */
      const old_hub = doc.querySelector(".hub");
      const hub = old_hub.cloneNode(true);
      const orbit = hub.querySelector(".orbit");
      const itemOf = (project) => [...orbit.children].find((li) => li.querySelector("a").getAttribute("href").endsWith(`projects/${project}/`));
      let item = itemOf(id);
      if (!item) orbit.append((item = make(doc, "li", {}, make(doc, "a", { href: `projects/${id}/` }))));
      paint(item, "--tint", colourOf(data));
      const icon = data.icon || (data.coverFit === "icon" ? data.cover : "");
      item.querySelector("a").replaceChildren(icon ? make(doc, "img", { src: previewOf(icon), alt: "", width: 26, height: 26 }) : make(doc, "i"), ` ${data.title}`);
      for (const each of order()) {
        const found = itemOf(each);
        if (found) orbit.append(found);
      }
      /* phones show the first three icons on a button instead of the orbit */
      hub.querySelector(".explore .stack").replaceChildren(
        ...[...orbit.children].slice(0, 3).map((li) => li.querySelector("img")?.cloneNode() ?? make(doc, "i")),
      );
      old_hub.replaceWith(hub);
      if (hub.classList.contains("orbiting")) {
        const rx = hub.clientWidth / 2 - 90, ry = hub.clientHeight / 2 - 24;
        [...orbit.children].forEach((li, i) => {
          const angle = Math.PI / 6 + (i * Math.PI * 2) / orbit.children.length;
          li.style.transform = `translate(-50%, -50%) translate(${Math.cos(angle) * rx}px, ${Math.sin(angle) * ry}px)`;
          li.style.opacity = "1";
        });
      }
      /* starts at the card, on whichever page of the list it falls; the orbit is a scroll up */
      const view = doc.defaultView;
      view.setTimeout(() => {
        const lead = (sheet) => grid.querySelector(`.card.page-start[data-sheet="${sheet}"]`);
        if (card.dataset.sheet) grid.scrollLeft = lead(card.dataset.sheet).offsetLeft - lead("0").offsetLeft;
      }, 50); // after the site's script has given the card its place
      view.scrollTo({ top: card.getBoundingClientRect().top + view.scrollY - (view.innerHeight - card.offsetHeight) / 2, behavior: "instant" });
    },
  };

  const ownPage = {
    name: "Página do projeto",
    path: () => (hasPage ? `projects/${id}/` : ""),
    note: hasPage ? "Este projeto tem página detalhada: o conteúdo dela se edita em \"Páginas detalhadas\". Daqui só vem o nome." : undefined,
    apply(doc, lang) {
      const { data, body } = entry(lang);
      paint(doc.documentElement, "--accent", colourOf(data));
      if (hasPage) {
        const title = doc.querySelector(".sc-hero h1");
        const image = title.querySelector("img");
        if (image.classList.contains("wordmark")) image.alt = data.title;
        else title.replaceChildren(image, data.title);
        return;
      }
      article(doc, "projects", drawing(doc, data.art, "cover big"), [
        make(doc, "div", { class: "mono eyebrow" }, `${data.tech} · ${data.status}`),
        make(doc, "h1", {}, data.title),
        make(doc, "p", { class: "lead" }, data.summary),
        make(doc, "div", { class: "prose" }, markdown(doc, body)),
        data.itch?.startsWith("https://") && make(doc, "a", { class: "btn", href: data.itch }, parts(doc).dataset.itch),
      ]);
    },
  };

  return [onHome, ownPage];
}

export function newsViews({ id, entry }) {
  const day = (data) => String(data.date).slice(0, 10);
  return [
    {
      name: "Na linha do tempo",
      apply(doc, lang) {
        const { data } = entry(lang);
        only(doc, "#news");
        const list = doc.querySelector("#news .timeline");
        const latest = list.querySelector(".badge");
        const badge = latest?.textContent ?? "";
        latest?.remove();
        const project = [...doc.querySelectorAll("#projects .card")].find(({ dataset }) => id === dataset.project || id.startsWith(`${dataset.project}-`));
        const item = make(doc, "li", {},
          make(doc, "time", { class: "mono" }, day(data)),
          make(doc, "i", { class: "node" }),
          make(doc, "a", { href: `news/${id}/` }, make(doc, "h3", {}, data.title), make(doc, "p", {}, data.summary)),
        );
        if (project) paint(item, "--tint", project.style.getPropertyValue("--tint"));
        const old = list.querySelector(`a[href$="news/${id}/"]`)?.closest("li");
        if (old) old.replaceWith(item);
        else list.prepend(item);
        const sorted = [...list.children].sort((a, b) => b.querySelector("time").textContent.localeCompare(a.querySelector("time").textContent));
        sorted.forEach((li) => li.classList.remove("latest"));
        sorted[0].classList.add("latest");
        sorted[0].querySelector("a").prepend(make(doc, "span", { class: "badge mono" }, badge));
        list.replaceChildren(...sorted);
      },
    },
    {
      name: "Página da notícia",
      apply(doc, lang) {
        const { data, body } = entry(lang);
        /* the project the name starts with lends its colour, picture and name; its card has them all */
        const card = [...doc.querySelectorAll("#projects .card")].find(({ dataset }) => id === dataset.project || id.startsWith(`${dataset.project}-`));
        if (card) paint(doc.documentElement, "--accent", card.style.getPropertyValue("--tint"));
        const picture = card?.querySelector(".cover").cloneNode(true);
        if (picture) {
          picture.classList.add("big");
          picture.classList.remove("has-mini");
          picture.querySelector(".mini")?.remove();
        }
        article(doc, "news", picture, [
          make(doc, "div", { class: "sheet-meta" },
            card && make(doc, "span", { class: "badge mono" }, card.querySelector("h3").textContent),
            make(doc, "time", { class: "mono" }, longDate(doc, data.date)),
          ),
          make(doc, "h1", {}, data.title),
          make(doc, "p", { class: "lead" }, data.summary),
          make(doc, "div", { class: "prose" }, markdown(doc, body)),
          card && make(doc, "a", { class: "btn", href: `projects/${card.dataset.project}/` }, parts(doc).dataset.full),
        ], card && make(doc, "a", { class: "chip to-project", href: `projects/${card.dataset.project}/` }, `${card.querySelector("h3").textContent} →`));
      },
    },
  ];
}

export function showcaseViews(id, data) {
  return [{
    name: "Página do projeto",
    path: () => `projects/${id}/`,
    apply(doc, lang) {
      const main = doc.querySelector("main.showcase");
      const labels = JSON.parse(main.dataset.labels);
      const scope = main.getAttributeNames().find((n) => n.startsWith("data-astro-cid")); // the page's own styles need it
      const h = (tag, props, ...children) => make(doc, tag, { ...props, [scope]: scope && "" }, ...children);
      const t = data[lang];
      const name = main.querySelector(".sc-hero h1").textContent.trim() || main.querySelector(".sc-hero h1 img").alt;
      const zoom = main.querySelector("#zoom");
      const section = (className, title, ...children) => h("section", { class: className }, h("h2", {}, title), children);
      const panel = (title, ...children) => h("div", { class: "panel" }, h("h3", {}, title), children);
      const items = (list) => h("ul", {}, list.map((i) => h("li", {}, i)));
      const download = () => h("a", { class: "btn", href: data.download }, `↓ ${labels.download}`);
      const shot = (image, className) =>
        h("button", { class: className }, h("img", { src: previewOf(image.src), width: image.width || undefined, height: image.height || undefined, alt: "" }));

      const network = () => {
        const svg = (tag, attributes, text) => {
          const node = doc.createElementNS("http://www.w3.org/2000/svg", tag);
          for (const [key, value] of Object.entries({ ...attributes, ...(scope && { [scope]: "" }) })) node.setAttribute(key, value);
          if (text) node.textContent = text;
          return node;
        };
        const friends = [[90, 60], [510, 60], [90, 240], [510, 240]];
        const drawingBox = svg("svg", { class: "sc-net", viewBox: "0 0 600 300" });
        drawingBox.append(
          ...friends.map(([x, y]) => svg("line", { x1: x, y1: y, x2: 300, y2: 150 })),
          svg("circle", { class: "host", cx: 300, cy: 150, r: 44 }),
          svg("text", { x: 300, y: 155 }, labels.host),
          ...friends.flatMap(([x, y]) => [svg("circle", { cx: x, cy: y, r: 32 }), svg("text", { x, y: y + 4 }, labels.friend)]),
        );
        return drawingBox;
      };

      doc.documentElement.style.setProperty("--accent", main.dataset.ownColour || data.accent);
      const content = [
        main.querySelector(":scope > a.chip"),
        h("div", { class: "sc-hero" },
          data.logoKind === "wordmark"
            ? h("h1", {}, h("img", { class: "wordmark", src: previewOf(data.logo), alt: name, width: 1200, height: 400 }))
            : h("h1", {}, h("img", { class: "icon", src: previewOf(data.logo), alt: "", width: 128, height: 128 }), name),
          t.notice && h("p", { class: "sc-notice" }, t.notice),
          h("p", { class: "sc-tagline" }, t.tagline),
          h("p", { class: "sc-promise" }, t.promise),
          h("div", { class: "sc-actions" }, download(), h("a", { class: "btn ghost", href: data.repo }, labels.code),
            doc.querySelector(".sc-actions .itch")?.cloneNode(true)), // comes from the project, not from this form
          h("ul", { class: "sc-badges" }, t.badges.map((b) => h("li", { class: "chip" }, b))),
          main.querySelector(".sc-latest"), // the news are not edited here: kept as they are
        ),
        data.hero && shot(data.hero, data.hero.height > data.hero.width ? "shot sc-main portrait" : "shot sc-main"),
        h("p", { class: "sc-intro" }, t.intro),
        main.querySelector(".sc-news"),
        section("", labels.features, h("div", { class: "sc-grid" }, t.features.map((f) => panel(f.title, items(f.items))))),
        data.network && section("", labels.how, h("p", {}, labels.direct), network()),
        section("", labels.start, h("ol", { class: "sc-steps" }, t.steps.map((s) => h("li", { class: "panel" }, h("h3", {}, s.title), h("p", {}, s.text))))),
        data.gallery && section("", labels.shots, h("div", { class: "sc-gallery" }, data.gallery.map((g) => h("figure", {}, shot(g, "shot"), h("figcaption", {}, g[lang]))))),
        t.connections && section("", labels.connect,
          h("table", { class: "sc-table" },
            h("thead", {}, h("tr", {}, h("th", {}, labels.where), h("th", {}, labels.use))),
            h("tbody", {}, t.connections.map(([where, use]) => h("tr", {}, h("td", {}, where), h("td", {}, use)))),
          ),
          h("p", {}, t.connectionNote),
        ),
        section("", labels.security,
          t.security && h("p", {}, t.security),
          t.limits && h("div", { class: "panel sc-limits" }, h("h3", {}, labels.limits), items(t.limits)),
          h("p", { class: "sc-warning" }, t.warning),
        ),
        h("section", { class: "sc-end" },
          download(),
          data.links && h("p", {}, data.links.flatMap((link, i) => [i > 0 && " · ", h("a", { href: link.href }, link[lang])])),
          h("p", {}, t.legal),
        ),
        zoom,
      ];
      main.replaceChildren(...content.filter(Boolean));
    },
  }];
}
