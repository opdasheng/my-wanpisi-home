// Node >= 20. Verifies the source binaries, rejects placeholder copies,
// and provides a cache-safe production URL without changing dev paths.
import {readFileSync,writeFileSync,copyFileSync,existsSync,readdirSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const ids = [
  'f4f350ce2070614f82cc2e02d3926490b3b38262d073bccb216d7f26e4013b65',
  'ed2a1091d64c993a7d1b8815bf2dcb85ce8a8d3207c143c129e16070f46b2318',
  '9171525bccb8f1945afe36b5ab83a60c19bc813d7f8f22dd450887b96047a6d1'
];
const root=fileURLToPath(new URL('../',import.meta.url));
const hash=data=>createHash('sha256').update(data).digest('hex');
const src=join(root,'public/brand/assets/video');
const entries=()=>ids.map((id,i)=>{
  const name='studio-'+i+'.mp4';
  const version='studio-'+i+'.'+id.slice(0,12)+'.mp4';
  const path=join(src,name);
  // GitHub connector cannot push binary MP4s: repo keeps text shards under
  // video-b64/, build reconstructs the exact independent MP4 (hash-checked).
  // Runtime only ever loads the independent file, never shards/Blob.
  if(!existsSync(path)){
    const dir=join(root,'public/brand/video-b64');
    const parts=readdirSync(dir).filter(f=>new RegExp('^studio-'+i+'-\\d+\\.txt$').test(f))
      .sort((a,b)=>Number(a.split('-')[2].slice(0,-4))-Number(b.split('-')[2].slice(0,-4)));
    if(!parts.length)throw new Error(name+' missing and no shards');
    mkdirSync(src,{recursive:true});
    writeFileSync(path,Buffer.from(parts.map(f=>readFileSync(join(dir,f),'utf8').trim()).join(''),'base64'));
  }
  const data=readFileSync(path);
  assert.equal(hash(data),id,name+' is missing or does not match the approved 15-second clip');
  assert.equal(data.toString('ascii',4,8),'ftyp');
  assert.equal(data.toString('ascii',36,40),'moov');
  return {name,version,path,id,data};
});

// Vite closeBundle runs after public/ is copied. Do not depend on ffmpeg.
export function publishStudio(brand) {
  const items=entries();
  const timeline=join(brand,'js/timeline.js');
  const old="new URL('../assets/video/studio-'+movie+'.mp4',import.meta.url).href";
  const updated="new URL('../assets/video/'+("+JSON.stringify(items.map(x=>x.version))+")[movie],import.meta.url).href";
  const js=readFileSync(timeline,'utf8');
  assert(js.includes(updated)||js.split(old).length===2,'timeline.js changed. Update the studio URL mapping first.');
  for(const {name,version,id,path} of items){
    for(const key of [name,version]){
      const dest=join(brand,'assets/video',key);
      copyFileSync(path,dest);
      assert.equal(hash(readFileSync(dest)),id);
    }
  }
  writeFileSync(timeline,js.replace(old,updated));
  console.log('PASS studio 3/3, independent MP4, versioned paths');
}

async function verifyServer(base){
  const rootURL=new URL(base);
  assert(['https:','http:'].includes(rootURL.protocol)&&rootURL.pathname.endsWith('/'),'Specify the brand directory with trailing slash');
  for(const {name,version,id,data} of entries()){
    for(const key of [name,version]){
      const url=new URL('assets/video/'+key,rootURL);
      const request=async range=>{
        const r=await fetch(url,{headers:{...(range?{Range:range}:{}),'Cache-Control':'no-cache'},signal:AbortSignal.timeout(30000)});
        assert.equal(r.status,range?206:200,key+' HTTP status');
        assert.match(r.headers.get('content-type')??'',/^video\/mp4(?:;|$)/i,key+' MIME');
        return r;
      };
      for(const [start,end] of [[0,1023],[data.length-1024,data.length-1]]){
        const r=await request('bytes='+start+'-'+end);
        assert.equal(r.headers.get('content-range'),'bytes '+start+'-'+end+'/'+data.length,key+' byte range');
        assert(Buffer.from(await r.arrayBuffer()).equals(data.subarray(start,end+1)),key+' range mismatch');
      }
      assert.equal(hash(Buffer.from(await (await request()).arrayBuffer())),id,key+' incorrect file');
      console.log('PASS',key,data.length,'200 video/mp4, 206 x 2, SHA-256');
    }
  }
  const js=await fetch(new URL('js/timeline.js',rootURL),{cache:'no-store'});
  assert.equal(js.status,200);
  const source=await js.text();
  for(const {version} of entries())assert(source.includes(version),'timeline still references old media');
  console.log('PASS timeline.js references all 3 cache-safe URLs');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  if(process.argv[2])await verifyServer(process.argv[2]);
  else for(const m of entries())console.log('PASS',m.name,m.data.length,m.id);
}
