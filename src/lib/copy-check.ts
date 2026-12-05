// Each rule has a name, so a report can say which rule matched without repeating the text:
// the private rules' terms must never end up in public CI logs.
export type Rule = { pathIncludes?: string; pattern: RegExp; name: string };
export type Violation = { path: string; line: number; match: string; rule: string };

// Built from their code points so this file never contains the characters themselves.
const DASHES: Rule = {
  pattern: new RegExp(`[${String.fromCharCode(0x2013, 0x2014)}]`),
  name: 'dashes',
};

// Any US phone number: optional +1, then dots, spaces, dashes, parentheses or nothing.
export const PHONE = /(?:\+?1[-. ]?)?\(?\b\d{3}\)?[-. ]?\d{3}[-. ]?\d{4}\b/;
const PHONE_RULE: Rule = { pattern: PHONE, name: 'phone number' };

export const BUILT_IN_RULES = [DASHES, PHONE_RULE];

type Parsed = { rules: Rule[]; invalid: string[] };

// One rule per line: "regex", or "path-fragment :: regex" to scope it.
// Blank lines and lines starting with # are ignored. Patterns are case-insensitive.
// Rules are numbered from `first`; a line that isn't a valid regex is listed by its number.
function parse(text: string, first = 1): Parsed {
  const out: Parsed = { rules: [], invalid: [] };
  text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'))
    .forEach((l, i) => {
      const name = `private rule ${first + i}`;
      const [scope, pattern] = l.includes(' :: ') ? l.split(' :: ', 2) : [undefined, l];
      try {
        out.rules.push({
          pathIncludes: scope?.trim(),
          pattern: new RegExp(pattern.trim(), 'i'),
          name,
        });
      } catch {
        out.invalid.push(name);
      }
    });
  return out;
}

export function parseTermsFile(text: string): Rule[] {
  return parse(text).rules;
}

export function findCopyViolations(path: string, text: string, rules: Rule[]): Violation[] {
  const active = [...BUILT_IN_RULES, ...rules].filter(
    (r) => !r.pathIncludes || path.includes(r.pathIncludes),
  );
  const found: Violation[] = [];
  text.split('\n').forEach((lineText, i) => {
    for (const rule of active) {
      const m = lineText.match(rule.pattern);
      if (m) found.push({ path, line: i + 1, match: m[0], rule: rule.name });
    }
  });
  return found;
}

// Rules can come from the local file and from the COPY_RULES secret in CI, numbered in
// that order.
export function loadRules(sources: (string | null | undefined)[]): Parsed {
  const out: Parsed = { rules: [], invalid: [] };
  for (const source of sources) {
    if (!source) continue;
    const { rules, invalid } = parse(source, out.rules.length + out.invalid.length + 1);
    out.rules.push(...rules);
    out.invalid.push(...invalid);
  }
  return out;
}

// A push to main must be checked against the private rules; on forks and Dependabot pull
// requests the secret isn't available, and the built-in rules are all there is.
export function missingPrivateRules(
  env: Record<string, string | undefined>,
  privateRules: number,
): boolean {
  return env.GITHUB_REF === 'refs/heads/main' && env.GITHUB_EVENT_NAME === 'push' && !privateRules;
}
