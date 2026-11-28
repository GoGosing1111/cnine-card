import {readFile, writeFile, mkdir, rename} from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {safePublicPath} from '../../packaging/windows-client/lib/policy.mjs';
import {DOCUMENTS} from '../../shared/onestore-web-v1.mjs';
import {createWebOverrides} from './web-overrides.mjs';

const origin = 'https://cnine-card.pages.dev';
const lobby = '/ui/onestore-native-lobby.html';
const policy = '/js/store-distribution-v1.js';
const nativeAgent = /\bReverseCallStore\/onestore\//;
const scriptReference = /(["'`])([\w./-]+\.m?js)(?=[?#"'`])/g;

// Sibling names preserve relative imports, document.currentScript.src and
// import.meta.url. Legacy Android launchers accept only their original roots.
function nativeScript(file) {
  return path.posix.join(path.posix.dirname(file), 'onestore-live-' + path.posix.basename(file));
}
function scriptReferences(source, file, replace) {
  return source.replace(scriptReference, (match, quote, value) => {
    const target = new URL(value, origin + file);
    return quote + (target.origin === origin && replace(target.pathname) || value);
  });
}

// Review the actual staged public bytes. A stale H5 build must not be shipped
// alongside a newly generated native build, even on an assets-only release.
export async function verifyStoreWebRelease({directory, manifest, readPackaging}) {
  for (const [file, expected] of Object.entries({...manifest.sourceHashes, ...manifest.outputs})) {
    const bytes = file.startsWith('packaging/') ? await readPackaging(file) : await readFile(path.join(directory,file));
    const actual = createHash('sha256').update(bytes.toString('utf8').replace(/\r\n/g,'\n')).digest('hex');
    if (actual !== expected) throw Error('Stale ONE store web file: '+file+'. Run node scripts/onestore/prepare-web.mjs.');
  }
}

export async function stageNativeStoreShell({root, directory, files, readPackaging}) {
  const {overrides} = await createWebOverrides(root,{runtimeRoot:directory,readPackaging});
  const index = overrides.get('/index.html');
  overrides.delete('/index.html');
  const selected = new Set(files);
  const boot = await readFile(path.join(directory,'js/runtime-performance-v1727.js'),'utf8');
  if (!selected.has('js/runtime-performance-v1727.js') || !boot.includes(lobby))
    throw Error('Missing the entry used by installed ONE store clients.');
  const modules = new Map();
  for (const file of files) {
    if (!/\.m?js$/.test(file) || /^(?:preview|assets)\//.test(file) || !safePublicPath('/' + file)) continue;
    if (overrides.has('/' + file)) continue;
    const source = await readFile(path.join(directory, file), 'utf8');
    const imports = new Set();
    scriptReferences(source, '/' + file, ref => { imports.add(ref); });
    if (imports.size) modules.set('/' + file, {source, imports});
  }
  // Include indirect importers (for example the pet codex and deck slot) so
  // an updated module cannot fall back into a frozen, same-named APK module.
  let added;
  do {
    added = false;
    for (const [file, {source, imports}] of modules) {
      if (![...imports].some(ref => overrides.has(ref))) continue;
      overrides.set(file, source);
      modules.delete(file);
      added = true;
    }
  } while (added);
  const required = new Set([policy]);
  function resolveScript(ref) {
    if (!overrides.has(ref)) return null;
    required.add(ref);
    return nativeScript(ref);
  }
  const outputs = [];
  async function emit(file, source) {
    if (!safePublicPath(file)) throw Error('Unsupported ONE store launcher path: ' + file);
    const dest = path.join(directory, file.slice(1));
    await mkdir(path.dirname(dest), {recursive:true});
    await writeFile(dest, source, {flag:'wx'});
    outputs.push(file.slice(1));
  }
  function documentSource(html, canonical) {
    const base = new URL('.', origin + canonical).pathname;
    const setup = '<base href="' + base + '"><meta name="onestore-native-shell" content="1">' +
      '<script>history.replaceState(history.state,"",' + JSON.stringify(canonical) + '+location.search+location.hash)</script>';
    const install = html.includes(nativeScript(policy)) ? '' : '<script src="' + nativeScript(policy) + '"></script>';
    if (!/<head\b[^>]*>/i.test(html)) throw Error('Missing ONE store document head: ' + canonical);
    return html.replace(/<head\b[^>]*>/i, tag => tag + setup + install);
  }
  await emit(lobby, documentSource(scriptReferences(index, '/index.html', resolveScript), '/'));

  const redirects = (await readFile(path.join(directory, '_redirects'), 'utf8')).split(/\r?\n/)
    .map(line => line.trim().split(/\s+/)).filter(([from, to, code = '302']) => from?.startsWith('/') && to && /^3\d\d$/.test(code))
    .map(([from]) => from);
  const documents = new Set(DOCUMENTS.map(doc => doc.endsWith('/') ? doc + 'index.html' : doc));
  for (const file of files) {
    if (/^(?:pve|raid)\/[\w/-]+\/index\.html$/.test(file)) documents.add('/' + file);
  }
  for (const file of documents) {
    if (file === '/index.html' || !selected.has(file.slice(1)) ||
        redirects.some(from => from.endsWith('*') ? file.startsWith(from.slice(0,-1)) : from === file)) continue;
    const dest = path.join(directory, file.slice(1));
    const html = await readFile(dest, 'utf8');
    const native = scriptReferences(html, file, resolveScript);
    if (native === html) continue;
    const canonical = file.replace(/\/index\.html$/, '/');
    const alias = '/ui/onestore-native' + file;
    await emit(alias, documentSource(native, canonical));
    // The assets directory uses hardlinks to source. Replace the staging link,
    // never write through it. H5 and ordinary clients keep their own document.
    const handoff = '<script>if(' + nativeAgent + '.test(navigator.userAgent)&&' +
      '!location.pathname.startsWith("/onestore/")){window.stop();location.replace(' +
      JSON.stringify(alias) + '+location.search+location.hash)}</script>';
    const replacement = dest + '.onestore-stage';
    await writeFile(replacement, html.replace(/<head\b[^>]*>/i, tag => tag + handoff), {flag:'wx'});
    await rename(replacement, dest);
  }
  // Resolving each module also adds its dependencies to this set. Metadata
  // that only lists names, with no consumer in the game, is never shipped.
  for (const file of required)
    await emit(nativeScript(file), scriptReferences(overrides.get(file), file, resolveScript));
  return outputs;
}
