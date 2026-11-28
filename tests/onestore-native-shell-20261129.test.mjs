import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, mkdir, link, readFile, rm, realpath} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import {stageNativeStoreShell,verifyStoreWebRelease} from '../scripts/onestore/native-shell.mjs';
import {buildClientManifest} from '../scripts/build-windows-client-manifest.mjs';
import {safePublicPath} from '../packaging/windows-client/lib/policy.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = f => readFile(path.join(root, f), 'utf8');
const lobby = '/ui/onestore-native-lobby.html';
const storeUA = 'ReverseCallAndroid/1.0.2 ReverseCallStore/onestore/1.0.2';

test('only the frozen native root hands off, preserving deep links and the history slot', async () => {
  const source = await read('js/runtime-performance-v1727.js');
  for (const [pathname, ua, live, redirects] of [
    ['/', storeUA, false, true], ['/index.html', storeUA, false, true],
    ['/', storeUA, true, false], [lobby, storeUA, true, false],
    ['/mercenary-codex/', storeUA, false, false], ['/onestore/', storeUA, false, false],
    ['/', 'ReverseCallAndroid/1.1.3', false, false], ['/', 'Mozilla/5.0', false, false],
  ]) {
    const calls = [];
    vm.runInNewContext(source, {
      location:{pathname, search:'?screen=auction', hash:'#lot', replace:url=>calls.push(url)},
      navigator:{userAgent:ua}, document:{querySelector:()=>live}, window:{CNineRuntime:{}, stop:()=>calls.push('stop')},
    });
    assert.deepEqual(calls, redirects ? ['stop', lobby+'?screen=auction#lot'] : []);
  }
});

test('the launcher updates the restricted shell, auction, battle, standalone menu and module dependencies together', async () => {
  const directory = await mkdtemp(path.join(tmpdir(),'rc-native-shell-test-'));
  const files = ['_redirects','index.html','js/app.js','js/runtime-performance-v1727.js',
    'js/auction-user-entry.js','js/auction-user-live.mjs','js/auction-user-v1.mjs','js/battle-v3-live.js',
    'js/soopketmon-v21-exact-shell-adapter.js','js/soopketmon-v21-runtime-router.js','js/pet-equipment-window-v1.mjs','js/adventure-lobby-v2107.js',
    'js/adventure-navigation-standalone.js','js/pet-deck-slot-v1.mjs','pet-codex/app.mjs',
    'mercenary-codex/index.html','pet-codex/index.html','pets/index.html','pets/opening/index.html','events/golden-axe/index.html'];
  const staged = file => readFile(path.join(directory,file),'utf8');
  try {
    for (const file of files) {
      const target = path.join(directory,file);
      await mkdir(path.dirname(target),{recursive:true});
      await link(path.join(root,file),target);
    }
    const outputs = await stageNativeStoreShell({root,directory,files});
    await assert.rejects(verifyStoreWebRelease({directory,manifest:{sourceHashes:{'js/app.js':'outdated'}}}),/Stale ONE store web file/);
    const manifest = await buildClientManifest({root:directory,files:[...files,...outputs]});
    for (const file of outputs) {
      assert.ok(safePublicPath('/'+file),file);
      assert.ok(manifest.files.find(row=>row.path==='/'+file)?.essential,file);
    }
    const index = await staged(lobby), app = await staged('js/onestore-live-app.js');
    assert.match(index, /<base href="\/">/);
    assert.ok(index.indexOf('/js/onestore-live-store-distribution-v1.js') < index.indexOf('/js/onestore-live-app.js'));
    assert.match(index, /src="\/js\/onestore-live-app\.js\?/);
    assert.match(index, /src="js\/auction-user-entry\.js\?/);
    assert.doesNotMatch(index, /src="(?:\/?js\/app\.js|[^"]*(?:coin-prediction|server-support)|[^"]*h5-sdk)/);
    assert.match(app, /scripts:\['js\/auction-user-entry\.js/);
    assert.doesNotMatch(app, /auction-house-v1553\.js/);
    assert.match(app, /battleV2:\{/);
    assert.ok(app.includes("CNineStorePolicy"),'the APK distribution policy is installed');
    const codex = await staged('ui/onestore-native/mercenary-codex/index.html');
    assert.match(codex, /\/js\/onestore-live-adventure-lobby-v2107\.js/);
    assert.match(codex, /<base href="\/mercenary-codex\/">/);
    assert.match(await staged('mercenary-codex/index.html'), /ReverseCallStore/);
    assert.doesNotMatch(await read('mercenary-codex/index.html'), /onestore-native-shell|onestore-native\/mercenary-codex/);
    assert.match(await staged('pet-codex/onestore-live-app.mjs'), /\/js\/onestore-live-pet-equipment-window-v1\.mjs/);
    assert.ok(!outputs.some(file=>file.includes('/golden-axe/')),'retired redirects stay closed');
  } finally {
    const actual = await realpath(directory);
    assert.equal(path.dirname(actual),await realpath(tmpdir()));
    assert.ok(path.basename(actual).startsWith('rc-native-shell-test-'));
    await rm(actual,{recursive:true,force:true});
  }
});
