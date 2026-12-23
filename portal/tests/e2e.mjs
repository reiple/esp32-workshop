// 브라우저 E2E: Chrome/Edge 를 DevTools Protocol 로 직접 조작한다 (npm 패키지 불필요, Node 22+)
//   node tests/e2e.mjs [기본 http://127.0.0.1:18081] [스크린샷 폴더]
// CHROME 환경 변수로 브라우저 경로를 바꿀 수 있다.
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// --synced: 동기화된 data/parts.json(가짜 Notion 데이터)이 화면에 반영되는지만 확인한다 (tests/sync-smoke.sh 에서 사용)
const SYNCED = process.argv.includes('--synced');
const LIVE = process.argv.includes('--live');
const args = process.argv.slice(2).filter(a => a !== '--synced' && a !== '--live');
const BASE = args[0] || 'http://127.0.0.1:18081';
const SHOTS = args[1] || '';
const BOBO_MODEL = 'https://makerworld.com/en/models/2894614';
const BOBO_GALLERY = 'https://esp32.reiden.net/#gallery/2026-12-22-bobo-oled';
const museMenuIcon = `(() => {
  const icon = document.querySelector('#sub-challenges a[href="#muse-cores3"] canvas[data-menu="m5stack"]');
  return icon?.width === 10 && icon.height === 10;
})()`;
const boboLinks = `(() => {
  const dialog = document.querySelector('#item-dialog[open]');
  const links = [...(dialog?.querySelectorAll('a') || [])];
  return [[${JSON.stringify(BOBO_MODEL)}, 'MakerWorld'], [${JSON.stringify(BOBO_GALLERY)}, '장착 사진']].every(([url, label]) => {
    const matches = links.filter(a => a.href === url);
    return matches.length === 1 && matches[0].textContent.includes(label);
  });
})()`;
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
// 조건이 참이 될 때까지 기다린다. 시간 안에 안 되면 무엇을 기다렸는지와 화면 상태를 남기고 실패한다 (다시 불러오거나 건너뛰지 않는다)
async function until(what, expr, ms = 15000) {
  const end = Date.now() + ms;
  for (;;) {
    let ok = false;
    try { ok = await evaluate(expr); }
    catch (e) { if (!/context|navigated/i.test(e.message)) throw e; }  // 문서가 바뀌는 순간에만 나는 오류
    if (ok) return;
    if (Date.now() > end) throw new Error(`${ms}ms 안에 준비되지 않음: ${what} · 화면 ${await evaluate(`location.hash + ' / ' + document.querySelector('#main')?.dataset.page + ' ' + document.querySelector('#main')?.dataset.hash + ' / ' + document.readyState`)}`);
    await sleep(50);
  }
}
// 앱은 주소를 끝까지 그린 뒤 #main 의 data-hash 에 그 주소 전체를 적는다. 화면 이름만 보면 #robot/supermini 를 #robot/model 로 착각한다.
// 앱은 부품·갤러리 데이터를 받은 뒤에야 첫 화면을 그린다. 고정 시간을 자면 느린 서버에서 빈 화면을 검사하게 되므로 그려진 것을 확인하고 넘어간다
// same: 이미 그 주소라 다시 그리지 않는 경우 (필터·상세 창 닫기는 다시 그리지 않고 주소만 바꾼다)
const drawn = (hash, same = false) => `(() => { const m = document.querySelector('#main'); return !window.__beforeReload && document.readyState === 'complete' &&
  m?.dataset.page === ${JSON.stringify(hash.replace(/^#/, '').split('/')[0])} && (${same} || m.dataset.hash === ${JSON.stringify(hash)}) && !!m.querySelector('h1') && !!document.querySelector('#footer-meta').textContent.trim(); })()`;
