/* M5Stack 도전 (CHALLENGE 02) — M5Stack CoreS3 SE 아이디어 3선과 예상 동작 GIF */
window.m5stackChallenge = function (esc, ext, T) {
  const part = (T.parts || []).find(p => p.id === 'm5-cores3-se');
  const statusInfo = part && T.status[part.status];

  let statusColor = 'gold';
  let statusText = '배송 대기 · 12/24 도착 예정';
  let statusNote = 'Notion 부품창고 동기화 시 수령 상태가 자동으로 반영됩니다.';
  let invHref = '#inventory';
  let invLabel = '부품창고 보기 →';

  if (part && statusInfo) {
    statusColor = statusInfo.color;
    if (part.status === 'shipping' && part.eta) {
      statusText = `${statusInfo.label} · ${part.eta} 도착 예정`;
    } else if (part.status === 'owned') {
      statusText = `${statusInfo.label} · 수령 완료`;
    } else {
      statusText = statusInfo.label + (part.eta ? ` · ${part.eta}` : '');
    }
    statusNote = part.status === 'owned'
      ? '부품창고에 보유 중으로 등록되어 있습니다. 바로 도전을 시작할 수 있어요!'
      : '부품창고(m5-cores3-se)와 실시간 연동됩니다. 수령 후 상태가 자동 반영됩니다.';
    invHref = '#inventory/item-m5-cores3-se';
    invLabel = '부품창고 상세 보기 →';
  }

  const SPECS = [
    {
      label: 'MCU · 메모리',
      color: 'mint',
      title: 'ESP32-S3 듀얼코어 240MHz',
      detail: '16MB Flash · 8MB PSRAM · 2.4GHz Wi-Fi로 음성 버퍼와 컬러 UI를 여유롭게 처리'
    },
    {
      label: '디스플레이',
      color: 'gold',
      title: '2.0인치 320×240 IPS 터치',
      detail: '정전식 컬러 터치스크린(FT6336U)으로 직관적인 버튼·카드·표정 인터페이스 구현'
    },
    {
      label: '오디오',
      color: 'violet',
      title: '듀얼 마이크 + 1W 스피커',
      detail: '듀얼 마이크(ES7210)와 1W 내장 스피커(AW88298 I2S) 일체형 탑재'
    },
    {
      label: '전원 · 특징',
      color: 'mint',
      title: 'AXP2101 PMU · USB-C 상시 거치',
      detail: '배터리 하단 모듈 미포함(USB-C 상시 거치형 최적) · 일반 CoreS3 대비 카메라·IMU·배터리 베이스 생략'
    }
  ];

  const reducedMotion = Boolean(
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  const IDEAS = [
    {
      id: 'voice',
      num: 'IDEA 01',
      badge: '⭐ 추천',
      badgeColor: 'gold',
      title: 'AI 음성 비서 로봇',
      subtitle: '데스크톱 보이스 컴패니언',
      gif: 'assets/img/m5stack/voice-companion.gif',
      still: 'assets/img/m5stack/voice-companion-still.png',
      gifAlt: 'M5Stack CoreS3 SE 화면에서 AI 음성 비서 로봇이 대기, 터치 후 음성 듣기, 생각 중 로딩, 말풍선과 음파로 대답하는 4단계 순환 애니메이션',
      stillAlt: 'M5Stack CoreS3 SE 화면에서 AI 음성 비서 로봇이 웃는 표정과 말풍선으로 대답하는 정적 미리보기',
      loopStages: ['대기(눈 깜빡임)', '터치 & 듣는 중(파형)', '생각 중(로딩)', '말하는 중(음파 · 표정)'],
      fun: '화면을 누르고 말하면(Push-to-Talk) Wi-Fi로 음성 인식·LLM 응답을 받아 스피커로 대답하면서 컬러 표정·음성 파형이 움직이는 책상 위 AI 봇입니다.',
      pointLabel: '차별점',
      point: '기존 OLED 표정 로봇의 상위 진화형입니다. 납땜·배선 없이 마이크·스피커·8MB PSRAM·컬러 터치로 음성 인터랙션을 구현할 수 있고, USB-C 상시 거치 환경에 최적화되어 있습니다.',
      steps: [
        '터치 버튼 & 1W 스피커 사운드 출력 확인',
        '듀얼 마이크(ES7210) 입력받아 실시간 음성 파형 표시',
        '서버/API 연동으로 음성 질문 → TTS 답변 재생',
        '상태별 컬러 표정(대기·듣는 중·생각 중·말하는 중) 애니메이션 완성'
      ]
    },
    {
      id: 'pomodoro',
      num: 'IDEA 02',
      badge: '입문 · 독립형',
      badgeColor: 'mint',
      title: '데스크 포모도로 & 레트로 사운드보드',
      subtitle: '외부 서버 없이 CoreS3 SE 단독 구동',
      gif: 'assets/img/m5stack/pomodoro-soundboard.gif',
      still: 'assets/img/m5stack/pomodoro-soundboard-still.png',
      gifAlt: 'M5Stack CoreS3 SE 화면에서 25분 포모도로 원형 타이머 카운트다운, 완료 알람 멜로디, 2x2 레트로 사운드보드 터치 패드와 박수 감지 토글이 순환하는 애니메이션',
      stillAlt: 'M5Stack CoreS3 SE 화면에서 포모도로 원형 집중 타이머와 소음계, 박수 일시정지 안내를 보여 주는 정적 미리보기',
      loopStages: ['25:00 원형 카운트다운', '완료 알람 · 음표 펄스', '2×2 레트로 터치 패드', '박수 감지 토글'],
      fun: '2인치 터치 UI로 집중/휴식 타이머와 효과음 패드를 조작하고, 듀얼 마이크로 박수 소리 감지(타이머 시작/정지)나 책상 소음계까지 결합합니다.',
      pointLabel: '장점',
      point: '외부 서버·API 키 없이 CoreS3 SE 단독 구동이 가능합니다. 보드 수령 직후 빠르게 첫 결과물을 만들며 M5Unified 기초(터치·스피커·마이크·AXP2101)를 익히기에 가장 좋습니다.',
      steps: [
        '320×240 터치 타일 UI 제작',
        '16MB Flash / microSD 효과음·알람음 재생',
        '포모도로 타이머 + 완료 시 멜로디·화면 전환',
        '마이크 박수 감지 토글 기능 추가'
      ]
    },
    {
      id: 'briefing',
      num: 'IDEA 03',
      badge: '서버 · 알림 연동형',
      badgeColor: 'violet',
      title: '공방 음성 브리핑 단말',
      subtitle: 'personal-server 알림 수신 · 터치 원격 응답',
      gif: 'assets/img/m5stack/workshop-briefing.gif',
      still: 'assets/img/m5stack/workshop-briefing-still.png',
      gifAlt: 'M5Stack CoreS3 SE 화면에서 공방 서버 정상 대기 화면, 배포 완료 알림 카드 슬라이드 인과 음성 브리핑 파형, 터치 확인 및 완료 체크로 이어지는 애니메이션',
      stillAlt: 'M5Stack CoreS3 SE 화면에서 배포 완료 알림 카드와 음성 브리핑 파형, 터치 확인 버튼을 보여 주는 정적 미리보기',
      loopStages: ['공방 상태 대기 화면', '알림 슬라이드 인', 'TTS 음성 브리핑', '터치 확인 → 완료 체크'],
      fun: 'personal-server 상태, 배포 완료, 봇 알림, 일정 리마인더가 들어오면 화면에 카드를 띄우고 알림음/음성으로 브리핑하며, 터치로 확인·원격 명령을 트리거합니다.',
      pointLabel: '차별점',
      point: 'AMOLED 대시보드가 눈으로 보는 모니터라면, CoreS3 SE는 소리로 알려주고 터치로 응답하는 공방 컨트롤 단말입니다.',
      steps: [
        'Wi-Fi 연결 및 웹훅/폴링 알림 수신 확인',
        '알림 카드 UI + 스피커 효과음/TTS 브리핑',
        '터치 확인·재실행 버튼 액션 연결',
        '야간 무음 모드 및 상태 요약 대기 화면 완성'
      ]
    }
  ];

  const renderIdea = idea => {
    const paused = reducedMotion;
    const actionLabel = paused ? '애니메이션 재생' : '애니메이션 정지';
    const stateLabel = paused ? '정지됨 · 움직임 줄이기' : '애니메이션 재생 중';
    return `
<article class="panel m5-idea c-${idea.badgeColor}" id="m5stack-${esc(idea.id)}" tabindex="-1">
  <div class="m5-idea-head">
    <div>
      <p class="eyebrow">${esc(idea.num)} · ${esc(idea.subtitle)}</p>
      <h2>${esc(idea.title)}</h2>
    </div>
    <span class="badge c-${idea.badgeColor}">${esc(idea.badge)}</span>
  </div>

  <div class="m5-idea-grid">
    <figure class="m5-gif-wrap${paused ? ' is-paused' : ''}" data-m5-preview="${esc(idea.id)}">
      <div class="m5-gif-screen">
        <img id="m5-gif-${esc(idea.id)}" src="${esc(paused ? idea.still : idea.gif)}" data-gif="${esc(idea.gif)}" data-still="${esc(idea.still)}" data-alt-play="${esc(idea.gifAlt)}" data-alt-still="${esc(idea.stillAlt)}" width="480" height="360" loading="eager" alt="${esc(paused ? idea.stillAlt : idea.gifAlt)}">
      </div>
      <div class="m5-gif-bar">
        <span class="m5-gif-state" data-m5-state aria-live="polite">${esc(stateLabel)}</span>
        <button type="button" class="m5-gif-toggle" data-m5-toggle data-title="${esc(idea.title)}" aria-controls="m5-gif-${esc(idea.id)}" aria-pressed="${paused ? 'true' : 'false'}" aria-label="${esc(idea.title)} ${esc(actionLabel)}"><span class="m5-gif-icon" aria-hidden="true">${paused ? '▶' : '■'}</span> <span data-m5-toggle-text>${esc(actionLabel)}</span></button>
      </div>
      <figcaption class="m5-stages" aria-label="예상 동작 순환 단계">
        ${idea.loopStages.map((st, idx) => `<span class="m5-stage"><em>${idx + 1}</em>${esc(st)}</span>`).join('')}
      </figcaption>
    </figure>

    <div class="m5-idea-body">
      <div class="m5-callout">
        <h3>핵심 재미</h3>
        <p>${esc(idea.fun)}</p>
      </div>
      <div class="m5-callout is-accent">
        <h3>${esc(idea.pointLabel)}</h3>
        <p>${esc(idea.point)}</p>
      </div>

      <div class="m5-milestones">
        <h3>4단계 마일스톤</h3>
        <ol class="m5-steps">
          ${idea.steps.map((step, i) => `<li><span class="m5-step-num" aria-hidden="true">0${i + 1}</span><span>${esc(step)}</span></li>`).join('')}
        </ol>
      </div>
    </div>
  </div>
</article>`;
  };

  return `<div class="m5stack">
  <section class="panel m5-board" id="m5stack-spec" tabindex="-1">
    <div class="m5-board-top">
      <figure class="m5-board-photo">
        <img src="assets/parts/m5-cores3-se.webp" alt="M5Stack CoreS3 SE 정면 참고 사진">
        <figcaption>CoreS3 SE 참고 사진 · ${ext('https://github.com/navarrerock/MeteoStation/blob/264c090d79b97caec62a4201ccfe0cd2bb9de217/images/2.jpg', 'navarrerock')} (<a href="assets/parts/m5-license.txt" target="_blank" rel="noopener">MIT</a>) · ${ext('https://shop.m5stack.com/products/m5stack-cores3-se-iot-controller-w-o-battery-bottom', '제품 보기')}</figcaption>
      </figure>
      <div class="m5-board-intro">
        <div class="m5-board-badges">
          <span class="badge c-mint">TARGET BOARD</span>
          <span class="badge c-${statusColor}" data-m5-part-status>${esc(statusText)}</span>
        </div>
        <h2>M5Stack CoreS3 SE</h2>
        <p>ESP32-S3 기반 올인원 컬러 터치·오디오 컨트롤러입니다. 배선이나 납땜 없이 USB-C 케이블 하나만 꽂아 책상 위 인터랙티브 장치를 바로 개발할 수 있습니다.</p>
        <div class="m5-part-link-box">
          <p class="fine">${esc(statusNote)}</p>
          <a class="more" href="${esc(invHref)}" data-m5-inv-link>${esc(invLabel)}</a>
        </div>
      </div>
    </div>

    <div class="m5-specs" aria-label="M5Stack CoreS3 SE 핵심 사양">
      ${SPECS.map(sp => `
      <div class="m5-spec c-${sp.color}">
        <span class="eyebrow">${esc(sp.label)}</span>
        <strong>${esc(sp.title)}</strong>
        <p>${esc(sp.detail)}</p>
      </div>`).join('')}
    </div>
  </section>

  <nav class="panel toc m5-toc" aria-label="M5Stack 도전 바로가기">
    <a href="#m5stack/spec"><span class="badge c-mint">BOARD</span> CoreS3 SE 사양</a>
    <a href="#m5stack/voice"><span class="badge c-gold">01</span> AI 음성 비서 로봇</a>
    <a href="#m5stack/pomodoro"><span class="badge c-mint">02</span> 포모도로 &amp; 사운드보드</a>
    <a href="#m5stack/briefing"><span class="badge c-violet">03</span> 공방 음성 브리핑 단말</a>
  </nav>

  ${IDEAS.map(renderIdea).join('')}

  <section class="panel m5-refs">
    <p class="eyebrow">NEXT STEP &amp; DOCS</p>
    <h2>어디서부터 시작할까요?</h2>
    <p>보드 수령 직후에는 외부 연동이 필요 없는 <a href="#m5stack/pomodoro">아이디어 02 (포모도로 &amp; 사운드보드)</a>로 <code>M5Unified</code> 터치·스피커·마이크 기초를 확인한 뒤, ⭐ 추천 프로젝트인 <a href="#m5stack/voice">아이디어 01 (AI 음성 비서 로봇)</a>이나 <a href="#m5stack/briefing">아이디어 03 (공방 음성 브리핑 단말)</a>로 확장하는 흐름을 권장합니다.</p>
    <ul class="linklist">
      <li>${ext('https://docs.m5stack.com/en/core/M5CoreS3%20SE', 'M5Stack CoreS3 SE 공식 문서')}</li>
      <li>${ext('https://github.com/m5stack/M5Unified', 'M5Unified 공식 라이브러리 (GitHub)')}</li>
      <li>${ext('https://shop.m5stack.com/products/m5stack-cores3-se-iot-controller-w-o-battery-bottom', 'M5Stack CoreS3 SE 제품 사양서')}</li>
    </ul>
  </section>
</div>`;
};

window.mountM5Stack = function (root) {
  if (!root) return;
  const mq = typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;

  function applyState(wrap, paused, viaReducedMotion = false) {
    const img = wrap.querySelector('img[data-gif][data-still]');
    const btn = wrap.querySelector('[data-m5-toggle]');
    const icon = wrap.querySelector('.m5-gif-icon');
    const text = wrap.querySelector('[data-m5-toggle-text]');
    const state = wrap.querySelector('[data-m5-state]');
    if (!img || !btn) return;

    const targetSrc = paused ? img.dataset.still : img.dataset.gif;
    if (img.getAttribute('src') !== targetSrc) img.setAttribute('src', targetSrc);
    img.alt = paused ? (img.dataset.altStill || img.alt) : (img.dataset.altPlay || img.alt);
    wrap.classList.toggle('is-paused', paused);

    const title = btn.dataset.title || '';
    const actionLabel = paused ? '애니메이션 재생' : '애니메이션 정지';
    btn.setAttribute('aria-pressed', String(paused));
    btn.setAttribute('aria-label', title ? `${title} ${actionLabel}` : actionLabel);
    if (icon) icon.textContent = paused ? '▶' : '■';
    if (text) text.textContent = actionLabel;
    if (state) {
      state.textContent = paused
        ? (viaReducedMotion ? '정지됨 · 움직임 줄이기' : '정지됨 · 정적 프레임')
        : '애니메이션 재생 중';
    }
  }

  root.querySelectorAll('[data-m5-preview]').forEach(wrap => {
    const btn = wrap.querySelector('[data-m5-toggle]');
    if (!btn) return;
    btn.addEventListener('click', () => {
      const currentlyPaused = btn.getAttribute('aria-pressed') === 'true';
      wrap.dataset.userToggled = '1';
      applyState(wrap, !currentlyPaused, false);
    });
  });

  if (mq && typeof mq.addEventListener === 'function') {
    const onChange = e => {
      if (!root.isConnected) {
        mq.removeEventListener('change', onChange);
        return;
      }
      root.querySelectorAll('[data-m5-preview]').forEach(wrap => {
        if (e.matches) {
          applyState(wrap, true, true);
        } else if (!wrap.dataset.userToggled) {
          applyState(wrap, false, false);
        }
      });
    };
    mq.addEventListener('change', onChange);
  }
};
