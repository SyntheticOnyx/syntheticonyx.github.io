/* One screen per section of the panel. A screen with something to save registers an "editor":
   { changed() -> boolean, save() -> Promise, reset() } and the save bar takes care of the rest. */
import { CONTENT, DATA, list, read, write, remove, parseEntry, writeEntry, writeJson } from "./github.js";
import { el, icon, button, run, label, field, card, fold, tabs, chips, listEditor } from "./ui.js";
import { previewOf, uploadUsed } from "./images.js";
import { openPreview, announcementViews, aboutViews, contactViews, textViews, projectViews, newsViews, showcaseViews } from "./preview.js";

/* ---------- checks before saving ---------- */

const LINKS = ["href", "repo", "download", "logo", "src", "cover", "icon", "image", "itch"];

/* links must be a path of the site or an https address; anything else ("javascript:...") is refused */
function checkLinks(value, key = "") {
  if (value && typeof value === "object") Object.entries(value).forEach(([k, v]) => checkLinks(v, k));
  else if (LINKS.includes(key) && /^\s*[a-z][a-z0-9+.-]*:/i.test(value) && !value.startsWith("https://"))
    throw new Error(`Endereço não permitido em "${label(key)}": use https:// ou um caminho do site.`);
}

function required(object, keys, where, jump) {
  for (const key of keys)
    if (!String(object[key] ?? "").trim()) {
      jump?.();
      throw new Error(`Preencha "${label(key)}" (${where}).`);
    }
}

/* ---------- layout pieces ---------- */

/* list on the left, one item being edited on the right (one at a time on small screens) */
function workspace(app, { search, create }) {
  const entries = el("div", { className: "entries" });
  const detail = el("div", { className: "detail" });
  const finder = search && el("input", { type: "search", placeholder: search, ariaLabel: search });
  const side = el("aside", { className: "side" }, (finder || create) && el("div", { className: "side-tools" }, finder, create), entries);
  const root = el("div", { className: "workspace" }, side, detail);
  const close = () => {
    root.classList.remove("editing");
    detail.replaceChildren(el("div", { className: "empty" }, icon("pages"), el("p", { textContent: "Escolha um item na lista para editar." })));
    entries.querySelector('[aria-current="true"]')?.removeAttribute("aria-current");
  };
  close();
  app.main.replaceChildren(root);
  return {
    entries, detail, finder, side, close,
    show(...nodes) {
      root.classList.add("editing");
      detail.replaceChildren(...nodes.filter(Boolean));
    },
  };
}

function entryButton({ image, title, meta, current }, onclick) {
  const picture = image ? el("img", { src: previewOf(image), alt: "" }) : el("b", { textContent: (title || "?")[0].toUpperCase() });
  return el("button", { type: "button", className: "entry", onclick, "aria-current": String(Boolean(current)) },
    el("span", { className: "thumb" }, picture),
    el("span", { className: "entry-text" }, el("strong", { textContent: title || "(sem título)" }), el("small", { textContent: meta })),
  );
}

function heading({ title, subtitle, onBack, actions = [] }) {
  return el("header", { className: "detail-head" },
    onBack && button("", onBack, { symbol: "back", title: "Voltar à lista", kind: "ghost back" }),
    el("div", { className: "detail-title" }, el("h2", { textContent: title }), subtitle && el("p", { textContent: subtitle })),
    el("div", { className: "actions" }, actions),
  );
}

const siteLink = (path) => el("a", { href: `../${path}`, target: "_blank", rel: "noopener", className: "button" }, icon("external"), "Ver no site");
/* "views" is a function, so that the preview takes what is typed at the moment it opens */
const previewButton = (app, views) => button("Prévia", () => openPreview(app.languages, views()), { symbol: "eye", kind: "preview-button" });

/* ---------- news and projects: one file per language ---------- */

const slugify = (text) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