async function reloadPage(hash) {
  await evaluate('window.__beforeReload = true');  // 새 문서에는 없는 표시: 옛 화면을 새 화면으로 착각하지 않게 한다
  await send('Page.reload', { ignoreCache: true });
  await until('새로고침한 ' + hash, drawn(hash));
  await sleep(250);  // 그린 뒤의 스크롤·초점·애니메이션 한 박자
}
async function go(hash, reload = false) {
  // 해시만 다른 주소로 navigate 하면 문서를 다시 불러오지 않으므로, 주소를 바꾼 뒤 강제로 새로고침한다
  if (reload) { await send('Page.navigate', { url: BASE + '/' + hash }); await reloadPage(hash); }
  else {
    const same = await evaluate(`(() => { const same = location.hash === ${JSON.stringify(hash)}; location.hash = ${JSON.stringify(hash)}; return same; })()`);
    await until('이동한 ' + hash, drawn(hash, same)); await sleep(250);
  }
}
async function shot(name, captureBeyondViewport = true) {
  if (!SHOTS) return;
  const { data } = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport });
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

  if (LIVE) {
    const res = await fetch(BASE + '/data/parts.json', { cache: 'no-store' });
    check('공개 부품 API 200', res.status === 200);
    const data = await res.json();
    await go('#inventory', true);
    const slots = await evaluate(`[...document.querySelectorAll('#inv-grid .slot')].map(el =>
      [el.dataset.itemId, el.querySelector('.slot-name').textContent, el.querySelector('.slot-meta').textContent.split(' · ')[1]])`);
    const labels = { owned: '보유', shipping: '배송 대기', printing: '출력 요청' };
    check('API와 화면의 부품 코드·이름·상태 일치', data.source === 'notion' && data.count > 0 &&
      slots.length === data.count && data.parts.length === data.count &&
      data.parts.every(p => slots.some(([id, name, status]) => id === p.id && name === p.name && status === labels[p.status])));
    check('Notion 동기화 표시', await evaluate(`document.querySelector('#inv-source').textContent.includes('Notion 동기화')`));
    for (const width of [1280, 390, 320]) {
      await send('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: width < 600 });
      await go('#inventory', true);
      await shot(`inventory-${width}`);
      const result = await evaluate(`(async () => {
        const failures = [];
        const photos = ['devkitc', 'oled-i2c', 'oled-i2c-2', 'breadboard', 'ttp223', 'beamsplitter'];
        const sources = new Map([
          ['oled-btn', 'Robiz'], ['oled-spi', 'NelisW'], ['amoled-s3', 'melastmohican'],
          ['bobo-case', 'PR-TECH'], ['wroom-case', 'Gagarin'], ['m5-cores3-se', 'navarrerock']
        ]);
        const originals = new Map([
          ['oled-spi', 'https://github.com/NelisW/myOpenHab/blob/f140112fcbc5798d7e2d19200d96bcd91318a98d/docs/808-GMS096A-OLED-SD1306.md'],
          ['amoled-s3', 'https://github.com/melastmohican/rust-waveshare-esp32s3-touch-amoled164-examples/tree/a2b5f30798be9ff6b8d2b3da4febfa418571178d'],
          ['m5-cores3-se', 'https://github.com/navarrerock/MeteoStation/blob/264c090d79b97caec62a4201ccfe0cd2bb9de217/images/2.jpg'],
          ['oled-btn', 'https://robiz.net/en-gb/lcd/096oledblue4button'],
          ['bobo-case', 'https://makerworld.com/en/models/2894614'],
          ['wroom-case', 'https://makerworld.com/en/models/1999565']
        ]);
        const slots = [...document.querySelectorAll('#inv-grid .slot')];
        const ids = slots.map(slot => slot.dataset.itemId);
        if (new Set(ids).size !== ids.length) failures.push('중복 코드');
        for (const id of [...photos, ...sources.keys()]) if (!ids.includes(id)) failures.push('누락 ' + id);
        for (const slot of slots) {
          const id = slot.dataset.itemId;
          const img = slot.querySelector('img');
          slot.click();
          const dialog = document.querySelector('#item-dialog');
          const detail = dialog.querySelector('img');
          const credit = dialog.querySelector('.photo-info');
          if (detail) await detail.decode();
          if (['oled-btn', 'bobo-case', 'wroom-case'].includes(id) &&
              (!img || !detail || img.naturalWidth > 160 || img.offsetWidth > 160 || detail.offsetWidth > 160)) failures.push('축소 사진 ' + id);
          if ((photos.includes(id) || sources.has(id)) !== !!img ||
              (sources.has(id) && (img?.getAttribute('src') !== 'assets/parts/' + id + '.webp' ||
                !credit?.textContent.includes(sources.get(id)) || [...dialog.querySelectorAll('.photo-info a[rel~="noopener"], .actions a[rel~="noopener"]')].filter(a => a.href === originals.get(id)).length !== 1)) ||
              !dialog.open || dialog.scrollWidth > dialog.clientWidth || document.documentElement.scrollWidth > innerWidth ||
              (img ? !img.naturalWidth || !img.offsetWidth || !detail?.offsetWidth || img.src !== detail.src || new URL(img.src).origin !== location.origin :
                !slot.textContent.includes('사진 미등록') || !dialog.textContent.includes('사진 미등록'))) failures.push(slot.dataset.itemId);
          dialog.close();
        }
        return failures;
      })()`);
      check(`[${width}] 전체 사진·대체 표시·상세와 화면 폭`, !result.length, result.join(', '));
      if (SHOTS) for (const [id] of slots) {
        await evaluate(`document.querySelector('[data-item-id="${id}"]')?.click()`);
        await sleep(100);
        await shot(`detail-${id}-${width}`, false);
        await evaluate(`document.querySelector('#item-dialog').close()`);
      }
      await evaluate(`document.querySelector('.chip[data-status="owned"]').click()`);
      check(`[${width}] 보유 필터`, await evaluate(`document.querySelectorAll('.slot').length`) === data.parts.filter(p => p.status === 'owned').length);
      await shot(`filter-${width}`);
    }
    await go('#inventory/item-bobo-case', true);
    check('공개 BOBO 3.0 상세에서 MakerWorld 원본과 장착 사진 링크가 각각 하나씩 표시', await evaluate(boboLinks));
    await go('#robot', true);
    check('첫번째 로봇 배선표', await evaluate(`document.querySelectorAll('#robot-wire tbody tr').length === 7`));
    await go('#robot/model');
    await until('로봇 모델 사진 내려받기', `[...document.querySelectorAll('#robot-model figure img')].every(i => i.complete)`);
    check('로봇 모델 사진', await evaluate(`[...document.querySelectorAll('#robot-model figure img')].filter(i => i.naturalWidth > 0).length === 6`));
    await go('#muse-cores3', true);
    check('공개 Muse Gadgets 단계와 CoreS3 SE 부품 링크', await evaluate(`
      document.querySelector('main h1')?.textContent === 'CoreS3 SE Muse Gadgets' &&
      document.querySelectorAll('.muse-cores3 section').length === 7 &&
      !!document.querySelector('.muse-cores3 a[href="#inventory/item-m5-cores3-se"]')`));
    check('공개 도전 과제 메뉴의 Muse Gadgets 아이콘', await evaluate(museMenuIcon));
    await go('#muse-cores3/korean');
    check('공개 한글 자막 단계 초점과 OTA 슬롯 안내', await evaluate(`
      document.activeElement.id === 'muse-cores3-korean' &&
      document.activeElement.textContent.includes('0x420000')`));
    await shot('muse-cores3');
    check('JS 오류·리소스 오류 없음', errors.length === 0, errors.join(' | '));
    throw Object.assign(new Error('done'), { done: true });
  }

  if (SYNCED) {
    await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
    await go('#inventory', true);
    const s = await evaluate(`({ slots: document.querySelectorAll('#inv-grid .slot').length,
      foot: document.querySelector('#footer-meta').textContent, source: document.querySelector('#inv-source').textContent,
      jumper: !!document.querySelector('[data-item-id="jumper-mf"]'), broken: !!document.querySelector('[data-item-id="broken"]'),
      chips: [...document.querySelectorAll('.chip')].map(c => c.textContent.replace(/\\s+/g, ' ').trim()) })`);
    check('동기화 데이터 12개 표시', s.slots === 12, String(s.slots));
    check('새 부품(점퍼선) 표시 · 잘못된 행 제외', s.jumper && !s.broken);
    check('미등록 코드는 사진 없음 표시', await evaluate(`document.querySelector('[data-item-id="jumper-mf"]').textContent.includes('사진 미등록')`));
    check('상태 집계 반영 (보유 7 · 배송 대기 3)', s.chips.includes('보유 7') && s.chips.includes('배송 대기 3'), s.chips.join(','));
    check('푸터에 Notion 동기화 시각', /Notion 동기화 · \d{4}\.\d{2}\.\d{2} \d{2}:\d{2}/.test(s.foot), s.foot);
    check('부품창고에 자동 반영 안내와 마지막 동기화 시각, 고정된 시각 없음', s.source.includes('Notion 기록을 자동으로 반영합니다') && /\d{4}\.\d{2}\.\d{2} \d{2}:\d{2}/.test(s.source) && !s.source.includes('오전 9시'), s.source);
    await go('#home');
    check('홈 도착 예정에 새 부품 · 도착한 OLED 7핀 제외', await evaluate(`(() => { const t = document.querySelector('.incoming').textContent; return t.includes('점퍼선 M-F 40p') && t.includes('12/20') && !t.includes('OLED 0.96인치 7핀'); })()`));
    await go('#roadmap');
    check('월드맵 배송의 항구 진행도 1/3 (OLED 7핀 도착)', await evaluate(`[...document.querySelectorAll('.node')][3].querySelector('.exp-label').textContent.includes('1 / 3')`));
    await shot('synced-inventory');
    await go('#people/zoltas');
    check('동기화 데이터로 Zoltas님 의뢰 목록 (케이스 2개)', await evaluate(`document.querySelectorAll('.jobs .req li').length`) === 2);
    check('JS 오류·리소스 오류 없음', errors.length === 0, errors.join(' | '));
    throw Object.assign(new Error('done'), { done: true });
  }

  // 호스트 OS의 '애니메이션 끄기' 설정에 영향받지 않도록 기본 경로 테스트는 no-preference로 고정한다
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
  // 도트 글꼴은 12px 의 배수에서만 획이 고르다
  const blurry = `[...new Set([...document.querySelectorAll('body *')].filter(e => e.getClientRects().length && [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()))
    .map(e => [e, getComputedStyle(e)]).filter(([, s]) => s.fontFamily.startsWith('Galmuri') && ![12, 24, 36, 48].includes(parseFloat(s.fontSize)))
    .map(([e, s]) => (e.className || e.tagName) + ' ' + s.fontSize))].join(', ')`;
  const routes = ['home', 'quests', 'inventory', 'people', 'pinout', 'guides', 'roadmap', 'log', 'links', 'gallery', 'robot', 'm5stack', 'openglass', 'muse-cores3'];
  for (const [label, w, h, mobile] of [['desktop', 1280, 900, false], ['tablet', 768, 1024, false], ['mobile', 390, 844, true]]) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile });
    await go('#home', true);
    for (const r of routes) {
      await go('#' + r);
      const s = await evaluate(`({ h1: document.querySelector('main h1')?.textContent, cur: document.querySelector('#nav a[aria-current=page]')?.dataset.route,
        overflow: document.documentElement.scrollWidth - window.innerWidth, fontsOk: document.fonts.check('16px Galmuri11'),
        blankCanvas: [...document.querySelectorAll('canvas')].filter(c => c.width === 300 && c.height === 150).length })`);
      check(`[${label}] #${r} 렌더링 (h1=${s.h1})`, !!s.h1 && s.cur === r, JSON.stringify(s));
      check(`[${label}] #${r} 가로 넘침 없음`, s.overflow <= 0, `넘침 ${s.overflow}px`);
      const off = await evaluate(blurry);
      check(`[${label}] #${r} 도트 글꼴은 12·24·36·48px 만`, !off, off);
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
  // 공방 진행도(data.js 의 record)와 개인 체크(localStorage)는 섞이지 않는다
  check('홈의 다음 할 일은 개인 체크가 아니라 공방 진행도를 따름', await evaluate(`(() => { const talk = document.querySelector('.dialog p').textContent;
    return talk.includes('OLED 표정 로봇') && talk.includes('GPIO4 터치에 표정 변경 연결'); })()`));
  check('홈: 공방 진행도 1 / 9 와 이 브라우저의 체크 1 / 9 를 따로 표시', await evaluate(`document.querySelector('.player .exp-label').textContent === '공방 진행도1 / 9 단계' &&
    document.querySelector('.player .my-checks').textContent.includes('이 브라우저의 체크 1 / 9')`), await evaluate(`document.querySelector('.player').textContent`));
  await evaluate(`localStorage.setItem('esp32toy.progress.v1', JSON.stringify({'cube-0':true,'cube-1':true,'cube-2':true}))`);
  await go('#roadmap', true);
  check('개인 체크만으로는 월드맵 챕터가 CLEAR 되지 않음', await evaluate(`document.querySelectorAll('.node.clear').length`) === 1 &&
    (await evaluate(`document.querySelector('.node.current h2').textContent`)) === '빛의 동굴');
  check('월드맵 표정의 숲에 공방 진행도 1 / 3', await evaluate(`[...document.querySelectorAll('.node')][2].querySelector('.exp-label').textContent.includes('1 / 3')`));
  check('월드맵: 공방이 시작한 챕터는 잠김이 아니라 진행 중', await evaluate(`(() => { const n = document.querySelectorAll('.node')[2]; return n.classList.contains('current') && n.textContent.includes('진행 중'); })()`));
  // 기존 방문자의 체크 기록은 화면을 돌아다녀도 글자 하나 바뀌지 않는다
  const kept = JSON.stringify({ 'cube-0': true, 'robot-1': true, 'amoled-2': true });
  await evaluate(`localStorage.setItem('esp32toy.progress.v1', ${JSON.stringify(kept)})`);
  for (const hash of ['#home', '#roadmap', '#quests']) await go(hash, true);
  check('기존 브라우저 체크 보존: 저장 값 그대로, 세 칸만 체크', await evaluate(`localStorage.getItem('esp32toy.progress.v1') === ${JSON.stringify(kept)} &&
    [...document.querySelectorAll('input[data-step]:checked')].map(i => i.dataset.step).join(',') === 'cube-0,robot-1,amoled-2'`));
  check('퀘스트 카드: 공방 완료는 근거 링크와 함께 한 단계, 개인 체크 수는 따로', await evaluate(`(() => {
    const card = document.querySelector('#quest-robot'), proofs = [...document.querySelectorAll('.proof')];
    return proofs.length === 1 && card.contains(proofs[0]) && proofs[0].querySelector('a').getAttribute('href') === '#gallery/2026-12-12-face' &&
      !card.querySelector('input[data-step="robot-0"]').checked && card.querySelector('.q-public').textContent === '1 / 3' &&
      card.querySelector('.my-checks').textContent === '이 브라우저의 체크 1 / 3'; })()`));

  // 예전 단일 파일 버전 기록 이전
  await evaluate(`localStorage.clear(); localStorage.setItem('toy1', JSON.stringify({'1-0': true, '1-1': false}))`);
  await go('#quests', true);
  check('이전 버전(toy1) 체크 기록을 옮겨 옴', await evaluate(`document.querySelector('input[data-step="robot-0"]').checked && !document.querySelector('input[data-step="robot-1"]').checked`));
  await evaluate(`localStorage.clear()`);

  // 부품창고
  await go('#inventory', true);
  for (const [id, author, license, change] of [
    ['ttp223', 'Mike Causer', 'MIT', '원근 보정'],
    ['beamsplitter', 'Geek3', 'CC BY-SA 4.0', 'WebP 변환']
  ]) {
    const ok = await evaluate(`(() => {
      const slot = document.querySelector('[data-item-id="${id}"]');
      slot.click();
      const dialog = document.querySelector('#item-dialog');
      const credit = dialog.querySelector('.photo-info');
      for (const host of [slot, dialog]) host.querySelector('img').dispatchEvent(new Event('error'));
      const fallback = [slot, dialog].every(host => host.textContent.includes('사진 불러오기 실패') && !host.querySelector('.photo-label, img'));
      dialog.close();
      return fallback && credit.isConnected && credit.querySelectorAll('a[href]').length === 2 &&
        credit.textContent.includes('${author}') && credit.textContent.includes('${license}') && credit.textContent.includes('${change}');
    })()`);
    check(`${id} 사진 오류 시 대체 문구와 저작자·라이선스·가공 내역 유지`, ok);
  }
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
  const dlg = await evaluate(`({ open: document.querySelector('#item-dialog').open, text: document.querySelector('#item-dialog').textContent, hash: location.hash })`);
  check('아이템 창 열림 (가격·도착 예정 표시·해시 반영)', dlg.open && dlg.text.includes('39,185원') && dlg.text.includes('12/18') && dlg.hash === '#inventory/item-amoled-s3', JSON.stringify(dlg));
  check('AMOLED 실물 사진과 원본·제조사 링크', await evaluate(`document.querySelector('#item-dialog img')?.naturalWidth > 0 &&
    [['github.com', '.photo-info'], ['www.waveshare.com', '.actions']].every(([host, area]) => [...document.querySelectorAll('#item-dialog ' + area + ' a')].some(a => a.hostname === host))`));
  check('아이템 창: 처음 초점은 제목, 닫기는 마지막', await evaluate(`document.activeElement?.id === 'item-title' &&
    document.querySelector('#item-dialog .actions').lastElementChild.matches('[data-close]')`));
  await shot('desktop-item-dialog');
  await evaluate(`document.querySelector('#item-dialog [data-close]').click()`);
  await sleep(100);
  check('아이템 창 닫힘 및 해시 #inventory 정규화', await evaluate(`!document.querySelector('#item-dialog').open && location.hash === '#inventory'`));
  await evaluate(`document.querySelector('[data-item-id="devkitc"]').click()`);
  check('구매처 링크는 새 탭 + noopener', await evaluate(`(() => { const a = document.querySelector('#item-dialog a.ext'); return a.target === '_blank' && a.rel.includes('noopener') && a.href.startsWith('https://'); })()`));

  // 갈 곳이 있는 부품은 모두 주 버튼이 하나 있고, 같은 주소가 두 번 나오지 않는다.
  // 제품 링크가 없는 부품(사진 출처뿐)만 닫기 버튼 하나로 끝난다. CoreS3 SE 는 내장 데이터에 없어 M5Stack 시험에서 본다
  const actions = await evaluate(`[...document.querySelectorAll('#inv-grid .slot')].map(slot => {
    const dialog = document.querySelector('#item-dialog');
    if (dialog.open) dialog.close();
    slot.click();
    const urls = [...dialog.querySelectorAll('a.ext')].map(a => a.href), gold = [...dialog.querySelectorAll('.actions .btn-gold')];
    return { id: slot.dataset.itemId, gold: gold.length, first: dialog.querySelector('.actions').firstElementChild === gold[0],
      host: gold[0]?.hostname, dup: new Set(urls).size !== urls.length, info: dialog.querySelector('.photo-info').textContent };
  })`);
  const noProduct = ['beamsplitter', 'oled-i2c-2'];
  const wrong = actions.filter(a => a.dup || (noProduct.includes(a.id) ? a.gold : a.gold !== 1 || !a.first));
  check('상세 창: 링크가 있는 부품마다 주 버튼 하나, 주소 중복 없음', actions.length === 11 && !wrong.length, JSON.stringify(wrong));
  const action = id => actions.find(a => a.id === id);
  check('상세 창: 제품 링크가 버튼으로 올라가도 사진 출처 유지', action('oled-spi').host === 'kuongshun.com' && action('oled-spi').info.includes('NelisW') &&
    action('amoled-s3').host === 'www.waveshare.com' && action('amoled-s3').info.includes('melastmohican') &&
    action('wroom-case').host === 'makerworld.com' && action('wroom-case').info.includes('Gagarin'), JSON.stringify(actions));

  // 주요 인물
  await evaluate(`document.querySelector('#item-dialog [data-close]').click()`);
  await evaluate(`document.querySelector('[data-item-id="bobo-case"]').click()`);
  await sleep(200);
  check('내장 BOBO 3.0 상세에서 MakerWorld 원본과 장착 사진 링크가 각각 하나씩 표시', await evaluate(boboLinks));
  check('케이스 상세 창에 제작자 Zoltas님 연결', await evaluate(`document.querySelector('#item-dialog a[href="#people/zoltas"]')?.textContent.includes('Zoltas님')`) === true);
  check('BOBO 상세의 주 버튼은 장착 사진 하나', await evaluate(`(() => { const b = [...document.querySelectorAll('#item-dialog .actions .btn-gold')];
    return b.length === 1 && b[0].href === ${JSON.stringify(BOBO_GALLERY)}; })()`));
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
  const serve = async (body, pattern = '*/data/parts.json*', photoPath) => {
    const onPause = async m => {
      if (m.method !== 'Fetch.requestPaused') return;
      const { request, requestId } = m.params;
      if (photoPath && request.url.endsWith(photoPath)) {
        await send('Fetch.continueRequest', { requestId, url: BASE + '/assets/parts/oled-btn.webp' });
      } else {
        await send('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'application/json' }],
          body: Buffer.from(JSON.stringify(body)).toString('base64') });
      }
    };
    listeners.push(onPause);
    await send('Fetch.enable', { patterns: [pattern, ...(photoPath ? ['*' + photoPath] : [])].map(urlPattern => ({ urlPattern })) });
    return async () => { await send('Fetch.disable'); listeners.splice(listeners.indexOf(onPause), 1); };
  };
  const base = { id: 'bobo-case', name: 'BOBO 3.0 케이스', spec: 'x', status: 'printing', category: 'case', quests: ['robot'] };
  for (const url of [BOBO_GALLERY, BOBO_MODEL]) {
    const stop = await serve({ syncedAt: new Date().toISOString(), parts: [
      { ...base, url, urlLabel: url === BOBO_GALLERY ? '장착 사진 · 갤러리' : 'MakerWorld', status: 'owned', note: 'OLED 장착 확인' }
    ] });
    await go('#inventory/item-bobo-case', true);
    check(`BOBO 동기화 링크 ${url}에서도 두 링크는 각각 하나씩, 보유 상태와 메모 유지`, await evaluate(boboLinks) &&
      await evaluate(`document.querySelector('#item-dialog .badge')?.textContent.includes('보유') &&
        document.querySelector('#item-dialog .specs')?.textContent.includes('OLED 장착 확인')`));
    await stop();
  }
  // 받은 부품에는 Notion 에 남은 도착일을 숨기고, 기다리는 부품에는 계속 보여 준다
  const stopEta = await serve({ syncedAt: new Date().toISOString(), parts: [
    { ...base, id: 'got', name: '받은 부품', status: 'owned', eta: '12/18' },
    { ...base, id: 'waiting', name: '기다리는 부품', status: 'shipping', eta: '12/28' }] });
  await go('#inventory', true);
  const eta = await evaluate(`(() => {
    const read = id => { const slot = document.querySelector('[data-item-id="' + id + '"]'); slot.click();
      const dialog = document.querySelector('#item-dialog'), text = dialog.querySelector('.specs').textContent; dialog.close();
      return { meta: slot.querySelector('.slot-meta').textContent, specs: text, quiet: slot.classList.contains('is-owned'), shadow: getComputedStyle(slot).boxShadow }; };
    return { got: read('got'), waiting: read('waiting') };
  })()`);
  check('보유 부품은 지난 도착일을 숨김 (목록·상세)', !eta.got.meta.includes('12/18') && !eta.got.specs.includes('도착 예정'), JSON.stringify(eta.got));
  check('배송 대기 부품은 도착일 유지 (목록·상세)', eta.waiting.meta.includes('배송 대기 · 12/28') && eta.waiting.specs.includes('12/28'), JSON.stringify(eta.waiting));
  check('보유 테두리만 조용하게, 배송 대기는 상태 색 유지', eta.got.quiet && !eta.waiting.quiet &&
    !eta.got.shadow.includes('rgb(116, 245, 206)') && eta.waiting.shadow.includes('rgb(255, 207, 113)'));
  await go('#muse-cores3/board');
  await until('Muse 재고에 품목이 없을 때 사진 로드', `document.querySelector('.muse-photo img')?.naturalWidth > 0`);
  check('Muse 동기화 재고에 CoreS3 SE가 없어도 사진과 부품창고 링크 표시', await evaluate(`
    !!document.querySelector('#muse-cores3-board .actions a[href="#inventory"]') &&
    document.querySelector('.muse-photo figcaption').textContent.includes('navarrerock')`));
  await stopEta();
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
  const evil = await evaluate(`({ slots: document.querySelectorAll('#inv-grid .slot').length,
    img: [...document.querySelectorAll('#item-dialog img')].map(i => i.getAttribute('src')).join(',') !== 'assets/parts/bobo-case.webp',
    b: !!document.querySelector('#item-dialog b:not(.x)') && [...document.querySelectorAll('#item-dialog b')].some(b => b.textContent === '메모'),
    js: [...document.querySelectorAll('a')].some(a => a.href.startsWith('javascript:')), note: document.querySelector('#item-dialog').textContent.includes('<b>메모</b>') })`);
  check('가격 문자열·javascript 링크는 버리고, 메모 HTML 은 글자로 표시', evil.slots === 2 && !evil.img && !evil.b && !evil.js && evil.note, JSON.stringify(evil));
  await go('#people/zoltas');
  check('동기화 데이터 기준 의뢰 상태 (제작 대기 1 · 완성 1)', await evaluate(`document.querySelector('.jobs .fine').textContent`) === '제작 대기 1 · 완성 1');
  await stop();

  // 상단 펼침 메뉴
  await go('#home', true);
  const navTop = await evaluate(`[...document.querySelectorAll('#nav .nav-top > li > .top-link')].map(e => e.textContent.replace('▾', '').trim())`);
  check('상단 메뉴 5개', navTop.join(',') === '작업실,모험,도전 과제,주요 인물,갤러리', navTop.join(','));
  const subs = await evaluate(`[...document.querySelectorAll('#nav .sub')].map(u => [...u.querySelectorAll('a')].map(a => a.dataset.route).join(','))`);
  check('작업실·모험·도전 과제 하위 메뉴 순서',
    subs[0] === 'home,inventory,pinout,log,links' && subs[1] === 'quests,guides,roadmap' && subs[2] === 'robot,m5stack,openglass,muse-cores3', subs.join(' | '));
  check('도전 과제 하위 메뉴에 Muse Gadgets 보드 아이콘 표시', await evaluate(museMenuIcon));
  check('홈 도전 과제에 M5Stack 도전 타일과 픽셀 아이콘 표시', await evaluate(`(() => {
    const a = document.querySelector('.tiles a[href="#m5stack"]');
    const c = a?.querySelector('canvas[data-menu="m5stack"]');
    return !!a && a.textContent.includes('M5Stack 도전') && !!c && c.width === 10 && c.height === 10;
  })()`));
  check('홈 순서: 도전 과제 → 최근 기록 → 부품창고 → 바로가기', await evaluate(`[...document.querySelectorAll('main .section-head h2')].map(h => h.textContent).join(',') === '도전 과제,최근 기록,부품창고,바로가기'`));
  check('메뉴의 모든 화면을 홈 본문에서도 열 수 있음', await evaluate(`[...document.querySelectorAll('#nav a')].map(a => a.getAttribute('href')).filter(h => h !== '#home' && !document.querySelector('main a[href="' + h + '"]')).join(',') === ''`));
  check('도전 과제 첫 항목에 초점', await evaluate(`(() => {
    document.querySelector('[aria-controls="sub-challenges"]')?.click();
    return document.activeElement.matches('#sub-challenges a') && document.activeElement.textContent === '첫번째 로봇';
  })()`));
  await go('#robot', true);
  check('첫번째 로봇 직접 링크와 배선표', await evaluate(`document.querySelector('main h1').textContent === '첫번째 로봇' && document.querySelectorAll('#robot-wire tbody tr').length === 7`));
  await go('#home', true);
  check('OpenGlass 홈 카드와 도전 과제 메뉴 링크', await evaluate(`
    Boolean(document.querySelector('.tiles a[href="#openglass"] canvas[data-menu="openglass"]')) &&
    Boolean(document.querySelector('#sub-challenges a[href="#openglass"]'))`));
  await evaluate(`document.querySelector('.tiles a[href="#openglass"]').click()`);
  await sleep(150);
  check('OpenGlass 홈 카드에서 다섯 단계로 진입', await evaluate(`
    location.hash === '#openglass' &&
    document.querySelector('#sub-challenges a[aria-current="page"]')?.hash === '#openglass' &&
    document.querySelectorAll('.openglass section').length === 5 &&
    Boolean(document.querySelector('a[href="https://storage.googleapis.com/scott-misc/openglass_case.stl"]'))`));
  await go('#robot/supermini');
  const c3Def = await evaluate(`(() => {
    const root = document.querySelector('#robot-supermini');
    const rows = [...root.querySelectorAll('[data-c3-tbody] tr')].map(tr => tr.textContent.replace(/\\s+/g, ' ').trim());
    return {
      focused: document.activeElement?.id === 'robot-supermini',
      tabs: root.querySelectorAll('[data-c3-mode]').length,
      defSelected: root.querySelector('[data-c3-mode="def"]')?.getAttribute('aria-selected') === 'true',
      defVisible: !root.querySelector('[data-c3-wires="def"]').hasAttribute('hidden') && getComputedStyle(root.querySelector('[data-c3-wires="def"]')).display !== 'none',
      altHidden: root.querySelector('[data-c3-wires="alt"]').hasAttribute('hidden') && getComputedStyle(root.querySelector('[data-c3-wires="alt"]')).display === 'none',
      rows,
      screen: root.querySelector('[data-c3-screen-sub]')?.textContent,
      codeLine: root.querySelector('[data-c3-code-line]')?.textContent,
      cautions: root.querySelectorAll('.c3-caution').length,
      hasFlipSvg: !!root.querySelector('.c3-flip-svg'),
      has5vWarn: root.textContent.includes('5V') && root.textContent.includes('직결'),
      noErrorTab: !root.textContent.includes('현재 사진')
    };
  })()`);
  check('C3 SuperMini 배선도 바로가기 초점·기본 I2C(8/9) 표시',
    c3Def.focused && c3Def.tabs === 2 && c3Def.defSelected && c3Def.defVisible && c3Def.altHidden &&
    c3Def.rows.length === 4 && c3Def.rows.some(r => r.includes('GPIO 8 (SDA)')) && c3Def.rows.some(r => r.includes('GPIO 9 (SCL)')) &&
    c3Def.screen === 'Wire.begin() (8,9)' && c3Def.codeLine.includes('Wire.begin();') &&
    c3Def.cautions === 4 && c3Def.hasFlipSvg && c3Def.has5vWarn && c3Def.noErrorTab,
    JSON.stringify(c3Def));
  await evaluate(`document.querySelector('#robot-supermini [data-c3-mode="alt"]').click()`);
  const c3Alt = await evaluate(`(() => {
    const root = document.querySelector('#robot-supermini');
    const rows = [...root.querySelectorAll('[data-c3-tbody] tr')].map(tr => tr.textContent.replace(/\\s+/g, ' ').trim());
    return {
      altSelected: root.querySelector('[data-c3-mode="alt"]')?.getAttribute('aria-selected') === 'true',
      defHidden: root.querySelector('[data-c3-wires="def"]').hasAttribute('hidden') && getComputedStyle(root.querySelector('[data-c3-wires="def"]')).display === 'none',
      altVisible: !root.querySelector('[data-c3-wires="alt"]').hasAttribute('hidden') && getComputedStyle(root.querySelector('[data-c3-wires="alt"]')).display !== 'none',
      rows,
      screen: root.querySelector('[data-c3-screen-sub]')?.textContent,
      codeLine: root.querySelector('[data-c3-code-line]')?.textContent
    };
  })()`);
  check('C3 SuperMini 대체 I2C(4/5) 모드 전환',
    c3Alt.altSelected && c3Alt.defHidden && c3Alt.altVisible &&
    c3Alt.rows.length === 4 && c3Alt.rows.some(r => r.includes('GPIO 4')) && c3Alt.rows.some(r => r.includes('GPIO 5')) &&
    c3Alt.screen === 'Wire.begin(4, 5)' && c3Alt.codeLine.includes('Wire.begin(4, 5);'),
    JSON.stringify(c3Alt));
  const c3Hl = await evaluate(`(() => {
    const root = document.querySelector('#robot-supermini');
    const row = root.querySelector('[data-c3-tbody] tr[data-wire="sda"]');
    row.click();
    const on = root.querySelector('[data-c3-stage]').classList.contains('is-dimmed') &&
      row.classList.contains('is-hl') &&
      root.querySelector('[data-c3-wires="alt"] .c3-wire[data-wire="sda"]').classList.contains('is-hl') &&
      !root.querySelector('[data-c3-clear]').hidden;
    root.querySelector('[data-c3-clear]').click();
    const off = !root.querySelector('[data-c3-stage]').classList.contains('is-dimmed') &&
      !row.classList.contains('is-hl') &&
      root.querySelector('[data-c3-clear]').hidden;
    return { on, off };
  })()`);
  check('C3 SuperMini 행/배선 클릭 강조 및 해제', c3Hl.on && c3Hl.off, JSON.stringify(c3Hl));
  check('C3 SuperMini Arduino I2C 초기화 코드 복사', await evaluate(`(async () => {
    let copied;
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async text => { copied = text; } } });
    document.querySelector('[data-copy="robot-supermini-code"]')?.click();
    await Promise.resolve();
    delete navigator.clipboard;
    return copied?.includes('Wire.begin();') && copied.includes('Wire.begin(4, 5);');
  })()`));
  await evaluate(`document.querySelector('#robot-supermini [data-c3-mode="def"]').click()`);
  await go('#robot/model');
  check('터치 센서와 점퍼선의 로컬 MIT 고지', await evaluate(`document.querySelectorAll('#robot-model a[href="assets/robot/touch-license.txt"]').length === 2`));
  check('3D 부품 사진 6장과 출처', await evaluate(`document.activeElement.id === 'robot-model' &&
    document.querySelectorAll('#robot-model figure a[href^="https://"]').length >= 6 &&
    [...document.querySelectorAll('#robot-model figure img')].filter(i => i.naturalWidth > 0).length === 6`));
  await shot('robot-assembled', false);
  await evaluate(`document.querySelector('#robot-model [data-explode]').click()`);
  await shot('robot-exploded', false);
  for (const mode of ['servo', 'bench', 'base']) {
    await evaluate(`document.querySelector('#robot-model [data-mode="${mode}"]').click()`);
    check('3D 구성 ' + mode, await evaluate(`document.querySelector('#robot-model [data-mode="${mode}"]').ariaPressed === 'true' &&
      !!document.querySelector('.model-world .tex-servo') === ${mode === 'servo'} &&
      !!document.querySelector('.model-world .tex-bread') === ${mode === 'bench'}`));
    await shot('robot-' + mode, false);
  }
  check('전체 스케치 복사', await evaluate(`(async () => {
    let copied;
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async text => { copied = text; } } });
    document.querySelector('[data-copy="robot-code"]')?.click();
    await Promise.resolve();
    delete navigator.clipboard;
    return copied?.includes('void setup()') && copied.includes('void loop()') && copied === document.querySelector('#robot-code pre code').textContent;
  })()`));

  // M5Stack 도전 (#m5stack) 검증: 메뉴, GIF 3종 HTTP 200 / image/gif / 다중 프레임, 정지/재생 토글, reduced-motion, 서브 앵커, 부품창고 연동
  await go('#m5stack', true);
  const m5Info = await evaluate(`(async () => {
    const imgs = [...document.querySelectorAll('.m5-gif-screen img')];
    const gifChecks = [];
    const stillChecks = [];
    for (const img of imgs) {
      await img.decode();
      const res = await fetch(img.src, { cache: 'no-store' });
      const buf = new Uint8Array(await res.arrayBuffer());
      const hdr = String.fromCharCode(...buf.slice(0, 6));
      let frames = 0;
      let pos = 13 + ((buf[10] & 0x80) ? 3 * (1 << ((buf[10] & 7) + 1)) : 0);
      while (pos < buf.length) {
        const b = buf[pos++];
        if (b === 0x3b) break;
        if (b === 0x21) { pos++; while (pos < buf.length && buf[pos] !== 0) pos += buf[pos] + 1; pos++; }
        else if (b === 0x2c) {
          frames++;
          const packed = buf[pos + 8];
          pos += 9;
          if (packed & 0x80) pos += 3 * (1 << ((packed & 7) + 1));
          pos++;
          while (pos < buf.length && buf[pos] !== 0) pos += buf[pos] + 1;
          pos++;
        } else break;
      }
      gifChecks.push({
        src: img.getAttribute('src'),
        status: res.status,
        type: res.headers.get('content-type') || '',
        hdr, frames,
        w: img.naturalWidth, h: img.naturalHeight
      });
      const stillPath = img.dataset.still;
      const sres = await fetch(stillPath, { cache: 'no-store' });
      const sbuf = new Uint8Array(await sres.arrayBuffer());
      stillChecks.push({
        still: stillPath,
        status: sres.status,
        type: sres.headers.get('content-type') || '',
        isPng: sbuf[0] === 0x89 && sbuf[1] === 0x50 && sbuf[2] === 0x4e && sbuf[3] === 0x47
      });
    }
    return {
      h1: document.querySelector('main h1')?.textContent,
      eyebrow: document.querySelector('.page-head .eyebrow')?.textContent,
      ideas: document.querySelectorAll('.m5-idea').length,
      steps: document.querySelectorAll('.m5-steps li').length,
      toggles: document.querySelectorAll('[data-m5-toggle]').length,
      boardPhotoOk: document.querySelector('.m5-board-photo img')?.naturalWidth > 0,
      gifChecks,
      stillChecks
    };
  })()`);
  check('M5Stack 도전 페이지 헤더·아이디어 3종·4단계×3·토글 3개·참고 사진',
    m5Info.h1 === 'M5Stack 도전' && m5Info.eyebrow?.includes('CHALLENGE 02') &&
    m5Info.ideas === 3 && m5Info.steps === 12 && m5Info.toggles === 3 && m5Info.boardPhotoOk, JSON.stringify(m5Info));
  check('M5Stack GIF 3종 HTTP 200 · image/gif · GIF89a 다중 프레임(>=20)',
    m5Info.gifChecks.length === 3 &&
    m5Info.gifChecks.every(g => g.status === 200 && g.type.includes('image/gif') && g.hdr === 'GIF89a' && g.frames >= 20 && g.w === 480 && g.h === 360),
    JSON.stringify(m5Info.gifChecks));
  check('M5Stack 정적 포스터 PNG 3종 HTTP 200 · image/png',
    m5Info.stillChecks.length === 3 &&
    m5Info.stillChecks.every(s => s.status === 200 && s.type.includes('image/png') && s.isPng),
    JSON.stringify(m5Info.stillChecks));

  // M5Stack GIF 정지/재생 토글 (마우스 클릭 + 키보드 Enter/Space)
  const key = async (k, code, vk) => {
    const text = k === 'Enter' ? '\r' : k === ' ' ? ' ' : undefined;
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: vk, text });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk });
    await sleep(150);
  };
  // 단계 문서: 할 일과 완료 기준이 맨 위, 근거 자료는 키보드로 여닫는 펼침 상자, 안전 주의와 배선은 펼친 채로
  for (const [route, steps, folds] of [['openglass', 5, 5], ['robot', 6, 1]]) {
    await go('#' + route);
    check(`#${route} 단계마다 제목 바로 아래에 다음 할 일과 완료 기준`, await evaluate(`(() => { const t = [...document.querySelectorAll('.todo')];
      return t.length === ${steps} && t.every(x => x.previousElementSibling?.matches('h2') && [...x.querySelectorAll('dt')].map(d => d.textContent).join() === '다음 할 일,완료 기준' &&
        [...x.querySelectorAll('dd')].every(d => d.textContent.length > 10)); })()`));
    const opened = [];
    for (let i = 0; i < folds; i++) {
      // 바로 앞의 초점 가능한 요소가 아니라 제목에서 출발해 Tab 으로 실제로 닿는지 본다
      await evaluate(`(() => { const s = document.querySelectorAll('.evidence summary')[${i}], all = [...document.querySelectorAll('main a[href], main button, main summary, main pre[tabindex]')].filter(e => e.getClientRects().length);
        const prev = all[all.indexOf(s) - 1]; prev.focus(); })()`);
      await key('Tab', 'Tab', 9);
      const at = `document.querySelectorAll('.evidence')[${i}]`;
      const reached = await evaluate(`document.activeElement === ${at}.querySelector('summary') && !${at}.open`);
      await key('Enter', 'Enter', 13);
      const enter = await evaluate(`${at}.open && ${at}.lastElementChild.getClientRects().length > 0`);
      await key(' ', 'Space', 32);
      opened.push(reached && enter && await evaluate(`!${at}.open`));
    }
    check(`#${route} 근거 펼침 상자 ${folds}개를 Tab·Enter·Space 로 여닫음`, await evaluate(`document.querySelectorAll('.evidence').length`) === folds && opened.every(Boolean), opened.join(','));
    check(`#${route} 안전 주의·배선·미확인 표시는 접지 않음`, await evaluate(`[...document.querySelectorAll('.evidence')].every(d => !d.querySelector('table, svg') && !/미확인|확인하지 못|LiPo|5V|USB를 뽑|동의/.test(d.textContent))`));
  }
  await go('#m5stack');

  await evaluate(`document.querySelector('[data-m5-preview="voice"] [data-m5-toggle]').click()`);
  await sleep(150);
  const m5ClickPaused = await evaluate(`(async () => {
    const wrap = document.querySelector('[data-m5-preview="voice"]');
    const img = wrap.querySelector('img');
    const btn = wrap.querySelector('[data-m5-toggle]');
    await img.decode();
    return {
      pausedClass: wrap.classList.contains('is-paused'),
      pressed: btn.getAttribute('aria-pressed'),
      label: btn.textContent.trim(),
      src: img.getAttribute('src'),
      w: img.naturalWidth, h: img.naturalHeight
    };
  })()`);
  check('M5Stack GIF 클릭으로 정지 → 정적 PNG 전환 및 aria-pressed="true"',
    m5ClickPaused.pausedClass && m5ClickPaused.pressed === 'true' && m5ClickPaused.label.includes('애니메이션 재생') &&
    m5ClickPaused.src === 'assets/img/m5stack/voice-companion-still.png?v=adventure1' && m5ClickPaused.w === 480 && m5ClickPaused.h === 360,
    JSON.stringify(m5ClickPaused));
  // 데스크톱 정지 상태 스크린샷 (3종 모두 정지 상태로 찍기)
  await evaluate(`document.querySelectorAll('[data-m5-toggle][aria-pressed="false"]').forEach(b => b.click())`);
  await sleep(200);
  await shot('desktop-m5stack-paused');
  // 다시 재생으로 복귀
  await evaluate(`document.querySelector('[data-m5-preview="voice"] [data-m5-toggle]').click()`);
  await sleep(150);
  const m5ClickPlay = await evaluate(`(() => {
    const wrap = document.querySelector('[data-m5-preview="voice"]');
    const img = wrap.querySelector('img');
    const btn = wrap.querySelector('[data-m5-toggle]');
    return { pausedClass: wrap.classList.contains('is-paused'), pressed: btn.getAttribute('aria-pressed'), label: btn.textContent.trim(), src: img.getAttribute('src') };
  })()`);
  check('M5Stack GIF 재클릭으로 재생 복귀',
    !m5ClickPlay.pausedClass && m5ClickPlay.pressed === 'false' && m5ClickPlay.label.includes('애니메이션 정지') &&
    m5ClickPlay.src === 'assets/img/m5stack/voice-companion.gif?v=adventure1', JSON.stringify(m5ClickPlay));

  // 키보드 Enter / Space 토글 (pomodoro 카드, 현재 paused 상태에서 Space → 재생, Enter → 정지)
  await evaluate(`document.querySelector('[data-m5-preview="pomodoro"] [data-m5-toggle]').focus()`);
  await key(' ', 'Space', 32);
  const m5SpacePlay = await evaluate(`(() => {
    const wrap = document.querySelector('[data-m5-preview="pomodoro"]');
    return { pressed: wrap.querySelector('[data-m5-toggle]').getAttribute('aria-pressed'), src: wrap.querySelector('img').getAttribute('src') };
  })()`);
  await key('Enter', 'Enter', 13);
  const m5EnterPause = await evaluate(`(() => {
    const wrap = document.querySelector('[data-m5-preview="pomodoro"]');
    return { pressed: wrap.querySelector('[data-m5-toggle]').getAttribute('aria-pressed'), src: wrap.querySelector('img').getAttribute('src') };
  })()`);
  check('M5Stack GIF 키보드 Space(재생) / Enter(정지) 토글',
    m5SpacePlay.pressed === 'false' && m5SpacePlay.src === 'assets/img/m5stack/pomodoro-soundboard.gif' &&
    m5EnterPause.pressed === 'true' && m5EnterPause.src === 'assets/img/m5stack/pomodoro-soundboard-still.png',
    JSON.stringify({ m5SpacePlay, m5EnterPause }));

  // prefers-reduced-motion: reduce 에뮬레이션 테스트
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await go('#m5stack', true);
  const m5Reduced = await evaluate(`(async () => {
    const items = [];
    for (const wrap of document.querySelectorAll('[data-m5-preview]')) {
      const img = wrap.querySelector('img');
      const btn = wrap.querySelector('[data-m5-toggle]');
      await img.decode();
      items.push({
        id: wrap.dataset.m5Preview,
        paused: wrap.classList.contains('is-paused'),
        pressed: btn.getAttribute('aria-pressed'),
        label: btn.textContent.trim(),
        state: wrap.querySelector('[data-m5-state]').textContent.trim(),
        src: img.getAttribute('src'),
        w: img.naturalWidth, h: img.naturalHeight
      });
    }
    return items;
  })()`);
  check('prefers-reduced-motion: reduce 시 GIF 3종 모두 초기 정적 PNG 표시',
    m5Reduced.length === 3 &&
    m5Reduced.every(it => it.paused && it.pressed === 'true' && it.label.includes('애니메이션 재생') &&
      it.state.includes('움직임 줄이기') && it.src.split('?')[0].endsWith('-still.png') && it.w === 480 && it.h === 360),
    JSON.stringify(m5Reduced));
  // reduced-motion 상태에서도 수동 재생 버튼으로 개별 재생 가능 확인
  await evaluate(`document.querySelector('[data-m5-preview="briefing"] [data-m5-toggle]').click()`);
  await sleep(150);
  check('prefers-reduced-motion 환경에서도 버튼 클릭으로 개별 재생 가능',
    await evaluate(`document.querySelector('[data-m5-preview="briefing"] [data-m5-toggle]').getAttribute('aria-pressed') === 'false' && document.querySelector('[data-m5-preview="briefing"] img').getAttribute('src') === 'assets/img/m5stack/workshop-briefing.gif'`));
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
  await go('#m5stack', true);

  for (const sub of ['voice', 'pomodoro', 'briefing']) {
    await go('#m5stack/' + sub);
    check(`M5Stack 서브 앵커 #m5stack/${sub} 초점`, await evaluate(`document.activeElement?.id`) === 'm5stack-' + sub);
  }
  // 부품창고(m5-cores3-se) 동기화 연동 확인 (shipping -> owned + 부품창고 상세 바로가기 + 해시 유지/새로고침/정규화)
  const m5Part = { id: 'm5-cores3-se', name: 'M5Stack CoreS3 SE', spec: 'ESP32-S3 · 2.0인치 터치 · 듀얼 마이크', status: 'shipping', eta: '12/24', category: 'board', source: '알리익스프레스', quests: [] };
  let stopM5 = await serve({ syncedAt: new Date().toISOString(), parts: [base, m5Part] });
  await go('#muse-cores3/board', true);
  await key('Tab', 'Tab', 9);
  check('Muse Gadgets 부품 링크로 키보드 초점 이동', await evaluate(`document.activeElement.hash === '#inventory/item-m5-cores3-se'`));
  await key('Enter', 'Enter', 13);
  check('Muse Gadgets에서 CoreS3 SE 부품 상세 창 열기', await evaluate(`
    location.hash === '#inventory/item-m5-cores3-se' && document.querySelector('#item-dialog')?.open &&
    document.querySelector('#item-title')?.textContent === 'M5Stack CoreS3 SE'`));
  await go('#m5stack', true);
  check('M5Stack 부품창고 연동 (배송 대기 · 12/24 도착 예정)',
    await evaluate(`document.querySelector('[data-m5-part-status]')?.textContent === '배송 대기 · 12/24 도착 예정' && document.querySelector('[data-m5-inv-link]')?.getAttribute('href') === '#inventory/item-m5-cores3-se'`));
  await evaluate(`document.querySelector('[data-m5-inv-link]').click()`);
  await sleep(300);
  check('M5Stack 부품창고 상세 바로가기 → 다이얼로그 열림 및 해시 유지',
    await evaluate(`location.hash === '#inventory/item-m5-cores3-se' && document.querySelector('#item-dialog')?.open && document.querySelector('#item-title')?.textContent === 'M5Stack CoreS3 SE'`));
  check('CoreS3 SE 상세: 제품 보기가 주 버튼, 사진 출처 유지, 주소 중복 없음', await evaluate(`(() => {
    const d = document.querySelector('#item-dialog'), gold = [...d.querySelectorAll('.actions .btn-gold')], urls = [...d.querySelectorAll('a.ext')].map(a => a.href);
    return gold.length === 1 && gold[0].hostname === 'shop.m5stack.com' && new Set(urls).size === urls.length && d.querySelector('.photo-info').textContent.includes('navarrerock');
  })()`));
  // 모달이 열린 상태에서 새로고침해도 동일 부품 모달이 다시 열리고 해시 유지
  await reloadPage('#inventory/item-m5-cores3-se');
  check('부품 상세 딥링크 새로고침 시 동일 모달 재오픈 및 해시 유지',
    await evaluate(`location.hash === '#inventory/item-m5-cores3-se' && document.querySelector('#item-dialog')?.open && document.querySelector('#item-title')?.textContent === 'M5Stack CoreS3 SE'`));
  // 모달 닫힘 시 해시를 #inventory 로 정규화
  await evaluate(`document.querySelector('#item-dialog [data-close]').click()`);
  await sleep(100);
  check('부품 상세 모달 닫힘 시 해시 #inventory 정규화',
    await evaluate(`!document.querySelector('#item-dialog')?.open && location.hash === '#inventory'`));
  await stopM5();
  stopM5 = await serve({ syncedAt: new Date().toISOString(), parts: [base, { ...m5Part, status: 'owned', eta: undefined }] });
  await go('#m5stack', true);
  check('M5Stack 부품창고 수령 완료 시 상태 자동 반영',
    await evaluate(`document.querySelector('[data-m5-part-status]')?.textContent === '보유 · 수령 완료'`));
  await stopM5();

  await go('#home');
  await evaluate(`document.querySelector('[aria-controls="sub-workshop"]').click()`);
  await sleep(150);
  check('그룹 버튼을 누르면 하위 메뉴가 열리고 첫 항목에 초점', await evaluate(`(() => { const b = document.querySelector('[aria-controls="sub-workshop"]'); return b.getAttribute('aria-expanded') === 'true' && !document.querySelector('#sub-workshop').hidden && document.activeElement === document.querySelector('#sub-workshop a'); })()`) === true);
  await shot('desktop-nav-open');
  await evaluate(`document.querySelector('[aria-controls="sub-journal"]').click()`);
  await sleep(100);
  check('다른 그룹을 열면 앞의 그룹은 닫힘', await evaluate(`document.querySelector('#sub-workshop').hidden && !document.querySelector('#sub-journal').hidden`) === true);
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await sleep(100);
  check('Esc 로 닫히고 그룹 버튼으로 초점 복귀', await evaluate(`document.querySelector('#sub-journal').hidden && document.activeElement === document.querySelector('[aria-controls="sub-journal"]')`) === true);
  await evaluate(`document.querySelector('[aria-controls="sub-workshop"]').click()`);
  await evaluate(`document.querySelector('#sub-workshop a[data-route="inventory"]').click()`);
  await sleep(300);
  check('하위 메뉴로 이동하면 메뉴가 닫히고 그룹이 현재 위치로 표시', await evaluate(`location.hash === '#inventory' && document.querySelector('#sub-workshop').hidden && document.querySelector('[aria-controls="sub-workshop"]').closest('.nav-group').classList.contains('current')`) === true);
  // 지금 보고 있는 메뉴를 다시 골라도 닫히고 초점은 그룹 버튼으로
  await evaluate(`document.querySelector('[aria-controls="sub-workshop"]').click()`);
  await evaluate(`document.querySelector('#sub-workshop a[data-route="inventory"]').click()`);
  await sleep(200);
  check('현재 페이지를 다시 고르면 메뉴 닫힘 · 초점 복귀', await evaluate(`document.querySelector('#sub-workshop').hidden && document.activeElement === document.querySelector('[aria-controls="sub-workshop"]')`) === true);
  // 키보드: 버튼에 초점을 두고 Enter 로 열기
  await evaluate(`document.querySelector('[aria-controls="sub-journal"]').focus()`);
  await key('Enter', 'Enter', 13);
  check('Enter 로 하위 메뉴 열림 · 첫 항목 초점', await evaluate(`!document.querySelector('#sub-journal').hidden && document.activeElement === document.querySelector('#sub-journal a')`) === true);
  await key('Enter', 'Enter', 13);
  await sleep(300);
  check('Enter 로 하위 항목 이동 (퀘스트) · 메뉴 닫힘', await evaluate(`location.hash === '#quests' && document.querySelector('#sub-journal').hidden`) === true);
  await evaluate(`document.querySelector('[aria-controls="sub-journal"]').click()`);
  await evaluate(`document.querySelector('main h1').click()`);
  check('바깥을 누르면 닫힘', await evaluate(`document.querySelector('#sub-journal').hidden`) === true);

  // 갤러리
  await go('#gallery', true);
  if (await evaluate(`!!document.querySelector('.shot video')`)) {
    // 실제 갤러리가 있으면(운영 또는 media 를 붙인 컨테이너) 첫 영상을 1초 재생해 본다
    const play = await evaluate(`(async () => { const v = document.querySelector('.shot video'); v.muted = true;
      try { await v.play(); } catch (e) { return { err: String(e) }; }
      await new Promise(r => setTimeout(r, 1200)); v.pause();
      return { t: v.currentTime, w: v.videoWidth, h: v.videoHeight, poster: !v.poster || (await fetch(v.poster)).ok }; })()`);
    check('실제 갤러리 영상 재생 (H.264, 포스터)', !play.err && play.t > 0.3 && play.w > 0 && play.poster, JSON.stringify(play));
  } else check('갤러리 목록이 없으면 빈 상태 안내', await evaluate(`!!document.querySelector('main .empty') && !document.querySelector('video')`) === true);
  const stopG = await serve({ updatedAt: new Date().toISOString(), items: [
    { id: 'old-one', date: '2026-12-01', title: '예전 결과', video: 'old-one-aaaa1111.mp4', desc: '첫 문단\n\n둘째 문단' },
    { id: 'face-1', date: '2026-12-12', title: '표정 표시', video: 'face-1-bbbb2222.mp4', quest: 'robot', seconds: 75, orientation: 'portrait', desc: '<img src=x onerror=alert(1)>' },
    { id: 'oled-1', date: '2026-12-22', title: 'OLED 글자 표시', image: 'oled-1-cccc3333.jpg', quest: 'robot', orientation: 'portrait' },
    { id: 'bad-path', date: '2026-12-12', title: '경로 탈출', video: '../secret.mp4' },
    { id: 'bad-date', date: '2026-02-30', title: '없는 날짜', video: 'x.mp4' },
    { id: 'face-1', date: '2026-12-11', title: '중복 id', video: 'dup.mp4' }] }, '*/media/gallery.json*', '/media/oled-1-cccc3333.jpg');
  await go('#gallery', true);
  const gal = await evaluate(`({ days: [...document.querySelectorAll('.day-head .date')].map(e => e.textContent),
    titles: [...document.querySelectorAll('.shot h3')].map(e => e.textContent),
    srcs: [...document.querySelectorAll('.shot video')].map(v => v.getAttribute('src') + '|' + v.preload + '|' + v.controls),
    img: !!document.querySelector('#shot-face-1 img'), text: document.querySelector('#shot-face-1').textContent,
    paras: document.querySelectorAll('#shot-old-one .shot-info p:not(.eyebrow)').length, portrait: document.querySelector('#shot-face-1').classList.contains('tall') })`);
  check('갤러리: 날짜 내림차순으로 묶임 (요일 표시)', gal.days.join(',') === '2026.12.22 (화),2026.12.12 (토),2026.12.01 (화)', gal.days.join(','));
  check('갤러리: 잘못된 경로·날짜·중복 id 항목은 버림', gal.titles.join(',') === 'OLED 글자 표시,표정 표시,예전 결과', gal.titles.join(','));
  check('갤러리: 사진 지연 로딩, 대체 텍스트와 큰 사진 링크 표시', await evaluate(`(async () => {
    const card = document.querySelector('#shot-oled-1');
    const image = card?.querySelector('img[alt="OLED 글자 표시"]');
    if (!image) return false;
    await image.decode();
    return image.loading === 'lazy' && image.naturalWidth > 0 && image.getAttribute('src') === 'media/oled-1-cccc3333.jpg'
      && !!card.querySelector('a[href="media/oled-1-cccc3333.jpg"]') && !card.querySelector('video');
  })()`));
  check('갤러리: 영상은 media/ 안, 미리 받지 않음, 재생 컨트롤', gal.srcs.every(x => /^media\/[a-z0-9-]+\.mp4\|none\|true$/.test(x)), gal.srcs.join(' '));
  check('갤러리: 설명의 HTML 은 글자로, 문단 나눔, 퀘스트·길이 표시, 세로 영상', !gal.img && gal.text.includes('<img src=x') && gal.text.includes('OLED 표정 로봇') && gal.text.includes('1:15') && gal.paras === 2 && gal.portrait, JSON.stringify(gal));
  await shot('desktop-gallery');
  check('데스크톱 갤러리: 세로 결과물은 나란히, 설명은 사진 아래, 가로 영상은 한 줄 전체', await evaluate(`(() => {
    const box = s => document.querySelector(s).getBoundingClientRect(), a = box('#shot-oled-1'), b = box('#shot-face-1'), wide = box('#shot-old-one');
    return Math.abs(a.top - b.top) < 2 && b.left > a.right && box('#shot-oled-1 .shot-info').top >= box('#shot-oled-1 .screen').bottom && wide.width > a.width * 1.9; })()`));
  await go('#home');
  check('홈 최근 결과물은 가장 최근 하나', await evaluate(`document.querySelectorAll('.latest-card').length === 1 && document.querySelector('.latest-card').getAttribute('href') === '#gallery/oled-1' &&
    document.querySelector('main .section-head h2').textContent === '최근 결과물'`));
  await go('#quests', true);
  await evaluate(`document.querySelector('#quest-robot .q-result').click()`);
  await sleep(400);
  check('퀘스트 카드의 결과물 링크로 최신 사진에 이동', await evaluate(`location.hash === '#gallery/oled-1' && document.activeElement?.id === 'shot-oled-1'`) === true);
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await go('#home', true);
  check('모바일 홈: 바로가기 2열, 누르는 높이 40px 이상', await evaluate(`(() => { const r = [...document.querySelectorAll('.shortcuts a')].map(a => a.getBoundingClientRect());
    return r.length === 8 && new Set(r.map(x => Math.round(x.left))).size === 2 && r.every(x => x.height >= 40) && document.documentElement.scrollWidth <= innerWidth; })()`));
  await go('#m5stack', true);
  await evaluate(`document.querySelectorAll('[data-m5-toggle][aria-pressed="false"]').forEach(b => b.click())`);
  await sleep(200);
  check('390px M5Stack 도전 정지 상태 가로 넘침 없음', await evaluate(`document.documentElement.scrollWidth <= innerWidth`));
  await shot('mobile-m5stack-paused');
  await go('#gallery', true);
  check('모바일 갤러리 가로 넘침 없음', await evaluate(`document.documentElement.scrollWidth - window.innerWidth`) <= 0);
  await shot('mobile-gallery');
  const linkHeights = selector => evaluate(`[...document.querySelectorAll('${selector}')].filter(a => a.getClientRects().length).map(a => Math.round(a.getBoundingClientRect().height))`);
  const galleryLinks = await linkHeights('.shot-info .more');
  check('모바일 갤러리 글자 링크 높이 40px 이상', galleryLinks.length > 0 && galleryLinks.every(h => h >= 40), galleryLinks.join(','));
  await go('#quests');
  const questLinks = await linkHeights('.quest .more, .quest summary');
  check('모바일 퀘스트 글자 링크 높이 40px 이상', questLinks.length > 0 && questLinks.every(h => h >= 40), questLinks.join(','));
  await go('#gallery');
  await evaluate(`document.querySelector('[aria-controls="sub-workshop"]').click()`);
  await sleep(150);
  check('모바일 하위 메뉴가 화면 안에 펼쳐짐', await evaluate(`(() => { const r = document.querySelector('#sub-workshop').getBoundingClientRect(); return r.width > 300 && r.left >= 0 && r.right <= window.innerWidth && document.documentElement.scrollWidth <= window.innerWidth; })()`) === true);
  await shot('mobile-nav-open');
  await send('Emulation.setDeviceMetricsOverride', { width: 320, height: 700, deviceScaleFactor: 1, mobile: true });
  await evaluate(`document.querySelector('[aria-controls="sub-challenges"]').click()`);
  await shot('mobile-challenges');
  await evaluate(`document.querySelector('#sub-challenges a').click()`);
  await sleep(250);
  check('320px 도전 과제 메뉴 이동과 가로 폭', await evaluate(`location.hash === '#robot' && document.documentElement.scrollWidth <= innerWidth && document.querySelector('#sub-challenges').hidden`));
  await go('#home');
  await evaluate(`document.querySelector('.home-challenges a[href="#muse-cores3"]').click()`);
  await until('작업실에서 Muse Gadgets 열기', drawn('#muse-cores3'));
  await shot('mobile-320-muse-cores3');
  check('320px Muse Gadgets 가로 폭, 단계 링크 터치 영역과 부품창고 대체 링크', await evaluate(`
    document.documentElement.scrollWidth <= innerWidth &&
    document.querySelector('.muse-cores3 a[href="#inventory"]') &&
    [...document.querySelectorAll('.muse-cores3 nav a')].every(a => a.getBoundingClientRect().height >= 40)`));
  await key('Tab', 'Tab', 9);
  check('Muse Gadgets 제목에서 첫 단계로 키보드 초점 이동', await evaluate(`
    document.activeElement.hash === '#muse-cores3/board' && getComputedStyle(document.activeElement).outlineStyle === 'dashed'`));
  await key('Enter', 'Enter', 13);
  await until('Muse Gadgets 보드 단계 열기', drawn('#muse-cores3/board'));
  check('Muse Gadgets 단계로 초점 이동 및 제목 표시', await evaluate(`
    document.activeElement.id === 'muse-cores3-board' &&
    document.activeElement.getBoundingClientRect().top >= document.querySelector('.top').getBoundingClientRect().bottom`));
  await go('#muse-cores3/korean', true);
  check('Muse Gadgets 한글 자막 딥링크 새로고침과 앱 플래시 범위 표시', await evaluate(`
    document.activeElement.id === 'muse-cores3-korean' &&
    document.activeElement.textContent.includes('0x20000~0x390FFF')`));
  await go('#muse-cores3/flow');
  check('Muse Gadgets 통신 구조 딥링크의 초점과 텍스트 요약', await evaluate(`
    document.activeElement.id === 'muse-cores3-flow' && document.querySelectorAll('#muse-flow-summary li').length === 4`));
  for (const [width, mobile, layout] of [[1280, false, 'wide'], [941, false, 'wide'], [940, false, 'tall'], [390, true, 'tall'], [320, true, 'tall']]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile });
    const result = await evaluate(`(async () => {
      await document.fonts.ready;
      const visible = [...document.querySelectorAll('[data-muse-layout]')].filter(svg => svg.getBoundingClientRect().width > 0);
      if (visible.length !== 1) return { count: visible.length };
      const [svg] = visible, bounds = svg.getBoundingClientRect();
      const contains = (outer, inner) => inner.left >= outer.left - .5 && inner.right <= outer.right + .5 &&
        inner.top >= outer.top - .5 && inner.bottom <= outer.bottom + .5;
      const labels = [...svg.querySelectorAll('text')].map(el => {
        const rect = el.parentElement.querySelector(':scope > rect');
        return { text: el.textContent, bounds: el.getBoundingClientRect(), container: rect?.getBoundingClientRect() || bounds,
          size: parseFloat(getComputedStyle(el).fontSize) * el.getScreenCTM().a };
      });
      const overlap = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      const [pc, usb] = [...svg.querySelectorAll('.muse-flow-usb rect')].map(rect => rect.getBoundingClientRect());
      return { layout: svg.dataset.museLayout, named: svg.getAttribute('role') === 'img' && !!svg.getAttribute('aria-label'),
        vertical: usb.top > pc.bottom, horizontal: usb.left > pc.right,
        fits: bounds.left >= 0 && bounds.right <= document.documentElement.clientWidth && document.documentElement.scrollWidth <= innerWidth,
        min: Math.min(...labels.map(label => label.size)),
        clipped: labels.filter(label => !contains(label.container, label.bounds)).map(label => label.text),
        overlapping: labels.filter((label, i) => labels.slice(i + 1).some(other => overlap(label.bounds, other.bounds))).map(label => label.text) };
    })()`);
    check(`[${width}px] Muse 통신 SVG 방향·접근성·가로 폭·최소 글씨·라벨 배치`,
      result.layout === layout && result.named && result.fits &&
      (layout === 'tall' ? result.vertical : result.horizontal) && result.min >= 11 &&
      !result.clipped.length && !result.overlapping.length, JSON.stringify(result));
    if (width === 1280 || width === 320) {
      await evaluate(`document.querySelector('#muse-cores3-flow').scrollIntoView()`);
      await shot(`muse-flow-${width}`);
    }
  }
  const musePhoto = `(() => {
    const figure = document.querySelector('.muse-photo'), frame = figure.querySelector('.photo-frame');
    const img = frame.querySelector('img'), caption = figure.querySelector('figcaption');
    const { width, height } = frame.getBoundingClientRect();
    return { width, height, src: img?.getAttribute('src'), loaded: img?.naturalWidth > 0, alt: img?.alt,
      missing: frame.classList.contains('missing') && !img && frame.textContent === '사진 불러오기 실패',
      credit: caption.textContent.includes('navarrerock') && !!caption.querySelector('a[href="assets/parts/m5-license.txt"]'),
      fits: figure.getBoundingClientRect().right <= document.documentElement.clientWidth };
  })()`;
  await go('#muse-cores3/board', true);
  await until('Muse 내장 데이터 제품 사진 로드', `${musePhoto}.loaded`);
  const boardPhoto = await evaluate(musePhoto);
  check('Muse 제품 사진은 내장 데이터에서 로컬 WebP·대체 텍스트·출처를 표시',
    boardPhoto.src === 'assets/parts/m5-cores3-se.webp' && boardPhoto.alt?.includes('CoreS3 SE') && boardPhoto.credit && boardPhoto.fits);
  // 읽을 수 있지만 디코딩할 수 없는 응답으로 브라우저의 img 오류 이벤트를 발생시킨다.
  await evaluate(`document.querySelector('.muse-photo img').src = 'assets/parts/m5-license.txt'`);
  await until('Muse 제품 사진의 오류 대체 표시', `${musePhoto}.missing`);
  const missingPhoto = await evaluate(musePhoto);
  check('Muse 제품 이미지 로드 실패 시 프레임 크기와 출처 유지', missingPhoto.credit && missingPhoto.fits &&
    missingPhoto.width === boardPhoto.width && missingPhoto.height === boardPhoto.height);
  await shot('muse-photo-fallback-320');
  await send('Emulation.setDeviceMetricsOverride', { width: 320, height: 700, deviceScaleFactor: 1, mobile: true });
  await go('#openglass', true);
  await shot('mobile-320-openglass');
  await evaluate(`document.querySelector('.openglass a[href="#openglass/photo"]').click()`);
  await sleep(150);
  check('320px OpenGlass 단계 바로가기 초점과 가로 폭', await evaluate(`
    document.activeElement.id === 'openglass-photo' && document.documentElement.scrollWidth <= innerWidth`));
  await go('#m5stack', true);
  check('320px M5Stack 도전 가로 넘침 없음', await evaluate(`document.querySelector('main h1')?.textContent === 'M5Stack 도전' && document.documentElement.scrollWidth <= innerWidth`));
  await shot('mobile-320-m5stack');
  await evaluate(`document.querySelectorAll('[data-m5-toggle][aria-pressed="false"]').forEach(b => b.click())`);
  await sleep(150);
  check('320px M5Stack 도전 정지 상태 가로 넘침 없음', await evaluate(`document.documentElement.scrollWidth <= innerWidth`));
  await shot('mobile-320-m5stack-paused');
  await go('#robot', true);
  await go('#robot/wire');
  check('배선 바로가기 초점', await evaluate(`document.activeElement.id === 'robot-wire'`));
  // 같은 화면의 다른 하위 주소를 아직 안 그린 것으로 구분하는지: 준비 판정 자체를 확인한다
  await go('#robot/supermini');
  check('준비 판정: #robot/supermini 를 그린 화면은 #robot/model·#robot 준비로 보지 않음', await evaluate(drawn('#robot/supermini')) === true && await evaluate(drawn('#robot/model')) === false && await evaluate(drawn('#robot')) === false);
  const c3MobileFocus = await evaluate(`document.activeElement.id === 'robot-supermini' && document.documentElement.scrollWidth <= innerWidth`);
  check('모바일 C3 배선도: 배선표가 그림보다 먼저', await evaluate(`(() => { const top = s => document.querySelector('#robot-supermini ' + s).getBoundingClientRect().top; return top('.c3-table') < top('.c3-stage'); })()`));
  // 화면에 실제로 보이는 그림을 표와 대조한다: 폭마다 그림은 하나, 두 모드 모두 선의 양 끝 핀·색이 표와 같고, 글씨 11px 이상, 옆으로 밀 필요 없음
  // 데스크톱은 스크롤 막대만큼 더 좁다. 320px 와 배치가 바뀌는 680·681, 981, 1040·1041px 를 함께 본다
  for (const [width, layout, mobile] of [[1440, 'wide'], [1041, 'wide'], [1040, 'wide'], [981, 'wide'], [768, 'wide'], [681, 'wide'], [680, 'tall'], [390, 'tall', true], [320, 'tall', true], [320, 'tall']]) {
    const at = width + (mobile ? ' 모바일' : '');
    await send('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: !!mobile });
    await sleep(200);
    for (const mode of ['def', 'alt']) {
      await evaluate(`document.querySelector('#robot-supermini [data-c3-mode="${mode}"]').click()`);
      const d = await evaluate(`(() => {
        const root = document.querySelector('#robot-supermini'), svgs = [...root.querySelectorAll('.c3-stage svg')].filter(s => s.getClientRects().length), svg = svgs[0];
        const pads = [...svg.querySelectorAll('[data-pad]')].map(g => ({ where: g.dataset.pad, id: g.querySelector('text').textContent, x: +g.querySelector('circle').getAttribute('cx'), y: +g.querySelector('circle').getAttribute('cy') }));
        const at = (p, oled) => pads.find(q => (q.where === 'oled') === oled && Math.hypot(q.x - p.x, q.y - p.y) < .5);
        const rgb = c => { const e = document.createElement('i'); e.style.color = c; root.append(e); const v = getComputedStyle(e).color; e.remove(); return v; };
        const drawn = [...svg.querySelectorAll('.c3-wire')].filter(w => w.getClientRects().length).map(w => { const l = w.querySelector('.c3-line'), a = at(l.getPointAtLength(0), true), b = at(l.getPointAtLength(l.getTotalLength()), false);
          return [w.dataset.wire, a?.id, b?.id, b?.where, rgb(l.getAttribute('stroke'))].join('|'); }).sort();
        const table = [...root.querySelectorAll('[data-c3-tbody] tr')].map(tr => { const c = tr.cells; return [tr.dataset.wire, c[1].textContent.trim(), c[2].textContent.trim().replace(/^GPIO /, '').replace(/ \\(.*/, ''),
          c[3].textContent.includes('위쪽 줄') ? 'top' : 'bottom', getComputedStyle(c[0].querySelector('.c3-swatch-dot')).backgroundColor].join('|'); }).sort();
        const px = [...root.querySelectorAll('svg text')].filter(t => t.getClientRects().length).map(t => parseFloat(getComputedStyle(t).fontSize) * t.ownerSVGElement.getBoundingClientRect().width / t.ownerSVGElement.viewBox.baseVal.width);
        const fits = e => e.scrollWidth <= e.clientWidth && e.getBoundingClientRect().right <= innerWidth;
        return { layouts: svgs.map(s => s.dataset.c3Layout).join(), drawn, table, texts: px.length, min: Math.min(...px), fits: fits(root.querySelector('.c3-stage')) && fits(root.querySelector('.c3-flip')) };
      })()`);
      check(`[${at}] C3 그림(${mode === 'def' ? '기본 8/9' : '대체 4/5'}) = 배선표: 네 선의 핀·줄·색`, d.layouts === layout && d.drawn.length === 4 && d.drawn.join() === d.table.join(), JSON.stringify(d));
      check(`[${at}] C3 그림·뒤집기 도식(${mode}) 글씨 11px 이상, 가로로 밀지 않음`, d.texts > 40 && d.min >= 11 && d.fits, JSON.stringify({ min: d.min, texts: d.texts, fits: d.fits }));
    }
    await evaluate(`document.querySelector('#robot-supermini [data-c3-mode="def"]').click()`);
  }
  await send('Emulation.setDeviceMetricsOverride', { width: 320, height: 844, deviceScaleFactor: 1, mobile: true });
  await sleep(200);
  // 화면 순서, Tab 순서, 문서(읽기) 순서가 같은지 실제 Tab 키로 확인한다
  const c3Order = async () => {
    await evaluate(`document.querySelector('#robot-supermini [data-c3-mode="alt"]').focus()`);
    const stops = [];
    for (let i = 0; i < 12; i++) {
      await key('Tab', 'Tab', 9);
      const stop = await evaluate(`(() => { const e = document.activeElement, panel = document.querySelector('#c3-diagram-panel');
        return panel.contains(e) ? { at: e.closest('.c3-stage') ? 'stage' : e.closest('.c3-table-wrap') ? 'table' : 'etc', y: Math.round(e.getBoundingClientRect().top + scrollY) } : null; })()`);
      if (!stop) break;
      stops.push(stop);
    }
    return evaluate(`(() => { const q = s => document.querySelector('#robot-supermini ' + s), t = q('.c3-table'), d = q('.c3-stage');
      return { dom: t.compareDocumentPosition(d) & 4 ? 'table' : 'stage', seen: t.getBoundingClientRect().top < d.getBoundingClientRect().top ? 'table' : 'stage' }; })()`)
      .then(r => ({ ...r, stops: stops.map(s => s.at), down: stops.every((s, i) => !i || s.y >= stops[i - 1].y) }));
  };
  for (const [width, first] of [[320, 'table'], [390, 'table'], [680, 'table'], [681, 'stage'], [1280, 'stage']]) {
    // 새로고침 없이 폭만 바꿔 화면 회전·창 크기 조절까지 함께 확인한다
    await send('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: width < 600 });
    await sleep(200);
    const o = await c3Order();
    check(`[${width}] C3 배선도 화면·Tab·읽기 순서 일치 (${first === 'table' ? '배선표' : '그림'} 먼저)`, o.dom === first && o.seen === first && o.down &&
      o.stops.filter(s => s === 'table').length >= 4 && (!o.stops.includes('stage') || o.stops[0] === first), JSON.stringify(o));
  }
  await evaluate(`document.querySelector('#robot-supermini tr[data-wire="sda"]').focus()`);
  await send('Emulation.setDeviceMetricsOverride', { width: 320, height: 700, deviceScaleFactor: 1, mobile: true });
  await sleep(200);
  check('C3 배선표가 자리를 옮겨도 초점 유지', await evaluate(`document.activeElement?.dataset.wire === 'sda'`));
  // 초점 행이 680px 경계를 넘어도 고정 헤더 아래 화면 안에 남는다. 직접 다른 곳으로 스크롤했으면 끌고 오지 않는다
  const rowSeen = () => evaluate(`(() => { const e = document.activeElement, r = e.getBoundingClientRect(), h = document.querySelector('.top'), top = getComputedStyle(h).position === 'sticky' ? h.getBoundingClientRect().bottom : 0;
    return { wire: e.dataset.wire, top: Math.round(r.top), bottom: Math.round(r.bottom), header: Math.round(top), ok: r.top >= top && r.bottom <= innerHeight }; })()`);
  const resize = async width => { await send('Emulation.setDeviceMetricsOverride', { width, height: 700, deviceScaleFactor: 1, mobile: false }); await sleep(400); };
  for (const wire of ['gnd', 'sck']) {
    await resize(700);
    await evaluate(`(() => { const r = document.querySelector('#robot-supermini tr[data-wire="${wire}"]'); document.activeElement.blur(); r.focus(); r.scrollIntoView({ block: 'center' }); })()`);
    await sleep(400);
    for (const width of [660, 700, 390, 1280]) {
      await resize(width);
      const seen = await rowSeen();
      check(`C3 배선표 ${wire} 행: 폭 ${width}px 로 바뀌어도 초점 행이 화면 안`, seen.wire === wire && seen.ok, JSON.stringify(seen));
    }
  }
  // 마우스 휠은 실제 입력으로 보낸다 (scrollTo 는 사용자의 입력이 아니다)
  const wheelTop = async () => { for (let i = 0; i < 30 && await evaluate('scrollY') > 0; i++) { await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 300, y: 400, deltaX: 0, deltaY: -1500 }); await sleep(16); } };
  const quick = async width => { await send('Emulation.setDeviceMetricsOverride', { width, height: 700, deviceScaleFactor: 1, mobile: false }); await sleep(30); };
  const readRow = async width => { await resize(width); await evaluate(`(() => { const r = document.querySelector('#robot-supermini tr[data-wire="sck"]'); document.activeElement.blur(); r.focus(); r.scrollIntoView({ block: 'center', behavior: 'instant' }); })()`); await sleep(400); };
  for (const [from, near, ...rest] of [[700, 690, 680, 690, 680], [660, 670, 681, 670, 681]]) {
    await readRow(from);
    await quick(near);   // 폭을 바꾼 직후(250ms 안) 곧바로 휠로 맨 위까지
    await wheelTop();
    const before = await evaluate('scrollY');
    const ys = [];
    for (const width of rest) { await quick(width); ys.push(await evaluate('scrollY')); }
    await sleep(400); ys.push(await evaluate('scrollY'));
    check(`C3 배선표: ${from}→${near}px 직후 휠로 떠나면 경계를 연달아 넘어도(${rest.join('→')}) 그 자리 유지`, before === 0 && ys.every(y => y === 0) && await evaluate(`document.activeElement?.dataset.wire === 'sck'`), JSON.stringify({ before, ys }));
    // 떠나지 않았으면 같은 연속 리사이즈에서도 읽던 행을 따라간다
    await readRow(from);
    for (const width of [near, ...rest]) await quick(width);
    await sleep(400);
    const seen = await rowSeen();
    check(`C3 배선표: 휠 없이 ${[from, near, ...rest].join('→')}px 로 연달아 바꾸면 초점 행이 화면 안`, seen.wire === 'sck' && seen.ok, JSON.stringify(seen));
  }
  // 조금 굴려 행이 아직 보이면 떠난 것이 아니다: 굴린 직후 경계를 넘어도 행을 따라간다
  for (const path of [[700, 680], [660, 681], [700, 690, 680], [660, 670, 681]]) for (const deltaY of [-45, 45]) {
    await readRow(path[0]);
    for (const width of path.slice(1, -1)) await quick(width);
    const y = await evaluate('scrollY');
    await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 300, y: 400, deltaX: 0, deltaY });
    await sleep(60);
    const moved = await evaluate('scrollY') - y, still = await rowSeen();
    await resize(path.at(-1));
    const seen = await rowSeen();
    check(`C3 배선표: 휠 ${deltaY}px 뒤 행이 보이는 채로 ${path.join('→')}px 로 넘으면 초점 행이 화면 안`, moved * deltaY > 0 && still.ok && seen.wire === 'sck' && seen.ok, JSON.stringify({ moved, still, seen }));
  }
  await readRow(700);
  await wheelTop();
  await sleep(400);
  await resize(660);
  check('C3 배선표를 떠나 직접 스크롤한 뒤에는 폭이 바뀌어도 화면을 되돌리지 않음', await evaluate(`scrollY < 200 && document.activeElement?.dataset.wire === 'sck'`), String(await evaluate('scrollY')));
  await send('Emulation.setDeviceMetricsOverride', { width: 320, height: 700, deviceScaleFactor: 1, mobile: true });
  await sleep(200);
  const c3CodeScroll = await evaluate(`(() => {
    const pre = document.querySelector('#robot-supermini-code pre');
    pre.scrollLeft = 40;
    const ok = getComputedStyle(pre).overflowX === 'auto' && pre.scrollWidth > pre.clientWidth && pre.scrollLeft > 0;
    pre.scrollLeft = 0;
    return ok && document.documentElement.scrollWidth <= innerWidth;
  })()`);
  await evaluate(`document.querySelector('#robot-supermini [data-c3-mode="alt"]').click()`);
  check('320px C3 SuperMini 배선도 초점·코드 가로 스크롤과 화면 폭', c3MobileFocus && c3CodeScroll && await evaluate(`document.documentElement.scrollWidth <= innerWidth`));
  await evaluate(`document.querySelector('#robot-supermini [data-c3-mode="def"]').click()`);
  await go('#robot/model');
  await send('Emulation.setTouchEmulationEnabled', { enabled: true });
  const touch = await evaluate(`(() => { const r = document.querySelector('.model-stage').getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; })()`);
  const rotation = () => evaluate(`document.querySelector('.model-world').style.transform`);
  const initial = await rotation();
  await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [touch] });
  await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...touch, x: touch.x + 65 }] });
  await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await sleep(200);
  check('모바일 터치로 모델 회전', await rotation() !== initial);
  await shot('mobile-robot-rotated', false);
  await send('Emulation.setTouchEmulationEnabled', { enabled: false });
  await stopG();
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });

  // 수련장 · 배선도
  await go('#guides/oled', true);
  await sleep(300);
  check('수련장 레슨으로 바로 이동', await evaluate(`document.activeElement?.id`) === 'lesson-oled');
  check('예제 코드 6개', await evaluate(`document.querySelectorAll('.lesson pre').length`) === 6);
  await go('#pinout', true);
  check('배선도: 사용 핀 표시 (I2C 2 · SPI 5 · 터치 1)', await evaluate(`document.querySelectorAll('.pin .pin-use').length`) === 8);
  check('배선도: 플래시 핀 6개 금지 표시', await evaluate(`document.querySelectorAll('.pin.f-danger').length`) === 6);

  check('배선도: 주의 표시는 터치 배선 색과 다르고 글자(!)로도 구분', await evaluate(`(() => {
    const bg = e => getComputedStyle(e).backgroundColor, gold = bg(document.querySelector('.pin.c-gold .pin-use'));
    const warn = [...document.querySelectorAll('.pin-flag')].filter(e => e.textContent.trim() === '!');
    return warn.length > 5 && warn.every(e => bg(e) !== gold) && [...document.querySelectorAll('.legend')].some(l => l.textContent.includes('주의'));
  })()`));
  for (const width of [1280, 768, 390]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 600 });
    await sleep(200);
    const p = await evaluate(`(() => { const y = e => e.getBoundingClientRect().top, sides = [...document.querySelectorAll('.pinmap .pin-side')];
      return { first: y(document.querySelector('main table')) < y(document.querySelector('.pinmap')) && !!(document.querySelector('main table').compareDocumentPosition(document.querySelector('.pinmap')) & 4),
        sides: sides.filter(e => e.getClientRects().length).map(e => e.firstChild.textContent.trim()).join() }; })()`);
    check(`[${width}] 배선도: 쓰는 핀 표가 핀맵보다 먼저${width <= 860 ? ', 왼쪽·오른쪽 줄 제목' : ''}`, p.first && (width > 860 || p.sides === '왼쪽 줄,오른쪽 줄'), JSON.stringify(p));
  }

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
