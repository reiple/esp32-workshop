/* 도트 그래픽: 모든 그림은 canvas에 사각형으로 찍는다 (외부 이미지 없음) */
(function () {
  const PAL = {
    k: '#151632', w: '#e3eaff', g: '#2f8f6b', s: '#aab4cc', y: '#ffd278', r: '#d8505a',
    o: '#ff9f5a', u: '#3a5bd9', c: '#76ffe1', a: '#9fd8ff', v: '#7b5cc8', p: '#b49bff',
    b: '#9a603c', e: '#e0506a'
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

  window.Pixel = {
    item: (canvas, cat) => sprite(canvas, ITEMS[cat] || ITEMS.board),
    menu: (canvas, id) => sprite(canvas, MENU[id] || MENU.home),
    mascot, scene,
    hasItem: cat => cat in ITEMS,
    hasMenu: id => id in MENU
  };
})();
