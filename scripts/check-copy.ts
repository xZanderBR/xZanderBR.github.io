// Fails when site copy contains a dash, a phone number, or any term from the private rules:
// docs/superpowers/forbidden-terms.txt locally, the COPY_RULES secret in CI.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  BUILT_IN_RULES,
  findCopyViolations,
  loadRules,
  missingPrivateRules,
} from '../src/lib/copy-check';

const TERMS_FILE = 'docs/superpowers/forbidden-terms.txt';

function files(dir: string, exts: string[], skip: string[] = []): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .map((f) => join(dir, f))
    .filter((f) => exts.some((e) => f.endsWith(e)) && !skip.some((s) => f.startsWith(s)));
}

const { rules, invalid } = loadRules([
  existsSync(TERMS_FILE) ? readFileSync(TERMS_FILE, 'utf8') : null,
  process.env.COPY_RULES,
]);
const targets = [
  ...files('dist', ['.html']),
  ...files('src', ['.astro', '.mdx', '.ts', '.tsx'], ['src/components/ui/']),
];

if (!files('dist', ['.html']).length) {
  console.error('No built pages in dist/. Run the build first.');
  process.exit(1);
}
// Never print a private pattern: CI logs on this public repo are public too.
for (const name of invalid) console.error(`${name} is not a valid regular expression.`);
if (missingPrivateRules(process.env, rules.length)) {
  console.error('No private copy rules loaded. Is the COPY_RULES secret set?');
  process.exit(1);
}

const violations = targets.flatMap((f) => findCopyViolations(f, readFileSync(f, 'utf8'), rules));
// Locally the matched text helps; in CI only the rule's name is shown.
for (const v of violations)
  console.log(`${v.path}:${v.line}: ${v.rule}${process.env.CI ? '' : ` (${v.match})`}`);
const total = BUILT_IN_RULES.length + rules.length;
console.log(
  `Checked ${targets.length} files against ${total} rules: ${violations.length} problem(s).`,
);
process.exit(violations.length || invalid.length ? 1 : 0);
