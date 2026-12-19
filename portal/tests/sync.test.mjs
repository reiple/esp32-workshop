// Notion 동기화 테스트: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { transform, toPart, syncOnce, config, suspicious, STATUS, CATEGORY, QUEST } from '../sync/notion-sync.mjs';
import { startMock, buildPages, TOKEN, DATA_SOURCE_ID } from './fixtures/mock-notion.mjs';

const ctx = { window: {} };
vm.runInNewContext(readFileSync(new URL('../site/assets/js/data.js', import.meta.url), 'utf8'), ctx);
const T = ctx.window.TOY;

test('동기화의 한글 값 매핑이 포털 data.js 와 일치한다', () => {
  for (const [label, key] of Object.entries(STATUS)) assert.equal(T.status[key]?.label, label);
  for (const [label, key] of Object.entries(CATEGORY)) assert.equal(T.categories[key], label);
  for (const [label, key] of Object.entries(QUEST)) assert.equal(T.quests.find(q => q.id === key)?.name, label);
  assert.equal(Object.keys(STATUS).length, Object.keys(T.status).length);
  assert.equal(Object.keys(CATEGORY).length, Object.keys(T.categories).length);
});

test('Notion 행을 포털 부품으로 바꾼다 (날짜·가격·퀘스트·링크)', () => {
  const { parts, warnings, skipped } = transform(buildPages());
  assert.equal(parts.length, 12);
  assert.equal(skipped, 1, '상태 없는 행은 건너뜀');
  assert.ok(warnings.some(w => w.includes('상태 없는 행')));
  assert.ok(!parts.some(p => p.name === '보관된 부품'), '보관된 행은 무시');
  const amoled = parts.find(p => p.id === 'amoled-s3');
  assert.deepEqual({ eta: amoled.eta, etaDate: amoled.etaDate, price: amoled.price, quests: amoled.quests, status: amoled.status },
    { eta: '12/18', etaDate: '2026-12-18', price: 39185, quests: ['amoled'], status: 'shipping' });
  const bobo = parts.find(p => p.id === 'bobo-case');
  assert.equal(bobo.urlLabel, 'MakerWorld');
  assert.equal(parts.find(p => p.id === 'oled-spi').status, 'owned');
  assert.deepEqual(parts.map(p => p.id).slice(0, 3), ['devkitc', 'oled-i2c', 'oled-btn'], '순서 속성대로 정렬');
});

test('잘못된 값은 경고와 함께 안전하게 처리한다', () => {
  const base = buildPages()[0];
  const clone = patch => { const p = structuredClone(base); patch(p.properties); return p; };
  const r1 = toPart(clone(P => { P['링크'].url = 'javascript:alert(1)'; P['가격'].number = -5; P['코드'].rich_text[0].plain_text = 'Bad Code!'; P['퀘스트'].multi_select.push({ name: '없는 퀘스트' }); }));
  assert.equal(r1.part.url, undefined, 'https 가 아닌 링크는 버림');
  assert.equal(r1.part.price, undefined);
  assert.match(r1.part.id, /^n-[0-9a-f]{10}$/, '형식이 틀린 코드는 페이지 ID 로 대체');
  assert.equal(r1.warnings.length, 4);
  const rCred = toPart(clone(P => { P['링크'].url = 'https://user:supersecret@example.com/item'; }));
  assert.equal(rCred.part.url, undefined, '자격증명 포함 URL은 버림');
  assert.ok(rCred.warnings.every(w => !w.includes('supersecret')), '경고 로그에 자격증명 URL 원문을 남기지 않음');
  assert.ok(toPart(clone(P => { P['상태'].select = { name: 'toString' }; })).error, '상속 프로퍼티 상태 거부');
  assert.ok(toPart(clone(P => { P['분류'].select = { name: '모르는 분류' }; })).error);
  assert.ok(toPart(clone(P => { P['이름'].title = []; })).error);
  const dup = transform([base, structuredClone(base)]);
  assert.deepEqual(dup.parts.map(p => p.id), ['devkitc', 'devkitc-2'], '중복 코드는 뒤에 번호');
});

async function withMock(mode, fn) {
  const mock = await startMock({ mode, pageSize: 5 });
  const dir = mkdtempSync(join(tmpdir(), 'esp32toy-sync-'));
  const cfg = config({ NOTION_TOKEN: TOKEN, NOTION_DATA_SOURCE_ID: DATA_SOURCE_ID, NOTION_API_BASE: `http://127.0.0.1:${mock.port}`, OUT_DIR: dir, BACKOFF_MS: '10' });
  try { await fn({ cfg, dir, calls: mock.calls, file: join(dir, 'parts.json') }); }
  finally { mock.server.close(); rmSync(dir, { recursive: true, force: true }); }
}

