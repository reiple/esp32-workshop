/* ESP32 Toy 포털: 해시 라우팅 단일 페이지. 데이터는 data.js, 그림은 pixel.js */
(function () {
  'use strict';
  const T = window.TOY, P = window.Pixel;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const won = n => n.toLocaleString('ko-KR') + '원';
  const ext = (url, label, cls = '') => `<a class="ext${cls && ' ' + cls}" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} <span aria-hidden="true">↗</span></a>`;

  const MENUS = [
    { id: 'robot', name: '첫번째 로봇', code: 'CHALLENGE 01', desc: '터치로 표정을 바꾸는 탁상 로봇' },
    { id: 'm5stack', name: 'M5Stack 도전', code: 'CHALLENGE 02', desc: 'CoreS3 SE 음성·터치 프로젝트 3선' },
    { id: 'openglass', name: 'OpenGlass AI 안경 클립', code: 'CHALLENGE 03', desc: '안경 옆 카메라로 찍고 iPhone 이어폰으로 답 듣기' },
    { id: 'muse-cores3', name: 'CoreS3 SE Muse Gadgets', code: 'CHALLENGE 04', icon: 'm5stack', desc: '납땜 없이 설치하고 한국어 음성 입력과 한글 자막 확인' },
    { id: 'home', name: '작업실', desc: '오늘의 퀘스트와 공방 현황' },
    { id: 'quests', name: '퀘스트', desc: '프로젝트별 제작 단계와 준비물' },
    { id: 'inventory', name: '부품창고', desc: '보유 · 배송 대기 · 출력 요청 부품' },
    { id: 'people', name: '주요 인물', desc: '공방을 돕는 장인과 동료들' },
    { id: 'pinout', name: '배선도', desc: 'DevKitC V4 핀맵과 모듈 연결' },
    { id: 'guides', name: '수련장', desc: '개발 환경 준비와 예제 코드' },
    { id: 'roadmap', name: '월드맵', desc: '챕터별 진행 지도' },
    { id: 'log', name: '개발일지', desc: '주문 · 수령 · 작업 기록' },
    { id: 'links', name: '자료실', desc: '공식 문서와 라이브러리' },
    { id: 'gallery', name: '갤러리', desc: '날짜별 작업 결과물 사진과 영상' }
  ];
  const menu = id => MENUS.find(m => m.id === id);
  /* 상단 메뉴: 그룹(펼침 메뉴)과 단독 메뉴 */
  const NAV = [
    { group: 'workshop', name: '작업실', icon: 'home', items: ['home', 'inventory', 'pinout', 'log', 'links'] },
    { group: 'journal', name: '모험', icon: 'roadmap', items: ['quests', 'guides', 'roadmap'] },
    { group: 'challenges', name: '도전 과제', icon: 'robot', items: ['robot', 'm5stack', 'openglass', 'muse-cores3'] },
    { route: 'people' },
    { route: 'gallery' }
  ];
  const navLabel = id => id === 'home' ? '작업실 홈' : menu(id).name;

  /* ---------- 방문자 개인 체크 (이 브라우저의 localStorage) ---------- */
  const STORE = 'esp32toy.progress.v1';
  let done = {}, canSave = true;
  try {
    done = JSON.parse(localStorage.getItem(STORE) || 'null');
    if (!done) {
      done = {};
      // 이전 단일 파일 버전(키 toy1, "퀘스트번호-단계") 기록을 옮겨 온다
      const old = JSON.parse(localStorage.getItem('toy1') || '{}');
      for (const k in old) {
        const [qi, si] = k.split('-').map(Number);
        if (old[k] && T.quests[qi]) done[T.quests[qi].id + '-' + si] = true;
      }
    }
  } catch { done = {}; }
  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(done)); }
    catch { canSave = false; }
  }

  const sum = count => T.quests.reduce((n, q) => n + count(q), 0);
  const totalSteps = sum(q => q.steps.length);
  // 개인 체크: 이 브라우저에서만 보인다
  const myDone = q => q.steps.filter((_, j) => done[q.id + '-' + j]).length;
  // 공방 진행도: data.js 의 record. 누구에게나 같다
  const recordOf = (q, j) => q.record.find(r => r.step === j);
  const questDone = q => q.steps.filter((_, j) => recordOf(q, j)).length;
  const questClear = q => questDone(q) === q.steps.length;
  const partById = id => T.parts.find(p => p.id === id);
  /* 도착 예정일은 아직 받지 않은 부품에만 보여 준다. 받은 뒤에도 Notion 에는 날짜가 남아 있다 */
  const etaOf = p => p.status === 'owned' ? '' : p.eta || '';
  const partsOf = q => T.parts.filter(p => p.quests.includes(q.id));

  // 공방의 다음 할 일: 이미 시작한 퀘스트가 있으면 그것부터 잇는다
  function nextQuest() {
    const open = T.quests.filter(q => !questClear(q)), q = open.find(x => questDone(x)) || open[0];
    return q ? { q, step: q.steps.find((_, j) => !recordOf(q, j)) } : null;
  }

  /* ---------- 공통 조각 ---------- */
  const statusBadge = s => `<span class="badge c-${T.status[s].color}">${esc(T.status[s].label)}</span>`;
  const bar = (value, max, label) =>
    `<div class="bar" role="progressbar" aria-label="${esc(label)}" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${value}"><span style="width:${max ? Math.round(value / max * 100) : 0}%"></span></div>`;
  // 제목 위 작은 글씨는 정보가 있을 때만: 도전 과제 번호, 또는 이 화면이 속한 메뉴 묶음
  const kicker = m => m.code || NAV.find(n => n.items?.includes(m.id))?.name || '';
  // 단계 맨 위 상자: 무엇을 하고, 무엇이 되면 끝인지 (첫번째 로봇 · OpenGlass)
  const stepTodo = (next, finish) => `<dl class="todo"><div><dt>다음 할 일</dt><dd>${next}</dd></div><div><dt>완료 기준</dt><dd>${finish}</dd></div></dl>`;
  const pageHead = (m, lead) =>
    `<header class="page-head">${kicker(m) ? `<p class="eyebrow">${esc(kicker(m))}</p>` : ''}<h1 tabindex="-1">${esc(m.name)}</h1>${lead ? `<p class="lead">${lead}</p>` : ''}</header>`;

  /* ---------- 작업실 (홈) ---------- */
  // 최근 결과물 하나. 갤러리가 비어 있으면 자리를 비워 두지 않고 나머지를 넓게 쓴다
  function latestShot() {
    const g = T.gallery[0], still = g && (g.image || g.poster);
    if (!g) return '';
    return `
  <section class="latest">
    <div class="section-head"><h2>최근 결과물</h2><a class="more" href="#gallery">갤러리 전체 →</a></div>
    <a class="panel latest-card" href="#gallery/${esc(g.id)}">
      ${still ? `<img src="media/${esc(still)}" alt="" decoding="async">` : ''}
      <span><small class="date">${dayLabel(g.date)}</small><b>${esc(g.title)}</b></span>
    </a>
  </section>`;
  }
  function home() {
    const next = nextQuest(), d = sum(questDone), mine = sum(myDone), lv = 1 + Math.floor(d / 3);
    const shipping = T.parts.filter(p => p.status === 'shipping'), shot = latestShot();
    const talk = next
      ? `어서 오세요, 모험가님! 공방은 지금 <em>${esc(next.q.name)}</em>에 도전하고 있어요. 다음 할 일은 “${esc(next.step)}”예요.`
      : '공방의 모든 퀘스트를 끝냈어요! 갤러리에서 결과물을 구경해 보세요.';
    return `
<section class="hero">
  <canvas class="scene" data-scene aria-hidden="true"></canvas>
  <div class="hero-intro">
    <p class="eyebrow">✦ ESP32 TOY</p>
    <h1 tabindex="-1">도트 공방</h1>
    <div class="dialog"><canvas class="sprite face" data-mascot aria-hidden="true"></canvas><p><b>TOY-BOT</b>${talk}</p></div>
    <div class="actions">
      <a class="btn btn-gold" href="#quests${next ? '/' + next.q.id : ''}">▶ 퀘스트 보기</a>
      <a class="btn" href="#inventory">부품창고 열기</a>
    </div>
  </div>
</section>

<section class="player panel" aria-label="공방 진행도">
  <p class="lv">Lv.${lv} <small>견습 메이커</small></p>
  <div class="exp"><div class="exp-label"><span>공방 진행도</span><span>${d} / ${totalSteps} 단계</span></div>${bar(d, totalSteps, '공방 진행도')}
    <p class="my-checks">이 브라우저의 체크 ${mine} / ${totalSteps} · 나에게만 보입니다</p></div>
  <p class="lv">${T.quests.filter(questClear).length} / ${T.quests.length} <small>퀘스트 완료</small></p>
</section>

<div class="home-top${shot ? '' : ' no-shot'}">${shot}
  <section class="home-challenges">
    <div class="section-head"><h2>도전 과제</h2></div>
    <div class="tiles">
      ${NAV.find(n => n.group === 'challenges').items.map(menu).map(m => `
      <a class="tile panel" href="#${m.id}">
        <canvas class="sprite" data-menu="${m.icon || m.id}" aria-hidden="true"></canvas>
        <span><b>${esc(m.name)}</b><small>${esc(m.desc)}</small></span>
      </a>`).join('')}
    </div>
  </section>
  <section class="home-log">
    <div class="section-head"><h2>최근 기록</h2><a class="more" href="#log">개발일지 전체 →</a></div>
    <div class="panel">${T.log.slice(0, 3).map(logRow).join('')}</div>
  </section>
</div>

<div class="section-head"><h2>부품창고</h2><a class="more" href="#inventory">전체 보기 →</a></div>
<section class="stats">
  ${Object.entries(T.status).map(([k, s]) => `
  <a class="stat panel" href="#inventory/${k}">
    <span class="rank c-${s.color}" aria-hidden="true">${s.rank}</span>
    <span><small>${esc(s.label)}</small><b>${T.parts.filter(p => p.status === k).length}</b> 항목</span>
  </a>`).join('')}
</section>
${shipping.length ? `
<section class="panel incoming">
  <h2>도착 예정</h2>
  ${shipping.map(p => `
  <div class="line row"><span><b>${esc(p.name)}</b><small class="block">${esc(p.spec)}</small></span><span class="badge c-gold">${esc(p.eta || '미정')}</span></div>`).join('')}
</section>` : ''}

<div class="section-head"><h2>바로가기</h2></div>
<nav class="shortcuts" aria-label="바로가기">
  ${['quests', 'guides', 'roadmap', 'pinout', 'log', 'links', 'people', 'gallery'].map(menu).map(m => `
  <a class="panel" href="#${m.id}"><canvas class="sprite" data-menu="${m.id}" aria-hidden="true"></canvas><span>${esc(m.name)}</span></a>`).join('')}
</nav>`;
  }

  /* ---------- 퀘스트 ---------- */
  function questCard(q, i) {
    const n = questDone(q), mine = myDone(q), parts = partsOf(q), missing = parts.filter(p => p.status !== 'owned');
    return `
<article class="panel quest${questClear(q) ? ' cleared' : ''}" id="quest-${q.id}" data-quest="${q.id}">
  <div class="row"><p class="eyebrow">QUEST 0${i + 1} · ${esc(q.tag)}</p>${questClear(q) ? '<span class="badge c-mint">CLEAR</span>' : ''}</div>
  <h2>${esc(q.name)}</h2>
  <p>${esc(q.summary)}</p>
  <div class="exp-label"><span>공방 진행도</span><span class="q-public">${n} / ${q.steps.length}</span></div>
  ${bar(n, q.steps.length, q.name + ' 공방 진행도')}
  <ol class="steps">
    ${q.steps.map((s, j) => { const r = recordOf(q, j); return `
    <li><label class="check"><input type="checkbox" data-step="${q.id}-${j}" ${done[q.id + '-' + j] ? 'checked' : ''}><span>${esc(s)}</span></label>${r
      ? `<p class="proof"><span class="badge c-mint">공방 완료</span> <a href="${esc(r.href)}">${esc(r.date)} ${esc(r.source)}</a></p>` : ''}</li>`; }).join('')}
  </ol>
  <p class="my-checks">이 브라우저의 체크 <span class="q-count">${mine} / ${q.steps.length}</span></p>
  <details>
    <summary>준비물 ${parts.length}종${missing.length ? ` · <span class="warn-text">미보유 ${missing.length}</span>` : ''}</summary>
    <ul class="req">${parts.map(p => `<li><span>${esc(p.name)}</span>${statusBadge(p.status)}</li>`).join('') || '<li>등록된 준비물이 없습니다.</li>'}</ul>
    <a class="more" href="#inventory/q-${q.id}">부품창고에서 보기 →</a>
  </details>
  ${parts.filter(x => x.status === 'printing' && crafter(x)).map(x => `<p class="fine npc-note">${esc(x.name)}: <a href="#people/${esc(crafter(x).id)}">${esc(crafter(x).name)}</a>께 출력 의뢰 중</p>`).join('')}
  ${q.guide ? `<a class="more block" href="#guides/${q.guide}">관련 수련 보기 →</a>` : ''}
  ${(() => { const g = T.gallery.filter(x => x.quest === q.id); return g.length ? `<a class="more block q-result" href="#gallery/${esc(g[0].id)}">결과물 ${g.length}개 보기 →</a>` : ''; })()}
</article>`;
  }
  function quests(sub) {
    return pageHead(menu('quests'), '공방 진행도는 갤러리와 개발일지에 기록이 있는 단계만 셉니다. 네모 칸은 따라 하면서 쓰는 개인 체크이며 이 브라우저에만 저장됩니다.') +
      `<section class="grid g3">${T.quests.map(questCard).join('')}</section>`;
  }

  /* ---------- 부품창고 ---------- */
  // 갤러리 사진은 이 포스터에만 맞춘 구도다. 영상 교체 시 다른 사진을 확대하지 않는다.
  const poster = '2026-12-12-face-530f9352.jpg';
  const workshop = '<a href="#gallery">공방 갤러리 · 12/12 표정 표시</a>';
  const photos = new Map([
    ['devkitc', { crop: 'devkit', note: '공방의 USB-C 보드입니다. 세부 리비전은 미확인입니다.' }],
    ['oled-i2c', { crop: 'oled', note: '공방의 4핀 OLED입니다. LINJIN 상표는 확인되지 않습니다.' }],
    ['oled-i2c-2', { crop: 'oled', note: '먼저 사용한 4핀 OLED입니다. 추가 구매분은 외형이 다를 수 있습니다.' }],
    ['breadboard', { crop: 'bread', note: '공방에서 배선한 브레드보드입니다. 키트 구성 중 일부입니다.' }],
    ['ttp223', { src: 'assets/robot/touch.jpg', note: '빨간색 1채널 TTP223입니다. H398 모델 여부는 미확인입니다.',
      credit: ext('https://github.com/mcauser/micropython-ttp223/blob/master/docs/demo.jpg', 'Mike Causer') +
        ' · <a href="assets/robot/touch-license.txt" target="_blank" rel="noopener">MIT</a> · 자르기 및 원근 보정' }],
    ['beamsplitter', { src: 'assets/parts/beamsplitter.webp', note: '외형 참고용 편광 큐브입니다. 사진 속 제품의 분할비와 크기는 구매 규격과 다를 수 있습니다.',
      credit: ext('https://commons.wikimedia.org/wiki/File:Optical-beam-splitter_big.jpg', 'Geek3') +
        ' · ' + ext('https://creativecommons.org/licenses/by-sa/4.0/', 'CC BY-SA 4.0') + ' · 축소 및 WebP 변환, 동일 조건 배포' }],
    ['oled-btn', { src: 'assets/parts/oled-btn.webp', thumbnail: 'Robiz',
      page: 'https://robiz.net/en-gb/lcd/096oledblue4button',
      note: '화면 오른쪽에 버튼 4개가 있는 모듈 예시입니다. 구매품의 칩은 미확인입니다.' }],
    ['oled-spi', { src: 'assets/parts/oled-spi.webp', page: 'https://kuongshun.com/products/blue-spi-oled-lcd-module',
      note: '상단에 핀 7개가 있는 0.96인치 GMS096A 예시입니다. 구매품과 핀 순서가 다를 수 있습니다.',
      credit: ext('https://github.com/NelisW/myOpenHab/blob/f140112fcbc5798d7e2d19200d96bcd91318a98d/docs/808-GMS096A-OLED-SD1306.md', 'NelisW') +
        ' · ' + ext('https://creativecommons.org/publicdomain/zero/1.0/', 'CC0') }],
    ['amoled-s3', { src: 'assets/parts/amoled-s3.webp', page: 'https://www.waveshare.com/ESP32-S3-Touch-AMOLED-1.64.htm',
      note: 'Waveshare 1.64인치 터치 보드에 테스트 패턴을 띄운 모습입니다.',
      credit: ext('https://github.com/melastmohican/rust-waveshare-esp32s3-touch-amoled164-examples/tree/a2b5f30798be9ff6b8d2b3da4febfa418571178d', 'melastmohican') +
        ' · ' + ext('assets/parts/amoled-license.txt', 'MIT') }],
    ['bobo-case', { src: 'assets/parts/bobo-case.webp', thumbnail: 'PR-TECH',
      page: 'https://makerworld.com/en/models/2894614',
      pageLabel: 'PR-TECH · MakerWorld 원본 모델',
      gallery: 'https://esp32.reiden.net/#gallery/2026-12-22-bobo-oled',
      note: '검은색 BOBO 3.0 출력 예시입니다. C3 Super Mini용으로 설계돼 DevKitC 호환 여부는 미확인입니다.' }],
    ['wroom-case', { src: 'assets/parts/wroom-case.webp', thumbnail: 'Gagarin',
      page: 'https://makerworld.com/en/models/1999565',
      note: 'OLED 창과 버튼 구멍이 있는 출력 예시입니다. 실제 케이스 색상은 다를 수 있습니다.' }],
    ['m5-cores3-se', { src: 'assets/parts/m5-cores3-se.webp', page: 'https://shop.m5stack.com/products/m5stack-cores3-se-iot-controller-w-o-battery-bottom',
      note: 'CoreS3 SE 기상 관측 프로젝트의 정면 사진입니다. 구매 구성에는 배터리 베이스가 없습니다.',
      credit: ext('https://github.com/navarrerock/MeteoStation/blob/264c090d79b97caec62a4201ccfe0cd2bb9de217/images/2.jpg', 'navarrerock') +
        ' · ' + ext('assets/parts/m5-license.txt', 'MIT') + ' · 자르기' }]
  ]);
  const pageLabel = photo => photo.pageLabel || (photo.thumbnail ? photo.thumbnail + ' 원본 보기' : '제품 보기');
  // 상세 창 아래쪽 버튼. 갈 곳이 사진 설명의 페이지뿐이면 그 링크를 버튼으로 올려 닫기만 남지 않게 한다
  function itemLinks(part) {
    const photo = photos.get(part.id);
    const links = [
      photo?.gallery && [photo.gallery, '장착 사진 · 갤러리'],
      part.url && part.url !== photo?.page && part.url !== photo?.gallery && [part.url, part.urlLabel || part.source + '에서 보기']
    ].filter(Boolean);
    return links.length || !photo?.page ? links : [[photo.page, pageLabel(photo)]];
  }
  function partPhoto(part, detail = false) {
    const photo = photos.get(part.id);
    const src = photo?.crop
      ? (T.gallery.some(g => g.poster === poster) ? 'media/' + poster : '')
      : photo?.src;
    // 버튼으로 올린 주소는 사진 설명에서 되풀이하지 않고 출처 이름만 남긴다
    const page = !detail || !photo?.page ? ''
      : !itemLinks(part).some(([url]) => url === photo.page) ? ext(photo.page, pageLabel(photo))
      : photo.thumbnail ? '사진 출처 · ' + esc(photo.thumbnail) : '';
    const info = detail && photo ? `<span class="photo-info">${esc(photo.note)}<br>
      ${src ? photo.credit || (photo.crop ? workshop : '') : ''}
      ${page}</span>` : '';
    const frame = src ? `<span class="photo-frame${photo.thumbnail ? ' thumb' : ''}"><img class="${photo.crop || ''}" alt="" src="${src}"></span>
      <span class="photo-label">참고 사진${photo.thumbnail ? ' · ' + esc(photo.thumbnail) : ''}</span>` : '<span class="photo-frame missing">사진 미등록</span>';
    return `<span class="part-photo">${frame}${info}</span>`;
  }
  document.addEventListener('error', event => {
    const frame = event.target.closest?.('.photo-frame');
    if (!frame) return;
    frame.classList.add('missing');
    frame.textContent = '사진 불러오기 실패';
    const label = frame.nextElementSibling;
    if (label?.matches('.photo-label')) label.remove();
  }, true);
  const inv = { q: '', status: '', cat: '', quest: '' };
  function inventory(sub) {
    inv.q = ''; inv.cat = '';
    inv.status = T.status[sub] ? sub : '';
    inv.quest = sub && sub.startsWith('q-') && T.quests.some(q => 'q-' + q.id === sub) ? sub.slice(2) : '';
    const statusChips = [['', '전체']].concat(Object.entries(T.status).map(([k, s]) => [k, s.label]));
    return pageHead(menu('inventory'), '보유한 부품, 배송을 기다리는 부품, 3D 출력을 요청한 케이스를 한곳에서 관리합니다.') + `
<section class="panel toolbar" aria-label="부품 검색과 분류">
  <input type="search" id="inv-q" placeholder="부품명, 규격, 구매처 검색" aria-label="부품 검색" autocomplete="off">
  <div class="chips" role="group" aria-label="상태">
    ${statusChips.map(([k, l]) => `<button type="button" class="chip" data-status="${k}" aria-pressed="${inv.status === k}">${esc(l)} <small>${k ? T.parts.filter(p => p.status === k).length : T.parts.length}</small></button>`).join('')}
  </div>
  <select id="inv-cat" aria-label="분류">
    <option value="">모든 분류</option>
    ${Object.entries(T.categories).map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('')}
  </select>
  <select id="inv-quest" aria-label="퀘스트">
    <option value="">모든 퀘스트</option>
    ${T.quests.map(q => `<option value="${q.id}"${inv.quest === q.id ? ' selected' : ''}>${esc(q.name)}</option>`).join('')}
  </select>
</section>
<p class="count" id="inv-count" aria-live="polite"></p>
<section class="slots" id="inv-grid"></section>
<p class="fine" id="inv-source">부품 정보: ${esc(sourceLabel())}${T.sync ? ' · Notion 기록을 자동으로 반영합니다' : ''} · 구매처 링크는 새 탭에서 열립니다.</p>
<dialog id="item-dialog" aria-labelledby="item-title"></dialog>`;
  }
  function filterParts() {
    const q = inv.q.trim().toLowerCase();
    return T.parts.filter(p =>
      (!inv.status || p.status === inv.status) &&
      (!inv.cat || p.category === inv.cat) &&
      (!inv.quest || p.quests.includes(inv.quest)) &&
      (!q || [p.name, p.spec, p.note, p.source, T.categories[p.category]].join(' ').toLowerCase().includes(q)));
  }
  const inventoryHash = () => '#inventory' + (inv.status ? '/' + inv.status : inv.quest ? '/q-' + inv.quest : '');
  function drawInventory(keepHash = false) {
    const list = filterParts(), grid = $('#inv-grid');
    if (!grid) return;
    $('#inv-count').textContent = `${list.length}개 항목 / 전체 ${T.parts.length}개`;
    grid.innerHTML = list.length ? list.map(p => `
<button type="button" class="slot c-${T.status[p.status].color}${p.status === 'owned' ? ' is-owned' : ''}" data-item-id="${esc(p.id)}" aria-haspopup="dialog">
  <span class="rank c-${T.status[p.status].color}" aria-hidden="true">${T.status[p.status].rank}</span>
  ${partPhoto(p)}
  <span class="slot-name">${esc(p.name)}</span>
  <span class="slot-meta">${esc(T.categories[p.category])} · ${esc(T.status[p.status].label)}${etaOf(p) ? ' · ' + esc(etaOf(p)) : ''}</span>
</button>`).join('') : '<p class="empty panel">조건에 맞는 부품이 없습니다. 검색어나 필터를 바꿔 보세요.</p>';
    $$('.chip', document).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.status === inv.status)));
    hydrate(grid);
    if (!keepHash) {
      const hash = inventoryHash();
      if (location.hash !== hash) history.replaceState(null, '', hash);
    }
  }
  function openItem(id) {
    const p = partById(id), dlg = $('#item-dialog');
    if (!p || !dlg) return;
    const s = T.status[p.status];
    const rows = [
      ['분류', T.categories[p.category]], ['규격', p.spec], ['메모', p.note],
      ['도착 예정', etaOf(p)], ['가격', p.price ? won(p.price) : ''], ['구매처', p.source]
    ].filter(r => r[1]);
    const qs = T.quests.filter(q => p.quests.includes(q.id));
    // 바로 갈 곳이 먼저, 닫기는 마지막. 첫 번째 링크만 금색 주 버튼으로 강조한다
    const links = itemLinks(p).map(([url, label], i) => ext(url, label, i ? 'btn' : 'btn btn-gold'));
    dlg.innerHTML = `
<div class="dialog-body">
  <div class="item-head">
    <div><span class="badge c-${s.color}">RANK ${s.rank} · ${esc(s.label)}</span><h2 id="item-title" tabindex="-1">${esc(p.name)}</h2></div>
  </div>
  ${partPhoto(p, true)}
  <dl class="specs">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
  ${crafter(p) ? `<div class="item-group"><p class="eyebrow">제작</p><p><a class="more" href="#people/${esc(crafter(p).id)}">${esc(crafter(p).name)} · ${esc(crafter(p).title)}</a>${p.status === 'printing' ? ' 께 출력 의뢰 중' : ''}</p></div>` : ''}
  <div class="item-group"><p class="eyebrow">사용하는 퀘스트</p>
  <p>${qs.length ? qs.map(q => `<a class="more" href="#quests/${q.id}">${esc(q.name)}</a>`).join(' · ') : '아직 배정된 퀘스트가 없습니다.'}</p></div>
  <div class="actions">
    ${links.join('\n    ')}
    <button type="button" class="btn" data-close>닫기</button>
  </div>
</div>`;
    hydrate(dlg);
    delete dlg.dataset.navigating;
    const itemHash = '#inventory/item-' + p.id;
    if (location.hash !== itemHash) history.replaceState(null, '', itemHash);
    if (!dlg.open) dlg.showModal();
    // 기본값은 첫 링크에 초점이 가서 점선 테두리가 설명 글을 덮는다. 제목부터 읽히게 한다
    $('#item-title', dlg).focus({ preventScroll: true });
  }

  /* ---------- 주요 인물 ---------- */
  const JOB = { printing: ['제작 대기', 'violet'], shipping: ['배송 중', 'gold'], owned: ['완성 · 수령', 'mint'] };
  const job = status => Object.hasOwn(JOB, status) ? JOB[status] : ['상태 확인 필요', 'gold'];
  const crafter = part => (T.people || []).find(p => p.crafts && p.crafts.category === part.category);
  const jobsOf = person => T.parts.filter(x => x.category === person.crafts.category);
  function personCard(p) {
    const jobs = jobsOf(p), cat = T.categories[p.crafts.category];
    const count = s => jobs.filter(j => j.status === s).length;
    return `
<article class="panel person" id="person-${esc(p.id)}" tabindex="-1">
  <div class="person-top">
    <figure class="portrait">
      <canvas class="sprite" data-portrait="${esc(p.portrait)}" role="img" aria-label="${esc(p.name)}의 상상 초상화"></canvas>
      <figcaption>상상으로 그린 초상화</figcaption>
    </figure>
    <div class="person-info">
      <p class="eyebrow">NPC · ${esc(p.role)}</p>
      <h2 class="person-name">${esc(p.name)}</h2>
      <span class="badge c-violet">${esc(p.title)}</span>
      <dl class="specs">
        <dt>직업</dt><dd>${esc(p.title)}</dd>
        <dt>거처</dt><dd>${esc(p.home)}</dd>
        <dt>맡은 일</dt><dd>부품창고의 ‘${esc(cat)}’ 출력 의뢰</dd>
      </dl>
      <div class="dialog"><canvas class="sprite printer-icon" data-printer aria-hidden="true"></canvas><p><b>${esc(p.name)}</b>“${esc(p.quote)}”</p></div>
    </div>
  </div>
  <div class="split person-body">
    <section>
      <h3>소개</h3>
      ${p.intro.map(t => `<p>${esc(t)}</p>`).join('')}
      <h3>특기</h3>
      <ul class="skills">${p.skills.map(([n, d]) => `<li><span class="star" aria-hidden="true">★</span><b>${esc(n)}</b><small>${esc(d)}</small></li>`).join('')}</ul>
    </section>
    <section class="jobs">
      <div class="row"><h3>맡긴 의뢰</h3><span class="fine">제작 대기 ${count('printing')} · 완성 ${count('owned')}</span></div>
      <ul class="req">${jobs.map(j => `<li><span><canvas class="sprite mini" data-item="${esc(j.category)}" aria-hidden="true"></canvas>${esc(j.name)}</span><span class="badge c-${job(j.status)[1]}">${job(j.status)[0]}</span></li>`).join('') || '<li>아직 맡긴 의뢰가 없습니다.</li>'}</ul>
      <a class="more" href="#inventory/printing">부품창고에서 출력 요청 보기 →</a>
    </section>
  </div>
  <section class="howto">
    <h3>의뢰하는 법</h3>
    <ol class="bullets">
      <li>출력할 케이스 모델(예: MakerWorld의 BOBO 3.0)을 고릅니다.</li>
      <li>Notion <b>ESP32 부품창고</b>에 분류 ‘케이스’, 상태 ‘출력 요청’으로 행을 추가하고 링크를 적습니다. Notion 기록을 자동으로 반영하며, 동기화가 성공한 뒤 페이지를 새로 열면 이 목록에 나타납니다.</li>
      <li>${esc(p.name)}께 모델과 필요한 수량을 전달합니다.</li>
      <li>완성된 케이스를 받으면 상태를 ‘보유’로 바꿔 의뢰를 마무리합니다.</li>
    </ol>
  </section>
</article>`;
  }
  function people() {
    return pageHead(menu('people'), '공방의 모험을 함께하는 인물들입니다. 초상화는 실제 모습이 아니라 상상으로 그린 도트 일러스트입니다.') +
      (T.people || []).map(personCard).join('');
  }

  /* ---------- 갤러리 ---------- */
  const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
  const dayLabel = d => `${d.replace(/-/g, '.')} (${WEEK[new Date(d + 'T00:00:00Z').getUTCDay()]})`;
  const runtime = n => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
  function shotCard(g) {
    const q = g.quest && T.quests.find(x => x.id === g.quest);
    return `
<article class="panel shot${g.orientation === 'portrait' ? ' tall' : ''}" id="shot-${esc(g.id)}" tabindex="-1">
  <div class="screen">
    ${g.image
      ? `<img src="media/${esc(g.image)}" alt="${esc(g.title)}" loading="lazy" decoding="async">`
      : `<video controls playsinline preload="none" src="media/${esc(g.video)}"${g.poster ? ` poster="media/${esc(g.poster)}"` : ''} aria-label="${esc(g.title)} 영상"></video>`}
  </div>
  <div class="shot-info">
    <p class="eyebrow">${[q && 'QUEST · ' + esc(q.name), g.seconds && runtime(g.seconds)].filter(Boolean).join(' · ') || '결과물'}</p>
    <h3>${esc(g.title)}</h3>
    ${g.desc ? g.desc.split(/\n{2,}/).map(t => `<p>${esc(t)}</p>`).join('') : ''}
    ${g.image ? `<p><a class="more" href="media/${esc(g.image)}" aria-label="${esc(g.title)} 사진 크게 보기">사진 크게 보기 →</a></p>` : ''}
    ${q ? `<a class="more" href="#quests/${esc(q.id)}">퀘스트 보기 →</a>` : ''}
  </div>
</article>`;
  }
  // 세로 결과물 하나뿐인 날은 반 칸만 써서 다음 날짜와 나란히 놓는다
  const halfDay = shots => shots.length === 1 && shots[0].orientation === 'portrait';
  function gallery() {
    const days = [...new Set(T.gallery.map(g => g.date))];
    return pageHead(menu('gallery'), '작업 결과물을 날짜별로 모았습니다.') + (days.length
      ? `<div class="gallery-days">${days.map(d => [d, T.gallery.filter(g => g.date === d)]).map(([d, shots]) => `
<section class="gallery-day${halfDay(shots) ? ' half' : ''}">
  <h2 class="day-head"><span class="date">${dayLabel(d)}</span><small>${shots.length}개</small></h2>
  <div class="shots">${shots.map(shotCard).join('')}</div>
</section>`).join('')}</div>`
      : `<article class="panel empty"><h2>아직 올린 결과물이 없습니다</h2></article>`);
  }

  /* ---------- 배선도 ---------- */
  const LEFT = ['3V3', 'EN', 'GPIO36|VP', 'GPIO39|VN', 'GPIO34', 'GPIO35', 'GPIO32', 'GPIO33', 'GPIO25', 'GPIO26', 'GPIO27', 'GPIO14', 'GPIO12', 'GND', 'GPIO13', 'GPIO9|D2', 'GPIO10|D3', 'GPIO11|CMD', '5V'];
  const RIGHT = ['GND', 'GPIO23', 'GPIO22', 'GPIO1|TX', 'GPIO3|RX', 'GPIO21', 'GND', 'GPIO19', 'GPIO18', 'GPIO5', 'GPIO17', 'GPIO16', 'GPIO4', 'GPIO0', 'GPIO2', 'GPIO15', 'GPIO8|D1', 'GPIO7|D0', 'GPIO6|CLK'];
  function pinInfo(raw) {
    const [name, alias] = raw.split('|'), n = /^GPIO(\d+)$/.test(name) ? +name.slice(4) : -1;
    const uses = [];
    for (const w of T.wiring) for (const [mod, esp] of w.links) if (esp === name) uses.push({ w, mod });
    let flag = '', why = '';
    if (n >= 6 && n <= 11) { flag = 'danger'; why = '내장 플래시 전용 · 사용 금지'; }
    else if (n >= 34) { flag = 'info'; why = '입력 전용 · 내부 풀업 없음'; }
    else if ([0, 2, 5, 12, 15].includes(n)) { flag = 'warn'; why = '부팅 스트래핑 핀'; }
    else if (n === 1 || n === 3) { flag = 'info'; why = 'USB 시리얼(업로드·모니터)'; }
    else if (name === '5V') { flag = 'warn'; why = 'USB 5V · 3.3V 모듈에 연결 금지'; }
    return { name, alias, uses, flag, why };
  }
  function pinItem(raw, side) {
    const p = pinInfo(raw), power = ['3V3', 'GND', '5V'].includes(p.name);
    const use = p.uses.length ? p.uses.map(u => `${u.mod} · ${u.w.name.split(' · ')[0]}`).join(', ') : '';
    const color = p.uses.length ? (power ? 'power' : 'c-' + p.uses[0].w.color) : '';
    const tip = [use, p.why].filter(Boolean).join(' / ');
    return `<li class="pin ${side} ${color} ${p.flag ? 'f-' + p.flag : ''}"${tip ? ` title="${esc(tip)}"` : ''}>
  <span class="pin-name">${esc(p.name)}${p.alias ? ` <small>${esc(p.alias)}</small>` : ''}</span>
  ${p.uses.length && !power ? `<span class="pin-use">${esc(p.uses.map(u => u.mod).join('/'))}</span>` : p.flag && !power ? `<span class="pin-flag" aria-label="${esc(p.why)}">${p.flag === 'danger' ? '✕' : '!'}</span>` : ''}
</li>`;
  }
  function pinout() {
    return pageHead(menu('pinout'), 'ESP32 DevKitC V4 기준. 배선 전에 전원을 분리하고, 모듈에 인쇄된 핀 이름을 다시 확인하세요.') + `
<section class="grid g3">
  ${T.wiring.map(w => `
  <article class="panel wire c-${w.color}" id="wire-${w.id}">
    <h2>${esc(w.name)}</h2>
    <table><thead><tr><th>모듈</th><th></th><th>ESP32</th></tr></thead><tbody>
    ${w.links.map(([a, b]) => `<tr><td>${esc(a)}</td><td aria-hidden="true">→</td><td><b>${esc(b)}</b></td></tr>`).join('')}
    </tbody></table>
    ${w.note ? `<p class="fine">${esc(w.note)}</p>` : ''}
  </article>`).join('')}
</section>
<h2 class="section-title">DevKitC V4 핀맵</h2>
<div class="legend">
  ${T.wiring.map(w => `<span><i class="sw c-${w.color}"></i>${esc(w.name)}</span>`).join('')}
  <span><i class="sw power"></i>전원 (3V3 · GND)</span>
  <span><i class="pin-flag danger">✕</i>사용 금지</span><span><i class="pin-flag">!</i>주의</span>
</div>
<section class="panel pinmap" aria-label="DevKitC V4 핀맵">
  <div class="pin-col"><h3 class="pin-side">왼쪽 줄 <small>안테나 → USB-C</small></h3>
  <ul class="pins">${LEFT.map(r => pinItem(r, 'l')).join('')}</ul></div>
  <div class="board" aria-hidden="true">
    <div class="antenna">ANTENNA</div>
    <div class="module"><b>ESP32</b><small>WROOM-32E</small></div>
    <div class="btns"><span>EN</span><span>BOOT</span></div>
    <div class="usb">USB-C</div>
  </div>
  <div class="pin-col"><h3 class="pin-side">오른쪽 줄 <small>안테나 → USB-C</small></h3>
  <ul class="pins">${RIGHT.map(r => pinItem(r, 'r')).join('')}</ul></div>
</section>
<section class="panel">
  <h2>배선 주의 사항</h2>
  <ul class="bullets">
    <li>모든 모듈 전원은 <b>3V3</b>에서 받습니다. 3V3와 GND는 브레드보드 전원 레일에서 나눠 쓰세요.</li>
    <li><b>GPIO6~11</b>은 보드 내장 플래시가 쓰는 핀이라 연결하면 부팅이 멈춥니다.</li>
    <li><b>GPIO34~39</b>는 입력 전용이고 내부 풀업이 없습니다.</li>
    <li><b>GPIO0 · 2 · 5 · 12 · 15</b>는 부팅 모드를 정하는 스트래핑 핀입니다. SPI CS로 쓰는 GPIO5는 보통 문제없지만, 부팅이 안 되면 이 핀의 연결부터 빼 보세요.</li>
    <li>Wi-Fi를 켜면 ADC2 핀(GPIO0 · 2 · 4 · 12~15 · 25~27)의 아날로그 입력을 쓸 수 없습니다. 터치 센서(GPIO4)처럼 디지털 입력으로 쓰는 건 괜찮습니다.</li>
  </ul>
</section>`;
  }

  /* ---------- 수련장 ---------- */
  const LESSONS = [
    { id: 'setup', lv: 1, title: '개발 환경 준비', body: `
<ol class="bullets">
  <li>Arduino IDE 2를 설치합니다.</li>
  <li><b>파일 → 기본 설정 → 추가 보드 관리자 URL</b>에 아래 주소를 넣습니다.</li>
</ol>`, code: 'https://espressif.github.io/arduino-esp32/package_esp32_index.json', after: `
<ol class="bullets" start="3">
  <li><b>보드 관리자</b>에서 <code>esp32 by Espressif Systems</code>를 설치합니다.</li>
  <li><b>도구 → 보드</b>에서 <code>ESP32 Dev Module</code>을 고르고, USB를 연결한 뒤 포트를 선택합니다.</li>
  <li>포트가 안 보이면 보드의 USB-UART 칩(CP210x 또는 CH34x)에 맞는 드라이버를 설치합니다.</li>
</ol>` },
    { id: 'hello', lv: 1, title: '첫 업로드: 시리얼 인사', body: `
<p>DevKitC V4에는 직접 켤 수 있는 LED가 없어서, 시리얼 모니터(115200 baud)로 동작을 확인합니다. 업로드가 <code>Connecting...</code>에서 멈추면 <b>BOOT</b> 버튼을 누르고 있다가 업로드가 시작되면 놓으세요.</p>`, code:
`void setup() {
  Serial.begin(115200);
}

void loop() {
  Serial.printf("ESP32 TOY 가동 %lu초\\n", millis() / 1000);
  delay(1000);
}` },
    { id: 'scan', lv: 2, title: 'I2C 주소 검색', body: `
<p>OLED 4핀 모듈을 <a href="#pinout">배선도</a>대로 연결하고 실행합니다. 보통 <code>0x3C</code>가 나오고, 모듈에 따라 <code>0x3D</code>일 수 있습니다.</p>`, code:
`#include <Wire.h>

void setup() {
  Serial.begin(115200);
  Wire.begin(21, 22);  // SDA, SCL
  delay(500);
  Serial.println("I2C 스캔 시작");
  for (uint8_t addr = 1; addr < 127; addr++) {
    Wire.beginTransmission(addr);
    if (Wire.endTransmission() == 0) {
      Serial.printf("발견: 0x%02X\\n", addr);
    }
  }
  Serial.println("완료");
}

void loop() {}` },
    { id: 'oled', lv: 2, title: 'OLED 첫 화면', body: `
<p>라이브러리 관리자에서 <code>Adafruit SSD1306</code>을 설치합니다(필요한 GFX 라이브러리도 함께 설치됩니다). 기본 글꼴은 영문만 표시합니다. 버튼 4개짜리 모듈이 SH1106 칩이면 이 예제 대신 <code>Adafruit SH110X</code> 또는 <code>U8g2</code>를 쓰세요.</p>`, code:
`#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

Adafruit_SSD1306 display(128, 64, &Wire, -1);

void setup() {
  Serial.begin(115200);
  Wire.begin(21, 22);
  if (!display.begin(SSD1306_SWITCHCAPVCC, 0x3C)) {  // 스캔 결과가 0x3D면 바꾸기
    Serial.println("OLED를 찾지 못함");
    while (true) delay(10);
  }
  display.clearDisplay();
  display.setTextColor(SSD1306_WHITE);
  display.setTextSize(2);
  display.setCursor(0, 0);
  display.println("HELLO");
  display.println("ESP32 TOY");
  display.display();
}

void loop() {}` },
    { id: 'mirror', lv: 3, title: '큐브용 화면 반전 · 밝기', body: `
<p>빔 스플리터에 비친 글자는 거울상으로 보일 수 있습니다. 큐브에서 실제로 보이는 방향을 확인한 뒤, <code>display.begin()</code> 다음에 필요한 줄만 넣으세요.</p>`, code:
`// 좌우 반전 (원래대로: 0xA1)
display.ssd1306_command(0xA0);

// 상하 반전 (원래대로: 0xC8)
display.ssd1306_command(0xC0);

// 180도 회전은 그리기 좌표로 처리
display.setRotation(2);

// 밝기 (0~255)
display.ssd1306_command(SSD1306_SETCONTRAST);
display.ssd1306_command(255);` },
    { id: 'touch', lv: 3, title: '터치로 표정 바꾸기', body: `
<p>TTP223의 I/O를 GPIO4에 연결합니다. 기본 설정에서는 손을 대면 HIGH가 됩니다. 눌린 순간만 잡아서 표정 번호를 바꿉니다.</p>`, code:
`const int TOUCH_PIN = 4;
int face = 0;       // 0 기본, 1 웃음, 2 놀람
bool last = false;

void setup() {
  Serial.begin(115200);
  pinMode(TOUCH_PIN, INPUT);
}

void loop() {
  bool now = digitalRead(TOUCH_PIN) == HIGH;
  if (now && !last) {          // 손을 댄 순간
    face = (face + 1) % 3;
    Serial.printf("표정 %d\\n", face);
    // 여기서 OLED에 face 번호에 맞는 눈을 그린다
  }
  last = now;
  delay(20);
}` }
  ];
  function guides(sub) {
    return pageHead(menu('guides'), 'Arduino IDE 기준 예제입니다. 레벨 순서대로 따라 하면 퀘스트에 필요한 기술을 익힐 수 있습니다.') + `
<nav class="panel toc" aria-label="수련 목록">
  ${LESSONS.map((l, i) => `<a href="#guides/${l.id}"><span class="badge c-${['mint', 'gold', 'violet'][l.lv - 1]}">Lv.${l.lv}</span> ${i + 1}. ${esc(l.title)}</a>`).join('')}
</nav>
${LESSONS.map((l, i) => `
<article class="panel lesson" id="lesson-${l.id}">
  <p class="eyebrow">LESSON ${String(i + 1).padStart(2, '0')} · Lv.${l.lv}</p>
  <h2>${esc(l.title)}</h2>
  ${l.body}
  <div class="code"><button type="button" class="copy" data-copy="lesson-${l.id}">복사</button><pre><code>${esc(l.code)}</code></pre></div>
  ${l.after || ''}
</article>`).join('')}`;
  }

  /* ---------- 월드맵 ---------- */
  function chapterState(c) {
    if (c.unlock.parts) {
      const ps = c.unlock.parts.map(partById).filter(Boolean);
      return { clear: ps.every(p => p.status === 'owned'), progress: [ps.filter(p => p.status === 'owned').length, ps.length], unit: '부품' };
    }
    const q = T.quests.find(x => x.id === c.unlock.quest);
    return { clear: questClear(q), progress: [questDone(q), q.steps.length], unit: '단계', quest: q };
  }
  function roadmap() {
    let current = false;
    const nodes = T.roadmap.map((c, i) => {
      const st = chapterState(c);
      let cls = 'locked', label = '잠김';
      if (st.clear) { cls = 'clear'; label = 'CLEAR'; }
      // 이미 시작한 퀘스트의 챕터는 앞 챕터가 남아 있어도 잠그지 않는다
      else if (!current || (st.quest && st.progress[0])) { current = true; cls = 'current'; label = '진행 중'; }
      return `
<li class="node ${cls} ${i % 2 ? 'r' : 'l'}">
  <span class="flag" aria-hidden="true">${st.clear ? '★' : i + 1}</span>
  <div class="panel">
    <p class="eyebrow">CHAPTER ${i + 1} · ${label}</p>
    <h2>${esc(c.name)}</h2>
    <p>${esc(c.desc)}</p>
    <div class="exp-label"><span>${st.unit}</span><span>${st.progress[0]} / ${st.progress[1]}</span></div>
    ${bar(st.progress[0], st.progress[1], c.name + ' 진행도')}
    ${st.quest ? `<a class="more" href="#quests/${st.quest.id}">퀘스트 열기 →</a>` : `<a class="more" href="#inventory">부품창고 →</a>`}
  </div>
</li>`;
    });
    return pageHead(menu('roadmap'), '챕터는 부품 수령과 공방 진행도에 따라 자동으로 열립니다.') + `<ol class="worldmap">${nodes.join('')}</ol>`;
  }

  /* ---------- 개발일지 · 자료실 ---------- */
  function logRow(e) {
    return `<div class="line"><small class="date">${esc(e.date)}</small><b>${esc(e.title)}</b><p>${esc(e.body)}</p></div>`;
  }
  function log() {
    return pageHead(menu('log'), '부품 주문, 수령, 제작 기록을 시간 순서로 남깁니다.') +
      `<ol class="timeline">${T.log.map(e => `<li class="panel">${logRow(e)}</li>`).join('')}</ol>`;
  }
  function links() {
    return pageHead(menu('links'), '자주 찾는 문서와 라이브러리를 모았습니다. 모두 새 탭에서 열립니다.') +
      `<section class="grid g3">${T.links.map(g => `
<article class="panel"><p class="eyebrow">${esc(g.group)}</p>
  <ul class="linklist">${g.items.map(([t, u]) => `<li>${ext(u, t)}</li>`).join('')}</ul>
</article>`).join('')}</section>`;
  }

  /* ---------- 라우터와 그리기 ---------- */
  function robot() {
    return pageHead(menu('robot'), menu('robot').desc) + window.robotGuide(esc, ext, stepTodo);
  }
  function m5stack() {
    return pageHead(menu('m5stack'), 'M5Stack CoreS3 SE 전용 도전 과제입니다. 납땜 없이 컬러 터치·듀얼 마이크·1W 스피커로 만들 수 있는 3가지 프로젝트와 예상 동작을 정리했습니다.') + window.m5stackChallenge(esc, ext, T);
  }
  function openglass() {
    return pageHead(menu('openglass'), '평소 쓰는 안경에 XIAO ESP32-S3 Sense를 달아 눈앞을 찍습니다. 사진을 보고 AI가 답하면 iPhone에 연결한 이어폰으로 한국어 답을 듣습니다.') + window.openGlassChallenge(ext, stepTodo);
  }
  function museCores3() {
    const id = 'm5-cores3-se';
    return pageHead(menu('muse-cores3'), '2026년 12월 24일, 공방의 CoreS3 SE에 Muse를 설치했습니다. 앱과 페어링한 뒤 연결 설정을 보존하며 한글 자막을 고쳤습니다.') +
      window.museCores3Challenge(ext, Boolean(partById(id)), photos.get(id));
  }
  const PAGES = { home, quests, inventory, people, pinout, guides, roadmap, log, links, gallery, robot, m5stack, openglass, 'muse-cores3': museCores3 };
  const main = $('#main');

  function hydrate(root = document) {
    $$('canvas[data-item]', root).forEach(c => P.item(c, c.dataset.item));
    $$('canvas[data-menu]', root).forEach(c => P.menu(c, c.dataset.menu));
    $$('canvas[data-mascot]', root).forEach(c => P.mascot(c, false));
    $$('canvas[data-scene]', root).forEach(c => P.scene(c, false));
    $$('canvas[data-portrait]', root).forEach(c => P.portrait(c, c.dataset.portrait, false));
    $$('canvas[data-printer]', root).forEach(c => P.printer(c));
  }

  function render() {
    const hash = location.hash;
    const [route, sub] = hash.replace(/^#\/?/, '').split('/');
    const id = PAGES[route] ? route : 'home';
    const m = MENUS.find(x => x.id === id);
    $$('#nav a').forEach(a => { if (a.dataset.route === id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    $$('#nav .nav-group').forEach(g => g.classList.toggle('current', !!$('a[aria-current]', g)));
    closeMenus();
    main.innerHTML = PAGES[id](sub);
    main.dataset.page = id;
    hydrate(main);
    document.title = (id === 'home' ? '' : m.name + ' · ') + 'ESP32 Toy 도트 공방';
    if (id === 'inventory') {
      const itemId = sub && sub.startsWith('item-') ? sub.slice(5) : '';
      const hasDeepItem = Boolean(itemId && partById(itemId));
      drawInventory(hasDeepItem);
      const dlg = $('#item-dialog');
      dlg?.addEventListener('close', () => {
        if (!dlg.isConnected) return;
        if (dlg.dataset.navigating) { delete dlg.dataset.navigating; return; }
        if (main.dataset.page === 'inventory' && location.hash.startsWith('#inventory/item-')) {
          history.replaceState(null, '', inventoryHash());
        }
      });
      if (hasDeepItem) openItem(itemId);
    }
    if (id === 'robot') {
      window.mountRobotModel($('#robot-model'));
      window.mountSuperMiniWiring($('#robot-supermini'));
    }
    if (id === 'm5stack') {
      window.mountM5Stack?.($('.m5stack', main));
    }

    const target = id === 'robot' && sub ? $('#robot-' + CSS.escape(sub))
      : id === 'm5stack' && sub ? $('#m5stack-' + CSS.escape(sub))
      : id === 'openglass' && sub ? $('#openglass-' + CSS.escape(sub))
      : id === 'muse-cores3' && sub ? $('#muse-cores3-' + CSS.escape(sub))
      : id === 'quests' && sub ? $('#quest-' + CSS.escape(sub))
      : id === 'guides' && sub ? $('#lesson-' + CSS.escape(sub))
      : id === 'people' && sub ? $('#person-' + CSS.escape(sub))
      : id === 'gallery' && sub ? $('#shot-' + CSS.escape(sub)) : null;
    if (target) {
      target.classList.add('focus-ring');
      target.scrollIntoView({ block: 'start' });
      target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
    } else {
      window.scrollTo(0, 0);
      if (render.ready && !$('#item-dialog')?.open) $('h1', main)?.focus({ preventScroll: true });
    }
    render.ready = true;
    main.dataset.hash = hash;  // 이 주소를 끝까지 그렸다는 표시 (E2E 가 기다린다)
  }

  function buildNav() {
    const link = (id, cls = '') => `<a class="${cls}" href="#${id}" data-route="${id}"><canvas class="sprite" data-menu="${menu(id).icon || id}" aria-hidden="true"></canvas><span>${esc(navLabel(id))}</span></a>`;
    $('#nav').innerHTML = `<ul class="nav-top">${NAV.map(n => n.route ? `<li>${link(n.route, 'top-link')}</li>` : `
<li class="nav-group">
  <button type="button" class="top-link" aria-expanded="false" aria-controls="sub-${n.group}"><canvas class="sprite" data-menu="${n.icon}" aria-hidden="true"></canvas><span>${esc(n.name)}</span><span class="caret" aria-hidden="true">▾</span></button>
  <ul class="sub" id="sub-${n.group}" hidden>${n.items.map(id => `<li>${link(id)}</li>`).join('')}</ul>
</li>`).join('')}</ul>`;
    hydrate($('#nav'));
    P.mascot($('#brand-bot'), false);
  }

  /* ---------- 펼침 메뉴 ---------- */
  function closeMenus(except) {
    $$('#nav [aria-expanded]').forEach(b => { if (b !== except) { b.setAttribute('aria-expanded', 'false'); $('#' + b.getAttribute('aria-controls')).hidden = true; } });
  }
  document.addEventListener('click', e => {
    const btn = e.target.closest('#nav [aria-expanded]');
    if (btn) {
      const open = btn.getAttribute('aria-expanded') !== 'true';
      closeMenus(btn);
      btn.setAttribute('aria-expanded', String(open));
      $('#' + btn.getAttribute('aria-controls')).hidden = !open;
      if (open) $('#' + btn.getAttribute('aria-controls') + ' a')?.focus();
      return;
    }
    const sub = e.target.closest('#nav .sub a');
    if (sub) {
      // 이동하면 render 가 닫지만, 지금 보고 있는 메뉴를 다시 고르면 해시가 그대로라 직접 닫는다
      const here = sub.getAttribute('href') === (location.hash || '#home');
      const btn = sub.closest('.nav-group').querySelector('button');
      closeMenus();
      if (here) btn.focus();
      return;
    }
    closeMenus();
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    const open = $('#nav [aria-expanded="true"]');
    if (open) { closeMenus(); open.focus(); }
  });
  document.addEventListener('focusout', e => {
    const grp = e.target.closest?.('#nav .nav-group');
    if (grp && e.relatedTarget && !grp.contains(e.relatedTarget)) closeMenus();
  });

  /* ---------- 이벤트 (모두 위임) ---------- */
  document.addEventListener('change', e => {
    const t = e.target;
    if (t.matches('input[data-step]')) {
      done[t.dataset.step] = t.checked;
      if (!t.checked) delete done[t.dataset.step];
      save();
      const card = t.closest('[data-quest]'), q = T.quests.find(x => x.id === card.dataset.quest), n = myDone(q);
      $('.q-count', card).textContent = `${n} / ${q.steps.length}`;
      if (!canSave) toast('저장할 수 없는 환경입니다. 이 화면에서만 유지됩니다.');
      else if (n === q.steps.length && t.checked) toast(`내 체크 완료! ${q.name}`);
    }
    if (t.id === 'inv-cat') { inv.cat = t.value; drawInventory(); }
    if (t.id === 'inv-quest') { inv.quest = t.value; drawInventory(); }
  });
  document.addEventListener('input', e => {
    if (e.target.id === 'inv-q') { inv.q = e.target.value; drawInventory(); }
  });
  document.addEventListener('click', e => {
    const chip = e.target.closest('.chip[data-status]');
    if (chip) { inv.status = chip.dataset.status; drawInventory(); return; }
    const slot = e.target.closest('[data-item-id]');
    if (slot) { openItem(slot.dataset.itemId); return; }
    if (e.target.closest('[data-close]')) { e.target.closest('dialog').close(); return; }
    if (e.target.matches('dialog')) { e.target.close(); return; }  // 바깥(배경) 클릭
    const copy = e.target.closest('[data-copy]');
    if (copy) {
      const text = $('#' + copy.dataset.copy + ' pre').textContent;
      const ok = () => { copy.textContent = '복사됨!'; setTimeout(() => { copy.textContent = '복사'; }, 1500); };
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(ok, () => toast('복사하지 못했습니다. 직접 선택해 주세요.'));
      else toast('이 브라우저에서는 복사 버튼을 쓸 수 없습니다.');
    }
  });
  /* 대화창 안에서 퀘스트 링크를 누르면 창을 닫고 이동 */
  document.addEventListener('click', e => {
    const a = e.target.closest('dialog a[href^="#"]');
    if (a) {
      const dlg = a.closest('dialog');
      dlg.dataset.navigating = '1';
      dlg.close();
    }
  });

  let toastTimer;
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  /* 마스코트 깜빡임 (움직임 줄이기 설정이면 끔) */
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    setInterval(() => {
      const bots = [$('#brand-bot'), ...$$('canvas[data-mascot]')].filter(Boolean), sc = $('canvas[data-scene]');
      const faces = $$('canvas[data-portrait]');
      bots.forEach(c => P.mascot(c, true)); if (sc) P.scene(sc, true); faces.forEach(c => P.portrait(c, c.dataset.portrait, true));
      setTimeout(() => { bots.forEach(c => P.mascot(c, false)); if (sc) P.scene(sc, false); faces.forEach(c => P.portrait(c, c.dataset.portrait, false)); }, 160);
    }, 3800);
  }

  /* ---------- Notion 동기화 데이터 (매일 오전 9시 갱신) ---------- */
  /* parts.json 검사는 guard.js(window.PartGuard)가 맡는다 */
  async function loadSynced() {
    try {
      const res = await fetch('data/parts.json', { cache: 'no-cache', signal: AbortSignal.timeout(3000) });
      if (!res.ok || res.status === 204) return;
      const d = await res.json();
      const parts = window.PartGuard.cleanAll(d && d.parts, T);
      if (!parts) return;
      T.parts = parts;
      const at = new Date(d.syncedAt);
      T.sync = { at: isNaN(at) ? null : at, count: T.parts.length };
    } catch { /* 파일이 없거나 읽지 못하면 data.js 의 내장 데이터를 쓴다 */ }
  }
  function sourceLabel() {
    if (!T.sync) return `내장 데이터 · ${T.updated} 기준`;
    if (!T.sync.at) return 'Notion 동기화';
    const p = n => String(n).padStart(2, '0'), a = T.sync.at;
    return `Notion 동기화 · ${a.getFullYear()}.${p(a.getMonth() + 1)}.${p(a.getDate())} ${p(a.getHours())}:${p(a.getMinutes())}`;
  }

  T.gallery = [];
  async function loadGallery() {
    try {
      const res = await fetch('media/gallery.json', { cache: 'no-cache', signal: AbortSignal.timeout(3000) });
      if (!res.ok || res.status === 204) return;
      T.gallery = window.GalleryGuard.cleanGallery(await res.json(), T);
    } catch { /* 갤러리가 아직 없으면 빈 목록 */ }
  }

  window.addEventListener('hashchange', render);
  buildNav();
  Promise.allSettled([loadSynced(), loadGallery()]).finally(() => {
    $('#footer-meta').textContent = `v${T.version} · 부품 기록 ${sourceLabel()}`;
    render();
  });
})();