const COLLECTIONS = {
  projects: {
    newLabel: "Novo projeto",
    page: "projects",
    perLanguage: ["title", "summary", "tech", "status", "body"],
    shared: [["Card e órbita", ["category", "order", "cover", "coverFit", "icon", "art", "color"]], ["Onde encontrar", ["itch"]]],
    required: ["title", "summary", "tech", "status"],
    fresh: () => ({ title: "", summary: "", category: "apps", tech: "", status: "", art: "crystal", cover: "", coverFit: "cover", icon: "", color: "", itch: "", order: 99 }),
    sort: (a, b) => a.data.order - b.data.order,
    summary: ({ data }) => ({ image: data.icon || data.cover, meta: `${data.status} · posição ${data.order}` }),
  },
  news: {
    newLabel: "Nova notícia",
    page: "news",
    perLanguage: ["title", "summary", "body"],
    shared: [["Publicação", ["date"]]],
    required: ["title", "summary"],
    fresh: () => ({ title: "", date: new Date().toISOString().replace(/\.\d+Z$/, "Z"), summary: "" }),
    sort: (a, b) => String(b.data.date).localeCompare(String(a.data.date)),
    summary: ({ data }) => ({ meta: String(data.date).slice(0, 10).split("-").reverse().join("/") }),
  },
};

