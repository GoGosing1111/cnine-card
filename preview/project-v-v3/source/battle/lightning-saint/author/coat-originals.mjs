// Rebuild from the undyed actor banks so successive bakes keep the original palette as input.
// When authoring from an export without Git, pass the original asset directory as argv[2].
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import path from 'node:path';

const sourceBlobs = {
  'battle-hd.bin':'d1a6e86a09ec58229b8677688becca87adee33f8',
  'battle-sd.bin':'8d9ae55e3571ab830ad204b8ece9ce5d2397fa5c',
  'guard.webp':'162e5ff16a95e4e8ca1184f57f630864077df7d1',
};

export async function originalArt(name, directory=process.argv[2]) {
  const blob=sourceBlobs[name];
  if (!directory) return execFileSync('git',['cat-file','blob',blob],{maxBuffer:48*1024*1024,windowsHide:true});
  const bytes=await readFile(path.join(directory,name));
  const id=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
  if (id!==blob) throw Error('Expected the undyed source for '+name);
  return bytes;
}
