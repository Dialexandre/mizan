import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { LOJAS_AO_VIVO } from '../../scripts/lojas-ao-vivo.mjs';
import { fileURLToPath } from 'node:url';
const root=fileURLToPath(new URL('../../',import.meta.url));
test('Android bundles all original stores and shares the existing brand and niche logic',()=>{
  execFileSync(process.execPath,['android/prepare-assets.mjs'],{cwd:root});
  const assets=new URL('../../android/app/build/generated/mizanAssets/',import.meta.url);
  const registry=JSON.parse(readFileSync(new URL('native/stores.json',assets)));
  assert.equal(registry.stores.length,LOJAS_AO_VIVO.length);assert.equal(registry.stores.filter((s)=>s.api).length,LOJAS_AO_VIVO.filter(s=>s.api||s.nativeApi).length);assert.ok(registry.stores.some(s=>s.id==='davines'));assert.equal(registry.stores.find(s=>s.id==='belezanaweb').api,'blw-html');
  for(const file of ['mobile/mobile.js','mobile/search.mjs','mobile/device.js']) execFileSync(process.execPath,['--check',new URL(file,assets).pathname.replace(/^\/([A-Z]:)/,'$1')]);
  for(const s of registry.stores){
    assert.ok(s.url.startsWith('https://'));assert.ok(s.url.includes('mizannativequerytoken'),s.id);
    new vm.Script(s.extractor);if(s.apiUrl)assert.ok(s.apiUrl.includes('mizannativequerytoken'));
  }
  const ctx={window:{}};vm.createContext(ctx);vm.runInContext(readFileSync(new URL('native/similar-helpers.js',assets),'utf8'),ctx);
  assert.equal(ctx.window.MizanSimilarHelpers.nicho('iphone 16'),'celular');
  assert.equal(ctx.window.MizanSimilarHelpers.marcaDe('JBL Tune 780NC'),'jbl');
  assert.ok(readFileSync(new URL('index.html',assets),'utf8').includes('mobile/native-runtime.js'));
});

test('new native search never enqueues merchant pages and installed brand is Mizan',()=>{
 const activity=readFileSync(new URL('../../android/app/src/main/java/com/mizan/app/MainActivity.java',import.meta.url),'utf8');
 const search=activity.slice(activity.indexOf('private void startSearch'),activity.indexOf('private Set<String> categoriesFor'));
 assert.ok(!search.includes('queue.add'));assert.ok(!search.includes('nextBrowser'));assert.ok(search.includes('DirectStores.search'));
 const manifest=readFileSync(new URL('../../android/app/src/main/AndroidManifest.xml',import.meta.url),'utf8');assert.ok(manifest.includes('android:label="Mizan"'));
 const direct=readFileSync(new URL('../../android/app/src/main/java/com/mizan/app/DirectStores.java',import.meta.url),'utf8');assert.ok(direct.includes('conn.getResponseCode() != 206'));
});