async function collection(app, name) {
  const spec = COLLECTIONS[name];
  const langs = Object.keys(app.languages);
  const pathOf = (lang, id) => `${CONTENT}/${name}/${lang}/${id}.md`;
  const load = async (id) => parseEntry((await read(pathOf(langs[0], id))).text);

  const ids = (await list(`${CONTENT}/${name}/${langs[0]}`)).filter((f) => f.name.endsWith(".md")).map((f) => f.name.slice(0, -3));
  const items = await Promise.all(ids.map(async (id) => ({ id, ...(await load(id)) })));
  const detailed = name === "projects" ? (await list(`${DATA}/showcase`)).map((f) => f.name.slice(0, -5)) : [];
  let current = "";

  const create = button(spec.newLabel, () => newForm(), { symbol: "plus", kind: "primary" });
  const space = workspace(app, { search: "Procurar...", create });

  const drawList = () => {
    const wanted = slugify(space.finder.value);
    space.entries.replaceChildren(
      ...items
        .sort(spec.sort)
        .filter((item) => slugify(`${item.data.title} ${item.id}`).includes(wanted))
        .map((item) => entryButton({ ...spec.summary(item), title: item.data.title, current: item.id === current }, () => choose(item.id))),
    );
  };
  space.finder.oninput = drawList;

  const leave = () => {
    current = "";
    app.setEditor(null);
    space.close();
    drawList();
  };

  const choose = (id) =>
    run(async () => {
      if (id !== current && !app.canLeave()) return;
      await edit(id);
    });

  /* shows the editor of one entry; without "fresh" the files are read from the repository */
  async function edit(id, fresh) {
    const files = {}, entries = {};
    for (const lang of langs) {
      files[lang] = fresh ? { path: pathOf(lang, id) } : await read(pathOf(lang, id));
      entries[lang] = fresh ? { data: { ...spec.fresh(), title: fresh }, body: "" } : parseEntry(files[lang].text);
      // every field of the form must exist, even if the file left an optional one out
      for (const [key, value] of Object.entries(spec.fresh())) entries[lang].data[key] ??= value;
    }
    const sharedKeys = spec.shared.flatMap(([, keys]) => keys);
    const shared = Object.fromEntries(sharedKeys.map((key) => [key, entries[langs[0]].data[key]]));
    const textOf = (lang) => writeEntry({ data: { ...entries[lang].data, ...shared }, body: entries[lang].body });
    const saved = Object.fromEntries(langs.map((lang) => [lang, fresh ? "" : textOf(lang)]));
    current = id;
    // what the project wears when no colour of its own is chosen
    const auto = detailed.includes(id) ? JSON.parse((await read(`${DATA}/showcase/${id}.json`)).text).accent : "";

    const language = tabs(
      langs.map((lang) => [lang, app.languages[lang],
        spec.perLanguage.map((key) =>
          key === "body"
            ? field(entries[lang], "body", { hint: "Aceita Markdown: **negrito**, listas com - e links [texto](https://...)." })
            : field(entries[lang].data, key),
        ),
      ]),
    );

    const erase = () =>
      run(async () => {
        if (!confirm(`Excluir "${entries[langs[0]].data.title}" em todos os idiomas?`)) return;
        for (const lang of langs) await remove(files[lang], `Painel: excluir ${name}/${lang}/${id}`);
        items.splice(items.findIndex((item) => item.id === id), 1);
        leave();
        app.done("Excluído.");
      });

    const entry = (lang) => ({ data: { ...entries[lang].data, ...shared }, body: entries[lang].body });
    const views = () =>
      name === "news"
        ? newsViews({ id, entry })
        : projectViews({
            id,
            entry,
            auto,
            hasPage: detailed.includes(id),
            order: () =>
              [...items.filter((item) => item.id !== id).map((item) => [item.id, item.data.order]), [id, shared.order]]
                .sort((a, b) => a[1] - b[1])
                .map(([each]) => each),
          });

    space.show(
      heading({
        title: entries[langs[0]].data.title || id,
        subtitle: fresh ? `${id} · ainda não foi criado` : id,
        onBack: () => app.canLeave() && leave(),
        actions: [previewButton(app, views), !fresh && siteLink(`${spec.page}/${id}/`), !fresh && button("Excluir", erase, { symbol: "trash", kind: "danger" })],
      }),
      card("Textos", language.node),
      ...spec.shared.map(([title, keys]) => card(title, el("div", { className: "grid" }, keys.map((key) => field(shared, key, { folder: `projects/${id}`, auto }))))),
    );
    drawList();

    app.setEditor({
      changed: () => langs.some((lang) => textOf(lang) !== saved[lang]),
      reset: () => (fresh ? leave() : edit(id)),
      save: async () => {
        checkLinks(shared);
        if (name === "news" && Number.isNaN(Date.parse(shared.date))) throw new Error("Escolha a data e a hora.");
        for (const lang of langs) required(entries[lang].data, spec.required, app.languages[lang], () => language.show(lang));
        await uploadUsed(langs.map(textOf).join("")); // pictures first, so no text points to a missing one
        for (const lang of langs) {
          const text = textOf(lang);
          if (text === saved[lang]) continue;
          await write(files[lang], text, `Painel: ${name}/${lang}/${id}`);
          saved[lang] = text;
        }
        const item = { id, ...parseEntry(files[langs[0]].text) };
        const at = items.findIndex((other) => other.id === id);
        if (at < 0) items.push(item);
        else items[at] = item;
        await edit(id); // shows exactly what is now stored
      },
    });
  }

  function newForm() {
    if (!app.canLeave()) return;
    leave();
    const title = el("input", { type: "text", placeholder: name === "news" ? "Cindra 1.0.2" : "Meu jogo" });
    const id = el("input", { type: "text", spellcheck: false });
    let ownId = false;
    title.oninput = () => !ownId && (id.value = slugify(title.value));
    id.oninput = () => (ownId = true);
    const start = () =>
      run(async () => {
        const value = id.value.trim();
        if (!title.value.trim()) throw new Error("Dê um nome para começar.");
        if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(value)) throw new Error("Endereço: só letras minúsculas sem acento, números e hífens.");
        if (items.some((item) => item.id === value)) throw new Error("Já existe um com esse endereço.");
        await edit(value, title.value.trim());
      });
    title.onkeydown = id.onkeydown = (event) => event.key === "Enter" && start();
    space.show(
      heading({ title: create.textContent, onBack: leave }),
      card("",
        el("label", { className: "field" }, el("span", {}, "Nome"), title),
        el("label", { className: "field" }, el("span", {}, "Endereço da página"), id,
          el("small", { textContent: name === "news" ? "Comece pelo nome do projeto (cindra-1-0-2) para a notícia usar a cor dele." : "Vira o final do link: /projects/endereço/" })),
        el("div", {}, button("Continuar", start, { kind: "primary" })),
      ),
    );
    title.focus();
  }

  drawList();
}

/* ---------- announcements: one file with every slide ---------- */

