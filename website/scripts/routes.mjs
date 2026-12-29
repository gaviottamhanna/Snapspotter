/**
 * Makes website/app/: one small file per screen of the phone app that only points to it
 * (../app/x.tsx). Made again before every build, so new app screens appear on the website by
 * themselves. Nothing is written outside website/.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const site = dirname(dirname(fileURLToPath(import.meta.url)));
const source = join(site, '..', 'app');
const out = join(site, 'app');

/** Copies the screen titles from the app's root layout, so they never differ. */
function writeScreens() {
  const layout = readFileSync(join(source, '_layout.tsx'), 'utf8');
  const lines = layout.match(/<Stack\.Screen name="[^"]+"[^\n]*\/>/g) ?? [];
  if (lines.length < 40) throw new Error('Could not read the screens from ../app/_layout.tsx');
  // See-through headers sit on top of the photos on phones; the website shows them above the page.
  const rows = lines.map((l, i) => `  ${l.replace('headerTransparent: true, ', '').replace('<Stack.Screen', `<Stack.Screen key="${i}"`)},`);
  writeFileSync(
    join(site, 'generated', 'screens.tsx'),
    `// Made by scripts/routes.mjs from ../app/_layout.tsx. Do not edit.\nimport { Stack } from 'expo-router';\nimport React from 'react';\nimport { t } from '@/i18n';\n\nexport const screens = [\n${rows.join('\n')}\n];\n`,
  );
}

const walk = (dir) => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]));

export function makeRoutes() {
  if (existsSync(out)) rmSync(out, { recursive: true });
  let n = 0;
  for (const file of walk(source)) {
    if (!/\.tsx$/.test(file) || /\.(web|ios|android|native)\.tsx$/.test(file)) continue;
    const rel = relative(source, file);
    const target = join(out, rel);
    mkdirSync(dirname(target), { recursive: true });
    const from = relative(dirname(target), file).split(sep).join('/').replace(/\.tsx$/, '');
    writeFileSync(target, `// Made by scripts/routes.mjs. Do not edit.\nexport { default } from '${from}';\n`);
    n += 1;
  }
  writeScreens();
  return n;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(`${makeRoutes()} screens`);