test('가짜 Notion API 로 전체 동기화: 페이지 나눔, 헤더, 원자적 쓰기', () => withMock('ok', async ({ cfg, calls, file }) => {
  const r = await syncOnce(cfg);
  assert.equal(r.count, 12);
  assert.equal(calls.length, 3, '14행 / 페이지당 5개 → 3번 요청');
  assert.ok(calls.every(c => c.auth === `Bearer ${TOKEN}` && c.version === '2025-09-03'));
  assert.equal(JSON.parse(calls[1].body).start_cursor, '5');
  const out = JSON.parse(readFileSync(file, 'utf8'));
  assert.equal(out.source, 'notion');
  assert.equal(out.parts.length, 12);
  assert.equal(out.warnings, undefined, '공개 parts.json 에는 warnings(건너뛴 행 이름·비공개 링크 등)를 쓰지 않음');
  assert.ok(r.warnings.length >= 1, '반환값에는 컨테이너 로그용 warnings 를 유지');
  assert.ok(!existsSync(file + '.tmp'), '임시 파일이 남지 않음');
}));

test('429 를 받으면 기다렸다가 다시 시도한다', () => withMock('429-once', async ({ cfg, calls }) => {
  const r = await syncOnce(cfg);
  assert.equal(r.count, 12);
  assert.equal(calls.length, 4);
}));

for (const [mode, why] of [['401', '토큰 오류'], ['empty', '빈 데이터베이스'], ['invalid-only', '쓸 수 있는 행이 0개']]) {
  test(`${why}면 실패하고 기존 parts.json 을 그대로 둔다`, () => withMock(mode, async ({ cfg, file }) => {
    writeFileSync(file, '{"previous":true}');
    await assert.rejects(syncOnce(cfg));
    assert.equal(readFileSync(file, 'utf8'), '{"previous":true}');
  }));
}

test('비정상 결과 판단: 0개, 대량 건너뜀, 급감은 덮어쓰지 않는다', () => {
  const parts = n => Array.from({ length: n }, (_, i) => ({ id: 'p' + i }));
  assert.equal(suspicious({ parts: parts(11), skipped: 0 }, 11), null);
  assert.equal(suspicious({ parts: parts(11), skipped: 1 }, 11), null, '작성 중인 행 1개는 괜찮음');
  assert.equal(suspicious({ parts: parts(9), skipped: 2 }, 11), null);
  assert.match(suspicious({ parts: parts(0), skipped: 5 }, 11), /0개/);
  assert.match(suspicious({ parts: parts(6), skipped: 5 }, 11), /너무 많음/);
  assert.match(suspicious({ parts: parts(4), skipped: 0 }, 11), /급감/);
  assert.equal(suspicious({ parts: parts(2), skipped: 0 }, 0), null, '처음 동기화는 수량 비교 안 함');
});

test('급감하면 기존 parts.json 을 유지한다 (가짜 Notion)', () => withMock('ok', async ({ cfg, file }) => {
  writeFileSync(file, JSON.stringify({ parts: Array.from({ length: 30 }, (_, i) => ({ id: 'x' + i })) }));
  await assert.rejects(syncOnce(cfg), /급감/);
  assert.equal(JSON.parse(readFileSync(file, 'utf8')).parts.length, 30);
}));

