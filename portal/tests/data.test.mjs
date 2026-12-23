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

test('공방 진행도: 실제 단계만, 단계마다 한 번, 날짜와 포털 안의 근거 주소가 있다', () => {
  for (const q of T.quests) {
    assert.ok(Array.isArray(q.record), `${q.id}: record 없음 (기록이 없으면 빈 배열)`);
    assert.equal(new Set(q.record.map(r => r.step)).size, q.record.length, `${q.id}: 같은 단계가 두 번`);
    for (const r of q.record) {
      assert.ok(Number.isInteger(r.step) && q.steps[r.step], `${q.id}: 없는 단계 ${r.step}`);
      assert.match(r.date, /^\d{4}\.\d{2}\.\d{2}$/, `${q.id}: 날짜 형식`);
      assert.match(r.href, /^#(gallery\/[a-z0-9-]+|log)$/, `${q.id}: 근거는 갤러리나 개발일지`);
      assert.ok(r.source, `${q.id}: 근거 이름 없음`);
    }
  }
});

test('개발일지는 최신 기록부터 날짜순이다', () => {
  const dates = T.log.map(e => e.date);
  assert.deepEqual([...dates], [...dates].sort().reverse());
});

test('M5Stack 애니메이션 생성기에 지나갈 날짜를 그려 넣지 않는다', () => {
  assert.doesNotMatch(read('../scripts/generate-m5stack-gifs.mjs'), /fillText\([^)]*(\d{1,2}\/\d{1,2}\b(?!\s*[·'])|도착 예정)/);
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
});

test('외부 링크는 모두 https다', () => {
  for (const g of T.links) for (const [, u] of g.items) assert.match(u, /^https:\/\//);
});

test('index.html에 인라인 스크립트와 인라인 이벤트 핸들러가 없다 (CSP script-src self)', () => {
  const html = read('index.html');
  assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)[^>]*>/i, '인라인 <script> 발견');
  assert.doesNotMatch(html, /\son[a-z]+=/i, '인라인 이벤트 핸들러 발견');
  for (const js of ['assets/js/app.js', 'assets/js/robot.js', 'assets/js/robot-wiring.js', 'assets/js/m5stack.js']) {
    assert.doesNotMatch(read(js), /\son(click|change|input|mouseover|mouseout)=/, `${js}가 인라인 핸들러를 만든다`);
  }
});

test('ESP32-C3 SuperMini 배선도: 필수 하드웨어·핀 배치·주의사항·초기화 코드 포함 및 외부 CDN 미사용', () => {
  const src = read('assets/js/robot-wiring.js');
  assert.doesNotMatch(src, /https?:\/\/(cdn\.|unpkg\.|cdnjs\.|fonts\.googleapis)/i, '외부 CDN 참조 금지');
  const wctx = { window: {} };
  vm.runInNewContext(src, wctx);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const html = wctx.window.robotSuperMiniWiring(esc);
  for (const token of [
    'ESP32-C3 SuperMini', 'HW-466AB', '23mm × 18mm', '0.96인치 I2C OLED',
    'GPIO 8 (SDA)', 'GPIO 9 (SCL)', '9 (SCL)', '8 (SDA)', '3V3', 'GND', '5V',
    'Wire.begin();', 'Wire.begin(4, 5);',
    '앞면↔뒷면 반전 주의', '5V 직결 위험', 'I2C <code>SCK</code> vs SPI <code>SCK</code>',
    '핀 헤더 방향 및 납땜', '전선 색상 관례'
  ]) {
    assert.ok(html.includes(token), `SuperMini 배선도에 필수 내용 누락: ${token}`);
  }
  assert.ok(!html.includes('현재 사진'), '공개 페이지에 개인 사진 검수용 오류 탭이 포함되면 안 된다');
});

test('M5Stack 도전: 사양·아이디어 3종·부품창고 연동·메뉴 아이콘·실제 다중 프레임 GIF 3종 검증', () => {
  const src = read('assets/js/m5stack.js');
  assert.doesNotMatch(src, /https?:\/\/(cdn\.|unpkg\.|cdnjs\.|fonts\.googleapis)/i, '외부 CDN 참조 금지');

  // pixel.js 메뉴 아이콘 확인
  const px = { window: {} };
  vm.runInNewContext(read('assets/js/pixel.js'), px);
  assert.equal(px.window.Pixel.hasMenu('m5stack'), true, 'pixel.js에 m5stack 메뉴 아이콘 누락');

  // m5stack.js 렌더링 (내장 데이터 / 동기화 shipping / 동기화 owned)
  const mctx = { window: {} };
  vm.runInNewContext(src, mctx);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ext = (u, l) => `<a href="${esc(u)}">${esc(l)}</a>`;

  const htmlDefault = mctx.window.m5stackChallenge(esc, ext, T);
  assert.equal(typeof mctx.window.mountM5Stack, 'function', 'm5stack.js에 mountM5Stack 함수 누락');
  for (const token of [
    'M5Stack CoreS3 SE', 'ESP32-S3', '16MB Flash', '8MB PSRAM', '320×240',
    'ES7210', 'AW88298', 'AXP2101', '배터리 하단 모듈 미포함',
    'AI 음성 비서 로봇', '데스크 포모도로 &amp; 레트로 사운드보드', '공방 음성 브리핑 단말',
    'assets/img/m5stack/voice-companion.gif?v=',
    'assets/img/m5stack/pomodoro-soundboard.gif',
    'assets/img/m5stack/workshop-briefing.gif',
    'assets/img/m5stack/voice-companion-still.png?v=',
    'assets/img/m5stack/pomodoro-soundboard-still.png',
    'assets/img/m5stack/workshop-briefing-still.png',
    'data-m5-toggle',
    '애니메이션 정지'
  ]) {
    assert.ok(htmlDefault.includes(token), `M5Stack 도전 필수 내용 누락: ${token}`);
  }
  assert.equal((htmlDefault.match(/class="m5-gif-toggle"/g) || []).length, 3, 'GIF 정지/재생 토글 버튼 3개 필요');
  assert.equal((htmlDefault.match(/class="m5-step-num"/g) || []).length, 12, '아이디어 3종 × 4단계 마일스톤 = 12단계');

  // prefers-reduced-motion: reduce 환경에서는 초기 렌더부터 정적 PNG 포스터를 사용
  const rctx = { window: { matchMedia: q => ({ matches: q === '(prefers-reduced-motion: reduce)' }) } };
  vm.runInNewContext(src, rctx);
  const htmlReduced = rctx.window.m5stackChallenge(esc, ext, T);
  assert.equal((htmlReduced.match(/aria-pressed="true"/g) || []).length, 3, 'reduced-motion 초기 상태는 3종 모두 정지(aria-pressed=true)');
  assert.equal((htmlReduced.match(/src="assets\/img\/m5stack\/[a-z-]+-still\.png(\?v=\w+)?"/g) || []).length, 3, 'reduced-motion 초기 src는 정적 PNG 3종');
  assert.ok(htmlReduced.includes('애니메이션 재생'), 'reduced-motion 초기 버튼 라벨은 애니메이션 재생');

  const htmlShipping = mctx.window.m5stackChallenge(esc, ext, {
    ...T,
    parts: [...T.parts, { id: 'm5-cores3-se', name: 'M5Stack CoreS3 SE', spec: 'ESP32-S3', status: 'shipping', eta: '12/24', category: 'board', quests: [] }]
  });
  assert.ok(htmlShipping.includes('배송 대기 · 12/24 도착 예정'), 'shipping 상태 반영 누락');
  assert.ok(htmlShipping.includes('#inventory/item-m5-cores3-se'), '부품창고 상세 바로가기 누락');

  const htmlOwned = mctx.window.m5stackChallenge(esc, ext, {
    ...T,
    parts: [...T.parts, { id: 'm5-cores3-se', name: 'M5Stack CoreS3 SE', spec: 'ESP32-S3', status: 'owned', category: 'board', quests: [] }]
  });
  assert.ok(htmlOwned.includes('보유 · 수령 완료'), 'owned 상태 자동 반영 누락');

  // 실제 다중 프레임 GIF 3종 바이너리 검사
  for (const name of ['voice-companion.gif', 'pomodoro-soundboard.gif', 'workshop-briefing.gif']) {
    const buf = readFileSync(new URL('assets/img/m5stack/' + name, site));
    assert.equal(buf.subarray(0, 6).toString('ascii'), 'GIF89a', `${name}: GIF89a 헤더 아님`);
    assert.ok(buf.includes(Buffer.from('NETSCAPE2.0')), `${name}: 무한 루프 확장 없음`);
    assert.equal(buf.readUInt16LE(6), 480, `${name}: 가로 해상도 480 필요`);
    assert.equal(buf.readUInt16LE(8), 360, `${name}: 세로 해상도 360 필요`);
    let frames = 0;
    let pos = 13 + ((buf[10] & 0x80) ? 3 * (1 << ((buf[10] & 7) + 1)) : 0);
    while (pos < buf.length) {
      const b = buf[pos++];
      if (b === 0x3b) break;
      if (b === 0x21) {
        pos++;
        while (pos < buf.length && buf[pos] !== 0) pos += buf[pos] + 1;
        pos++;
      } else if (b === 0x2c) {
        frames++;
        const packed = buf[pos + 8];
        pos += 9;
        if (packed & 0x80) pos += 3 * (1 << ((packed & 7) + 1));
        pos++;
        while (pos < buf.length && buf[pos] !== 0) pos += buf[pos] + 1;
        pos++;
      } else {
        assert.fail(`${name}: 알 수 없는 GIF 블록 0x${b.toString(16)}`);
      }
    }
    assert.ok(frames >= 20, `${name}: 다중 프레임 부족 (${frames})`);
    assert.ok(buf.length >= 20 * 1024 && buf.length <= 650 * 1024, `${name}: 파일 크기 범위 초과 (${buf.length} bytes)`);
  }

  // 정적 포스터 PNG 3종 바이너리 검사 (PNG 시그니처 + IHDR 480×360)
  const pngSig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of ['voice-companion-still.png', 'pomodoro-soundboard-still.png', 'workshop-briefing-still.png']) {
    const buf = readFileSync(new URL('assets/img/m5stack/' + name, site));
    assert.ok(buf.subarray(0, 8).equals(pngSig), `${name}: PNG 시그니처 아님`);
    assert.equal(buf.subarray(12, 16).toString('ascii'), 'IHDR', `${name}: IHDR 청크 누락`);
    assert.equal(buf.readUInt32BE(16), 480, `${name}: 가로 해상도 480 필요`);
    assert.equal(buf.readUInt32BE(20), 360, `${name}: 세로 해상도 360 필요`);
    assert.ok(buf.length >= 10 * 1024 && buf.length <= 300 * 1024, `${name}: 파일 크기 범위 초과 (${buf.length} bytes)`);
  }
});

/* ---------- 배선 안전: 그림 = 배선표 = main 에서 확정한 배선 ---------- */
const WIRING = JSON.parse(readFileSync(new URL('./fixtures/wiring-main.json', import.meta.url), 'utf8'));
const plain = x => JSON.parse(JSON.stringify(x));
const shortPin = p => p.replace(/^GPIO /, '').replace(/ \(.*/, '');
test('Muse Gadgets 단계 링크와 부품 상세 경로가 유효하다', () => {
  const context = { window: {} };
  vm.runInNewContext(read('assets/js/muse-cores3.js'), context);
  const render = context.window.museCores3Challenge;
  const ext = (url, label) => `<a href="${url}">${label}</a>`;
  const html = render(ext, true);
  const sections = [...html.matchAll(/<section [^>]*id="muse-cores3-([a-z]+)"/g)].map(m => m[1]);
  const links = [...html.matchAll(/href="#muse-cores3\/([a-z]+)"/g)].map(m => m[1]);
  assert.deepEqual(sections, ['board', 'flow', 'connect', 'install', 'pair', 'korean', 'extend']);
  assert.deepEqual(links, sections);
  assert.match(html, /href="#inventory\/item-m5-cores3-se"/);
  assert.match(render(ext, false), /href="#inventory"/);
  assert.match(html, /&gt;sdk_token=mgst_\.\.\./);
  assert.doesNotMatch(html, /mgst_[a-zA-Z0-9]+/);
});

test('Muse Gadgets 통신 흐름은 두 SVG와 같은 내용을 담은 텍스트로 제공된다', () => {
  const context = { window: {} };
  vm.runInNewContext(read('assets/js/muse-cores3.js'), context);
  const html = context.window.museCores3Challenge(() => '', false);
  const diagrams = [...html.matchAll(/<svg[^>]*data-muse-layout="(wide|tall)"[^>]*>[\s\S]*?<\/svg>/g)];
  assert.deepEqual(diagrams.map(m => m[1]), ['wide', 'tall']);
  for (const [svg, layout] of diagrams) {
    assert.match(svg, /role="img" aria-label="[^"]+"/);
    for (const label of ['USB-C 시리얼', 'esptool 펌웨어', '&gt;sdk_token=...', 'NVS',
      'MuseGadget-XXXXXX', 'Wi-Fi·세션 설정', 'PWR 확인', 'ES7210', 'PWR 길게 누르기',
      'TLS/Noise 암호화', '개인 VM', '전사·AI 텍스트 응답', '320×240 LCD', 'GNU Unifont',
      '휴대폰 핫스팟', 'CONFIG_MUSE_REALTIME_VOICE=y', 'AW88298']) {
      assert.ok(svg.includes(label), `${layout}: ${label}`);
    }
    assert.match(svg, new RegExp(`marker-start="url\\(#muse-arrow-${layout}\\)"`));
    assert.match(svg, /class="muse-flow-option"/);
  }
  assert.match(html, /id="muse-flow-summary"[\s\S]*?음성을 전사[\s\S]*?한글 자막/);
});

test('Muse Gadgets 사진 설명은 재고와 독립적이며 사진이 미등록이어도 표시된다', () => {
  const context = { window: {} };
  vm.runInNewContext(read('assets/js/muse-cores3.js'), context);
  const render = context.window.museCores3Challenge;
  const photo = { src: 'assets/parts/m5-cores3-se.webp', note: 'CoreS3 SE 정면 사진', credit: 'navarrerock · MIT · 자르기' };
  const figure = html => html.match(/<figure class="muse-photo">[\s\S]*?<\/figure>/)?.[0];
  const html = figure(render(() => '', false, photo));
  assert.equal(html, figure(render(() => '', true, photo)));
  assert.match(html, /<img[^>]*src="assets\/parts\/m5-cores3-se\.webp"[^>]*alt="[^"]*CoreS3 SE[^"]*"/);
  assert.match(html, /<figcaption[\s\S]*?CoreS3 SE 정면 사진[\s\S]*?navarrerock · MIT · 자르기/);
  const fallback = figure(render(() => '', false));
  assert.match(fallback, /사진 미등록/);
  assert.doesNotMatch(fallback, /<img\b/);
});

function c3() {
  const wctx = { window: {} }, src = read('assets/js/robot-wiring.js').replace(/\r\n/g, '\n');
  vm.runInNewContext(src.replace('window.robotSuperMiniWiring =', 'window.c3 = { MODES, TOP_PINS, BOT_PINS, INIT_SNIPPET };\n  window.robotSuperMiniWiring ='), wctx);
  assert.ok(wctx.window.c3, '배선 데이터를 읽지 못함');
  return { data: plain(wctx.window.c3), html: wctx.window.robotSuperMiniWiring(String) };
}
function drawing(html, layout, mode) {
  const svg = html.match(new RegExp(`<svg[^>]*data-c3-layout="${layout}"[\\s\\S]*?</svg>`))[0];
  const pads = [...svg.matchAll(/<g data-pad="(\w+)"><circle cx="([\d.]+)" cy="([\d.]+)"[^>]*>(?:<rect[^>]*>)?<text[^>]*>([^<]+)<\/text>/g)]
    .map(m => ({ where: m[1], x: +m[2], y: +m[3], id: m[4] }));
  const layer = svg.split('data-c3-wires="' + mode + '"')[1].split('data-c3-wires="')[0];
  const wires = [...layer.matchAll(/<g class="c3-wire" data-wire="(\w+)">[\s\S]*?class="c3-line" d="([^"]+)"[^>]*? stroke="(#\w+)"[\s\S]*?<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"[^>]*><text[^>]*>([^<]+)<\/text><\/g>/g)]
    .map(m => { const n = m[2].match(/[\d.]+/g).map(Number), points = []; for (let i = 0; i < n.length; i += 2) points.push([n[i], n[i + 1]]);
      return { wire: m[1], points, color: m[3], label: m[8], box: { x: +m[4], y: +m[5], w: +m[6], h: +m[7] } }; });
  return { pads, wires };
}
// 꺾은선 위의 점을 1px 간격으로 (둥근 모서리는 꼭짓점까지 간 것으로 넉넉하게 본다)
const along = ps => ps.slice(1).flatMap((q, i) => { const p = ps[i], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1])));
  return Array.from({ length: n + 1 }, (_, k) => [p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n]); });

test('배선 데이터가 main 에서 확정한 값과 같다 (C3 두 모드 · DevKitC · 초기화 코드)', () => {
  const { data } = c3(), app = read('assets/js/app.js');
  assert.deepEqual(data.TOP_PINS, WIRING.top); assert.deepEqual(data.BOT_PINS, WIRING.bottom);
  assert.deepEqual(Object.fromEntries(Object.entries(data.MODES).map(([k, m]) => [k, m.rows])), WIRING.modes);
  assert.equal(data.INIT_SNIPPET, WIRING.snippet);
  assert.deepEqual(plain(T.wiring), WIRING.devkit);
  for (const [name, want] of [['LEFT', WIRING.left], ['RIGHT', WIRING.right]])
    assert.deepEqual(plain(vm.runInNewContext(app.match(new RegExp(`const ${name} = (\\[[^\\]]*\\])`))[1])), want, `DevKitC ${name}`);
});

for (const layout of ['wide', 'tall']) for (const mode of ['def', 'alt']) {
  test(`C3 그림(${layout}, ${mode}): 네 선이 배선표와 같은 핀·색으로 이어지고 다른 핀이나 이름표를 지나지 않는다`, () => {
    const { pads, wires } = drawing(c3().html, layout, mode), rows = WIRING.modes[mode];
    const of = where => pads.filter(p => p.where === where);
    assert.deepEqual(of('oled').map(p => p.id), ['GND', 'VDD', 'SCK', 'SDA']);
    // 앞면·안테나 왼쪽·USB-C 오른쪽: 왼쪽부터의 핀 순서와 위·아래 줄
    assert.deepEqual(of('top').map(p => p.id), WIRING.top.map(shortPin));
    assert.deepEqual(of('bottom').map(p => p.id), WIRING.bottom.map(shortPin));
    for (const where of ['oled', 'top', 'bottom']) of(where).forEach((p, i, a) => assert.ok(!i || p.x > a[i - 1].x, `${where} 핀 순서`));
    assert.ok(Math.max(...of('top').map(p => p.y)) < Math.min(...of('bottom').map(p => p.y)), '위쪽 줄이 위에 있다');

    assert.deepEqual(wires.map(w => w.wire).sort(), rows.map(r => r.wire).sort(), '선은 표의 네 줄뿐');
    for (const r of rows) {
      const w = wires.find(x => x.wire === r.wire), a = w.points[0], b = w.points.at(-1);
      const at = (p, list) => list.find(q => q.x === p[0] && q.y === p[1]);
      const from = at(a, of('oled')), row = r.pos.includes('위쪽 줄') ? 'top' : 'bottom', to = at(b, of(row));
      assert.equal(from?.id, r.oled, `${r.wire}: OLED 쪽 끝`);
      assert.equal(to?.id, shortPin(r.pin), `${r.wire}: 보드 쪽 끝 (${row})`);
      assert.equal(of(row).length - of(row).indexOf(to), +r.pos.match(/끝에서 (\d)번째/)[1], `${r.wire}: USB-C 끝에서 센 순서`);
      assert.equal(w.color, r.swatch, `${r.wire}: 선 색`);
      assert.ok(w.label.startsWith(r.oled) && w.label.replace('GPIO ', '').split('→')[1].trim().startsWith(shortPin(r.pin)), `${r.wire}: 이름표 ${w.label}`);
      const line = along(w.points);
      for (const p of pads) if (p !== from && p !== to)
        assert.ok(line.every(([x, y]) => Math.hypot(x - p.x, y - p.y) > 9), `${r.wire} 선이 ${p.where} ${p.id} 핀을 지난다`);
      for (const o of wires) if (o !== w)
        assert.ok(line.every(([x, y]) => x < o.box.x - 4 || x > o.box.x + o.box.w + 4 || y < o.box.y - 4 || y > o.box.y + o.box.h + 4), `${r.wire} 선이 ${o.wire} 이름표를 가린다`);
    }
  });
}

test('C3 뒤집기 도식: 뒷면 → 앞면은 좌우만, 앞면 → 장착은 시계방향 90° 로 같은 핀 배열이다', () => {
  const { html } = c3(), side = (step, s) => {
    const svg = html.match(new RegExp(`<svg[^>]*data-flip="${step}"[\\s\\S]*?</svg>`))[0];
    return [...svg.matchAll(new RegExp(`<text data-side="${s}"[^>]*>([^<]+)<`, 'g'))].map(m => ({ '3.3': '3V3', G: 'GND' }[m[1]] || m[1]));
  };
  const top = WIRING.top.map(shortPin), bottom = WIRING.bottom.map(shortPin);
  assert.deepEqual(side('mount', 'top'), top); assert.deepEqual(side('mount', 'bottom'), bottom);
  assert.deepEqual(side('front', 'left'), [...top].reverse()); assert.deepEqual(side('front', 'right'), [...bottom].reverse());
  assert.deepEqual(side('back', 'left'), side('front', 'right')); assert.deepEqual(side('back', 'right'), side('front', 'left'));
});
