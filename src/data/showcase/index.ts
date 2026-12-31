/* every project that has its own rich page: one file in data/content/showcase,
   with the same name as the project's content file */
import type { Showcase } from "./types";

const files = import.meta.glob<Showcase>("../content/showcase/*.json", { eager: true, import: "default" });

export const showcases: Record<string, Showcase> = Object.fromEntries(
  Object.entries(files).map(([path, data]) => [path.split("/").pop()!.replace(".json", ""), data]),
);

type Project = { id: string; data: { color?: string } };
const nameOf = (project: Project) => project.id.split("/").pop()!;

/* the colour chosen for the project in the panel, when there is one */
export const ownColour = (project: Project) => (/^#[0-9a-f]{6}$/i.test(project.data.color ?? "") ? project.data.color : undefined);

/* its own colour, else the one of its detailed page, else none (the site's gold) */
export const colourOf = (project: Project) => ownColour(project) ?? showcases[nameOf(project)]?.accent;

/* news files start with the name of their project (cindra-1-0-1): that is how they get its colour and cover.
   With projects such as "cindra" and "cindra-web", the longest name that fits wins */
export const newsProject = <T extends Project>(id: string, projects: T[]) =>
  projects
    .filter((p) => id === nameOf(p) || id.startsWith(`${nameOf(p)}-`))
    .sort((a, b) => nameOf(b).length - nameOf(a).length)[0];
