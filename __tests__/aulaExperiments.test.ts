import fs from "fs";
import path from "path";
import { AULA_LANGS, aulaHref, aulaPageLangs } from "@/components/aula/aulaRoutes";
import { AULA_THUMBNAILS, EXPERIMENTS } from "@/components/aula/experiments";

/* the cards of the classroom home (/aula) and the links at the top of its pages come from this list */
const root = path.join(__dirname, "..");
const pageFile = (href: string) => path.join(root, "app", href, "page.tsx");

test("the home is in every language", () => {
  for (const lang of AULA_LANGS) expect(fs.existsSync(pageFile(aulaHref("/aula", lang)))).toBe(true);
});

test("every classroom page is in the list, once", () => {
  const folders = fs.readdirSync(path.join(root, "app/aula"), { withFileTypes: true })
    .filter((entry) => entry.isDirectory()).map((entry) => `/aula/${entry.name}`);
  expect(EXPERIMENTS.map((experiment) => experiment.path).sort()).toEqual(folders.sort());
});

test.each(EXPERIMENTS.map((experiment) => [experiment.path, experiment] as const))(
  "%s has its pages, its texts and its thumbnail",
  (route, { label, summary, tags, thumbnail }) => {
    // a language is offered exactly when its page exists
    for (const lang of AULA_LANGS) {
      expect(fs.existsSync(pageFile(aulaHref(route, lang)))).toBe(aulaPageLangs(route).includes(lang));
      expect(label[lang].trim()).not.toBe("");
      expect(summary[lang].trim()).not.toBe("");
      expect(tags[lang]).toHaveLength(tags.es.length);
    }
    expect(fs.existsSync(path.join(root, "public", AULA_THUMBNAILS, thumbnail))).toBe(true);
  },
);
