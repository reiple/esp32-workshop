// 브라우저 E2E: Chrome/Edge 를 DevTools Protocol 로 직접 조작한다 (npm 패키지 불필요, Node 22+)
//   node tests/e2e.mjs [기본 http://127.0.0.1:18081] [스크린샷 폴더]
// CHROME 환경 변수로 브라우저 경로를 바꿀 수 있다.
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// --synced: 동기화된 data/parts.json(가짜 Notion 데이터)이 화면에 반영되는지만 확인한다 (tests/sync-smoke.sh 에서 사용)
const SYNCED = process.argv.includes('--synced');
const args = process.argv.slice(2).filter(a => a !== '--synced');
const BASE = args[0] || 'http://127.0.0.1:18081';
const SHOTS = args[1] || '';
const CANDIDATES = [process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);
const CHROME = CANDIDATES.find(p => existsSync(p));
if (!CHROME) { console.error('Chrome/Edge 를 찾지 못했습니다 (CHROME 환경 변수로 지정)'); process.exit(2); }
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const profile = mkdtempSync(join(tmpdir(), 'esp32toy-e2e-'));
const port = 9300 + Math.floor(Math.random() * 500);
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });

const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, seq = 0;
const pending = new Map(), errors = [];
function send(method, params = {}) {
  const id = ++seq;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((res, rej) => pending.set(id, { res, rej }));
}
async function evaluate(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error('evaluate 실패: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
  return r.result.value;
}
const listeners = [];
async function go(hash, reload = false) {
  // 해시만 다른 주소로 navigate 하면 문서를 다시 불러오지 않으므로, 주소를 바꾼 뒤 강제로 새로고침한다
  if (reload) { await send('Page.navigate', { url: BASE + '/' + hash }); await sleep(300); await send('Page.reload', { ignoreCache: true }); await sleep(900); }
  else { await evaluate(`location.hash = ${JSON.stringify(hash)}`); await sleep(250); }
}
async function shot(name) {
  if (!SHOTS) return;
  const { data } = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
  writeFileSync(join(SHOTS, name + '.png'), Buffer.from(data, 'base64'));
}

let passed = 0, failed = 0;
function check(name, ok, detail = '') {
  if (ok) { passed++; console.log('ok   ' + name); }
  else { failed++; console.log('FAIL ' + name + (detail ? ' → ' + detail : '')); }
}

try {
  let target;
  for (let i = 0; i < 40 && !target; i++) {
    try { target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === 'page'); }
    catch { await sleep(250); }
  }
  if (!target) throw new Error('브라우저 디버깅 포트에 연결하지 못함');
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.method) for (const fn of listeners) fn(m);
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); }
    if (m.method === 'Runtime.exceptionThrown') { const x = m.params.exceptionDetails, frames = (x.stackTrace?.callFrames || []).slice(0, 3).map(f => `${f.functionName || '(익명)'}:${f.lineNumber + 1}`);
      errors.push((x.exception?.description || x.text) + (frames.length ? ' @ ' + frames.join(' < ') : '')); }
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map(a => a.value ?? a.description).join(' '));
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push(m.params.entry.text + ' ' + (m.params.entry.url || ''));
  };
  await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');

  if (SYNCED) {
    await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
    await go('#inventory', true);
    const s = await evaluate(`({ slots: document.querySelectorAll('#inv-grid .slot').length,
      foot: document.querySelector('#footer-meta').textContent, source: document.querySelector('#inv-source').textContent,
      jumper: !!document.querySelector('[data-item-id="jumper-mf"]'), broken: !!document.querySelector('[data-item-id="broken"]'),
      chips: [...document.querySelectorAll('.chip')].map(c => c.textContent.replace(/\\s+/g, ' ').trim()) })`);
    check('동기화 데이터 12개 표시', s.slots === 12, String(s.slots));
    check('새 부품(점퍼선) 표시 · 잘못된 행 제외', s.jumper && !s.broken);
    check('상태 집계 반영 (보유 7 · 배송 대기 3)', s.chips.includes('보유 7') && s.chips.includes('배송 대기 3'), s.chips.join(','));
    check('푸터에 Notion 동기화 시각', /Notion 동기화 · \d{4}\.\d{2}\.\d{2} \d{2}:\d{2}/.test(s.foot), s.foot);
    check('부품창고에 갱신 주기 안내', s.source.includes('1시간마다 갱신'), s.source);
    await go('#home');
    check('홈 도착 예정에 새 부품 · 도착한 OLED 7핀 제외', await evaluate(`(() => { const t = document.querySelector('.split').textContent; return t.includes('점퍼선 M-F 40p') && t.includes('12/20') && !t.includes('OLED 0.96인치 7핀'); })()`));
    await go('#roadmap');
    check('월드맵 배송의 항구 진행도 1/3 (OLED 7핀 도착)', await evaluate(`[...document.querySelectorAll('.node')][3].querySelector('.exp-label').textContent.includes('1 / 3')`));
    await shot('synced-inventory');
    await go('#people/zoltas');
    check('동기화 데이터로 Zoltas님 의뢰 목록 (케이스 2개)', await evaluate(`document.querySelectorAll('.jobs .req li').length`) === 2);
    check('JS 오류·리소스 오류 없음', errors.length === 0, errors.join(' | '));
    throw Object.assign(new Error('done'), { done: true });
  }

  const routes = ['home', 'quests', 'inventory', 'people', 'pinout', 'guides', 'roadmap', 'log', 'links'];
  for (const [label, w, h, mobile] of [['desktop', 1280, 900, false], ['mobile', 390, 844, true]]) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile });
    await go('#home', true);
    for (const r of routes) {
      await go('#' + r);
      const s = await evaluate(`({ h1: document.querySelector('main h1')?.textContent, cur: document.querySelector('#nav a[aria-current=page]')?.dataset.route,
        overflow: document.documentElement.scrollWidth - window.innerWidth, fontsOk: document.fonts.check('16px Galmuri11'),
        blankCanvas: [...document.querySelectorAll('canvas')].filter(c => c.width === 300 && c.height === 150).length })`);
      check(`[${label}] #${r} 렌더링 (h1=${s.h1})`, !!s.h1 && s.cur === r, JSON.stringify(s));
      check(`[${label}] #${r} 가로 넘침 없음`, s.overflow <= 0, `넘침 ${s.overflow}px`);
      check(`[${label}] #${r} 캔버스 모두 그림`, s.blankCanvas === 0, `빈 캔버스 ${s.blankCanvas}개`);
      if (r === 'home') check(`[${label}] 픽셀 글꼴 로드`, s.fontsOk);
      await shot(`${label}-${r}`);
    }
  }

  check('동기화 데이터가 없으면 내장 데이터로 표시', (await evaluate(`document.querySelector('#footer-meta').textContent`)).includes('내장 데이터'));

  // 상호작용 (데스크톱)
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await go('#quests', true);
  await evaluate(`localStorage.clear()`);
  await go('#quests', true);
  await evaluate(`(() => { const c = document.querySelector('input[data-step="cube-0"]'); c.click(); })()`);
  await sleep(200);
  check('체크하면 진행도 갱신', await evaluate(`document.querySelector('#quest-cube .q-count').textContent.trim()`) === '1 / 3');
  await go('#quests', true);
  check('새로고침 후에도 체크 유지', await evaluate(`document.querySelector('input[data-step="cube-0"]').checked`) === true);
  await go('#home');
  check('홈 대화창이 다음 단계를 안내', (await evaluate(`document.querySelector('.dialog p').textContent`)).includes('큐브와 OLED의 위치'));
  await evaluate(`localStorage.setItem('esp32toy.progress.v1', JSON.stringify({'cube-0':true,'cube-1':true,'cube-2':true}))`);
  await go('#roadmap', true);
  check('퀘스트 완료 시 월드맵 챕터 CLEAR', await evaluate(`document.querySelectorAll('.node.clear').length`) === 2);
  check('다음 챕터가 진행 중', (await evaluate(`document.querySelector('.node.current h2').textContent`)) === '표정의 숲');

  // 예전 단일 파일 버전 기록 이전
  await evaluate(`localStorage.clear(); localStorage.setItem('toy1', JSON.stringify({'1-0': true, '1-1': false}))`);
  await go('#quests', true);
  check('이전 버전(toy1) 체크 기록을 옮겨 옴', await evaluate(`document.querySelector('input[data-step="robot-0"]').checked && !document.querySelector('input[data-step="robot-1"]').checked`));
  await evaluate(`localStorage.clear()`);

  // 부품창고
  await go('#inventory', true);
  const count = () => evaluate(`document.querySelectorAll('#inv-grid .slot').length`);
  check('부품창고 전체 11개', await count() === 11);
  await evaluate(`(() => { const i = document.querySelector('#inv-q'); i.value = 'oled'; i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  check('검색 "oled" → 6개 (AMOLED·케이스 규격 포함)', await count() === 6, String(await count()));
  await evaluate(`(() => { const i = document.querySelector('#inv-q'); i.value = '알리'; i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  check('구매처 검색 "알리" → 4개', await count() === 4, String(await count()));
  await evaluate(`(() => { const i = document.querySelector('#inv-q'); i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('.chip[data-status=printing]').click(); })()`);
  check('출력 요청 필터 → 2개', await count() === 2);
  check('필터가 주소에 반영', await evaluate(`location.hash`) === '#inventory/printing');
  await evaluate(`(() => { const s = document.querySelector('#inv-cat'); document.querySelector('.chip[data-status=""]').click(); s.value = 'display'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  check('디스플레이 분류 → 4개', await count() === 4);
  await go('#inventory/q-robot', true);
  check('퀘스트 링크로 들어오면 해당 준비물만', await count() === 5 && await evaluate(`document.querySelector('#inv-quest').value`) === 'robot');
  await go('#inventory', true);
  await evaluate(`document.querySelector('[data-item-id="amoled-s3"]').click()`);
  await sleep(200);
  const dlg = await evaluate(`({ open: document.querySelector('#item-dialog').open, text: document.querySelector('#item-dialog').textContent })`);
  check('아이템 창 열림 (가격·도착 예정 표시)', dlg.open && dlg.text.includes('39,185원') && dlg.text.includes('12/18'));
  await shot('desktop-item-dialog');
  await evaluate(`document.querySelector('#item-dialog [data-close]').click()`);
  check('아이템 창 닫힘', await evaluate(`!document.querySelector('#item-dialog').open`));
  await evaluate(`document.querySelector('[data-item-id="devkitc"]').click()`);
  check('구매처 링크는 새 탭 + noopener', await evaluate(`(() => { const a = document.querySelector('#item-dialog a.ext'); return a.target === '_blank' && a.rel.includes('noopener') && a.href.startsWith('https://'); })()`));

  // 주요 인물
  await evaluate(`document.querySelector('#item-dialog [data-close]').click()`);
  await evaluate(`document.querySelector('[data-item-id="bobo-case"]').click()`);
  await sleep(200);
  check('케이스 상세 창에 제작자 Zoltas님 연결', await evaluate(`document.querySelector('#item-dialog a[href="#people/zoltas"]')?.textContent.includes('Zoltas님')`) === true);
  await evaluate(`document.querySelector('#item-dialog a[href="#people/zoltas"]').click()`);
  await sleep(400);
  check('제작자 링크로 인물 소개로 이동', await evaluate(`location.hash === '#people/zoltas' && !document.querySelector('#item-dialog')?.open && document.activeElement?.id === 'person-zoltas'`) === true);
  const person = await evaluate(`({ name: document.querySelector('.person-name')?.textContent, jobs: document.querySelectorAll('.jobs .req li').length,
    waiting: [...document.querySelectorAll('.jobs .req .badge')].filter(b => b.textContent === '제작 대기').length,
    portrait: (() => { const c = document.querySelector('canvas[data-portrait]'); return c.width === 48 && c.getContext('2d').getImageData(24, 20, 1, 1).data[3] === 255; })() })`);
  check('Zoltas님 소개: 초상화 + 의뢰 목록(케이스 2개, 제작 대기 2)', person.name === 'Zoltas님' && person.portrait && person.jobs === 2 && person.waiting === 2, JSON.stringify(person));
  await shot('desktop-people-zoltas');
  await go('#quests', true);
  check('퀘스트 카드에 출력 의뢰 중 표시', (await evaluate(`document.querySelector('#quest-robot').textContent`)).includes('Zoltas님께 출력 의뢰 중'));
  await evaluate(`document.querySelector('#quest-robot .npc-note a').click()`);
  await sleep(400);
  check('퀘스트 카드의 인물 링크로 이동', await evaluate(`location.hash === '#people/zoltas' && document.activeElement?.id === 'person-zoltas'`) === true);
  await go('#people/nobody', true);
  check('없는 인물 주소는 오류 없이 인물 목록 표시', await evaluate(`document.querySelector('main h1')?.textContent === '주요 인물' && !!document.querySelector('.person')`) === true);

  // parts.json 은 신뢰하지 않는다: 응답을 가로채 악성·이상 값을 넣어 본다
  const serve = async body => {
    const onPause = async m => { if (m.method === 'Fetch.requestPaused') await send('Fetch.fulfillRequest', { requestId: m.params.requestId, responseCode: 200,
      responseHeaders: [{ name: 'Content-Type', value: 'application/json' }], body: Buffer.from(JSON.stringify(body)).toString('base64') }); };
    listeners.push(onPause);
    await send('Fetch.enable', { patterns: [{ urlPattern: '*/data/parts.json*' }] });
    return async () => { await send('Fetch.disable'); listeners.splice(listeners.indexOf(onPause), 1); };
  };
  const base = { id: 'bobo-case', name: 'BOBO 3.0 케이스', spec: 'x', status: 'printing', category: 'case', quests: ['robot'] };
  let stop = await serve({ syncedAt: new Date().toISOString(), parts: [base, { ...base, id: 'x" onmouseover="alert(1)', name: '주입' }] });
  await go('#inventory', true);
  check('악성 id 가 있으면 동기화 데이터 전체를 버리고 내장 데이터 사용', await evaluate(`document.querySelectorAll('#inv-grid .slot').length === 11 && !document.querySelector('[onmouseover]') && document.querySelector('#footer-meta').textContent.includes('내장 데이터')`) === true);
  await stop();
  stop = await serve({ syncedAt: new Date().toISOString(), parts: [base, { ...base, id: 'toString-state', status: 'toString' }] });
  await go('#inventory', true);
  check('상속 프로퍼티 상태(toString)는 거부', await evaluate(`document.querySelectorAll('#inv-grid .slot').length`) === 11);
  await stop();
  stop = await serve({ syncedAt: new Date().toISOString(), parts: [
    { ...base, price: '<img src=x>', url: 'javascript:alert(1)', note: '<b>메모</b>', extra: '<script>' },
    { ...base, id: 'wroom-case', name: 'WROOM 케이스', status: 'owned' }] });
  await go('#inventory', true);
  await evaluate(`document.querySelector('[data-item-id="bobo-case"]').click()`);
  await sleep(200);
  const evil = await evaluate(`({ slots: document.querySelectorAll('#inv-grid .slot').length, img: !!document.querySelector('#item-dialog img'),
    b: !!document.querySelector('#item-dialog b:not(.x)') && [...document.querySelectorAll('#item-dialog b')].some(b => b.textContent === '메모'),
    js: [...document.querySelectorAll('a')].some(a => a.href.startsWith('javascript:')), note: document.querySelector('#item-dialog').textContent.includes('<b>메모</b>') })`);
  check('가격 문자열·javascript 링크는 버리고, 메모 HTML 은 글자로 표시', evil.slots === 2 && !evil.img && !evil.b && !evil.js && evil.note, JSON.stringify(evil));
  await go('#people/zoltas');
  check('동기화 데이터 기준 의뢰 상태 (제작 대기 1 · 완성 1)', await evaluate(`document.querySelector('.jobs .fine').textContent`) === '제작 대기 1 · 완성 1');
  await stop();

  // 수련장 · 배선도
  await go('#guides/oled', true);
  await sleep(300);
  check('수련장 레슨으로 바로 이동', await evaluate(`document.activeElement?.id`) === 'lesson-oled');
  check('예제 코드 6개', await evaluate(`document.querySelectorAll('.lesson pre').length`) === 6);
  await go('#pinout', true);
  check('배선도: 사용 핀 표시 (I2C 2 · SPI 5 · 터치 1)', await evaluate(`document.querySelectorAll('.pin .pin-use').length`) === 8);
  check('배선도: 플래시 핀 6개 금지 표시', await evaluate(`document.querySelectorAll('.pin.f-danger').length`) === 6);

  check('JS 오류·리소스 오류 없음', errors.length === 0, errors.join(' | '));
} catch (e) {
  if (!e.done) { failed++; console.log('FAIL 실행 중 오류: ' + e.message); if (errors.length) console.log('  브라우저 오류: ' + errors.join(' | ')); }
} finally {
  try { ws?.close(); } catch {}
  chrome.kill();
  await sleep(500);
  try { rmSync(profile, { recursive: true, force: true }); } catch {}
}
console.log(`\n${passed} 통과 · ${failed} 실패`);
process.exit(failed ? 1 : 0);
