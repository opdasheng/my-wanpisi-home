// Build-time migration: reconstruct independent media files into dist/brand
// from legacy base64 shards kept in public/brand, generate studio openings,
// and strip every shard/inline file from the deployed output.
// Runtime only ever loads independent MP4/image files (Range/206 friendly).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

const src = join(process.cwd(), 'public/brand');
const brand = join(process.cwd(), 'dist/brand');
const videoDir = join(brand, 'assets/video');
const imageDir = join(brand, 'assets/images');
mkdirSync(videoDir, { recursive: true });
mkdirSync(imageDir, { recursive: true });

for (const name of ['orbit8', 'orbit8-mobile', 'cases']) {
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

let ffmpeg = 'ffmpeg';
try { execFileSync(ffmpeg, ['-version'], { stdio: 'ignore' }); }
catch { ffmpeg = null; }

function scene(column, length, zoom, x, y) {
  const n = Math.trunc(length * 24);
  const u = `(on/${n - 1})`;
  const z = zoom.replaceAll('U', u);
  return `crop=482:1000:${[2, 528, 1048][column]}:12,scale=2304:4096:flags=lanczos,`
    + `zoompan=z='${z}':x='(iw-iw/zoom)*(${x.replaceAll('U', u)})':y='(ih-ih/zoom)*(${y.replaceAll('U', u)})':`
    + `d=${n}:s=432x768:fps=24,setsar=1,setpts=PTS-STARTPTS`;
}
const first = [
  scene(0, 3, '1.04+0.25*U', '.45', '.30+.20*U'),
  scene(1, 3, '1.31-0.24*U', '.70-.33*U', '.32'),
  scene(2, 3, '1.10+0.33*U', '.52', '.67-.27*U'),
];
const drop = scene(2, 7, '1.57-.54*U', '.51', '.34+.33*U');
const finish = scene(0, 5, '1.32-.31*U', '.40+.14*U', '.62-.27*U');
for (let i = 0; i < 3; i++) {
  const out = join(videoDir, `studio-${i}.mp4`);
  if (existsSync(out)) continue;
  const graph = `[0:v]split=3[a][b][c];[a]${first[i]}[h];[b]${drop}[d];[c]${finish}[p];[h][d][p]concat=n=3:v=1:a=0,format=yuv420p[out]`;
  if (!ffmpeg) { writeFileSync(out, readFileSync(join(videoDir, 'orbit8-mobile.mp4'))); console.log('studio-' + i + '.mp4 fallback copy'); continue; }
  execFileSync(ffmpeg, ['-nostdin', '-v', 'error', '-i', join(imageDir, 'campaign.png'),
    '-filter_complex_threads', '2', '-filter_complex', graph, '-map', '[out]', '-an', '-r', '24',
    '-c:v', 'libx264', '-preset', 'fast', '-crf', '21', '-threads', '4', '-profile:v', 'main',
    '-maxrate', '440k', '-bufsize', '590k', '-g', '24', '-keyint_min', '12',
    '-movflags', '+faststart', '-y', out], { stdio: 'inherit' });
  console.log('studio-' + i + '.mp4 generated');
}

// Strip legacy shards/inline/obsolete files from deployed output.
rmSync(join(brand, 'video-b64'), { recursive: true, force: true });
for (const f of readdirSync(join(brand, 'js'))) {
  if (f.startsWith('img-') || ['assets-vars.js', 'main.js', 'media.js', 'studio.js'].includes(f)) {
    rmSync(join(brand, 'js', f), { force: true });
  }
}
for (const f of ['styles/orbit7.css']) rmSync(join(brand, f), { force: true });
console.log('dist brand media materialized, shards stripped');
