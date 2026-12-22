import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { prepare, publish, SOURCE, sshCommand } from '../deploy/orca-sync.mjs';
import { install } from '../deploy/server/install-parts.mjs';

function input() {
  const row = { 이름: '화면', 코드: 'display', 규격: 'I2C', 상태: '보유', 분류: '디스플레이',
    구매처: '쿠팡', 메모: '', 링크: 'https://example.org/', '링크 이름': '', 순서: 1,
    퀘스트: '["OLED 표정 로봇"]', 'date:도착 예정:start': '2026-12-10', 가격: 1000,
    url: 'https://private.invalid/', 비공개: 'private' };
  return { source: SOURCE, rows: { results: [row], has_more: false },
    index: { results: [{ 코드: 'display' }], has_more: false } };
}

test('MCP rows → 공개 필드만 변환', () => {
  const out = prepare(input());
  assert.deepEqual(out.parts[0], { id: 'display', name: '화면', spec: 'I2C', status: 'owned',
    category: 'display', source: '쿠팡', quests: ['robot'], url: 'https://example.org/',
    price: 1000, eta: '12/10', etaDate: '2026-12-10' });
  assert.doesNotMatch(JSON.stringify(out), /private/);
});

test('정상 행과 상태가 비어 있는 초안이 섞여도 부분 게시하지 않는다', () => {
  const x = input();
  x.rows.results.push({ ...x.rows.results[0], 코드: 'draft', 상태: '' });
  x.index.results.push({ 코드: 'draft' });
  assert.throws(() => prepare(x), /invalid or incomplete inventory/);
});

test('MCP가 생략한 선택 속성과 빈 텍스트는 허용한다', () => {
  const x = input();
  const row = x.rows.results[0];
  delete row.퀘스트;
  delete row['date:도착 예정:start'];
  row.가격 = null;
  row.링크 = '';
  const [part] = prepare(x).parts;
  assert.deepEqual(part.quests, []);
  for (const field of ['price', 'url', 'etaDate']) assert.ok(!(field in part));
});

test('불완전한 조회, 경고, 잘못된 값은 게시하지 않는다', () => {
  for (const change of [
    x => x.source = 'other', x => x.rows.has_more = true, x => delete x.index.has_more,
    x => x.rows.next_cursor = 'more', x => x.index.results.push({ 코드: 'other' }),
    x => x.index.results[0].코드 = 'other', x => x.rows.results[0].상태 = 'unknown',
    x => x.rows.results[0].퀘스트 = 'invalid', x => x.rows.results[0].링크 = 'javascript:void(0)',
    x => x.rows.results[0].링크 = 'https://user:password@example.org/',
    x => delete x.rows.results[0].규격, x => x.rows.results[0].가격 = '1000',
    x => { for (const q of [x.rows, x.index]) q.results.push(q.results[0]); }
  ]) {
    const x = input();
    change(x);
    assert.throws(() => prepare(x));
  }
});

test('원자 교체와 이전본 보관, 감소·오래된 자료·잘린 입력 거부', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'orca-sync-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'parts.json');
  const first = prepare(input());
  first.syncedAt = '2026-01-01T00:00:00.000Z';
  await install(dir, JSON.stringify(first));
  const next = prepare(input());
  next.parts.push({ ...next.parts[0], id: 'other' });
  next.count++;
  await install(dir, JSON.stringify(next));
  assert.deepEqual(JSON.parse(readFileSync(join(dir, '.parts.previous'))), first);
  for (const data of ['{', JSON.stringify(next), JSON.stringify({ ...first, syncedAt: '2099-01-01T00:00:00.000Z' })]) {
    await assert.rejects(install(dir, data));
    assert.deepEqual(JSON.parse(readFileSync(file)), next);
  }
  writeFileSync(file, 'broken');
  await assert.rejects(install(dir, JSON.stringify(next)));
  assert.equal(readFileSync(file, 'utf8'), 'broken');
});

test('Windows에서는 Windows 기본 OpenSSH를, 그 외 플랫폼에서는 ssh를 선택한다', () => {
  assert.equal(sshCommand('win32', { SystemRoot: 'D:\\Win' }), 'D:\\Win\\System32\\OpenSSH\\ssh.exe');
  assert.equal(sshCommand('win32', {}), 'C:\\Windows\\System32\\OpenSSH\\ssh.exe');
  assert.equal(sshCommand('linux', { SystemRoot: 'C:\\Windows' }), 'ssh');
  assert.equal(sshCommand('darwin', {}), 'ssh');

  const out = prepare(input());
  let called;
  publish(out, (cmd, args, opts) => {
    called = { cmd, args, opts };
    return { status: 0 };
  });
  assert.equal(called.cmd, sshCommand());
  assert.deepEqual(called.args.slice(0, 3), ['-T', '-o', 'BatchMode=yes']);
  assert.equal(called.args[3], 'personal-server');
  assert.equal(called.opts.input, JSON.stringify(out) + '\n');
  assert.throws(() => publish(out, () => ({ status: 255 })), /invalid or incomplete inventory/);
});
