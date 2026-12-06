// Every page of the site, read from the content folder in display order, so a new project
// gets tested (and run through Lighthouse) without editing a list.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = join(process.cwd(), 'src/content/projects');

export const slugs = readdirSync(dir)
  .filter((f) => f.endsWith('.mdx'))
  .map((f) => ({
    slug: f.replace(/\.mdx$/, ''),
    order: Number(readFileSync(join(dir, f), 'utf8').match(/^order: (\d+)$/m)?.[1]),
  }))
  .sort((a, b) => a.order - b.order)
  .map((p) => p.slug);

export const caseStudies = slugs.map((s) => `/work/${s}/`);
export const pages = ['/', ...caseStudies];