test('헬스체크: 잠깐 실패는 정상, 3시간 넘게 실패해야 비정상', () => {
  const dir = mkdtempSync(join(tmpdir(), 'esp32toy-health-'));
  const f = join(dir, 'state.json');
  const ago = h => new Date(Date.now() - h * 3600000).toISOString();
  const health = s => {
    writeFileSync(f, JSON.stringify(s));
    try { execFileSync(process.execPath, [new URL('../sync/health.mjs', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')], { env: { ...process.env, STATE_FILE: f }, stdio: 'ignore' }); return 'healthy'; }
    catch { return 'unhealthy'; }
  };
  try {
    assert.equal(health({ tokenMissing: true }), 'healthy');
    assert.equal(health({ startedAt: ago(0.1), lastAttempt: ago(0), lastError: 'Notion API 503' }), 'healthy');
    assert.equal(health({ startedAt: ago(5), lastAttempt: ago(0), lastSuccess: ago(1), lastError: 'x' }), 'healthy');
    assert.equal(health({ startedAt: ago(5), lastAttempt: ago(0), lastSuccess: ago(4), lastError: 'x' }), 'unhealthy');
    assert.equal(health({ startedAt: ago(4), lastAttempt: ago(0), lastError: 'unauthorized' }), 'unhealthy');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

/* ---------- 생산자(sync) ↔ 소비자(포털 guard.js) 계약 ---------- */
const guardCtx = { window: {}, URL };
vm.runInNewContext(readFileSync(new URL('../site/assets/js/data.js', import.meta.url), 'utf8') + '\n' +
  readFileSync(new URL('../site/assets/js/guard.js', import.meta.url), 'utf8'), guardCtx);
const { PartGuard } = guardCtx.window, TOYDATA = guardCtx.window.TOY;
const plain = v => JSON.parse(JSON.stringify(v));

test('계약: 동기화가 만든 부품은 포털 검사기를 필드 손실 없이 그대로 통과한다', () => {
  const { parts } = transform(buildPages());
  const cleaned = PartGuard.cleanAll(plain(parts), TOYDATA);
  assert.ok(cleaned, '정상 동기화 결과가 거부됨');
  assert.deepEqual(plain(cleaned), plain(parts));
  for (const k of ['note', 'source', 'eta', 'etaDate', 'price', 'url', 'urlLabel']) assert.ok(parts.some(p => p[k] !== undefined), `검사 데이터에 ${k} 가 있어야 의미가 있다`);
  // 최대 길이(41자) 코드가 겹쳐 번호가 붙어도 통과
  const base = buildPages()[0], long = 'a'.repeat(41);
  const twin = () => { const p = structuredClone(base); p.properties['코드'].rich_text[0].plain_text = long; return p; };
  const dup = transform([twin(), twin(), twin()]);
  assert.deepEqual(dup.parts.map(p => p.id), [long, long + '-2', long + '-3']);
  assert.ok(PartGuard.cleanAll(plain(dup.parts), TOYDATA), '번호가 붙은 긴 코드가 거부됨');
});

test('계약: 형식이 틀린 parts.json 은 전체를 버린다', () => {
  const ok = plain(transform(buildPages()).parts);
  const bad = (label, mutate) => {
    const list = structuredClone(ok); mutate(list);
    assert.equal(PartGuard.cleanAll(list, TOYDATA), null, label);
  };
  bad('id 속성 주입', l => { l[0].id = 'x" onmouseover="alert(1)'; });
  bad('대문자 id', l => { l[0].id = 'DevKit'; });
  bad('중복 id', l => { l[1].id = l[0].id; });
  bad('상태 배열', l => { l[0].status = ['owned']; });
  bad('분류 배열', l => { l[0].category = ['case']; });
  bad('상속 프로퍼티 상태', l => { l[0].status = 'toString'; });
  bad('상속 프로퍼티 분류', l => { l[0].category = '__proto__'; });
  bad('이름 없음', l => { delete l[0].name; });
  bad('빈 이름', l => { l[0].name = '  '; });
  bad('규격 숫자', l => { l[0].spec = 3; });
  bad('퀘스트 문자열', l => { l[0].quests = 'robot'; });
  bad('부품이 배열', l => { l[0] = []; });
  bad('null 부품', l => { l[0] = null; });
  assert.equal(PartGuard.cleanAll([], TOYDATA), null, '빈 목록');
  assert.equal(PartGuard.cleanAll('parts', TOYDATA), null, '배열 아님');
});

test('계약: 선택 필드가 틀리면 그 필드만 버린다', () => {
  const p = { id: 'x', name: '부품', spec: '', status: 'owned', category: 'case', quests: ['robot', 'nope', 3],
    price: 1.5, url: 'javascript:alert(1)', eta: 5, etaDate: '12/18', note: '<b>메모</b>', extra: '<script>' };
  assert.deepEqual(plain(PartGuard.clean(p, TOYDATA)), { id: 'x', name: '부품', spec: '', status: 'owned', category: 'case', quests: ['robot'], note: '<b>메모</b>' });
  for (const price of ['39000', -1, 0, NaN, Infinity]) assert.equal(PartGuard.clean({ ...p, price }, TOYDATA).price, undefined, String(price));
  assert.equal(PartGuard.clean({ ...p, url: 'http://example.com' }, TOYDATA).url, undefined);
  assert.equal(PartGuard.clean({ ...p, url: 'https://user:pass@example.com/a' }, TOYDATA).url, undefined);
  assert.equal(PartGuard.clean({ ...p, url: 'https://example.com/a' }, TOYDATA).url, 'https://example.com/a');
  assert.equal(PartGuard.clean({ ...p, name: 'x'.repeat(121) }, TOYDATA), null, '이름 길이 상한 초과 거부');
  assert.equal(PartGuard.clean({ ...p, note: 'a'.repeat(1500) }, TOYDATA).note.length, 1000, '메모 길이 상한 절삭');
});

test('보안: 잘못된 NOTION_DATA_SOURCE_ID 는 API 호출 전에 거부한다', async () => {
  await withMock('ok', async ({ cfg, calls }) => {
    await assert.rejects(syncOnce({ ...cfg, dataSourceId: '../other' }), /NOTION_DATA_SOURCE_ID/);
    assert.equal(calls.length, 0);
  });
});
