import { getCollection } from "astro:content";
import languageNames from "./data/content/languages.json";
import texts from "./data/content/texts.json";

/* every language of the site, with its own name; the selector in the header lists these.
   English lives at "/", the others at "/<code>/" */
export const languages = languageNames;
export type Lang = keyof typeof languages;
export const langs = Object.keys(languages) as Lang[];

export const langPaths = () => langs.map((lang) => ({ params: { lang: lang === "en" ? undefined : lang }, props: { lang } }));

export const root = (lang: Lang) => (lang === "en" ? "/" : `/${lang}/`);
export const slug = (id: string) => id.split("/").pop()!;

export async function getNews(lang: Lang) {
  const list = await getCollection("news", ({ id }) => id.startsWith(`${lang}/`));
  return list.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

export async function getProjects(lang: Lang) {
  const list = await getCollection("projects", ({ id }) => id.startsWith(`${lang}/`));
  return list.sort((a, b) => a.data.order - b.data.order);
}

/* menu, buttons and other fixed texts */
export const ui = texts;
