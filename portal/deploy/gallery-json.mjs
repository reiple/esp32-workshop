// 갤러리 목록(gallery.json) 편집기. deploy/gallery.sh 가 부른다.
//   node gallery-json.mjs <현재 json 파일|-> <출력 파일> add  '<항목 JSON>'
//   node gallery-json.mjs <현재 json 파일|-> <출력 파일> edit '<id>' '<바꿀 필드 JSON>'
//   node gallery-json.mjs <현재 json 파일|-> <출력 파일> remove '<id>'
//   node gallery-json.mjs <현재 json 파일|-> -          list
// 포털과 같은 검사기(site/assets/js/guard.js)로 확인해, 포털이 버릴 항목은 아예 쓰지 않는다.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';

const site = new URL('../site/assets/js/', import.meta.url);
const ctx = { window: {}, URL };
vm.runInNewContext(readFileSync(new URL('data.js', site), 'utf8') + '\n' + readFileSync(new URL('guard.js', site), 'utf8'), ctx);
const T = ctx.window.TOY, { cleanShot } = ctx.window.GalleryGuard;

const [src, out, op, a1, a2] = process.argv.slice(2);
const fail = msg => { console.error('[gallery] ' + msg); process.exit(1); };
let doc = { items: [] };
if (src && src !== '-' && existsSync(src)) {
  const raw = readFileSync(src, 'utf8').trim();
  if (raw) { try { doc = JSON.parse(raw); } catch { fail('서버의 gallery.json 을 읽지 못했습니다'); } }
}
if (!Array.isArray(doc.items)) doc.items = [];
const items = doc.items;
const find = id => items.findIndex(g => g.id === id);
const check = g => { const c = cleanShot(g, T); if (!c) fail(`형식이 맞지 않습니다: ${JSON.stringify(g)}`); return c; };

if (op === 'list') {
  if (!items.length) console.log('(비어 있음)');
  for (const g of items) console.log(`${g.date}  ${g.id.padEnd(28)} ${g.title}${g.quest ? `  [${g.quest}]` : ''}  ${g.video}`);
  process.exit(0);
} else if (op === 'add') {
  const g = check(JSON.parse(a1));
  if (find(g.id) >= 0) fail(`id "${g.id}" 가 이미 있습니다. 바꾸려면 edit, 영상을 바꾸려면 remove 후 add`);
  items.push(g);
} else if (op === 'edit') {
  const i = find(a1);
  if (i < 0) fail(`id "${a1}" 가 없습니다`);
  const patch = JSON.parse(a2);
  for (const k of ['id', 'video', 'poster']) if (k in patch) fail(`${k} 는 바꿀 수 없습니다`);
  items[i] = check({ ...items[i], ...patch });
  for (const [k, v] of Object.entries(patch)) if (v === '' || v === null) delete items[i][k];
} else if (op === 'remove') {
  const i = find(a1);
  if (i < 0) fail(`id "${a1}" 가 없습니다`);
  items.splice(i, 1);
} else fail('알 수 없는 명령: ' + op);

items.sort((x, y) => y.date.localeCompare(x.date));
writeFileSync(out, JSON.stringify({ updatedAt: new Date().toISOString(), items }, null, 2) + '\n');
console.log(`[gallery] ${op} 완료 · 항목 ${items.length}개`);