async function announcements(app) {
  const langs = Object.keys(app.languages);
  const file = await read(`${DATA}/announcements.json`);
  const data = JSON.parse(file.text);
  data.slides = data.slides.map((slide) => ({ href: "", montage: "none", image: "", ...slide }));
  let saved = writeJson(data);
  let selected = null;

  const pages = (await list(`${CONTENT}/projects/${langs[0]}`)).map((f) => `projects/${f.name.slice(0, -3)}/`);
  const blank = { href: "", montage: "image", image: "", ...Object.fromEntries(langs.map((l) => [l, { tag: "", title: "", text: "", cta: "" }])) };

  const add = button("Novo anúncio", () => {
    const slide = structuredClone(blank);
    data.slides.push(slide);
    choose(slide);
  }, { symbol: "plus", kind: "primary" });
  const space = workspace(app, { create: add });

  const drawList = () =>
    space.entries.replaceChildren(
      ...data.slides.map((slide, i) =>
        entryButton({ image: slide.montage === "image" ? slide.image : "", title: slide[langs[0]].title, meta: `${i + 1}º · ${slide[langs[0]].tag || "sem etiqueta"}`, current: slide === selected }, () => choose(slide)),
      ),
    );

  function choose(slide) {
    selected = slide;
    const at = data.slides.indexOf(slide);
    const move = (to) => () => {
      data.slides.splice(at, 1);
      data.slides.splice(to, 0, slide);
      choose(slide);
    };
    const up = button("", move(at - 1), { symbol: "up", title: "Mostrar antes" });
    const down = button("", move(at + 1), { symbol: "down", title: "Mostrar depois" });
    const drop = button("Excluir", () => {
      if (!confirm("Excluir este anúncio? Vale depois de salvar.")) return;
      data.slides.splice(at, 1);
      selected = null;
      space.close();
      drawList();
    }, { symbol: "trash", kind: "danger" });
    up.disabled = at === 0;
    down.disabled = at === data.slides.length - 1;
    drop.disabled = data.slides.length === 1;

    const picture = el("div", {}, field(slide, "image", { folder: "announcements", hint: "Usada quando a arte é \"Uma imagem sua\"." }));
    const art = field(slide, "montage");
    const sync = () => (picture.hidden = slide.montage !== "image");
    art.addEventListener("change", sync);
    sync();

    const language = tabs(langs.map((lang) => [lang, app.languages[lang], ["tag", "title", "text", "cta"].map((key) => field(slide[lang], key))]));
    const texts = card("Textos", language.node);
    texts.addEventListener("input", drawList);

    space.show(
      heading({ title: `Anúncio ${at + 1}`, subtitle: "Aparece no carrossel da página principal", onBack: () => { selected = null; space.close(); drawList(); }, actions: [previewButton(app, () => announcementViews(data.slides, slide)), up, down, drop] }),
      texts,
      card("Destino e arte", el("div", { className: "grid" }, field(slide, "href", { suggestions: pages, hint: "Uma página do site (projects/cindra/) ou um endereço https://" }), art), picture),
    );
    drawList();
  }

  app.setEditor({
    changed: () => writeJson(data) !== saved,
    reset: () => announcements(app),
    save: async () => {
      checkLinks(data);
      data.slides.forEach((slide, i) => {
        required(slide, ["href"], `anúncio ${i + 1}`, () => choose(slide));
        for (const lang of langs) required(slide[lang], ["tag", "title", "text", "cta"], `anúncio ${i + 1}, ${app.languages[lang]}`, () => choose(slide));
      });
      const text = writeJson(data);
      await uploadUsed(text);
      await write(file, text, "Painel: anúncios");
      saved = text;
    },
  });
  drawList();
  choose(data.slides[0]);
}

/* ---------- screens that are a single form ---------- */

/* reads a JSON file, shows it and saves it back */
async function jsonScreen(app, path, build, check = () => {}, reload) {
  const file = await read(path);
  const data = JSON.parse(file.text);
  let saved = writeJson(data);
  build(data);
  app.setEditor({
    changed: () => writeJson(data) !== saved,
    reset: reload ?? (() => jsonScreen(app, path, build, check)),
    save: async () => {
      checkLinks(data);
      check(data);
      const text = writeJson(data);
      await uploadUsed(text);
      await write(file, text, `Painel: ${path.split("/").pop()}`);
      saved = text;
    },
  });
}

