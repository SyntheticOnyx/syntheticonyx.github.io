/* Talking to GitHub, and the two text formats of the site. */

export const REPO = "SyntheticOnyx/SyntheticOnyx.github.io";
export const API = "https://api.github.com";
export const SAVED = "Salvo no GitHub.";
export const DATA = "src/data/content";
export const CONTENT = "src/content";

let token = ""; // kept only in memory: a reload forgets it
let branch = "main";

const ERRORS = {
  401: "Token inválido ou vencido.",
  403: "O GitHub recusou: este token não tem permissão para isso.",
  404: "Não encontrado: o repositório ou o arquivo não existe, ou o token não tem acesso.",
  409: "O arquivo mudou no GitHub desde que você o abriu. Abra de novo antes de salvar.",
  422: "O GitHub recusou o arquivo (talvez já exista um com esse nome).",
};

async function api(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    ...options,
    cache: "no-store",
    headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${token}` },
  }).catch(() => {
    throw new Error("Não foi possível falar com o GitHub. Confira a conexão.");
  });
  if (!response.ok) throw Object.assign(new Error(ERRORS[response.status] || `Erro do GitHub (${response.status}).`), { status: response.status });
  return response.json();
}

/* returns the account name, or throws when it cannot write to the repository */
export async function signIn(value) {
  token = value;
  try {
    const user = await api("/user");
    const repository = await api(`/repos/${REPO}`);
    if (!repository.permissions?.push) throw new Error("Esta conta não pode gravar neste repositório.");
    branch = repository.default_branch;
    return user.login;
  } catch (error) {
    token = "";
    throw error;
  }
}

const contents = (path) => `/repos/${REPO}/contents/${encodeURI(path)}`;
const ref = () => `?ref=${encodeURIComponent(branch)}`;

export const list = (path) => api(contents(path) + ref());

export async function read(path) {
  const file = await api(contents(path) + ref());
  const bytes = Uint8Array.from(atob(file.content.replace(/\s/g, "")), (c) => c.charCodeAt(0));
  return { path, sha: file.sha, text: new TextDecoder().decode(bytes) };
}

/* without a sha the file is created, and GitHub refuses if it already exists */
export async function write(file, text, message) {
  const bytes = new TextEncoder().encode(text);
  const result = await api(contents(file.path), {
    method: "PUT",
    body: JSON.stringify({ message, branch, sha: file.sha, content: btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join("")) }),
  });
  file.sha = result.content.sha;
  file.text = text;
}

/* a new binary file, given in base64. Its name carries a hash of the content,
   so when GitHub says it already exists, it is this same file */
export async function upload(path, content, message) {
  try {
    await api(contents(path), { method: "PUT", body: JSON.stringify({ message, branch, content }) });
  } catch (error) {
    if (error.status !== 422) throw error;
    await api(contents(path) + ref());
  }
}

export const remove = (file, message) =>
  api(contents(file.path), { method: "DELETE", body: JSON.stringify({ message, branch, sha: file.sha }) });

/* news and projects: "key: <JSON value>" lines between ---, then the body text */
export function parseEntry(text) {
  const unknown = "Formato de arquivo não reconhecido. Edite este direto no GitHub.";
  const match = text.replace(/\r\n/g, "\n").match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!match) throw new Error(unknown);
  const data = {};
  for (const line of match[1].split("\n")) {
    if (!line.trim()) continue;
    const pair = line.match(/^(\w+):\s+(.*)$/);
    if (!pair) throw new Error(unknown);
    try {
      data[pair[1]] = JSON.parse(pair[2]);
    } catch {
      data[pair[1]] = pair[2].replace(/^'(.*)'$/, "$1"); // written by hand without quotes
    }
  }
  return { data, body: match[2] };
}

export function writeEntry({ data, body }) {
  const lines = Object.entries(data)
    .filter(([, value]) => value !== "")
    .map(([key, value]) => `${key}: ${JSON.stringify(value)}`);
  return `---\n${lines.join("\n")}\n---\n${body}`;
}

export const writeJson = (value) => `${JSON.stringify(value, null, 2)}\n`;
