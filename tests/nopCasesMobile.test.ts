import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import test from 'node:test';
test('review mobile portrait selects cases-mobile, desktop cases, in place', () => {
  const player = readFileSync('public/brand/js/player.js', 'utf8');
  assert.match(player, /review\?\(portrait\?'cases-mobile':'cases'\)/);
  assert.doesNotMatch(player, /video-b64|createObjectURL|atob/);
  const html = readFileSync('public/brand/index.html', 'utf8');
  assert.ok(html.indexOf('caseReview') < html.indexOf('caseFilm'));
  assert.match(readFileSync('scripts/materialize-brand-media.mjs','utf8'), /'cases', 'cases-mobile'/);
});
test('cases-mobile shards reconstruct 720x1280 66s web mp4', () => {
  const parts = readdirSync('public/brand/video-b64').filter(f=>/^cases-mobile-\d+\.txt$/.test(f))
    .sort((a,b)=>Number(a.slice(13,-4))-Number(b.slice(13,-4)));
  const buf = Buffer.from(parts.map(f=>readFileSync('public/brand/video-b64/'+f,'utf8').trim()).join(''),'base64');
  assert.equal(buf.length, 6583571);
  assert.equal(createHash('sha256').update(buf).digest('hex'), '9dbe5ee3caec7ec2d01c929fbc6af23c6da6540f60712a3e2b846767b362080f');
});
test('review portrait player fits 9/16 without black bars', () => {
  const css = readFileSync('public/brand/styles/playback.css', 'utf8');
  assert.match(css, /#film\.review\.portrait\[open\]\{width:min\(96vw,520px\)/);
  assert.match(css, /#film\.review\.portrait video\{[^}]*aspect-ratio:9\/16/);
  assert.match(css, /width:min\(100%,calc\(\(100svh - 110px\)\*9\/16\)\)/);
});
