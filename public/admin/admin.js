/* Admin panel. No libraries and no server: it talks only to the GitHub API, with the visitor's own token.
   GitHub decides what that token may do; the checks here are for convenience, not for security.
   This file is the frame (sign in, menu, save bar); js/screens.js has one screen per section. */
import { REPO, SAVED, DATA, read, signIn } from "./js/github.js";
import { $, el, icon, button, toast, run, setLanguages } from "./js/ui.js";
import { SECTIONS } from "./js/screens.js";

/* refuse to work inside another page's frame */
if (window.top !== window.self) {
  document.body.replaceChildren();
  throw new Error("framed");
}

let editor = null; // what is open and can be saved
const changed = () => Boolean(editor?.changed());
const refresh = () => ($("#savebar").hidden = !changed());

const app = {
  languages: {},
  main: $("#view"),
  setEditor(next) {
    editor = next;
    refresh();
  },
  /* asks before throwing away unsaved typing */
  canLeave() {
    if (!changed()) return true;
    if (!confirm("Há alterações não salvas. Descartar?")) return false;
    app.setEditor(null);
    return true;
  },
  done: (message = SAVED) => toast(message, "ok"),
};

const save = () =>
  run(async () => {
    if (!changed()) return;
    await editor.save();
    refresh();
    app.done();
  });

const discard = () =>
  run(async () => {
    if (!changed() || !confirm("Descartar as alterações que ainda não foram salvas?")) return;
    await editor.reset();
    refresh();
  });

function openSection(section, item) {
  if (!app.canLeave()) return;
  run(async () => {
    for (const other of $("#sections").children) other.removeAttribute("aria-current");
    item.setAttribute("aria-current", "page");
    app.setEditor(null);
    app.main.replaceChildren(el("p", { className: "loading", textContent: "Carregando..." }));
    await section.open(app);
  });
}

function openPanel() {
  const menu = SECTIONS.map((section) => {
    const item = button(section.name, () => openSection(section, item), { symbol: section.symbol });
    return item;
  });
  $("#sections").replaceChildren(...menu);
  $("#login").hidden = true;
  $("#panel").hidden = false;
  $("#logout").hidden = false;
  menu[0].click();
}

$("#repo").textContent = REPO;
$("#logout").prepend(icon("exit"));
$("#logout").onclick = () => location.reload();
$("#save").onclick = save;
$("#discard").onclick = discard;

// whatever is typed or clicked may change what there is to save
for (const type of ["input", "change", "click"]) document.addEventListener(type, () => setTimeout(refresh, 0));
addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
    event.preventDefault();
    save();
  }
});
addEventListener("beforeunload", (event) => {
  if (changed()) event.preventDefault();
});

$("#login").addEventListener("submit", (event) => {
  event.preventDefault();
  let ready = false;
  run(async () => {
    const user = await signIn($("#token").value.trim());
    app.languages = JSON.parse((await read(`${DATA}/languages.json`)).text);
    setLanguages(app.languages);
    $("#who").textContent = user;
    $("#token").value = "";
    ready = true;
  }).then(() => ready && openPanel());
});
