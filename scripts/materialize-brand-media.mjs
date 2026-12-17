// Build-time migration: reconstruct independent media files into dist/brand
// from legacy base64 shards kept in public/brand, validate prebuilt studio clips,
// and strip every shard/inline file from the deployed output.
// Runtime only ever loads independent MP4/image files (Range/206 friendly).
import { publishStudio } from './verify-studio.mjs';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

const src = join(process.cwd(), 'public/brand');
const brand = join(process.cwd(), 'dist/brand');
const videoDir = join(brand, 'assets/video');
const imageDir = join(brand, 'assets/images');
mkdirSync(videoDir, { recursive: true });
mkdirSync(imageDir, { recursive: true });

for (const name of ['orbit8', 'orbit8-mobile', 'cases', 'cases-mobile', 'promo', 'promo-mobile']) {
  const out = join(videoDir, name + '.mp4');
  if (existsSync(out)) continue;
  const parts = readdirSync(join(src, 'video-b64'))
    .filter((f) => new RegExp('^' + name + '-\\d+\\.txt$').test(f))
    .sort((a, b) => Number(a.slice(name.length + 1, -4)) - Number(b.slice(name.length + 1, -4)));
  if (!parts.length) throw new Error('missing shards for ' + name);
  const buf = Buffer.from(parts.map((f) => readFileSync(join(src, 'video-b64', f), 'utf8').trim()).join(''), 'base64');
  if (buf.toString('ascii', 4, 8) !== 'ftyp') throw new Error(name + ' not mp4');
  writeFileSync(out, buf);
  console.log(name + '.mp4', buf.length);
}

if (!existsSync(join(imageDir, 'campaign.png'))) {
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  const imgFiles = readdirSync(join(src, 'js'))
    .filter((f) => f.startsWith('img-') && f.endsWith('.js'))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  for (const f of imgFiles) vm.runInContext(readFileSync(join(src, 'js', f), 'utf8'), sandbox);
  for (const [file, uri] of Object.entries(sandbox.window.__IMG || {})) {
    if (file.startsWith('orbit7') || file === 'campaign.webp') continue;
    writeFileSync(join(imageDir, file), Buffer.from(uri.slice(uri.indexOf(',') + 1), 'base64'));
    console.log('image', file);
  }
}

if (!existsSync(join(imageDir, 'promo.jpg'))) {
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  vm.runInContext(readFileSync(join(src, 'js/img-promo.js'), 'utf8'), sandbox);
  const uri = sandbox.window.__IMG['promo.jpg'];
  writeFileSync(join(imageDir, 'promo.jpg'), Buffer.from(uri.slice(uri.indexOf(',') + 1), 'base64'));
  console.log('image promo.jpg');
}

// Validate all three canonical MP4s, then emit cache-safe browser paths.
publishStudio(brand);

// Strip legacy shards/inline/obsolete files from deployed output.
rmSync(join(brand, 'video-b64'), { recursive: true, force: true });
for (const f of readdirSync(join(brand, 'js'))) {
  if (f.startsWith('img-') || ['assets-vars.js', 'main.js', 'media.js', 'studio.js'].includes(f)) {
    rmSync(join(brand, 'js', f), { force: true });
  }
}
for (const f of ['styles/orbit7.css']) rmSync(join(brand, f), { force: true });
console.log('dist brand media materialized, shards stripped');
