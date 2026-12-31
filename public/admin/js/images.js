/* Pictures chosen in the panel. Each one is redrawn in the browser (which shrinks it and drops the
   camera data hidden in photos), waits in memory and only goes to GitHub when its text is saved. */
import { upload } from "./github.js";

const TYPES = ["image/png", "image/jpeg", "image/webp"]; // no SVG: it can carry scripts
const waiting = new Map(); // path on the site -> { data: the picture as a data: address, sent }

/* returns the path the picture will have under folder, no bigger than "max" pixels on either side */
export async function prepare(file, folder, max) {
  if (!TYPES.includes(file.type)) throw new Error("Use uma imagem PNG, JPG ou WebP.");
  if (file.size > 15 * 1024 * 1024) throw new Error("Imagem grande demais (o limite é 15 MB).");
  const picture = await createImageBitmap(file).catch(() => {
    throw new Error("Não foi possível abrir essa imagem.");
  });
  const scale = Math.min(1, max / Math.max(picture.width, picture.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(picture.width * scale));
  canvas.height = Math.max(1, Math.round(picture.height * scale));
  canvas.getContext("2d").drawImage(picture, 0, 0, canvas.width, canvas.height);

  const data = canvas.toDataURL("image/webp", 0.9); // a browser that cannot write WebP answers with PNG
  const extension = data.slice("data:image/".length, data.indexOf(";"));
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(data));
  const hash = Array.from(new Uint8Array(digest, 0, 4), (byte) => byte.toString(16).padStart(2, "0")).join("");
  const name = file.name.replace(/\.[^.]*$/, "").normalize("NFD").toLowerCase().replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  const path = `/${folder}/${name.slice(0, 40) || "imagem"}-${hash}.${extension}`;
  if (!waiting.has(path)) waiting.set(path, { data, sent: false });
  return path;
}

/* where to show a picture from: the site may not have it yet */
export const previewOf = (path) => waiting.get(path)?.data ?? path;

/* sends the waiting pictures that the text about to be saved points to */
export async function uploadUsed(text) {
  for (const [path, picture] of waiting) {
    if (picture.sent || !text.includes(JSON.stringify(path))) continue;
    await upload(`public${path}`, picture.data.slice(picture.data.indexOf(",") + 1), `Painel: imagem ${path}`);
    picture.sent = true;
  }
}
