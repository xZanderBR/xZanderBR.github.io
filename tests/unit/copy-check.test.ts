import { expect, test } from 'vitest';
import { findCopyViolations, parseTermsFile } from '@/lib/copy-check';

const EM = String.fromCharCode(0x2014);

test('flags em dashes with line numbers', () => {
  expect(findCopyViolations('a.mdx', `ok\nbad ${EM} here`, [])).toEqual([
    { path: 'a.mdx', line: 2, match: EM, rule: 'dashes' },
  ]);
});

test('scoped rules only apply to matching paths', () => {
  const rules = parseTermsFile('# c\nwork/licensing :: \\bgame\\b\n\\bsecretword\\b');
  expect(
    findCopyViolations('dist/work/licensing-platform/index.html', 'a game', rules),
  ).toHaveLength(1);
  expect(findCopyViolations('dist/work/rivals-toolkit/index.html', 'a game', rules)).toHaveLength(
    0,
  );
  expect(findCopyViolations('x.html', 'SecretWord', rules)).toHaveLength(1);
});

test('webhooks does not trip a hooks rule', () => {
  expect(findCopyViolations('x', 'Shopify webhooks', parseTermsFile('\\bhooks?\\b'))).toHaveLength(
    0,
  );
});

test('blank lines and comments are not rules', () => {
  expect(parseTermsFile('\n  \n# only a comment\n')).toEqual([]);
});

test('loadRules combines the local file and the CI secret, skipping missing ones', async () => {
  const { loadRules } = await import('@/lib/copy-check');
  const { rules } = loadRules([undefined, '\\bfirst\\b', null, '', 'work/x :: second']);
  expect(rules.map((r) => r.pattern.source)).toEqual(['\\bfirst\\b', 'second']);
  expect(rules[1].pathIncludes).toBe('work/x');
});

test.each([
  '619.555.0100',
  '619 555 0100',
  '(619) 555-0100',
  '6195550100',
  '+1 619-555-0100',
  '619-555-0100',
])('flags the phone number %s without any private rules', (phone) => {
  expect(findCopyViolations('x.html', `Call ${phone} today`, [])).toHaveLength(1);
});

test.each(['24,766 downloads', '101 of 107', 'Sep 2025 to May 2026', '2,500+ customers'])(
  'does not mistake %s for a phone number',
  (text) => {
    expect(findCopyViolations('x.html', text, [])).toEqual([]);
  },
);

test('flags en dashes too', () => {
  const EN = String.fromCharCode(0x2013);
  expect(findCopyViolations('a.ts', `Jul 2026 ${EN} now`, [])).toEqual([
    { path: 'a.ts', line: 1, match: EN, rule: 'dashes' },
  ]);
});

test('names the rule that matched, so CI can report it without the text', () => {
  const rules = parseTermsFile('\\bfirst\\b\n\\bsecond\\b');
  expect(findCopyViolations('x', 'the second one', rules)).toEqual([
    { path: 'x', line: 1, match: 'second', rule: 'private rule 2' },
  ]);
  expect(findCopyViolations('x', `a ${EM} b`, [])[0].rule).toBe('dashes');
});

test('a pattern that is not a valid regex is reported by number, not echoed', async () => {
  const { loadRules } = await import('@/lib/copy-check');
  const { rules, invalid } = loadRules(['\\bok\\b', 'broken(']);
  expect(rules.map((r) => r.name)).toEqual(['private rule 1']);
  expect(invalid).toEqual(['private rule 2']);
});

test('a push to main fails without the private rules', async () => {
  const { missingPrivateRules } = await import('@/lib/copy-check');
  const main = { GITHUB_REF: 'refs/heads/main', GITHUB_EVENT_NAME: 'push' };
  expect(missingPrivateRules(main, 0)).toBe(true);
  expect(missingPrivateRules(main, 3)).toBe(false);
  expect(missingPrivateRules({ ...main, GITHUB_EVENT_NAME: 'pull_request' }, 0)).toBe(false);
  expect(missingPrivateRules({}, 0)).toBe(false);
});