const about = (app) =>
  jsonScreen(app, `${DATA}/about.json`, (data) => {
    const langs = Object.keys(app.languages);
    app.main.replaceChildren(
      el("div", { className: "single" },
        heading({ title: "Sobre mim", subtitle: "O quadro no fim da página principal", actions: [previewButton(app, () => aboutViews(data)), siteLink("#about")] }),
        card("Quem", field(data, "name"), chips(data.aliases, "Apelidos")),
        card("Textos e habilidades", tabs(langs.map((l) => [l, app.languages[l], [
          field(data[l], "title"),
          field(data[l], "role"),
          field(data[l], "text", { hint: "Uma linha em branco começa outro parágrafo." }),
          el("div", { className: "field" }, el("span", {}, "Colunas de habilidades"), listEditor(data[l].groups, {
            blank: { title: "", items: [""] },
            addLabel: "Adicionar coluna",
            min: 0,
            title: (g, i) => g.title || `Coluna ${i + 1}`,
            render: (g) => [field(g, "title"), el("div", { className: "field" }, el("span", {}, "Itens"), listEditor(g.items, { blank: "", addLabel: "Adicionar item" }))],
          })),
        ]])).node),
      ),
    );
  });

const contact = (app) =>
  jsonScreen(app, `${DATA}/contact.json`, (data) => {
    const langs = Object.keys(app.languages);
    app.main.replaceChildren(
      el("div", { className: "single" },
        heading({ title: "Contato", subtitle: "A última parte da página principal", actions: [previewButton(app, () => contactViews(data)), siteLink("#contact")] }),
        card("Textos", tabs(langs.map((l) => [l, app.languages[l], ["eyebrow", "title", "text"].map((key) => field(data[l], key))])).node),
        card("Onde falar comigo", listEditor(data.links, {
          blank: { label: "", address: "" },
          title: (item) => item.label || "Novo contato",
          render: (item) => [
            field(item, "label", { name: "Nome", hint: "Ex.: E-mail, itch.io, Discord" }),
            field(item, "address", { name: "Endereço", hint: "https://... ou mailto:nome@exemplo.com. Tudo aqui fica público." }),
          ],
          addLabel: "Adicionar contato",
          min: 0,
        })),
      ),
    );
  }, (data) =>
    data.links.forEach((link, i) => {
      required(link, ["label", "address"], `contato ${i + 1}`);
      if (!/^(https:\/\/\S+|mailto:[^@\s]+@[^@\s]+)$/.test(link.address))
        throw new Error(`Contato ${i + 1}: use um endereço https:// ou mailto:nome@exemplo.com.`);
    }));

/* the fixed texts of menus and buttons, grouped, with every language side by side */
const TEXT_GROUPS = [
  ["Topo da página principal", { heroTagline: "Frase abaixo do nome", explore: "Botão para os projetos (celular)" }],
  ["Menu", { home: "Início", projects: "Projetos", news: "Novidades", about: "Sobre", contact: "Contato" }],
  ["Lista de projetos", { portfolio: "Rótulo acima do título", all: "Filtro: todos", apps: "Filtro: apps", web: "Filtro: web", tools: "Filtro: ferramentas", games: "Filtro: jogos", findProject: "Caixa de busca por nome", nothingYet: "Categoria ainda vazia", noMatch: "Busca sem resultado", fullPage: "Botão: abrir página", itch: "Botão: ver na itch.io", close: "Botão: fechar", back: "Botão: voltar" }],
  ["Novidades", { latest: "Selo do mais recente", newer: "Seta: mais novas", older: "Seta: mais antigas" }],
  ["Sobre mim", { who: "Rótulo acima do título" }],
  ["Busca e idioma", { search: "Texto da caixa de busca", language: "Nome do seletor de idioma", goProjects: "Atalho: projetos", goNews: "Atalho: novidades", goAbout: "Atalho: sobre mim", goContact: "Atalho: contato" }],
  ["Controles dos anúncios", { prev: "Anterior", next: "Próximo", pause: "Pausar" }],
  ["Google e redes sociais", { description: "Descrição do site" }],
];

