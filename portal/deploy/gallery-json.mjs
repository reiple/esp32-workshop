// 갤러리 목록(gallery.json) 편집기. deploy/gallery.sh 가 부른다.
//   node gallery-json.mjs <현재 목록|-> <출력 폴더> add    '<항목 JSON>'
//   node gallery-json.mjs <현재 목록|-> <출력 폴더> edit   '<id>' '<바꿀 필드 JSON>'
//   node gallery-json.mjs <현재 목록|-> <출력 폴더> remove '<id>'
//   node gallery-json.mjs <현재 목록|-> -           list
// "-" 는 서버에 목록 파일이 아직 없다는 뜻이다(처음). 목록 파일이 있는데 읽을 수 없거나
// 형식이 틀리면(빈 파일, 깨진 JSON, 검사기가 버릴 항목, 겹치는 id) 아무것도 쓰지 않고 멈춘다.
// 출력 폴더에 gallery.json 과 delete.list(예전 목록에만 있던 미디어 이름)를 쓴다.
// 포털과 같은 검사기(site/assets/js/guard.js)를 쓴다.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

const site = new URL('../site/assets/js/', import.meta.url);
const ctx = { window: {}, URL };
vm.runInNewContext(readFileSync(new URL('data.js', site), 'utf8') + '\n' + readFileSync(new URL('guard.js', site), 'utf8'), ctx);
const T = ctx.window.TOY, { cleanShot } = ctx.window.GalleryGuard;

const [src, outDir, op, a1, a2] = process.argv.slice(2);
const fail = msg => { console.error('[gallery] ' + msg); process.exit(1); };
const check = g => { const c = cleanShot(g, T); if (!c) fail(`형식이 맞지 않습니다: ${JSON.stringify(g)}`); return JSON.parse(JSON.stringify(c)); };

let items = [];
if (src && src !== '-') {
  let doc;
  try { doc = JSON.parse(readFileSync(src, 'utf8')); } catch { fail('서버 목록(gallery.json)을 읽지 못했습니다. 손상된 목록은 고치지 않습니다'); }
  if (!doc || !Array.isArray(doc.items)) fail('서버 목록에 items 배열이 없습니다. 손상된 목록은 고치지 않습니다');
  const seen = new Set();
  for (const g of doc.items) {
    if (!cleanShot(g, T)) fail(`서버 목록에 형식이 틀린 항목이 있습니다: ${JSON.stringify(g)}`);
    if (seen.has(g.id)) fail(`서버 목록에 id "${g.id}" 가 겹칩니다`);
    seen.add(g.id);
  }
  items = doc.items;
}
const files = g => [g.video, g.poster, g.image].filter(Boolean);
const refs = list => new Set(list.flatMap(files));
const before = refs(items);
const find = id => items.findIndex(g => g.id === id);

if (op === 'list') {
  if (!items.length) console.log('(비어 있음)');
  for (const g of items) console.log(`${g.date}  ${g.id.padEnd(28)} ${g.title}${g.quest ? `  [${g.quest}]` : ''}  ${g.image || g.video}`);
  process.exit(0);
} else if (op === 'add') {
  const g = check(JSON.parse(a1));
  if (find(g.id) >= 0) fail(`id "${g.id}" 가 이미 있습니다. 설명을 바꾸려면 edit 를 사용하세요`);
  if (files(g).some(f => before.has(f))) fail('같은 파일 이름이 이미 목록에 있습니다');
  items.push(g);
} else if (op === 'edit') {
  const i = find(a1);
  if (i < 0) fail(`id "${a1}" 가 없습니다`);
  const patch = JSON.parse(a2);
  for (const k of ['id', 'video', 'poster', 'image']) if (k in patch) fail(`${k} 는 바꿀 수 없습니다`);
  const next = { ...items[i], ...patch };
  for (const [k, v] of Object.entries(patch)) if (v === '' || v === null) delete next[k];
  items[i] = check(next);
} else if (op === 'remove') {
  const i = find(a1);
  if (i < 0) fail(`id "${a1}" 가 없습니다`);
  items.splice(i, 1);
} else fail('알 수 없는 명령: ' + op);

items.sort((x, y) => y.date.localeCompare(x.date));
const after = refs(items);
const gone = [...before].filter(f => !after.has(f));
writeFileSync(join(outDir, 'gallery.json'), JSON.stringify({ updatedAt: new Date().toISOString(), items }, null, 2) + '\n');
writeFileSync(join(outDir, 'delete.list'), gone.map(f => f + '\n').join(''));
console.log(`[gallery] ${op} 준비 · 항목 ${items.length}개${gone.length ? ` · 지울 파일 ${gone.length}개` : ''}`);
