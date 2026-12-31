/* Shape of a rich project page. A new project needs one file like content/showcase/cindra.json.
   Sections whose data is left out are not shown. */
type Image = { src: string; width: number; height: number };

type Text = {
  /* e.g. "this project is being reworked" */
  notice?: string;
  tagline: string;
  promise: string;
  intro: string;
  badges: string[];
  features: { title: string; items: string[] }[];
  steps: { title: string; text: string }[];
  connections?: [string, string][];
  connectionNote?: string;
  security?: string;
  limits?: string[];
  warning: string;
  legal: string;
};

export type Showcase = {
  accent: string;
  logo: string;
  /* "wordmark" already contains the name; "icon" is shown with the name under it */
  logoKind: "wordmark" | "icon";
  repo: string;
  download: string;
  /* shows the "how everyone connects" drawing */
  network?: boolean;
  hero?: Image;
  gallery?: (Image & { en: string; pt: string })[];
  links?: { href: string; en: string; pt: string }[];
  en: Text;
  pt: Text;
};