const texts = (app) =>
  jsonScreen(app, `${DATA}/texts.json`, (data) => {
    const langs = Object.keys(app.languages);
    const listed = TEXT_GROUPS.flatMap(([, keys]) => Object.keys(keys));
    const others = Object.keys(data[langs[0]]).filter((key) => key !== "htmlLang" && !listed.includes(key));
    const groups = others.length ? [...TEXT_GROUPS, ["Outros", Object.fromEntries(others.map((k) => [k, k]))]] : TEXT_GROUPS;

    const search = el("input", { type: "search", placeholder: "Procurar um texto...", ariaLabel: "Procurar um texto" });
    const cards = groups.map(([title, keys]) =>
      card(title, Object.entries(keys).map(([key, name]) =>
        el("div", { className: "translation" },
          el("span", { className: "translation-name", textContent: name }),
          langs.map((lang) => field(data[lang], key, { name: app.languages[lang] })),
        ),
      )),
    );
    search.oninput = () => {
      const wanted = slugify(search.value);
      for (const group of cards) {
        let any = false;
        for (const row of group.querySelectorAll(".translation")) {
          const values = [...row.querySelectorAll("input, textarea")].map((i) => i.value).join(" ");
          row.hidden = !slugify(`${row.firstChild.textContent} ${values}`).includes(wanted);
          any ||= !row.hidden;
        }
        group.hidden = !any;
      }
    };
    app.main.replaceChildren(el("div", { className: "single wide" }, heading({ title: "Textos do site", subtitle: "Menus, botões e rótulos", actions: [previewButton(app, () => textViews(data))] }), search, cards));
  });

/* ---------- rich project pages ---------- */

/* parts of a page that can be left out, with what a new one starts as */
const OPTIONAL_GENERAL = { hero: { src: "", width: 0, height: 0 }, gallery: [], links: [], network: false };
const OPTIONAL_TEXT = { notice: "", connections: [], connectionNote: "", security: "", limits: [] };

function pageEditor(app, data, folder) {
  const langs = Object.keys(app.languages);
  const perLanguage = () => Object.fromEntries(langs.map((l) => [l, ""]));
  const LISTS = {
    gallery: { blank: { src: "", width: 0, height: 0, ...perLanguage() }, addLabel: "Adicionar captura", title: (g, i) => g[langs[0]] || `Captura ${i + 1}`,
      render: (g) => [field(g, "src", { folder }), el("div", { className: "grid" }, langs.map((l) => field(g, l, { name: `Legenda em ${app.languages[l]}` })))] },
    links: { blank: { href: "", ...perLanguage() }, addLabel: "Adicionar link", title: (x, i) => x[langs[0]] || `Link ${i + 1}`,
      render: (x) => [field(x, "href", { name: "Endereço" }), el("div", { className: "grid" }, langs.map((l) => field(x, l, { name: `Nome em ${app.languages[l]}` })))] },
    features: { blank: { title: "", items: [""] }, addLabel: "Adicionar grupo de recursos", title: (f, i) => f.title || `Grupo ${i + 1}`,
      render: (f) => [field(f, "title"), el("div", { className: "field" }, el("span", {}, "Itens"), listEditor(f.items, { blank: "", addLabel: "Adicionar item" }))] },
    steps: { blank: { title: "", text: "" }, addLabel: "Adicionar passo", title: (s, i) => `${i + 1}. ${s.title || "Passo"}`, render: (s) => [field(s, "title"), field(s, "text")] },
    connections: { blank: ["", ""], addLabel: "Adicionar linha", names: ["Onde estão os amigos", "O que usar"] },
    limits: { blank: "", addLabel: "Adicionar limite" },
  };

  const box = el("div", { className: "page-editor" });
  let active = "general";

  const draw = () => {
    const listOf = (target, key) => listEditor(target[key], { ...LISTS[key], onEmpty: key in OPTIONAL_GENERAL || key in OPTIONAL_TEXT ? () => { delete target[key]; draw(); } : undefined,
      min: key in OPTIONAL_GENERAL || key in OPTIONAL_TEXT ? 0 : 1 });
    const offer = (target, optional) => {
      const missing = Object.keys(optional).filter((key) => !(key in target));
      if (!missing.length) return null;
      return el("div", { className: "offer" }, el("span", {}, "Adicionar a esta página:"),
        missing.map((key) => button(label(key), () => {
          target[key] = structuredClone(optional[key]);
          if (LISTS[key]) target[key].push(structuredClone(LISTS[key].blank));
          draw();
        }, { symbol: "plus" })));
    };
    const section = (target, key) => (key in target ? fold(label(key), listOf(target, key)) : null);

    const general = [
      el("div", { className: "grid" }, field(data, "accent", { hint: "Se o projeto tiver uma cor própria (em Projetos), é ela que vale." }), field(data, "logoKind"), field(data, "logo", { folder }), field(data, "repo"), field(data, "download")),
      "network" in data && field(data, "network"),
      "hero" in data && fold(label("hero"), field(data.hero, "src", { folder })),
      section(data, "gallery"),
      section(data, "links"),
      offer(data, OPTIONAL_GENERAL),
    ];

    const texts = (lang) => {
      const t = data[lang];
      return [
        ["notice", "tagline", "promise", "intro"].filter((key) => key in t).map((key) => field(t, key)),
        fold(label("badges"), chips(t.badges)),
        fold(label("features"), listOf(t, "features")),
        fold(label("steps"), listOf(t, "steps")),
        "connections" in t && fold(label("connections"), listOf(t, "connections"), "connectionNote" in t && field(t, "connectionNote")),
        !("connections" in t) && "connectionNote" in t && field(t, "connectionNote"),
        ("security" in t || "limits" in t) && fold(label("security"), "security" in t && field(t, "security"), "limits" in t && listOf(t, "limits")),
        fold("Alerta e aviso legal", field(t, "warning"), field(t, "legal")),
        offer(t, OPTIONAL_TEXT),
      ];
    };

    const view = tabs([["general", "Geral e imagens", general], ...langs.map((l) => [l, app.languages[l], texts(l)])], (id) => (active = id));
    view.show(active);
    box.replaceChildren(view.node);
  };
  draw();
  return { node: box, show: (id) => { active = id; draw(); } };
}

