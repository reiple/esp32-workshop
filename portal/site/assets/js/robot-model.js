/* 실사진을 직육면체의 각 면에 붙인다. 좌표 단위 mm, +Y 위, +Z 정면. */
(() => {
  const commons = 'https://commons.wikimedia.org/wiki/File:';
  const mike = 'https://github.com/mcauser/micropython-ttp223/blob/master/docs/demo.jpg';
  const sources = [
    ['board', 'ESP32 · 55×28×1.6', 'Ubahnverleih', commons + 'ESP32_Espressif_ESP-WROOM-32_Dev_Board.jpg', 'CC0'],
    ['oled', 'SSD1306 · 27×27×4', '-stk', commons + 'Meshtastic_FakeTec_node_with_display_P1089966.jpg', 'CC BY-SA 4.0'],
    ['touch', 'TTP223 · 11×15×2', 'Mike Causer', mike, 'MIT'],
    ['wires', '점퍼선 · 배선 참고', 'Mike Causer', mike, 'MIT'],
    ['bread', '400홀 · 83×55×9', 'Edwiyanto', commons + 'ESP32_Dev_Board.jpg', 'CC BY-SA 4.0'],
    ['servo', 'SG90 몸체 · 23×12×23', 'Suyash Dwivedi', commons + 'Tower_Pro_SG90_micro_servo_motor.jpg', 'CC BY-SA 4.0']
  ];
  const licenses = {
    'CC0': 'https://creativecommons.org/publicdomain/zero/1.0/',
    'CC BY-SA 4.0': 'https://creativecommons.org/licenses/by-sa/4.0/',
    MIT: 'assets/robot/touch-license.txt'
  };
  const modes = {
    base: ['기본형', '앞판에 OLED, 오른쪽 받침에 TTP223을 붙입니다. 뒤쪽 ESP32 보호 케이스는 뚜껑을 생략했습니다. 오른쪽 USB 플러그와 버튼 위를 비워 두세요.'],
    servo: ['서보 확장', '왼쪽에 SG90과 종이 귀를 추가합니다. 귀의 회전 반경을 비우세요. 주황은 GPIO18, 빨강과 갈색은 별도 5V 전원과 공통 GND입니다.'],
    bench: ['배선 시험', '400홀 브레드보드 옆에 ESP32를 놓고 두 모듈을 위에 꽂아 시험합니다. 830홀을 쓸 때는 분리된 전원 레일을 확인하세요.']
  };

  window.robotModel = ext => `<section class="panel lesson" id="robot-model" tabindex="-1">
    <div class="eyebrow">3D / ASSEMBLY</div><h2>실사진으로 보는 조립 예상도</h2>
    <div class="model-actions" role="group" aria-label="로봇 구성">
      ${Object.entries(modes).map(([id, [name]]) => `<button type="button" data-mode="${id}">${name}</button>`).join('')}
    </div>
    <div class="model-stage" role="img" aria-label="로봇 입체 배치. 아래 회전 버튼으로 뒷면까지 확인할 수 있습니다.">
      <div class="model-world" aria-hidden="true"></div>
    </div>
    <div class="model-actions" role="group" aria-label="조립 상태와 시점">
      <button type="button" data-explode aria-pressed="false">분해 보기</button>
      <button type="button" data-turn="-30" aria-label="왼쪽으로 30도 회전">↶</button>
      <button type="button" data-turn="30" aria-label="오른쪽으로 30도 회전">↷</button>
      <button type="button" data-reset>시점 초기화</button>
    </div>
    <p class="model-note" aria-live="polite"></p>
    <p>좌우로 끌어 돌려 보세요. 선은 배선 경로를 단순화했습니다. <a href="#robot/wire">실제 핀 연결은 배선표</a>를 따르세요.</p>
    <p><strong>모든 치수는 추정치(mm)</strong>입니다. WROOM-32 보호 케이스는 사진과 홀 정보가 없어 65×39×14의 열린 받침으로 가정했습니다. BOBO 3.0과 별개입니다.</p>
    <details><summary>부품 실사진 6장 · 치수와 출처</summary>
      <p>구매품과 같은 계열의 대체 사진입니다. ESP32 사진은 Micro USB 30핀 보드이며 실제 USB-C DevKitC V4와 핀 수와 위치가 다릅니다. OLED와 센서도 판매 모델 일치는 미확인입니다.</p>
      <div class="model-photos">${sources.map(([key, name, author, url, license]) => `
        <figure><a href="assets/robot/${key}.jpg" target="_blank" rel="noopener"><img src="assets/robot/${key}.jpg" alt="${name} 사진 크게 보기"></a>
        <figcaption>${name}<br>${ext(url, author)} · ${license === 'MIT'
          ? `<a href="${licenses.MIT}" target="_blank" rel="noopener">MIT</a>`
          : ext(licenses[license], license)}</figcaption></figure>`).join('')}</div>
      <p>원본에서 부품을 잘라 원근과 크기를 보정했습니다. CC BY-SA 사진의 가공본도 같은 조건으로 제공합니다. OLED 눈은 화면 위에 얹은 예시입니다. 점퍼선은 사진을 참고해 경로를 그렸고 케이스, 받침, USB 플러그와 귀는 모형입니다.</p>
    </details>
  </section>`;

  const px = n => (n * 4) + 'px';
  const translate = (x, y, z) => `translate3d(${px(x)},${px(-y)},${px(z)})`;
  function build(mode, exploded) {
    const points = [];
    const pieces = document.createDocumentFragment();
    const gap = exploded ? 1 : 0;
    function plane(w, h, transform, color, cls = '') {
      const face = document.createElement('i');
      face.className = cls;
      face.style.width = px(w);
      face.style.height = px(h);
      face.style.backgroundColor = color;
      face.style.transform = transform + ' translate(-50%,-50%)';
      pieces.append(face);
    }
    function box(x, y, z, w, h, d, color, texture = '', top = false) {
      for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1])
        points.push([x+a*w/2, y+b*h/2, z+c*d/2]);
      const tex = texture ? 'tex-' + texture : '';
      plane(w, h, translate(x,y,z+d/2), color, top ? '' : tex);
      plane(w, h, translate(x,y,z-d/2)+' rotateY(180deg)', color, 'shade');
      plane(w, d, translate(x,y+h/2,z)+' rotateX(90deg)', color, top ? tex : 'light');
      plane(w, d, translate(x,y-h/2,z)+' rotateX(-90deg)', color, 'shade');
      for (const s of [-1,1]) plane(d,h,translate(x+s*w/2,y,z)+' rotateY('+s*90+'deg)',color,'shade');
    }
    // Crossed strips keep thin jumpers visible even edge-on.
    function wire(color, ...path) {
      points.push(...path);
      for (let i = 1; i < path.length; i++) {
        const [x,y,z] = path[i-1], [a,b,c] = path[i];
        const dx = a-x, dy = y-b, dz = c-z;
        const length = Math.hypot(dx,dy,dz);
        if (!length) continue;
        const t = translate((a+x)/2,(b+y)/2,(c+z)/2) +
          ` rotateY(${Math.atan2(-dz,dx)}rad) rotateZ(${Math.asin(dy/length)}rad)`;
        plane(length+.6, 1.1, t, color, 'lead-wire');
        plane(length+.6, 1.1, t+' rotateX(90deg)', color, 'lead-wire');
      }
    }
    const bench = mode === 'bench', servo = mode === 'servo';
    const bx = bench ? 5 : 9, by = (bench ? 6 : 12) + gap*26, bz = bench ? -40 : -11-gap*12;
    const ox = -16-gap*13, oz = 24+gap*24, oy = 24+gap*10;
    const tx = 20+gap*22, ty = 14+gap*12;
    const blue = '#526999', gold = '#dfad61', ink = '#252c40';
    if (bench) {
      box(0, 0, 13, 83,9,55,'#f3ead9','bread',true);
      box(-18, 8+gap*12, 14, 27,4,27,blue,'oled',true);
      box(18, 8+gap*12, 14, 11,2,15,'#bc3e4a','touch',true);
    } else {
      box(0,-2,0,100,4,76,'#b38150');
      box(-16,20,20,39,40,3,gold);
      box(20,11,20,19,22,3,gold);
      box(ox,oy,oz,27,27,4,blue,'oled');
      box(tx,ty,23+gap*19,11,15,2,'#aa3645','touch');
      // Insulating tray with an open USB side.
      box(bx,1,-11,65,2,39,blue);
      box(bx-31.5,8,-11,2,12,39,blue);
      for (const z of [-29.5,7.5]) box(bx,8,z,65,12,2,blue);
      for (const x of [-10,28]) box(x,6.6,-11,3,9.2,18,'#8499c5');
    }
    box(bx,by,bz,55,1.6,28,ink,'board',true);
    for (const side of [-1,1]) {
      box(bx,by-2,bz+side*12.6,48,2,2,ink);
      for (let p=-9;p<=9;p++) box(bx+p*2.54,by-4,bz+side*12.6,.55,3,.55,gold);
    }
    box(bx+26,by+2.4,bz,6,3.2,9,'#c3c9db');
    box(bx+36+gap*12,by+2.4,bz,14,6,11,'#343c59');
    box(bx+49+gap*12,by+2.4,bz,12,4,4,'#596481');
    const red = '#ff6674', ground = '#596078';
    [red,ground,'#5ff7cd','#ffcc61',red,ground,'#cf93ff'].forEach((color,i) => {
      const touch = i >= 4, offset = (touch ? i-5 : i-1.5)*2.54;
      const x = bench ? (touch ? 18 : -18) : (touch ? tx : ox);
      const end = bench ? [x+offset,10+gap*12,touch ? 7 : 1] :
        [x+offset,touch ? ty+7.5 : oy+13.5,touch ? 23+gap*19 : oz];
      const start = bx+(touch ? 12 : -12)+offset;
      const high = Math.max(by+9,end[1]+5)+i%4*2;
      wire(color,[start,by+1,bz+12.6],[start,high-5,bz+12.6],[x+offset,high,end[2]-7],end);
    });
    if (servo) {
      const sx = -36-gap*24;
      box(sx,13,-4,23,23,12,'#307cbe','servo');
      box(sx-6,26,-4,7,4,7,'#ecf4ff');
      box(sx-6,29+gap*6,-4,17,2,4,'#ecf4ff');
      box(sx-6,40+gap*6,-4,12,20,1,'#ffba60');
      wire('#ff9e40',[sx,9,-10],[sx,by+6,-22],[bx+5,by+1,bz-12]);
      wire(red,[sx,9,-10],[sx,17,-24],[sx,17,-49]);
      wire('#ac7052',[sx,7,-10],[sx+3,15,-24],[sx+3,15,-49]);
      wire('#ac7052',[sx+3,15,-24],[bx-5,by+1,bz-12]);
    }
    return { pieces, points };
  }

  window.mountRobotModel = root => {
    const stage = root.querySelector('.model-stage'), world = stage.firstElementChild;
    const explode = root.querySelector('[data-explode]');
    let mode = 'base', exploded = false, angle = -32, points, drag;
    function rotate() {
      const pitch = mode === 'bench' ? -55 : -29;
      const matrix = new DOMMatrix().rotateAxisAngle(1,0,0,pitch).rotateAxisAngle(0,1,0,angle);
      const projected = points.map(([x,y,z]) => matrix.transformPoint({ x, y:-y, z }));
      const xs = projected.map(p => p.x), ys = projected.map(p => p.y);
      const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys);
      const scale = .88*Math.min(stage.clientWidth/(right-left),stage.clientHeight/(bottom-top));
      world.style.transform = `translate(${-scale*(left+right)/2}px,${-scale*(top+bottom)/2}px) scale3d(${scale/4},${scale/4},${scale/4}) rotateX(${pitch}deg) rotateY(${angle}deg)`;
    }
    function update() {
      const scene = build(mode, exploded);
      points = scene.points;
      world.replaceChildren(scene.pieces);
      root.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', String(mode === b.dataset.mode)));
      explode.setAttribute('aria-pressed', String(exploded));
      root.querySelector('.model-note').textContent = (exploded ? '분해 상태 · ' : '조립 상태 · ') + modes[mode][1];
      rotate();
    }
    root.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.mode) {
        mode = b.dataset.mode;
        angle = mode === 'servo' ? 28 : -32;
      }
      else if (b === explode) exploded = !exploded;
      else {
        angle = b.dataset.turn ? angle + Number(b.dataset.turn) : (mode === 'servo' ? 28 : -32);
        rotate();
        return;
      }
      update();
    });
    stage.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button !== 0) return;
      stage.setPointerCapture(e.pointerId);
      drag = { x: e.clientX, angle };
    });
    stage.addEventListener('pointermove', e => {
      if (!drag || !stage.hasPointerCapture(e.pointerId)) return;
      angle = drag.angle + (e.clientX-drag.x)*270/stage.clientWidth;
      rotate();
    });
    stage.addEventListener('lostpointercapture', () => { drag = null; });
    update();
    const observer = new ResizeObserver(() => stage.isConnected ? rotate() : observer.disconnect());
    observer.observe(stage);
  };
})();
