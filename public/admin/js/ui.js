/* Building blocks of the panel. Content only goes in through textContent and value, never innerHTML. */
import { prepare, previewOf } from "./images.js";

export const $ = (selector) => document.querySelector(selector);

export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined) continue;
    if (key === "list" || key.includes("-") || !(key in node)) node.setAttribute(key, value);
    else node[key] = value;
  }
  node.append(...children.flat(Infinity).filter((child) => child || child === 0));
  return node;
}

/* line icons, drawn in code */
const PATHS = {
  projects: "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
  news: "M5 4h11v14a2 2 0 0 0 4 0V8h-4M5 4v14a2 2 0 0 0 2 2h11M8 8h5M8 12h5M8 16h3",
  announce: "M4 10v4h3l8 5V5l-8 5zM18 9a4 4 0 0 1 0 6",
  about: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M5 20a7 7 0 0 1 14 0",
  texts: "M5 6h14M5 11h14M5 16h9",
  mail: "M4 6h16v12H4zM4 7l8 6 8-6",
  pages: "M4 5h16v14H4zM4 9h16M8 13h8M8 16h5",
  plus: "M12 5v14M5 12h14",
  trash: "M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13",
  up: "M6 15l6-6 6 6",
  down: "M6 9l6 6 6-6",
  close: "M6 6l12 12M18 6 6 18",
  back: "M15 6l-6 6 6 6",
  external: "M14 5h5v5M19 5l-8 8M11 6H5v13h13v-6",
  exit: "M10 4H5v16h5M14 8l4 4-4 4M9 12h9",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6",
  upload: "M12 16V4M7 9l5-5 5 5M5 16v4h14v-4",
};

export function icon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", "icon");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", PATHS[name]);
  svg.append(path);
  return svg;
}

export function button(text, onclick, { kind = "", symbol = "", title } = {}) {
  return el("button", { type: "button", onclick, className: kind, title, ariaLabel: !text ? title : undefined }, symbol && icon(symbol), text);
}

export function toast(text, kind = "") {
  const box = $("#toasts");
  const note = el("p", { className: kind, textContent: text });
  box.append(note);
  setTimeout(() => note.remove(), kind === "error" ? 8000 : 3500);
}

/* runs an action, showing errors and ignoring a second click while it is running */
let busy = false;
export async function run(action) {
  if (busy) return;
  busy = true;
  document.body.classList.add("busy");
  try {
    await action();
  } catch (error) {
    toast(error.message, "error");
  } finally {
    busy = false;
    document.body.classList.remove("busy");
  }
}

/* ---------- names shown to the editor ---------- */

let languages = {};
export const setLanguages = (value) => (languages = value);

const LABELS = {
  title: "Título", summary: "Resumo", body: "Texto completo", date: "Data e hora", category: "Categoria",
  tech: "Tecnologias", status: "Situação", art: "Desenho do card (quando não há imagem)", cover: "Imagem do card",
  icon: "Ícone da órbita", coverFit: "Como a imagem entra no card", order: "Posição na lista", href: "Destino do botão",
  montage: "Arte do anúncio", image: "Imagem", tag: "Etiqueta", text: "Texto", cta: "Texto do botão", role: "Função",
  notice: "Aviso no topo", tagline: "Frase principal", promise: "Frase de apoio", intro: "Introdução", badges: "Selos",
  features: "Recursos", items: "Itens", steps: "Passos", connections: "Formas de conexão", connectionNote: "Nota sobre a conexão",
  security: "Segurança", limits: "Limites", warning: "Alerta", legal: "Aviso legal", accent: "Cor da página",
  logo: "Logo", logoKind: "Tipo de logo", repo: "Endereço do repositório", download: "Endereço de download",
  network: "Mostrar o desenho da rede", hero: "Imagem principal", gallery: "Galeria", links: "Links extras", src: "Imagem",
  itch: "Página na itch.io (opcional, começa com https://)", color: "Cor do projeto", eyebrow: "Rótulo acima do título", name: "Nome",
};
export const label = (key) => languages[key] || LABELS[key] || key;

const CHOICES = {
  category: { apps: "Apps", web: "Web", tools: "Ferramentas", games: "Jogos" },
  art: { crystal: "Cristal", orbit: "Órbita", peaks: "Montanhas" },
  coverFit: { cover: "Preenche o card", contain: "Aparece inteira", icon: "Ícone centralizado" },
  montage: { image: "Uma imagem sua", cindra: "Montagem do Cindra", perseid: "Montagem do Perseid", none: "Sem arte" },
  logoKind: { icon: "Ícone com o nome embaixo", wordmark: "Logo que já traz o nome" },
};

const LONG = ["summary", "intro", "text", "warning", "legal", "security", "connectionNote", "role"];
const IMAGES = ["logo", "cover", "icon", "image", "src"];

/* ---------- fields ---------- */

