// 포털 데이터 무결성 검사: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const site = new URL('../site/', import.meta.url);
const read = p => readFileSync(new URL(p, site), 'utf8');
const ctx = { window: {} };
vm.runInNewContext(read('assets/js/data.js'), ctx);
const T = ctx.window.TOY;

const ids = list => list.map(x => x.id);
const unique = (list, what) => assert.equal(new Set(list).size, list.length, `${what} id 중복`);

test('id는 모두 고유하다', () => {
  unique(ids(T.parts), '부품'); unique(ids(T.quests), '퀘스트');
  unique(ids(T.roadmap), '월드맵'); unique(ids(T.wiring), '배선');
});

test('부품의 상태·분류·퀘스트 참조가 올바르다', () => {
  const quests = new Set(ids(T.quests));
  for (const p of T.parts) {
    assert.ok(T.status[p.status], `${p.id}: 알 수 없는 상태 ${p.status}`);
    assert.ok(T.categories[p.category], `${p.id}: 알 수 없는 분류 ${p.category}`);
    assert.ok(p.name && p.spec && p.source, `${p.id}: 이름·규격·구매처 필수`);
    for (const q of p.quests) assert.ok(quests.has(q), `${p.id}: 없는 퀘스트 ${q}`);
    if (p.url) assert.match(p.url, /^https:\/\//, `${p.id}: 링크는 https`);
    if (p.status === 'shipping') assert.ok(p.eta, `${p.id}: 배송 대기 부품은 도착 예정일 필요`);
    if (p.price !== undefined) assert.ok(Number.isInteger(p.price) && p.price > 0, `${p.id}: 가격은 양의 정수`);
  }
});

test('부품창고 원본(Notion) 기준 수량: 보유 6 · 배송 대기 3 · 출력 요청 2', () => {
  const count = s => T.parts.filter(p => p.status === s).length;
  assert.deepEqual([count('owned'), count('shipping'), count('printing')], [6, 3, 2]);
});

test('퀘스트마다 단계가 있고, 수련장 연결이 실제 레슨을 가리킨다', () => {
  const app = read('assets/js/app.js');
  const lessons = [...app.matchAll(/\{ id: '([a-z]+)', lv: \d/g)].map(m => m[1]);
  assert.ok(lessons.length >= 5, '레슨 목록을 app.js에서 찾지 못함');
  for (const q of T.quests) {
    assert.ok(q.steps.length > 0, `${q.id}: 단계 없음`);
    if (q.guide) assert.ok(lessons.includes(q.guide), `${q.id}: 없는 레슨 ${q.guide}`);
  }
});

test('월드맵 챕터의 해금 조건이 실제 부품·퀘스트를 가리킨다', () => {
  const parts = new Set(ids(T.parts)), quests = new Set(ids(T.quests));
  for (const c of T.roadmap) {
    if (c.unlock.parts) c.unlock.parts.forEach(p => assert.ok(parts.has(p), `${c.id}: 없는 부품 ${p}`));
    else assert.ok(quests.has(c.unlock.quest), `${c.id}: 없는 퀘스트 ${c.unlock.quest}`);
  }
});

test('배선은 DevKitC V4 헤더에 있는 핀만 쓰고, 플래시 핀(GPIO6~11)을 쓰지 않는다', () => {
  const header = new Set(['3V3', 'GND', '5V', 'EN', ...[0, 1, 2, 3, 4, 5, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 23, 25, 26, 27, 32, 33, 34, 35, 36, 39].map(n => 'GPIO' + n)]);
  const used = new Map();
  for (const w of T.wiring) for (const [mod, pin] of w.links) {
    assert.ok(header.has(pin), `${w.id}: 쓸 수 없는 핀 ${pin}`);
    if (/^GPIO/.test(pin)) {
      assert.ok(!used.has(pin), `${pin}을 ${used.get(pin)}와 ${w.id}가 함께 씀`);
      used.set(pin, w.id);
      assert.ok(+pin.slice(4) < 34 || mod === 'I/O', `${w.id}: ${pin}은 입력 전용`);
    }
  }
});

test('주요 인물: 필수 항목이 있고, 맡은 분류가 실제 분류이며 초상화가 그려진다', () => {
  assert.ok(T.people.length >= 1);
  unique(ids(T.people), '인물');
  const pixel = read('assets/js/pixel.js');
  for (const p of T.people) {
    for (const k of ['name', 'title', 'role', 'quote', 'home']) assert.ok(p[k], `${p.id}.${k} 없음`);
    assert.ok(p.intro.length && p.skills.length, `${p.id} 소개·특기 없음`);
    assert.ok(T.categories[p.crafts.category], `${p.id}가 맡은 분류 ${p.crafts.category} 없음`);
  }
  const zoltas = T.people.find(p => p.id === 'zoltas');
  assert.equal(zoltas.crafts.category, 'case');
  assert.equal(T.parts.filter(p => p.category === 'case' && p.status === 'printing').length, 2, 'Zoltas님께 맡긴 출력 요청 2개');
});

test('초상화를 실제로 그린다: 인물마다 고유 그림, 깜빡임은 눈만 바뀌고, 없는 id 는 기본 초상화', () => {
  // 캔버스 흉내: fillRect 호출을 기록한다
  const canvas = () => { const calls = []; let fill = ''; return { calls, width: 0, height: 0,
    getContext: () => ({ clearRect() {}, fillRect: (...r) => calls.push(fill + ':' + r.join(',')), set fillStyle(v) { fill = v; }, get fillStyle() { return fill; } }) }; };
  const px = { window: {} };
  vm.runInNewContext(read('assets/js/data.js') + '\n' + read('assets/js/pixel.js'), px);
  const draw = (id, blink) => { const c = canvas(); px.window.Pixel.portrait(c, id, blink); return c; };
  const seen = new Set();
  for (const p of T.people) {
    const open = draw(p.portrait, false), shut = draw(p.portrait, true);
    assert.equal(open.width, 48); assert.equal(open.height, 48);
    assert.ok(open.calls.length > 50, `${p.id} 초상화가 너무 단순함 (${open.calls.length})`);
    assert.notDeepEqual(open.calls, shut.calls, `${p.id} 깜빡임이 그림을 바꾸지 않음`);
    const changed = open.calls.filter(x => !shut.calls.includes(x)).length;
    assert.ok(changed > 0 && changed < 12, `${p.id} 깜빡임은 눈만 바뀌어야 함 (${changed}개 변경)`);
    const key = open.calls.join('|'); assert.ok(!seen.has(key), `${p.id} 초상화가 다른 인물과 같음`); seen.add(key);
  }
  assert.deepEqual(draw('없는-인물', false).calls, draw(T.people[0].portrait, false).calls, '없는 id 는 기본 초상화로');
  assert.equal(px.window.Pixel.hasItem('toString'), false, '상속 프로퍼티를 아이템으로 오인하지 않음');
  assert.equal(px.window.Pixel.hasMenu('constructor'), false, '상속 프로퍼티를 메뉴로 오인하지 않음');
});

test('외부 링크는 모두 https다', () => {
  for (const g of T.links) for (const [, u] of g.items) assert.match(u, /^https:\/\//);
});

test('index.html과 app.js에 인라인 스크립트·이벤트 핸들러·인라인 style 속성이 없다 (CSP self)', () => {
  const html = read('index.html');
  assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)[^>]*>/i, '인라인 <script> 발견');
  assert.doesNotMatch(html, /\son[a-z]+=/i, '인라인 이벤트 핸들러 발견');
  assert.doesNotMatch(html, /\sstyle=/i, '인라인 style 속성 발견');
  const app = read('assets/js/app.js');
  assert.doesNotMatch(app, /\son(click|change|input)=/, 'app.js가 인라인 핸들러를 만든다');
  assert.doesNotMatch(app, /\sstyle=/, 'app.js가 인라인 style 속성을 만든다');
});
