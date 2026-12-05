/**
 * npm run check-i18n – fails if a text exists in English but not in Arabic (or the reverse),
 * or if a translation lost a placeholder like {{name}}.
 * Plural forms are compared without their suffix: Arabic has six (_zero … _other), English two.
 */
import ar from '../src/i18n/ar.json';
import en from '../src/i18n/en.json';

type Dict = Record<string, unknown>;
const PLURAL = /_(zero|one|two|few|many|other)$/;

export function flatten(d: Dict, prefix = ''): Map<string, string> {
  const out = new Map<string, string>();
  for (const [k, v] of Object.entries(d)) {
    const key = prefix + k.replace(PLURAL, '');
    if (v && typeof v === 'object') for (const [kk, vv] of flatten(v as Dict, key + '.')) out.set(kk, vv);
    else out.set(key, String(v));
  }
  return out;
}

const vars = (s: string) => (s.match(/\{\{\s*\w+\s*\}\}/g) ?? []).map((v) => v.replace(/\s/g, '')).filter((v) => v !== '{{count}}').sort().join(',');

export function compare(a: Dict, b: Dict) {
  const A = flatten(a);
  const B = flatten(b);
  return {
    missingInAr: [...A.keys()].filter((k) => !B.has(k)),
    missingInEn: [...B.keys()].filter((k) => !A.has(k)),
    placeholders: [...A.keys()].filter((k) => B.has(k) && vars(A.get(k)!) !== vars(B.get(k)!)),
    emptyAr: [...B.entries()].filter(([, v]) => !v.trim()).map(([k]) => k),
  };
}

if (require.main === module) {
  const r = compare(en, ar);
  const list = (title: string, keys: string[]) => keys.length && console.log(`\n${title} (${keys.length}):\n  ${keys.join('\n  ')}`);
  list('In en.json but not in ar.json', r.missingInAr);
  list('In ar.json but not in en.json', r.missingInEn);
  list('Placeholders differ', r.placeholders);
  list('Empty Arabic texts', r.emptyAr);
  const bad = r.missingInAr.length + r.missingInEn.length + r.placeholders.length + r.emptyAr.length;
  if (bad) {
    console.log('\ncheck-i18n: FAILED');
    process.exit(1);
  }
  console.log(`check-i18n: OK (${flatten(en).size} texts in both languages)`);
}
