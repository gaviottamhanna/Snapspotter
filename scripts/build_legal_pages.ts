/**
 * Builds the web pages of the privacy policy and terms from the same text as the app
 * (src/legal/content.ts): public/privacy.html and public/terms.html, English and Arabic on
 * one page. The web build (`npx expo export --platform web`) copies public/ to the site, so they
 * are served at https://<your-domain>/privacy.html and /terms.html — the links the stores ask for.
 *
 *   npm run legal:web      (run again after changing src/legal/content.ts, then commit)
 */
import { writeFileSync } from 'node:fs';
import { CONTACT_EMAIL, LEGAL_DRAFT, privacy, terms, type LegalDoc } from '../src/legal/content';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const para = (body: string) =>
  body
    .split('\n')
    .map((line) => `<p>${esc(line)}</p>`)
    .join('\n')
    .replace(esc(CONTACT_EMAIL), `<a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>`);

function section(doc: LegalDoc, lang: 'en' | 'ar') {
  const draft = lang === 'en'
    ? 'Draft: this text is being reviewed by a lawyer and may change before launch.'
    : 'مسودة: هذا النص قيد المراجعة القانونية وقد يتغيّر قبل الإطلاق.';
  const updated = lang === 'en' ? `Last updated ${doc.updated}` : `آخر تحديث ${doc.updated}`;
  return `<section lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}" id="${lang}">
<h1>${esc(doc.title)}</h1>
${LEGAL_DRAFT ? `<p class="draft">${draft}</p>` : ''}
<p class="muted">${updated}</p>
${doc.sections.map((s) => `<h2>${esc(s.heading)}</h2>\n${para(s.body)}`).join('\n')}
</section>`;
}

export function page(doc: Record<'en' | 'ar', LegalDoc>) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>SnapSpotter · ${esc(doc.en.title)} · ${esc(doc.ar.title)}</title>
<style>
  body { font-family: system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans Arabic", sans-serif; max-width: 720px; margin: 0 auto; padding: 24px 18px 64px; color: #1d1d1f; line-height: 1.6; }
  nav { display: flex; gap: 16px; margin-bottom: 8px; }
  a { color: #2E7D32; }
  h1 { font-size: 28px; margin: 32px 0 4px; }
  h2 { font-size: 18px; margin: 28px 0 6px; }
  p { margin: 4px 0; }
  .muted { color: #6b6b70; font-size: 14px; }
  .draft { background: #FBF0DD; padding: 10px 14px; border-radius: 10px; font-weight: 600; }
  section + section { border-top: 1px solid #e5e5ea; margin-top: 48px; }
</style>
</head>
<body>
<nav><a href="#en">English</a><a href="#ar" lang="ar">العربية</a></nav>
${section(doc.en, 'en')}
${section(doc.ar, 'ar')}
</body>
</html>
`;
}

if (require.main === module) {
  writeFileSync('public/privacy.html', page(privacy));
  writeFileSync('public/terms.html', page(terms));
  console.log('Wrote public/privacy.html and public/terms.html');
}
