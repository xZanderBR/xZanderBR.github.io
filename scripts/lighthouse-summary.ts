// Prints each Lighthouse run's four category scores, the key speed numbers and the audits
// that failed, so a failed budget in CI shows why.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

type Audit = {
  title: string;
  score: number | null;
  scoreDisplayMode?: string;
  numericValue?: number;
  details?: { items?: { score?: number; node?: { selector?: string; snippet?: string } }[] };
};
type Report = {
  requestedUrl: string;
  fetchTime: string;
  categories: Record<string, { score: number | null; auditRefs: { id: string; weight: number }[] }>;
  audits: Record<string, Audit>;
};

const dir = '.lighthouseci';
const ms = (a?: Audit) => (a?.numericValue === undefined ? '?' : `${Math.round(a.numericValue)}ms`);
const pct = (score: number | null | undefined) => (score == null ? '?' : Math.round(score * 100));

for (const f of readdirSync(dir).filter((f) => f.startsWith('lhr-') && f.endsWith('.json'))) {
  const r = JSON.parse(readFileSync(join(dir, f), 'utf8')) as Report;
  const a = r.audits;
  const cls = a['cumulative-layout-shift']?.numericValue;
  console.log(
    [
      new URL(r.requestedUrl).pathname,
      ...['performance', 'accessibility', 'best-practices', 'seo'].map(
        (c) => `${c} ${pct(r.categories[c]?.score)}`,
      ),
      `FCP ${ms(a['first-contentful-paint'])}`,
      `LCP ${ms(a['largest-contentful-paint'])}`,
      `TBT ${ms(a['total-blocking-time'])}`,
      `CLS ${cls === undefined ? '?' : cls.toFixed(3)}`,
      `fetched ${r.fetchTime}`,
    ].join(' | '),
  );
  // Every scored audit that didn't pass, in the categories that count toward the score.
  const failing = new Set<string>();
  for (const category of Object.values(r.categories)) {
    for (const ref of category.auditRefs) {
      const audit = a[ref.id];
      if (ref.weight > 0 && audit?.scoreDisplayMode === 'binary' && audit.score === 0)
        failing.add(`${ref.id}: ${audit.title}`);
      else if (ref.weight > 0 && audit?.score != null && audit.score < 0.9)
        failing.add(`${ref.id}: ${audit.title} (${pct(audit.score)})`);
    }
  }
  for (const line of failing) console.log(`  failing ${line}`);
  // What moved, when there was layout shift.
  for (const item of (a['layout-shifts']?.details?.items ?? []).slice(0, 5)) {
    const node = item.node ?? {};
    console.log(
      `  shift ${Number(item.score ?? 0).toFixed(3)} ${node.selector ?? ''} ${node.snippet ?? ''}`.slice(
        0,
        220,
      ),
    );
  }
}
