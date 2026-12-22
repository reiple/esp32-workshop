// 갤러리 목록 검사기(guard.js)와 편집기(deploy/gallery-json.mjs) 검사
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync, existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import vm from 'node:vm';

const js = p => readFileSync(new URL('../site/assets/js/' + p, import.meta.url), 'utf8');
const ctx = { window: {}, URL };
vm.runInNewContext(js('data.js') + '\n' + js('guard.js'), ctx);
const T = ctx.window.TOY, { cleanShot, cleanGallery } = ctx.window.GalleryGuard;
const plain = v => JSON.parse(JSON.stringify(v));
const ok = { id: 'face-1', date: '2026-12-12', title: '표정 표시', video: 'face-1-ab12cd34.mp4' };
const photo = { id: 'oled-1', date: '2026-12-22', title: 'OLED 글자 표시', image: 'oled-1-a1b2c3d4.jpg', quest: 'robot' };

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

test('검사기: JPG 사진과 영상을 함께 표시하되 사진에 영상 필드를 허용하지 않는다', () => {
  const list = cleanGallery({ items: [ok, { ...photo, orientation: 'portrait' }] }, T);
  assert.deepEqual(plain(list), [{ ...photo, desc: '', orientation: 'portrait' }, { ...ok, desc: '' }]);
  for (const patch of [{ image: '../x.jpg' }, { image: 'x.png' }, { video: 'x.mp4' }, { poster: 'x.jpg' }, { seconds: 1 }]) {
    assert.equal(cleanShot({ ...photo, ...patch }, T), null);
  }
});

