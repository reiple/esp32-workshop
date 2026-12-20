/* 도트 그래픽: 모든 그림은 canvas에 사각형으로 찍는다 (외부 이미지 없음) */
(function () {
  const PAL = {
    k: '#151632', w: '#e3eaff', g: '#2f8f6b', s: '#aab4cc', y: '#ffd278', r: '#d8505a',
    o: '#ff9f5a', u: '#3a5bd9', c: '#76ffe1', a: '#9fd8ff', v: '#7b5cc8', p: '#b49bff',
    b: '#9a603c', e: '#e0506a', f: '#f2c39b'
  };

  /* 12×12 부품 분류 아이콘 */
  const ITEMS = {
    board: [
      '..y.y.y.y...', '.kkkkkkkkkk.', '.kggggggggk.', '.kgsssssgok.', '.kgskkksggk.', '.kgskkksggk.',
      '.kgsssssggk.', '.kggggggggk.', '.kgyyggggwk.', '.kkkkkkkkkk.', '..y.y.y.y...', '............'
    ],
    display: [
      '...y.y.y.y..', '.kkkkkkkkkk.', '.kuuuuuuuuk.', '.kukkkkkkuk.', '.kukcckckuk.', '.kukkkkkkuk.',
      '.kukckcckuk.', '.kukkkkkkuk.', '.kuuuuuuuuk.', '.kkkkkkkkkk.', '............', '............'
    ],
    sensor: [
      '............', '..kkkkkkkk..', '..krrrrrrk..', '..krwwwwrk..', '..krwrrwrk..', '..krwrrwrk..',
      '..krwwwwrk..', '..krrrrrrk..', '..kkkkkkkk..', '...y.y.y....', '...y.y.y....', '............'
    ],
    optics: [
      '............', '....kkkkkkk.', '...kwaaaaak.', '..kwaaaaakk.', '.kkkkkkkkak.', '.kaaaaawkak.',
      '.kaawaaakak.', '.kawaaaakak.', '.kaaaaaakk..', '.kkkkkkkk...', '............', '............'
    ],
    proto: [
      '............', 'kkkkkkkkkkkk', 'kwwwwwwwwwwk', 'kweeeeeeeewk', 'kwkwkwkwkwwk', 'kwkwkwkwkwwk',
      'kwwwwwwwwwwk', 'kwkwkwkwkwwk', 'kwkwkwkwkwwk', 'kwuuuuuuuuwk', 'kwwwwwwwwwwk', 'kkkkkkkkkkkk'
    ],
    case: [
      '............', '..kkkkkkkk..', '.kvvvvvvvvk.', 'kvvvvvvvvvvk', 'kkkkkkkkkkkk', 'kppppppppppk',
      'kppkkkkkkppk', 'kppkkkkkkppk', 'kppppppppppk', 'kkkkkkkkkkkk', '............', '............'
    ]
  };

  /* 10×10 메뉴 아이콘 */
  const MENU = {
    home: ['....kk....', '...krrk...', '..krrrrk..', '.krrrrrrk.', 'kkkkkkkkkk', '.kwwwwwwk.', '.kwkkwyyk.', '.kwkkwyyk.', '.kwkkwwwk.', '.kkkkkkkk.'],
    quests: ['.kkkkkkkk.', 'kyyyyyyyyk', '.kwwwwwwk.', '.kwkkkkwk.', '.kwwwwwwk.', '.kwkkkwwk.', '.kwwwwwwk.', '.kwkkkkwk.', 'kyyyyyyyyk', '.kkkkkkkk.'],
    inventory: ['..........', '.kkkkkkkk.', 'kbbbbbbbbk', 'kbbbbbbbbk', 'kkkkyykkkk', 'kbbbyybbbk', 'kbbbbbbbbk', 'kbbbbbbbbk', 'kkkkkkkkkk', '..........'],
    pinout: ['..k....k..', '..k....k..', '.kkkkkkkk.', '.kggggggk.', '.kgkkkkgk.', '.kgkcckgk.', '.kgkkkkgk.', '.kggggggk.', '.kkkkkkkk.', '..k....k..'],
    guides: ['........kk', '.......kwk', '......kwk.', '.....kwk..', '....kwk...', '.k.kwk....', '..kyk.....', '..kyyk....', '.kbk.kk...', 'kbk.......'],
    roadmap: ['kkkkkkkkkk', 'kyyyyyyyyk', 'kyggyyyyyk', 'kygggyyyyk', 'kyyggykyyk', 'kyyyykyyyk', 'kyyykyyryk', 'kyyyyyrryk', 'kyyyyyyyyk', 'kkkkkkkkkk'],
    log: ['..........', '.kkkkkkkk.', '.kvvvvvvk.', '.kvyyyyvk.', '.kvvvvvvk.', '.kvvvvvvk.', '.kvvvvvvk.', '.kwwwwwwk.', '.kkkkkkkk.', '..........'],
    people: ['..kkkkkk..', '.krrrrrrk.', '.kffffffk.', '.kfkffkfk.', '.kffffffk.', '.kffeeffk.', '..kkkkkk..', '.kuubbuuk.', 'kuuubbuuuk', 'kkkkkkkkkk'],
    robot: ['....yy....', '....ss....', '.wwwwwwww.', 'wkkkkkkkkw', 'wkkckkckkw', 'wkkckkckkw', 'wkkkkkkkkw', '.wwwwwwww.', '...ssss...', '..aaaaaa..'],
    m5stack: ['.ssssssss.', 'skkkkkkkks', 'skkcccckks', 'skcaaaacks', 'skccyyccks', 'skkcccckks', 'skkkkkkkks', 'skkckkckks', 'skkkkkkkks', '.ssssssss.'],
    openglass: ['..........', '..........', '.kk...kk..', 'kcck.kcckk', 'kcwkkkwckk', 'kcck.kcckk', '.kk...kk..', '..........', '..........', '..........'],
    journal: ['.kkkkkkkk.', 'kvvvvvvvwk', 'kvyyyyvvwk', 'kvvvvvvvwk', 'kvyyyvvvwk', 'kvvvvvvvwk', 'kvyyyyvvwk', 'kvvvvvvvwk', 'kkkkkkkkwk', '.kkkkkkkk.'],
    gallery: ['kkkkkkkkkk', 'kwkwkwkwkk', 'kkkkkkkkkk', 'kaaayaaaak', 'kaaayyaaak', 'kaaayyyaak', 'kaaayyaaak', 'kaaayaaaak', 'kkkkkkkkkk', 'kwkwkwkwkk'],
    links: ['....kk....', '...kcck...', '..kcwcck..', '.kccwccck.', 'kcccccccck', '.kcccccck.', '..kcccck..', '...kcck...', '....kk....', '..........']
  };

  function sprite(canvas, rows) {
    canvas.width = rows[0].length;
    canvas.height = rows.length;
    const c = canvas.getContext('2d');
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const col = PAL[row[x]];
        if (col) { c.fillStyle = col; c.fillRect(x, y, 1, 1); }
      }
    });
  }

  /* 로봇 마스코트와 밤하늘 공방 장면 (원본: reference/ESP32-Toy.html) */
  function draw(c) {
    return (x, y, w, h, f) => { c.fillStyle = f; c.fillRect(x | 0, y | 0, w, h); };
  }
  const ink = '#151632', mint = '#76ffe1', gold = '#ffd278', white = '#e3eaff';

  function bot(r, x, y, blink) {
    r(x + 9, y, 2, 5, ink); r(x + 8, y, 4, 3, gold); r(x, y + 7, 20, 6, ink); r(x + 2, y + 4, 16, 12, ink);
    r(x + 3, y + 5, 14, 10, white); r(x + 4, y + 7, 12, 6, ink);
    for (const i of [6, 12]) {
      if (blink) r(x + i, y + 10, 2, 1, mint); else r(x + i, y + 8, 2, 3, mint);
      r(x + i - 1, y + 16, 4, 3, ink); r(x + i, y + 16, 2, 2, '#889ed8');
    }
    r(x + 8, y + 14, 4, 1, '#7b72c7');
  }

  function mascot(canvas, blink) {
    canvas.width = 20; canvas.height = 20;
    const c = canvas.getContext('2d');
    c.clearRect(0, 0, 20, 20);
    bot(draw(c), 0, 0, blink);
  }

  function scene(canvas, blink) {
    canvas.width = 360; canvas.height = 100;
    const c = canvas.getContext('2d'), r = draw(c);
    let seed = 953;
    const rand = () => ((seed = seed * 16807 % 2147483647) / 2147483647);
    for (let i = 0; i < 20; i++) r(0, i * 4, 360, 4, `hsl(${246 + i * 4} 49% ${27 + i * 2}%)`);
    for (let i = 0; i < 105; i++) {
      const x = rand() * 360, y = rand() * 54;
      r(x, y, 1, 1, white);
      if (i % 9 === 0) { r(x - 1, y, 3, 1, gold); r(x, y - 1, 1, 3, gold); }
    }
    for (let y = -11; y <= 11; y++) {
      const w = Math.round(Math.sqrt(125 - y * y));
      r(218 - w, 25 + y, w * 2, 1, y > 5 ? '#ffbc96' : '#ffebac');
    }
    for (let i = 0; i < 17; i++) r(rand() * 360, 32 + rand() * 20, 8 + rand() * 28, 2, '#ea97bb');
    for (let j = 0; j < 3; j++) for (let x = 0; x < 360; x++) {
      const h = 42 + j * 13 + Math.sin(x / 13 + j) * 7 + Math.cos(x / 7) * 4 + Math.sin(x / 3) * 1.4;
      r(x, h, 1, 66, ['#73519e', '#493e83', '#282955'][j]);
    }
    function tree(x, y, h) {
      r(x - 1, y - h, 3, h, ink);
      for (let i = 0; i < 4; i++) for (let t = 0; t < h * 0.36; t++) {
        const w = t * 0.49 | 0;
        r(x - w, y - h + i * h * 0.16 + t, w * 2 + 1, 1, ink);
        r(x - w, y - h + i * h * 0.16 + t, w, 1, '#254565');
      }
    }
    for (let i = 0; i < 38; i++) tree(rand() * 360, 83, 15 + rand() * 30);
    r(0, 82, 360, 18, '#322444'); r(0, 81, 360, 4, '#447975'); r(0, 81, 360, 2, '#8cc887');
    for (let i = 0; i < 300; i++) r(rand() * 360, 85 + rand() * 15, 2 + rand() * 6, 2, rand() < 0.5 ? '#523453' : '#201d39');
    r(244, 49, 69, 32, ink); r(246, 50, 65, 30, '#88465a');
    for (let i = 0; i < 7; i++) r(246, 54 + i * 4, 65, 1, '#603653');
    r(294, 23, 9, 18, ink); r(295, 24, 5, 16, '#ac5661');
    for (let i = 0; i < 4; i++) r(296 + i * 4, 17 - i * 4, 5 + i, 3, '#cab5e6');
    for (let i = 0; i < 28; i++) {
      const x = 265 - i;
      r(x, 26 + i, 27 + i * 2, 2, ink);
      if (i > 1 && i < 25) { r(x + 3, 26 + i, 21 + i * 2, 1, ['#ee805f', '#c05258', '#a43f58', '#753354'][i % 4]); r(x + 3, 26 + i, 3, 1, gold); }
    }
    for (const x of [250, 293]) {
      r(x, 57, 14, 15, ink); r(x + 2, 59, 10, 11, gold); r(x + 6, 59, 2, 11, '#964450');
      r(x + 2, 64, 10, 1, '#964450'); r(x - 1, 72, 16, 2, '#e67a58');
    }
    r(269, 55, 19, 26, ink); r(271, 57, 15, 24, '#613953'); r(273, 59, 11, 8, gold); r(282, 71, 2, 2, gold);
    for (let i = 0; i < 5; i++) r(267 - 3 * i, 81 + i * 4, 23 + 4 * i, 3, '#b97669');
    tree(332, 84, 66); tree(351, 86, 46); tree(176, 83, 49);
    for (let i = 0; i < 54; i++) {
      const x = rand() * 360;
      if (x > 246 && x < 311) continue;
      r(x, 78, 1, 5, '#5eac83'); r(x - 1, 77, 3, 2, i % 2 ? gold : '#fc93ab');
    }
    c.save(); c.translate(204, 46); c.scale(2, 2); bot(draw(c), 0, 0, blink); c.restore();
  }

  /* 주요 인물 초상화 (48×48, 상상으로 그린 도트 일러스트) */
  const PORTRAITS = {
    zoltas(r, blink) {
      const K = ink, skin = '#f2c39b', shade = '#d89a74', hair = '#5a3b2e', band = '#d8505a', bandDk = '#a23a47',
        shirt = '#3a5bd9', shirtDk = '#2a3f9e', apron = '#9a603c', apronDk = '#6e4128', cs = '#b49bff', csDk = '#7b5cc8';
      // 몸: 작업 셔츠와 앞치마
      r(8, 34, 32, 14, K); r(10, 33, 28, 2, K); r(9, 35, 30, 13, shirt); r(9, 44, 30, 4, shirtDk);
      r(15, 35, 18, 13, K); r(16, 36, 16, 12, apron); r(16, 45, 16, 3, apronDk);
      r(16, 33, 3, 3, apron); r(29, 33, 3, 3, apron);
      // 목
      r(20, 28, 8, 7, K); r(21, 28, 6, 6, shade);
      // 뒷머리와 얼굴
      r(12, 9, 24, 18, K); r(13, 10, 22, 16, hair);
      r(14, 10, 20, 20, K); r(15, 11, 18, 18, skin); r(15, 28, 1, 1, K); r(32, 28, 1, 1, K);
      r(15, 13, 2, 6, hair); r(31, 13, 2, 6, hair);
      r(12, 16, 3, 6, K); r(13, 17, 2, 4, shade); r(33, 16, 3, 6, K); r(33, 17, 2, 4, shade);
      // 반다나와 매듭
      r(13, 6, 22, 7, K); r(14, 7, 20, 5, band);
      r(17, 8, 1, 1, white); r(23, 9, 1, 1, white); r(29, 8, 1, 1, white);
      r(34, 8, 5, 4, K); r(35, 9, 3, 2, bandDk); r(37, 11, 3, 4, K); r(38, 12, 1, 2, bandDk);
      // 이마에 올린 작업 고글
      r(13, 11, 22, 2, K);
      r(16, 9, 7, 5, K); r(17, 10, 5, 3, mint); r(18, 10, 1, 1, white);
      r(25, 9, 7, 5, K); r(26, 10, 5, 3, mint); r(27, 10, 1, 1, white);
      // 눈썹 · 눈 · 코 · 볼 · 웃는 입
      r(18, 16, 4, 1, hair); r(26, 16, 4, 1, hair);
      if (blink) { r(19, 19, 3, 1, K); r(26, 19, 3, 1, K); }
      else { r(19, 18, 2, 3, K); r(27, 18, 2, 3, K); r(20, 18, 1, 1, white); r(28, 18, 1, 1, white); }
      r(24, 21, 1, 2, shade);
      r(17, 22, 2, 1, '#f29a9a'); r(29, 22, 2, 1, '#f29a9a');
      r(21, 24, 1, 1, K); r(22, 25, 5, 1, K); r(27, 24, 1, 1, K);
      // 손에 든 3D 출력 케이스 (창 안에 공방 로봇의 눈)
      r(16, 37, 16, 11, K); r(17, 38, 14, 9, cs); r(17, 40, 14, 1, csDk);
      r(20, 42, 8, 4, K); r(21, 43, 6, 2, '#0d0f22'); r(22, 43, 1, 2, mint); r(25, 43, 1, 2, mint);
      r(12, 40, 5, 5, K); r(13, 41, 3, 3, skin); r(31, 40, 5, 5, K); r(32, 41, 3, 3, skin);
    }
  };
  function portrait(canvas, id, blink) {
    canvas.width = 48; canvas.height = 48;
    const c = canvas.getContext('2d');
    c.clearRect(0, 0, 48, 48);
    (PORTRAITS[id] || PORTRAITS.zoltas)(draw(c), blink);
  }

  /* 작업대의 3D 프린터 (24×24) */
  function printer(canvas) {
    canvas.width = 24; canvas.height = 24;
    const r = draw(canvas.getContext('2d')), rail = '#aab4cc';
    r(2, 2, 20, 20, ink); r(3, 3, 18, 17, '#232a4a');
    r(3, 3, 18, 2, rail); r(4, 5, 1, 14, rail); r(19, 5, 1, 14, rail); r(4, 9, 16, 1, rail);
    r(10, 7, 4, 3, gold); r(11, 10, 2, 1, '#ff9f5a');
    r(9, 13, 6, 4, '#b49bff'); r(9, 13, 6, 1, '#7b5cc8');
    r(5, 17, 14, 2, '#7b5cc8'); r(2, 20, 20, 2, ink);
    r(16, 0, 5, 3, ink); r(17, 1, 3, 1, mint);
  }

  window.Pixel = {
    item: (canvas, cat) => sprite(canvas, ITEMS[cat] || ITEMS.board),
    menu: (canvas, id) => sprite(canvas, MENU[id] || MENU.home),
    mascot, scene, portrait, printer,
    hasItem: cat => cat in ITEMS,
    hasMenu: id => id in MENU
  };
})();