async function pages(app) {
  const files = (await list(`${DATA}/showcase`)).filter((f) => f.name.endsWith(".json"));
  let current = "";
  const space = workspace(app, {});

  const drawList = () =>
    space.entries.replaceChildren(
      ...files.map((f) => {
        const id = f.name.slice(0, -5);
        return entryButton({ image: "", title: id, meta: "página detalhada", current: f.path === current }, () => choose(f.path));
      }),
    );
  const leave = () => {
    current = "";
    app.setEditor(null);
    space.close();
    drawList();
  };
  const choose = (path) =>
    run(async () => {
      if (path !== current && !app.canLeave()) return;
      await edit(path);
    });

  async function edit(path) {
    const id = path.split("/").pop().slice(0, -5);
    current = path;
    let editor;
    await jsonScreen(app, path,
      (data) => {
        editor = pageEditor(app, data, `projects/${id}`);
        space.show(heading({ title: id, subtitle: "Página detalhada do projeto", onBack: () => app.canLeave() && leave(), actions: [previewButton(app, () => showcaseViews(id, data)), siteLink(`projects/${id}/`)] }), card("", editor.node));
      },
      (data) => {
        required(data, ["accent", "logo", "repo", "download"], "Geral", () => editor.show("general"));
        for (const lang of Object.keys(app.languages))
          required(data[lang], ["tagline", "promise", "intro", "warning", "legal"], app.languages[lang], () => editor.show(lang));
        if (data.gallery?.some((g) => !g.src)) throw new Error("Há uma captura da galeria sem imagem.");
        if (data.hero && !data.hero.src) throw new Error("A imagem principal está sem arquivo.");
      },
      () => edit(path),
    );
    drawList();
  }

  drawList();
}

export const SECTIONS = [
  { name: "Projetos", symbol: "projects", open: (app) => collection(app, "projects") },
  { name: "Notícias", symbol: "news", open: (app) => collection(app, "news") },
  { name: "Anúncios", symbol: "announce", open: announcements },
  { name: "Sobre mim", symbol: "about", open: about },
  { name: "Contato", symbol: "mail", open: contact },
  { name: "Textos do site", symbol: "texts", open: texts },
  { name: "Páginas detalhadas", symbol: "pages", open: pages },
];