const tool = new URL('../deploy/gallery-json.mjs', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const tmp = () => mkdtempSync(join(tmpdir(), 'esp32toy-gallery-'));

test('편집기: 추가·수정·삭제, 지울 파일 목록, 거부', () => {
  const dir = tmp(), cur = join(dir, 'gallery.json');
  // 편집기는 <현재 목록|-> <출력 폴더> 로 받는다. 출력 폴더 = 현재 목록 폴더로 두면 이어서 고칠 수 있다
  const run = (src, ...args) => execFileSync(process.execPath, [tool, src, dir, ...args], { encoding: 'utf8', stdio: 'pipe' });
  const fails = (src, ...args) => assert.throws(() => run(src, ...args), undefined, args.join(' '));
  const read = () => JSON.parse(readFileSync(cur, 'utf8'));
  const dels = () => readFileSync(join(dir, 'delete.list'), 'utf8').split('\n').filter(Boolean);
  try {
    run('-', 'add', JSON.stringify({ ...ok, id: 'old', date: '2026-12-01', video: 'old-1.mp4', poster: 'old-1.jpg' }));
    run(cur, 'add', JSON.stringify({ ...ok, quest: 'robot' }));
    assert.deepEqual(read().items.map(g => g.id), ['face-1', 'old'], '날짜 내림차순 저장');
    assert.deepEqual(dels(), []);
    fails(cur, 'add', JSON.stringify({ ...ok, id: 'face-2' }));               // 같은 파일 이름
    fails(cur, 'add', JSON.stringify(ok));                                    // 같은 id
    fails(cur, 'add', JSON.stringify({ ...ok, id: 'x', video: '../x.mp4' })); // 검사기가 버릴 항목
    run(cur, 'edit', 'face-1', JSON.stringify({ title: '새 제목', quest: '' }));
    assert.equal(read().items[0].title, '새 제목');
    assert.equal(read().items[0].quest, undefined, '빈 값은 필드 삭제');
    fails(cur, 'edit', 'face-1', JSON.stringify({ video: 'other.mp4' }));     // 영상 바꾸기는 remove + add
    fails(cur, 'edit', 'nope', JSON.stringify({ title: 'x' }));
    run(cur, 'remove', 'old');
    assert.deepEqual(read().items.map(g => g.id), ['face-1']);
    assert.deepEqual(dels(), ['old-1.mp4', 'old-1.jpg'], '지운 항목의 영상·포스터만 지울 목록에');
    run(cur, 'add', JSON.stringify(photo));
    assert.deepEqual(read().items.map(g => g.id), ['oled-1', 'face-1']);
    fails(cur, 'add', JSON.stringify({ ...photo, id: 'copy' }));
    fails(cur, 'add', JSON.stringify({ ...ok, id: 'copy', video: 'copy.mp4', poster: photo.image }));
    fails(cur, 'edit', 'oled-1', JSON.stringify({ image: 'replacement.jpg' }));
    run(cur, 'remove', 'oled-1');
    assert.deepEqual(dels(), [photo.image]);
    // 서버 목록이 손상됐으면 아무것도 쓰지 않는다 (빈 목록으로 덮어 기존 영상을 지우는 일을 막음)
    const good = readFileSync(cur, 'utf8');
    for (const [label, body] of [['깨진 JSON', '{ broken'], ['빈 파일', ''], ['items 없음', '{}'],
      ['틀린 항목', JSON.stringify({ items: [{ ...ok, video: '../x.mp4' }] })], ['겹치는 id', JSON.stringify({ items: [ok, { ...ok, video: 'b.mp4' }] })]]) {
      const bad = join(dir, 'bad.json'); writeFileSync(bad, body);
      writeFileSync(cur, good);
      assert.throws(() => execFileSync(process.execPath, [tool, bad, dir, 'add', JSON.stringify({ ...ok, id: 'n', video: 'n.mp4' })], { stdio: 'pipe' }), undefined, label);
      assert.equal(readFileSync(cur, 'utf8'), good, label + ': 출력을 쓰지 않음');
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

/* ---------- gallery.sh 반영 단계 (서버 대신 로컬 폴더) ---------- */
const BASH = process.platform === 'win32' && existsSync('C:/Program Files/Git/bin/bash.exe') ? 'C:/Program Files/Git/bin/bash.exe' : 'bash';
const script = new URL('../deploy/gallery.sh', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const sh = (env, ...args) => spawnSync(BASH, [script, ...args], { encoding: 'utf8', env: { ...process.env, ...env } });
function seed() {
  const dir = tmp().replace(/\\/g, '/');
  const items = [
    { ...ok, id: 'a', video: 'a-1.mp4', poster: 'a-1.jpg' },
    { ...ok, id: 'b', date: '2026-12-01', video: 'b-1.mp4', poster: 'b-1.jpg' }];
  writeFileSync(join(dir, 'gallery.json'), JSON.stringify({ items }));
  for (const n of ['a-1.mp4', 'a-1.jpg', 'b-1.mp4', 'b-1.jpg', 'backup.mp4', 'notes.txt']) writeFileSync(join(dir, n), n);
  return dir;
}
const files = dir => readdirSync(dir).filter(n => !n.startsWith('.')).sort();

test('gallery.sh: add-photo 는 JPEG 방향을 픽셀에 적용하고 메타데이터를 제거한다', t => {
  if (spawnSync('docker', ['info', '--format', '{{.ServerVersion}}'], { timeout: 5000 }).status !== 0) {
    t.skip('Docker 엔진을 사용할 수 없음');
    return;
  }
  const dir = seed();
  const input = join(dir, 'source.jpg').replace(/\\/g, '/');
  // 24×12 JPEG: 왼쪽 빨강, 오른쪽 파랑, EXIF 방향 6(시계 방향 90도), JPEG 주석 포함.
  const original = readFileSync(new URL('./fixtures/gallery-orientation-6.jpg', import.meta.url));
  try {
    writeFileSync(input, original);
    const r = sh({ GALLERY_DIR: dir }, 'add-photo', input, '--date', '2026-12-22', '--title', 'OLED', '--id', 'oriented');
    assert.equal(r.status, 0, r.stderr + r.stdout);
    const { items } = JSON.parse(readFileSync(join(dir, 'gallery.json'), 'utf8'));
    assert.deepEqual(items.map(g => g.id), ['oriented', 'a', 'b']);
    assert.equal(items[0].orientation, 'portrait');
    const { image } = items[0];
    assert.match(image, /^oriented-[0-9a-f]{8}\.jpg$/);
    const published = readFileSync(join(dir, image));
    assert.ok(!published.includes(Buffer.from('Exif\0\0')), 'EXIF 제거');
    assert.ok(!published.includes(Buffer.from('gallery-private-comment')), 'JPEG 주석 제거');
    assert.deepEqual(readFileSync(input), original, '원본 바이트 보존');

    const format = '%w %h %[orientation] %[fx:p{6,3}.r] %[fx:p{6,3}.b] %[fx:p{6,20}.r] %[fx:p{6,20}.b]';
    const probe = execFileSync('docker', ['run', '--rm', '--network', 'none', '-v', `${dir}:/in:ro`,
      'esp32-toy-imagemagick:1', 'magick', 'identify', '-format', format, `/in/${image}`], { encoding: 'utf8' });
    const [width, height, orientation, topRed, topBlue, bottomRed, bottomBlue] = probe.trim().split(/\s+/);
    assert.deepEqual([width, height, orientation], ['12', '24', 'Undefined']);
    assert.ok(topRed > 0.8 && topBlue < 0.2 && bottomRed < 0.2 && bottomBlue > 0.8, probe);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('gallery.sh: remove 는 그 항목의 파일만 지우고, 관리하지 않는 파일은 남긴다', () => {
  const dir = seed();
  try {
    const r = sh({ GALLERY_DIR: dir }, 'remove', 'b');
    assert.equal(r.status, 0, r.stderr + r.stdout);
    assert.deepEqual(files(dir), ['a-1.jpg', 'a-1.mp4', 'backup.mp4', 'gallery.json', 'notes.txt']);
    assert.deepEqual(JSON.parse(readFileSync(join(dir, 'gallery.json'), 'utf8')).items.map(g => g.id), ['a']);
    assert.ok(!existsSync(join(dir, '.lock')), '잠금 해제');
    const e = sh({ GALLERY_DIR: dir }, 'edit', 'a', '--title', '새 제목', '--desc', '');
    assert.equal(e.status, 0, e.stderr);
    assert.equal(JSON.parse(readFileSync(join(dir, 'gallery.json'), 'utf8')).items[0].title, '새 제목');
    assert.deepEqual(files(dir), ['a-1.jpg', 'a-1.mp4', 'backup.mp4', 'gallery.json', 'notes.txt'], 'edit 는 파일을 지우지 않음');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('gallery.sh: 손상된 목록·읽기 실패·도중 변경이면 아무것도 바꾸지 않는다', () => {
  for (const [label, prep, env] of [
    ['깨진 목록', d => writeFileSync(join(d, 'gallery.json'), '{ broken'), {}],
    ['빈 목록 파일', d => writeFileSync(join(d, 'gallery.json'), ''), {}],
    ['읽은 뒤 다른 작업이 목록을 바꿈', () => {}, { GALLERY_BEFORE_PUSH: 'printf " " >> "$GALLERY_DIR/gallery.json"' }]]) {
    const dir = seed();
    try {
      prep(dir);
      const before = readFileSync(join(dir, 'gallery.json'), 'utf8');
      const r = sh({ GALLERY_DIR: dir, ...env }, 'remove', 'b');
      assert.notEqual(r.status, 0, label + ': 실패해야 함');
      const after = readFileSync(join(dir, 'gallery.json'), 'utf8');
      if (!env.GALLERY_BEFORE_PUSH) assert.equal(after, before, label + ': 목록 그대로');
      else assert.equal(after, before + ' ', label + ': 다른 작업의 변경만 남음');
      assert.deepEqual(files(dir), ['a-1.jpg', 'a-1.mp4', 'b-1.jpg', 'b-1.mp4', 'backup.mp4', 'gallery.json', 'notes.txt'], label + ': 파일 그대로');
      assert.ok(!existsSync(join(dir, '.lock')), label + ': 잠금 해제');
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }
  const r = sh({ SSH: 'false', GALLERY_DIR: '', DEPLOY_HOST: 'invalid.example' }, 'remove', 'b');
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /서버 목록을 읽지 못했습니다/, 'SSH 실패는 반영 전에 멈춤');
});
