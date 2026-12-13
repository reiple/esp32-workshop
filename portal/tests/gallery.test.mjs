// 갤러리 목록 검사기(guard.js)와 편집기(deploy/gallery-json.mjs) 검사
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import vm from 'node:vm';

const js = p => readFileSync(new URL('../site/assets/js/' + p, import.meta.url), 'utf8');
const ctx = { window: {}, URL };
vm.runInNewContext(js('data.js') + '\n' + js('guard.js'), ctx);
const T = ctx.window.TOY, { cleanShot, cleanGallery } = ctx.window.GalleryGuard;
const plain = v => JSON.parse(JSON.stringify(v));
const ok = { id: 'face-1', date: '2026-12-12', title: '표정 표시', video: 'face-1-ab12cd34.mp4' };

test('검사기: 정상 항목은 알려진 필드만 담아 통과', () => {
  const full = { ...ok, desc: '설명', poster: 'face-1-ab12cd34.jpg', quest: 'robot', seconds: 12, orientation: 'portrait', extra: '<script>' };
  assert.deepEqual(plain(cleanShot(full, T)), { ...ok, desc: '설명', poster: 'face-1-ab12cd34.jpg', quest: 'robot', seconds: 12, orientation: 'portrait' });
});

test('검사기: 틀린 필수 값은 항목을 버리고, 틀린 선택 값은 그 값만 버린다', () => {
  for (const [label, patch] of [
    ['경로 탈출', { video: '../x.mp4' }], ['하위 폴더', { video: 'a/b.mp4' }], ['절대 주소', { video: 'https://x.com/a.mp4' }],
    ['mp4 아님', { video: 'a.mov' }], ['없는 날짜', { date: '2026-02-30' }], ['날짜 형식', { date: '2026.12.12' }],
    ['빈 제목', { title: ' ' }], ['긴 제목', { title: 'x'.repeat(81) }], ['대문자 id', { id: 'Face' }], ['id 배열', { id: ['a'] }]
  ]) assert.equal(cleanShot({ ...ok, ...patch }, T), null, label);
  const c = cleanShot({ ...ok, poster: '../p.jpg', quest: 'nope', seconds: -3, orientation: 'sideways', desc: 5 }, T);
  assert.deepEqual(plain(c), { ...ok, desc: '' });
  assert.equal(cleanShot(null, T), null);
});

test('검사기: 목록은 날짜 내림차순, 같은 날은 원래 순서, 중복 id 는 앞의 것만', () => {
  const list = cleanGallery({ items: [
    { ...ok, id: 'a', date: '2026-12-01' }, { ...ok, id: 'b' }, { ...ok, id: 'c' }, { ...ok, id: 'b', title: '중복' }, { bad: 1 }] }, T);
  assert.deepEqual(plain(list.map(g => g.id)), ['b', 'c', 'a']);
  assert.equal(list[0].title, '표정 표시');
  assert.deepEqual(plain(cleanGallery(null, T)), []);
  assert.deepEqual(plain(cleanGallery({ items: 'x' }, T)), []);
});

test('편집기: 추가·수정·삭제와 거부', () => {
  const dir = mkdtempSync(join(tmpdir(), 'esp32toy-gallery-'));
  const tool = new URL('../deploy/gallery-json.mjs', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
  const file = join(dir, 'g.json');
  const run = (...args) => execFileSync(process.execPath, [tool, file, file, ...args], { encoding: 'utf8', stdio: 'pipe' });
  const fails = (...args) => assert.throws(() => run(...args), undefined, args.join(' '));
  const read = () => JSON.parse(readFileSync(file, 'utf8'));
  try {
    run('add', JSON.stringify({ ...ok, id: 'old', date: '2026-12-01', video: 'old-1.mp4' }));
    run('add', JSON.stringify({ ...ok, quest: 'robot' }));
    assert.deepEqual(read().items.map(g => g.id), ['face-1', 'old'], '날짜 내림차순 저장');
    fails('add', JSON.stringify(ok));                                    // 같은 id
    fails('add', JSON.stringify({ ...ok, id: 'x', video: '../x.mp4' })); // 검사기가 버릴 항목
    run('edit', 'face-1', JSON.stringify({ title: '새 제목', quest: '' }));
    assert.equal(read().items[0].title, '새 제목');
    assert.equal(read().items[0].quest, undefined, '빈 값은 필드 삭제');
    fails('edit', 'face-1', JSON.stringify({ video: 'other.mp4' }));     // 영상 바꾸기는 remove + add
    fails('edit', 'nope', JSON.stringify({ title: 'x' }));
    run('remove', 'old');
    assert.deepEqual(read().items.map(g => g.id), ['face-1']);
    writeFileSync(file, '{ broken');
    fails('remove', 'face-1');                                            // 깨진 목록을 덮어쓰지 않는다
    assert.equal(readFileSync(file, 'utf8'), '{ broken');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
