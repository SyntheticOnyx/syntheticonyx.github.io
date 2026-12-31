import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const news = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/news" }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    summary: z.string(),
  }),
});

const projects = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/projects" }),
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    category: z.enum(["apps", "web", "tools", "games"]),
    /* optional image for the card, from the public folder */
    cover: z.string().optional(),
    /* "cover" fills the card; "contain" shows a whole wordmark; "icon" centres an app icon */
    coverFit: z.enum(["cover", "contain", "icon"]).default("cover"),
    /* optional small square image for the orbit on the home page */
    icon: z.string().optional(),
    /* optional itch.io page, mostly for games: shown as a button when it is an https address */
    itch: z.string().optional(),
    /* optional colour of its own (#rrggbb) for the card highlight, the orbit and its pages */
    color: z.string().optional(),
    tech: z.string(),
    status: z.string(),
    art: z.enum(["crystal", "orbit", "peaks"]),
    order: z.number(),
  }),
});

export const collections = { news, projects };
