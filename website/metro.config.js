/**
 * The website reuses the phone app's code without changing it.
 *
 * - The app's folders (../app, ../src, ../assets) are only read.
 * - A file in overrides/ replaces the app file with the same path, on the website only
 *   (overrides/src/components/ui.tsx is used instead of ../src/components/ui.tsx).
 * - Inside website/, "@/components/ui" means the website's version when there is one, and a relative
 *   path (../../../../src/components/ui) always means the app's original.
 *   (Metro remembers answers per folder, so these rules may only look at the folder of the importing file.)
 */
const { getDefaultConfig } = require('expo/metro-config');
const fs = require('fs');
const path = require('path');

const site = __dirname;
const root = path.dirname(site);
const overrides = path.join(site, 'overrides');

const config = getDefaultConfig(site);
config.watchFolders = [root];
config.resolver.nodeModulesPaths = [path.join(site, 'node_modules'), path.join(root, 'node_modules')];

/** Whole-module swaps for the website. */
const MODULES = { '@maplibre/maplibre-react-native': path.join(site, 'lib/maplibre.tsx') };
/** The phone screens work on the website once MapLibre is swapped, so the "open the app" placeholders are skipped. */
const FILES = {
  [path.join(root, 'app/map.web.tsx')]: path.join(root, 'app/map.tsx'),
  [path.join(root, 'app/photo-map.web.tsx')]: path.join(root, 'app/photo-map.tsx'),
};

/** Folders whose list screens become grids on a computer. */
const GRID = new Set(['app/(tabs)', 'app/category'].map((f) => path.join(root, f)));

const previous = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, name, platform) => {
  if (MODULES[name]) return { type: 'sourceFile', filePath: MODULES[name] };
  const from = path.dirname(context.originModulePath);
  // Babel turns `import { FlatList } from 'react-native'` into this path for the web.
  const part = /^react-native-web\/dist\/exports\/(FlatList|Image)$/.exec(name);
  if (part && GRID.has(from)) return { type: 'sourceFile', filePath: path.join(site, 'lib/swaps', `${part[1]}.tsx`) };
  if (name === 'react-native-web/dist/exports/useWindowDimensions' && from.startsWith(path.join(root, 'app'))) return { type: 'sourceFile', filePath: path.join(site, 'lib/swaps/useWindowDimensions.tsx') };
  if (name === 'react-native-safe-area-context' && from === path.join(root, 'app')) return { type: 'sourceFile', filePath: path.join(site, 'lib/swaps/safe-area.tsx') };
  const resolve = previous ?? context.resolveRequest;
  // The app's "@/..." means ../src/...
  const wanted = name.startsWith('@/') ? path.join(root, 'src', name.slice(2)) : name;
  const res = resolve(context, wanted, platform);
  if (res?.type !== 'sourceFile') return res;
  let file = FILES[res.filePath] ?? res.filePath;
  const rel = path.relative(root, file);
  const original = name.startsWith('.') && context.originModulePath.startsWith(overrides + path.sep);
  if (!original && /^(app|src)[\\/]/.test(rel)) {
    const own = path.join(overrides, rel);
    if (fs.existsSync(own)) file = own;
  }
  return { ...res, filePath: file };
};

// Cloudflare redirects addresses with an "@" forever, so fonts and icons from @scoped packages get plain ones.
config.transformer.assetPlugins = [...(config.transformer.assetPlugins ?? []), path.join(site, 'scripts/plain-asset-path.js')];

module.exports = config;