const isoNow = (date) => date.toISOString().replace(/\.\d+Z$/, "Z");
/* "2026-12-31T12:00:00Z" as the value of a datetime-local input, in the editor's own time zone */
function localTime(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

/* preview of a site image; when the item has width and height they follow the picture.
   With a folder, a new picture can be sent from this computer: button or drag and drop */
function imageField(target, key, name, hint, folder) {
  const input = el("input", { type: "text", value: target[key] ?? "", placeholder: folder ? "Envie uma imagem ou cole o caminho" : "/projects/meu-projeto/imagem.png", spellcheck: false, ariaLabel: name });
  const picture = el("img", { alt: "" });
  const frame = el("span", { className: "preview" }, picture, el("small", { textContent: "sem imagem" }));
  let typed = false;
  const show = () => {
    frame.classList.remove("found");
    if (input.value.startsWith("/")) picture.src = previewOf(input.value);
    else picture.removeAttribute("src");
  };
  picture.onload = () => {
    frame.classList.add("found");
    if (typed && "width" in target) [target.width, target.height] = [picture.naturalWidth, picture.naturalHeight];
  };
  input.addEventListener("input", () => {
    typed = true;
    target[key] = input.value.trim();
    show();
  });
  show();

  const send = (file) =>
    run(async () => {
      input.value = await prepare(file, folder, key === "icon" ? 256 : 1600);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  const chooser = el("input", { type: "file", accept: "image/png,image/jpeg,image/webp", hidden: true });
  chooser.onchange = () => {
    if (chooser.files[0]) send(chooser.files[0]);
    chooser.value = "";
  };
  const node = el("div", { className: "field" },
    el("span", {}, name),
    el("span", { className: "with-preview" }, frame, input, folder && [button("Enviar", () => chooser.click(), { symbol: "upload", title: `Enviar imagem: ${name}` }), chooser]),
    hint && el("small", { textContent: hint }),
  );
  if (folder) {
    node.ondragover = (event) => {
      event.preventDefault();
      node.classList.add("dropping");
    };
    node.ondragleave = () => node.classList.remove("dropping");
    node.ondrop = (event) => {
      event.preventDefault();
      node.classList.remove("dropping");
      if (event.dataTransfer.files[0]) send(event.dataTransfer.files[0]);
    };
  }
  return node;
}

/* a colour that may be left to the site: empty means "the one of the detailed page, or the site's gold" */
function colourField(target, key, name, auto) {
  const input = el("input", { type: "color", ariaLabel: name });
  const note = el("small");
  const reset = button("Usar a automática", () => {
    target[key] = "";
    show();
  });
  const show = () => {
    const own = /^#[0-9a-f]{6}$/i.test(target[key]);
    input.value = own ? target[key] : auto || "#c9a94f";
    reset.disabled = !own;
    note.textContent = own
      ? "Cor própria deste projeto. Prefira cores vivas: as escuras somem no fundo."
      : `Automática: ${auto ? "a cor da página detalhada" : "o dourado do site"}.`;
  };
  input.addEventListener("input", () => {
    target[key] = input.value;
    show();
  });
  show();
  return el("div", { className: "field" }, el("span", {}, name), el("span", { className: "with-preview" }, input, reset), note);
}

/* one input bound to target[key]; "auto" is what an empty colour stands for */
export function field(target, key, { name = label(key), hint, suggestions, folder, auto } = {}) {
  const value = target[key];
  if (IMAGES.includes(key)) return imageField(target, key, name, hint, folder);
  if (key === "color") return colourField(target, key, name, auto);

  let input;
  let convert = () => input.value;
  if (CHOICES[key]) {
    input = el("select", {}, Object.entries(CHOICES[key]).map(([v, text]) => el("option", { value: v, textContent: text })));
    if (!value) target[key] = Object.keys(CHOICES[key])[0]; // a freshly added item
    input.value = target[key];
  } else if (typeof value === "boolean") {
    input = el("input", { type: "checkbox", checked: value, className: "switch" });
    input.addEventListener("change", () => (target[key] = input.checked));
    return el("label", { className: "field inline" }, input, el("span", {}, name));
  } else if (typeof value === "number") {
    input = el("input", { type: "number", value });
    convert = () => Number(input.value);
  } else if (key === "date") {
    input = el("input", { type: "datetime-local", value: localTime(value) });
    convert = () => (input.value ? isoNow(new Date(input.value)) : "");
  } else if (key === "accent") {
    input = el("input", { type: "color", value: /^#[0-9a-f]{6}$/i.test(value) ? value : "#c9a94f" });
  } else if (key === "body" || LONG.includes(key) || String(value ?? "").length > 70) {
    input = el("textarea", { value: value ?? "", className: key === "body" ? "long" : "", rows: key === "body" ? 12 : 3 });
  } else {
    input = el("input", { type: "text", value: value ?? "", list: suggestions ? `list-${key}` : undefined });
  }
  input.addEventListener(input.tagName === "SELECT" ? "change" : "input", () => (target[key] = convert()));
  return el("label", { className: "field" },
    el("span", {}, name),
    input,
    suggestions && el("datalist", { id: `list-${key}` }, suggestions.map((v) => el("option", { value: v }))),
    hint && el("small", { textContent: hint }),
  );
}

/* ---------- groups ---------- */

export const card = (title, ...children) => el("section", { className: "card" }, title && el("h3", { textContent: title }), children);

export function fold(title, ...children) {
  return el("details", { className: "fold" }, el("summary", {}, el("span", { textContent: title })), el("div", { className: "fold-body" }, children));
}

/* one tab per entry; the panels stay in the page so nothing typed is lost */
export function tabs(entries, onShow) {
  const bar = el("div", { className: "tabs", role: "tablist" });
  const box = el("div", { className: "tabbed" }, bar);
  const panels = {};
  const show = (id) => {
    for (const [key, { panel, tab }] of Object.entries(panels)) {
      panel.hidden = key !== id;
      tab.setAttribute("aria-selected", key === id);
    }
  };
  for (const [id, name, ...children] of entries) {
    const tab = button(name, () => {
      show(id);
      onShow?.(id);
    });
    tab.setAttribute("role", "tab");
    const panel = el("div", { className: "tab-panel" }, children);
    panels[id] = { panel, tab };
    bar.append(tab);
    box.append(panel);
  }
  show(entries[0][0]);
  return { node: box, show };
}

/* short words as removable tags; Enter or a comma adds one */
export function chips(items, name) {
  const box = el("div", { className: "chips" });
  const input = el("input", { type: "text", placeholder: "Digite e aperte Enter" });
  const add = () => {
    const value = input.value.replace(/,/g, "").trim();
    input.value = "";
    if (!value) return;
    items.push(value);
    draw();
    input.focus();
  };
  input.onkeydown = (event) => {
    if (event.key !== "Enter" && event.key !== ",") return;
    event.preventDefault();
    add();
  };
  input.onchange = add;
  const draw = () =>
    box.replaceChildren(
      ...items.map((item, i) => el("span", { className: "tag" }, item, button("", () => { items.splice(i, 1); draw(); }, { symbol: "close", title: `Remover ${item}` }))),
      input,
    );
  draw();
  return el("div", { className: "field" }, name && el("span", {}, name), box);
}

/* a list whose items can be added, moved and removed.
   Objects fold under a title; texts and pairs of texts stay on one line each. */
export function listEditor(items, { blank, title, render, addLabel = "Adicionar", min = 1, onEmpty, names = [] }) {
  const box = el("div", { className: "list-editor" });
  const opened = new WeakSet(); // which folded items stay open when the list is redrawn

  const controls = (i) => {
    const act = (change) => (event) => {
      event.preventDefault(); // a click inside a <summary> would otherwise open it
      change();
      draw();
    };
    const swap = (j) => ([items[i], items[j]] = [items[j], items[i]]);
    const up = button("", act(() => swap(i - 1)), { symbol: "up", title: "Subir", kind: "ghost" });
    const down = button("", act(() => swap(i + 1)), { symbol: "down", title: "Descer", kind: "ghost" });
    const drop = button("", act(() => { items.splice(i, 1); if (!items.length) onEmpty?.(); }), { symbol: "trash", title: "Remover", kind: "ghost danger" });
    up.disabled = i === 0;
    down.disabled = i === items.length - 1;
    drop.disabled = items.length <= min;
    return el("span", { className: "controls" }, up, down, drop);
  };

  const line = (item, i) => {
    if (typeof item === "string") {
      const input = el("input", { type: "text", value: item });
      input.oninput = () => (items[i] = input.value);
      return el("div", { className: "row" }, input, controls(i));
    }
    const inputs = item.map((part, k) => {
      const input = el("input", { type: "text", value: part, ariaLabel: names[k], placeholder: names[k] });
      input.oninput = () => (item[k] = input.value);
      return input;
    });
    return el("div", { className: "row" }, inputs, controls(i));
  };

  const draw = () => {
    box.replaceChildren(
      ...items.map((item, i) => {
        if (typeof item === "string" || Array.isArray(item)) return line(item, i);
        const heading = el("span", { textContent: title(item, i) });
        const details = el("details", { className: "fold item", open: opened.has(item) },
          el("summary", {}, heading, controls(i)),
          el("div", { className: "fold-body" }, render(item, i)),
        );
        details.addEventListener("toggle", () => opened[details.open ? "add" : "delete"](item));
        details.addEventListener("input", () => (heading.textContent = title(item, i)));
        return details;
      }),
      button(addLabel, () => {
        const item = structuredClone(blank);
        if (typeof item === "object") opened.add(item);
        items.push(item);
        draw();
      }, { symbol: "plus", kind: "add" }),
    );
  };
  draw();
  return box;
}
