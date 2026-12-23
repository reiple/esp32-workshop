/* ESP32-C3 SuperMini (HW-466AB) ↔ 0.96인치 I2C OLED (4핀) 인터랙티브 배선도 */
(() => {
  const MODES = {
    def: {
      tabLabel: '기본 I2C 핀 (GPIO 8/9)',
      tabSub: 'Wire.begin() 기본값',
      tone: 'mint',
      bannerTitle: '기본 I2C 핀 (구매처 HW-466AB 핀맵 기준 · GPIO 8=SDA, GPIO 9=SCL)',
      bannerBody: '<code>Wire.begin()</code> 기본값 그대로 동작합니다. 전원(<code>GND</code>·<code>3V3</code>)은 <strong>아래쪽 줄</strong>, 신호(<code>SDA=8</code>·<code>SCK=9</code>)는 <strong>위쪽 줄</strong>에 연결하세요.',
      tableHeading: '기본 I2C 배선표 (GPIO 8/9 · 코드 수정 없음)',
      screenSub: 'Wire.begin() (8,9)',
      codeLine: 'Wire.begin(); // 기본 I2C: SDA = GPIO 8, SCL(OLED SCK) = GPIO 9',
      rows: [
        { wire: 'gnd', colorName: '검은색', swatch: '#1e293b', oled: 'GND', pin: 'GND', pos: '<strong>아래쪽 줄</strong> · 오른쪽 USB-C 끝에서 2번째' },
        { wire: 'vdd', colorName: '빨간색', swatch: '#ef4444', oled: 'VDD', pin: '3V3', pos: '<strong>아래쪽 줄</strong> · 오른쪽 USB-C 끝에서 3번째' },
        { wire: 'sda', colorName: '파란색', swatch: '#3b82f6', oled: 'SDA', pin: 'GPIO 8 (SDA)', pos: '<strong>위쪽 줄</strong> · 오른쪽 USB-C 끝에서 4번째' },
        { wire: 'sck', colorName: '노란색', swatch: '#eab308', oled: 'SCK', pin: 'GPIO 9 (SCL)', pos: '<strong>위쪽 줄</strong> · 오른쪽 USB-C 끝에서 5번째' }
      ]
    },
    alt: {
      tabLabel: '대체 I2C 핀 (GPIO 4/5)',
      tabSub: 'LED·BOOT 간섭 회피',
      tone: 'gold',
      bannerTitle: '대체 I2C 핀 (GPIO 4=SDA, GPIO 5=SCL)',
      bannerBody: '내장 LED(<code>GPIO 8</code>)와 BOOT 버튼(<code>GPIO 9</code>) 간섭을 피할 수 있습니다. 코드에서 반드시 <code>Wire.begin(4, 5);</code>를 지정해야 합니다.',
      tableHeading: '대체 I2C 배선표 (GPIO 4/5 · LED/BOOT 간섭 회피)',
      screenSub: 'Wire.begin(4, 5)',
      codeLine: 'Wire.begin(4, 5); // 대체 I2C: SDA = GPIO 4, SCL(OLED SCK) = GPIO 5',
      rows: [
        { wire: 'gnd', colorName: '검은색', swatch: '#1e293b', oled: 'GND', pin: 'GND', pos: '<strong>아래쪽 줄</strong> · 오른쪽 USB-C 끝에서 2번째' },
        { wire: 'vdd', colorName: '빨간색', swatch: '#ef4444', oled: 'VDD', pin: '3V3', pos: '<strong>아래쪽 줄</strong> · 오른쪽 USB-C 끝에서 3번째' },
        { wire: 'sda', colorName: '파란색', swatch: '#3b82f6', oled: 'SDA', pin: 'GPIO 4', pos: '<strong>아래쪽 줄</strong> · 오른쪽 USB-C 끝에서 4번째 (<code>Wire.begin(4, 5)</code>)' },
        { wire: 'sck', colorName: '노란색', swatch: '#eab308', oled: 'SCK', pin: 'GPIO 5', pos: '<strong>위쪽 줄</strong> · 오른쪽 USB-C 끝에서 1번째 (<code>Wire.begin(4, 5)</code>)' }
      ]
    }
  };

  const INIT_SNIPPET = String.raw`#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

Adafruit_SSD1306 oled(128, 64, &Wire, -1);

void setup() {
  Serial.begin(115200);

  // (A) 기본 I2C 핀 (HW-466AB 핀맵 기준: SDA = GPIO 8, SCL = GPIO 9)
  Wire.begin();

  // (B) 대체 I2C 핀 (내장 LED GPIO 8 · BOOT GPIO 9 간섭 회피: SDA = GPIO 4, SCL = GPIO 5)
  // 위 Wire.begin(); 대신 아래 한 줄을 사용하세요.
  // Wire.begin(4, 5);

  if (!oled.begin(SSD1306_SWITCHCAPVCC, 0x3C)) {
    Serial.println("OLED ERROR");
    while (true) delay(1000);
  }
}`;

  const TOP_PINS = ['21', '20', '10', '9 (SCL)', '8 (SDA)', '7', '6', '5'];
  const BOT_PINS = ['0', '1', '2', '3', '4', '3V3', 'GND', '5V'];

  /* ---------- 그림: MODES 의 배선표와 TOP_PINS·BOT_PINS 에서 바로 그린다 (좌표에 연결을 따로 적지 않는다) ----------
   * 방향은 앞면·칩 위쪽, 안테나 왼쪽, USB-C 오른쪽. OLED 는 핀이 위쪽
   * wide: OLED 왼쪽 · 보드 오른쪽 / tall: 작은 화면용, OLED 위 · 보드 아래. 글씨는 가장 좁게 보일 때도 11px 이상이 되는 크기다 */
  const OLED_PINS = ['GND', 'VDD', 'SCK', 'SDA'];
  const COLOR_SHORT = { gnd: '검정', vdd: '빨강', sda: '파랑', sck: '노랑' };
  const LAYOUTS = {
    wide: {
      w: 720, h: 394, font: 15, base: [28, 64, 692, 226], trench: 172,
      oled: { x: 36, y: 84, w: 200, h: 192, pad: 40 },
      board: { x: 406, y: 84, w: 274, h: 192, first: 18, pad: 34, usb: [632, 72], chip: 524, button: 578 },
      top: [22, 48], left: [8, 20], bottom: [300, 326, 352], mid: 262, caption: [543, 384], spare: [676, 298]
    },
    tall: {
      w: 320, h: 546, font: 15, base: [0, 40, 320, 402], trench: 340,
      oled: { x: 44, y: 44, w: 192, h: 154, pad: 34 },
      board: { x: 44, y: 260, w: 236, h: 180, first: 12, pad: 30, usb: [238, 62], chip: 152, button: 204 },
      top: [14, 30], left: [8, 20, 32], right: [250, 266], gap: [216, 240], bottom: [456, 480, 505], caption: [160, 536], spare: [281, 455]
    }
  };
  const pinId = p => p.replace(/^GPIO /, '').replace(/ \(.*/, '');
  const MONO = 'font-family="ui-monospace, Consolas, \'Apple SD Gothic Neo\', \'Malgun Gothic\', monospace" font-weight="700"';

  function pads(L) {
    const o = L.oled, b = L.board, side = (o.w - o.pad * 3) / 2;
    return {
      oled: OLED_PINS.map((id, i) => ({ id, x: o.x + side + o.pad * i, y: o.y + 15 })),
      top: TOP_PINS.map((p, i) => ({ id: pinId(p), row: 'top', x: b.x + b.first + b.pad * i, y: b.y + 15 })),
      bottom: BOT_PINS.map((p, i) => ({ id: pinId(p), row: 'bottom', x: b.x + b.first + b.pad * i, y: b.y + b.h - 15 }))
    };
  }
  // 전원 두 줄은 OLED 왼쪽을 돌아 보드 아래로, 신호 두 줄은 오른쪽으로 보낸다. 쓰지 않는 핀 위로는 지나가지 않는다
  function route(L, wire, a, b) {
    const [t1, t2] = L.top, [b0, b1, b2] = L.bottom, [l1, l2, l3] = L.left;
    if (wire === 'gnd') return [[a.x, a.y], [a.x, t2], [l2, t2], [l2, b1], [b.x, b1], [b.x, b.y]];
    if (wire === 'vdd') return [[a.x, a.y], [a.x, t1], [l1, t1], [l1, b2], [b.x, b2], [b.x, b.y]];
    const y = wire === 'sck' ? t1 : t2;
    if (L.mid) return b.row === 'top' ? [[a.x, a.y], [a.x, y], [b.x, y], [b.x, b.y]]
      : [[a.x, a.y], [a.x, y], [L.mid, y], [L.mid, b0], [b.x, b0], [b.x, b.y]];
    const x = L.right[wire === 'sck' ? 1 : 0], g = L.gap[wire === 'sck' ? 1 : 0];
    if (b.row === 'bottom') return [[a.x, a.y], [a.x, y], [x, y], [x, g], [l3, g], [l3, b0], [b.x, b0], [b.x, b.y]];
    return b.x === x ? [[a.x, a.y], [a.x, y], [x, y], [b.x, b.y]] : [[a.x, a.y], [a.x, y], [x, y], [x, g], [b.x, g], [b.x, b.y]];
  }
  function pathOf(points, r = 8) {
    const toward = (p, q) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]), k = Math.min(r, d / 2) / d; return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; };
    return points.map((p, i) => i === 0 ? 'M ' + p.join(' ') : i === points.length - 1 ? 'L ' + p.join(' ')
      : 'L ' + toward(p, points[i - 1]).join(' ') + ' Q ' + p.join(' ') + ' ' + toward(p, points[i + 1]).join(' ')).join(' ');
  }
  const textWidth = (t, font) => [...t].reduce((n, c) => n + (c > '\u2fff' ? 1 : .56) * font, 0);
  const PILL = { gnd: ['#0f172a', '#94a3b8', '#f1f5f9'], vdd: ['#450a0a', '#ef4444', '#fecaca'], sda: ['#172554', '#3b82f6', '#bfdbfe'], sck: ['#422006', '#eab308', '#fef08a'] };
  function pill(L, wire, text, x, y, anchor = 'middle') {
    const [bg, line, ink] = PILL[wire], w = Math.ceil(textWidth(text, L.font)) + 10, left = anchor === 'end' ? x - w : x - w / 2;
    return '<rect x="' + left + '" y="' + (y - 10.5) + '" width="' + w + '" height="21" rx="4" fill="' + bg + '" stroke="' + line + '" stroke-width="1.2"/>' +
      '<text x="' + (left + w / 2) + '" y="' + (y + L.font * .35) + '" text-anchor="middle" fill="' + ink + '">' + text + '</text>';
  }
  function wireLabel(L, r, points, b) {
    const name = COLOR_SHORT[r.wire], full = r.oled + ' → ' + r.pin.replace(' (', ' / ').replace(')', '') + ' (' + name + ')';
    if (L.mid) {
      const [p, q] = b.row === 'top' ? [points[1], points[2]] : [points[points.length - 3], points[points.length - 2]];
      return pill(L, r.wire, full, (Math.max(p[0], r.wire === 'gnd' || r.wire === 'vdd' ? 28 : 0) + q[0]) / 2, p[1]);
    }
    const short = r.oled + '→' + b.id + ' (' + name + ')';
    if (r.wire === 'gnd' || r.wire === 'vdd') return pill(L, r.wire, short, 116, points[3][1]);
    if (b.row === 'bottom') return pill(L, r.wire, short, 150, points[3][1]);
    return pill(L, r.wire, short, b.x - 8, L.gap[r.wire === 'sck' ? 1 : 0], 'end');
  }
  function wires(L, modeKey) {
    const P = pads(L), board = [...P.top, ...P.bottom], order = ['sck', 'sda', 'vdd', 'gnd'];
    const rows = [...MODES[modeKey].rows].sort((a, b) => order.indexOf(a.wire) - order.indexOf(b.wire));
    return rows.map(r => {
      const a = P.oled.find(p => p.id === r.oled), b = board.find(p => p.id === pinId(r.pin)), points = route(L, r.wire, a, b);
      const d = pathOf(points), halo = r.wire === 'gnd' ? '#cbd5e1' : r.wire === 'vdd' ? '#eceff4' : '#0d1124';
      const dot = p => '<circle cx="' + p.x + '" cy="' + p.y + '" r="5" fill="' + r.swatch + '" stroke="' + (r.wire === 'gnd' ? '#f8fafc' : '#0d1124') + '" stroke-width="1.5"/>';
      return '<g class="c3-wire" data-wire="' + r.wire + '">' +
        '<path d="' + d + '" fill="none" stroke="' + halo + '" stroke-width="8"/>' +
        '<path class="c3-line" d="' + d + '" fill="none" stroke="' + r.swatch + '" stroke-width="4.5"/>' + dot(a) + dot(b) + wireLabel(L, r, points, b) + '</g>';
    }).join('');
  }
  // 핀 이름표 색: 기본 I2C 민트, 대체 I2C 의 4·5 는 파랑·노랑, 전원은 빨강·회색
  const TAG = { 9: ['#ccfbf1', '#0d9488', '#115e59'], 8: ['#ccfbf1', '#0d9488', '#115e59'], 5: ['#fef08a', '#ca8a04', '#854d0e'], 4: ['#dbeafe', '#2563eb', '#1e40af'],
    '3V3': ['#fee2e2', '#dc2626', '#991b1b'], GND: ['#e2e8f0', '#334155', '#0f172a'], '5V': ['#fecaca', '#b91c1c', '#991b1b'] };
  function pad(L, p, where) {
    const below = where !== 'bottom', y = below ? p.y + 23 : p.y - 13, tag = where !== 'oled' && TAG[p.id];
    return '<g data-pad="' + where + '"><circle cx="' + p.x + '" cy="' + p.y + '" r="5.5" fill="#e2e8f0" stroke="#475569" stroke-width="1.5"/>' +
      (tag ? '<rect x="' + (p.x - L.board.pad / 2 + 1) + '" y="' + (y - 14) + '" width="' + (L.board.pad - 2) + '" height="19" fill="' + tag[0] + '" stroke="' + tag[1] + '"/>' : '') +
      '<text x="' + p.x + '" y="' + y + '" text-anchor="middle" fill="' + (tag ? tag[2] : '#ffffff') + '">' + p.id + '</text></g>';
  }
  const chip = (x, y, r, text, font) => '<path d="M ' + x + ' ' + (y - r) + ' L ' + (x + r) + ' ' + y + ' L ' + x + ' ' + (y + r) + ' L ' + (x - r) + ' ' + y + ' Z" fill="#2d3748" stroke="#64748b" stroke-width="1.5"/>' +
    '<text x="' + x + '" y="' + (y + font * .35) + '" text-anchor="middle" fill="#ffffff">' + text + '</text>';
  function diagram(key) {
    const L = LAYOUTS[key], P = pads(L), o = L.oled, b = L.board, cy = b.y + b.h / 2, [bx, by, bw, bh] = L.base;
    const eye = x => '<rect x="' + (x - 14) + '" y="' + (o.y + o.h / 2 - 24) + '" width="28" height="32" fill="#74f5ce"/><rect x="' + (x - 8) + '" y="' + (o.y + o.h / 2 - 18) + '" width="8" height="8" fill="#eef1ff"/>';
    return '<svg class="c3-svg c3-' + key + '" data-c3-layout="' + key + '" viewBox="0 0 ' + L.w + ' ' + L.h + '" xmlns="http://www.w3.org/2000/svg" role="img" font-size="' + L.font + '" ' + MONO +
      ' aria-label="ESP32-C3 SuperMini HW-466AB와 0.96인치 4핀 I2C OLED 배선도 (앞면·칩 위쪽, 안테나 왼쪽, USB-C 오른쪽)">' +
      '<defs><pattern id="c3-holes-' + key + '" width="16" height="16" patternUnits="userSpaceOnUse"><rect x="6" y="6" width="4" height="4" fill="#cfd6e2"/></pattern></defs>' +
      '<rect x="' + bx + '" y="' + by + '" width="' + bw + '" height="' + bh + '" fill="#eceff4"/><rect x="' + bx + '" y="' + by + '" width="' + bw + '" height="' + bh + '" fill="url(#c3-holes-' + key + ')"/>' +
      '<rect x="' + bx + '" y="' + L.trench + '" width="' + bw + '" height="16" fill="#cfd6e2"/>' +
      // OLED
      '<rect x="' + o.x + '" y="' + o.y + '" width="' + o.w + '" height="' + o.h + '" fill="#12508f" stroke="#0c3c6e" stroke-width="2"/>' +
      '<rect x="' + (o.x + 12) + '" y="' + (o.y + 48) + '" width="' + (o.w - 24) + '" height="' + (o.h - 78) + '" fill="#070b16" stroke="#334155" stroke-width="1.5"/>' +
      eye(o.x + o.w / 2 - 32) + eye(o.x + o.w / 2 + 32) +
      '<text data-c3-screen-sub x="' + (o.x + o.w / 2) + '" y="' + (o.y + o.h - 38) + '" text-anchor="middle" fill="#74f5ce">' + MODES.def.screenSub + '</text>' +
      '<text x="' + (o.x + o.w / 2) + '" y="' + (o.y + o.h - 10) + '" text-anchor="middle" fill="#ffffff">OLED 0.96" (4핀 I2C)</text>' +
      // SuperMini
      '<rect x="' + b.x + '" y="' + b.y + '" width="' + b.w + '" height="' + b.h + '" fill="#1a1f29" stroke="#334155" stroke-width="2"/>' +
      '<rect x="' + (b.x + 2) + '" y="' + (cy - 25) + '" width="14" height="50" fill="#dc2626" stroke="#fca5a5"/><text x="' + (b.x + 20) + '" y="' + (cy + L.font * .35) + '" fill="#fecaca">안테나</text>' +
      chip(b.chip, cy, 41, 'ESP32-C3', L.font) +
      [-28, 10].map(dy => '<rect x="' + b.button + '" y="' + (cy + dy) + '" width="18" height="18" fill="#cbd5e1" stroke="#64748b"/><rect x="' + (b.button + 5) + '" y="' + (cy + dy + 5) + '" width="8" height="8" fill="#475569"/>').join('') +
      '<rect x="' + b.usb[0] + '" y="' + (cy - 30) + '" width="' + b.usb[1] + '" height="60" fill="#cbd5e1" stroke="#475569" stroke-width="2"/><text x="' + (b.usb[0] + b.usb[1] / 2) + '" y="' + (cy + L.font * .35) + '" text-anchor="middle" fill="#0f172a">USB-C</text>' +
      P.oled.map(p => pad(L, p, 'oled')).join('') + P.top.map(p => pad(L, p, 'top')).join('') + P.bottom.map(p => pad(L, p, 'bottom')).join('') +
      '<text x="' + L.caption[0] + '" y="' + L.caption[1] + '" text-anchor="middle" fill="#eef1ff">ESP32-C3 SuperMini (앞면·칩 위쪽)</text>' +
      '<g data-c3-wires="def">' + wires(L, 'def') + '</g><g data-c3-wires="alt" hidden aria-hidden="true">' + wires(L, 'alt') + '</g>' +
      '<rect x="' + (L.spare[0] - 36) + '" y="' + (L.spare[1] - 10) + '" width="72" height="20" fill="#1e293b" stroke="#f87171"/><text x="' + L.spare[0] + '" y="' + (L.spare[1] + 5) + '" text-anchor="middle" fill="#fecaca">5V 미사용</text>' +
      '</svg>';
  }

  /* 뒤집기 도식 3단계. 핀 순서는 모두 TOP_PINS·BOT_PINS 에서 나온다 (뒷면 실크 인쇄는 3V3 를 3.3, GND 를 G 로 줄여 쓴다) */
  const SILK = { '3V3': '3.3', GND: 'G' };
  const tone = id => ['5', '6', '7', '8', '9'].includes(id) ? '#74f5ce' : ['5V', 'GND', '3V3', '4'].includes(id) ? '#ff7d8c' : '#b4bfdd';
  function flipStep(step) {
    const top = TOP_PINS.map(pinId), bot = BOT_PINS.map(pinId), svg = (w, h, label, body) =>
      '<svg class="c3-flip-svg" data-flip="' + step + '" viewBox="0 0 ' + w + ' ' + h + '" xmlns="http://www.w3.org/2000/svg" role="img" font-size="15" ' + MONO + ' aria-label="' + label + '">' + body + '</svg>';
    const label = (id, x, y, anchor, side, name = id) => '<text data-side="' + side + '" x="' + x + '" y="' + y + '" text-anchor="' + anchor + '" fill="' + tone(id) + '">' + name + '</text>';
    if (step === 'mount') return svg(264, 226, '브레드보드 실제 방향: 위쪽 줄 ' + top.join(' ') + ', 아래쪽 줄 ' + bot.join(' ') + ', USB-C 오른쪽',
      '<rect x="8" y="30" width="240" height="166" fill="#1e242b" stroke="#74f5ce" stroke-width="2"/><rect x="10" y="88" width="12" height="50" fill="#dc2626"/>' +
      '<rect x="204" y="86" width="56" height="54" fill="#94a3b8"/><text x="232" y="118" text-anchor="middle" fill="#0f172a">USB-C</text>' + chip(122, 113, 36, '칩 위쪽', 14) +
      '<text x="122" y="66" text-anchor="middle" fill="#eef1ff">위쪽 줄</text><text x="122" y="172" text-anchor="middle" fill="#eef1ff">아래쪽 줄</text>' +
      top.map((id, i) => '<circle cx="' + (23 + 30 * i) + '" cy="42" r="4" fill="#e2e8f0"/>' + label(id, 23 + 30 * i, 22, 'middle', 'top')).join('') +
      bot.map((id, i) => '<circle cx="' + (23 + 30 * i) + '" cy="184" r="4" fill="#e2e8f0"/>' + label(id, 23 + 30 * i, 216, 'middle', 'bottom')).join(''));
    // USB-C 가 위쪽인 두 면: 위에서 아래로 읽으면 각 줄의 USB-C 쪽 핀부터 나온다
    const back = step === 'back', left = [...(back ? bot : top)].reverse(), right = [...(back ? top : bot)].reverse();
    return svg(264, 226, (back ? '구매처 핀맵, 글씨가 있는 뒷면' : '칩이 있는 앞면') + ': USB-C 위쪽, 왼쪽 줄 ' + left.join(' ') + ', 오른쪽 줄 ' + right.join(' '),
      '<rect x="76" y="22" width="112" height="196" fill="#1e242b" stroke="#475569" stroke-width="2"/><rect x="102" y="4" width="60" height="28" fill="#94a3b8"/><text x="132" y="23" text-anchor="middle" fill="#0f172a">USB-C</text>' +
      (back ? '<text x="132" y="116" text-anchor="middle" fill="#ffffff">HW-466AB</text><text x="132" y="138" text-anchor="middle" fill="#b4bfdd">(글씨 면)</text>' : chip(132, 122, 32, '칩', 15)) +
      [[left, 'left', 86, 66, 'end'], [right, 'right', 178, 198, 'start']].map(([ids, side, cx, x, anchor]) => ids.map((id, i) =>
        '<circle cx="' + cx + '" cy="' + (46 + 22 * i) + '" r="4" fill="#e2e8f0"/>' + label(id, x, 51 + 22 * i, anchor, side, SILK[id] || id)).join('')).join(''));
  }

  function renderRows(modeKey) {
    const mode = MODES[modeKey];
    return mode.rows.map(r => `
      <tr data-wire="${r.wire}" tabindex="0" aria-pressed="false">
        <td><span class="c3-swatch"><span class="c3-swatch-dot c3-dot-${r.wire}" aria-hidden="true"></span>${r.colorName}</span></td>
        <td><span class="c3-pin-chip">${r.oled}</span></td>
        <td><span class="c3-pin-chip c3-chip-${mode.tone}">${r.pin}</span></td>
        <td>${r.pos}</td>
      </tr>`).join('');
  }

  window.robotSuperMiniWiring = function (esc) {
    const def = MODES.def;
    return `<section id="robot-supermini" class="panel lesson c3-wiring" tabindex="-1">
      <p class="eyebrow">ESP32-C3 SUPERMINI · HW-466AB</p>
      <h2><em>C3</em> · ESP32-C3 SuperMini ↔ 0.96" OLED 배선도</h2>
      <p>DevKitC V4 대신 초소형 보드(<strong>ESP32-C3 SuperMini, HW-466AB</strong>)로 로봇을 만들 때 참고하는 전용 배선 가이드입니다. 실제 브레드보드 장착 방향(<strong>앞면·칩 위쪽 · 안테나 왼쪽 · USB-C 오른쪽</strong>) 기준으로 정리했습니다.</p>

      <ul class="c3-specs" aria-label="대상 하드웨어 규격">
        <li><span class="badge c-mint">MCU</span> ESP32-C3 SuperMini (HW-466AB, 약 23mm × 18mm)</li>
        <li><span class="badge c-gold">OLED</span> 0.96인치 I2C OLED (4핀: GND · VDD · SCK · SDA)</li>
      </ul>

      <div class="c3-controls">
        <div class="c3-tabs" role="tablist" aria-label="ESP32-C3 SuperMini I2C 연결 모드">
          <button type="button" class="c3-tab" role="tab" data-c3-mode="def" aria-selected="true" aria-controls="c3-diagram-panel">
            <span class="c3-tab-dot c3-tab-mint" aria-hidden="true"></span>
            <span>${def.tabLabel}<small>${def.tabSub}</small></span>
          </button>
          <button type="button" class="c3-tab" role="tab" data-c3-mode="alt" aria-selected="false" aria-controls="c3-diagram-panel">
            <span class="c3-tab-dot c3-tab-gold" aria-hidden="true"></span>
            <span>${MODES.alt.tabLabel}<small>${MODES.alt.tabSub}</small></span>
          </button>
        </div>
        <button type="button" class="c3-reset" data-c3-clear hidden>배선 강조 해제</button>
      </div>

      <div id="c3-diagram-panel" role="tabpanel">
        <div class="c3-banner c3-banner-mint" data-c3-banner aria-live="polite">
          <strong data-c3-banner-title>${def.bannerTitle}</strong>
          <p data-c3-banner-body>${def.bannerBody}</p>
        </div>

        <div class="c3-stage" data-c3-stage>${diagram('wide')}${diagram('tall')}</div>

        <div class="c3-pin-strip" data-c3-strip aria-label="SuperMini 물리적 핀 배치">
          <div>
            <span class="c3-strip-label">위쪽 줄 (안테나 → USB-C)</span>
            <div class="c3-strip-pins">${TOP_PINS.map(p => `<span class="c3-strip-chip${p.includes('SCL') || p.includes('SDA') ? ' is-mint' : p === '5' ? ' is-gold' : ''}">${p}</span>`).join('')}</div>
          </div>
          <div>
            <span class="c3-strip-label">아래쪽 줄 (안테나 → USB-C)</span>
            <div class="c3-strip-pins">${BOT_PINS.map(p => `<span class="c3-strip-chip${p === '4' ? ' is-blue' : p === '3V3' || p === 'GND' ? ' is-power' : p === '5V' ? ' is-danger' : ''}">${p}</span>`).join('')}</div>
          </div>
        </div>

        <div class="c3-box" data-c3-table-box>
          <div class="c3-box-head">
            <h3 data-c3-table-heading>${def.tableHeading}</h3>
            <span class="c3-hint">선이나 행을 클릭·호버하면 해당 배선만 강조됩니다</span>
          </div>
          <div class="c3-table-wrap">
            <table class="c3-table" aria-label="ESP32-C3 SuperMini OLED 배선표">
              <thead>
                <tr><th>권장 색</th><th>OLED 핀</th><th>SuperMini 핀</th><th>위치 (앞면·오른쪽 USB-C 끝에서)</th></tr>
              </thead>
              <tbody data-c3-tbody>${renderRows('def')}</tbody>
            </table>
          </div>
          <div class="c3-code-line" data-c3-code-line>${esc(def.codeLine)}</div>
        </div>
      </div>

      <div class="c3-box">
        <h3>뒷면 핀맵 → 앞면 브레드보드 변환 도식</h3>
        <p class="c3-subcopy">구매처 핀맵(<code>HW-466AB</code> 글씨 면)은 <strong>보드 뒷면</strong> 기준입니다. 칩이 위를 보도록 뒤집은 뒤 USB-C를 오른쪽으로 90° 돌리면 실제 장착 방향과 일치합니다.</p>
        <ol class="c3-flip">
          <li><b>① 구매처 핀맵 (뒷면)</b>${flipStep('back')}</li>
          <li class="c3-flip-turn"><b>좌우 뒤집기</b><span aria-hidden="true">→</span><small>(앞면 보기)</small></li>
          <li><b>② 앞면 (칩 위쪽)</b>${flipStep('front')}</li>
          <li class="c3-flip-turn"><b>시계방향 90°</b><span aria-hidden="true">→</span><small>(장착 방향)</small></li>
          <li><b>③ 브레드보드 실제 방향</b>${flipStep('mount')}</li>
        </ol>
        <div class="c3-danger-note" role="note">
          <strong>⚠ 5V 직결 위험 경고:</strong> 뒷면 핀맵을 뒤집지 않고 앞면 보드에 그대로 꽂으면 위·아래 줄이 반전되어 OLED <code>SDA</code>가 <code>5V</code> 핀에 직결됩니다. USB 전원을 연결하기 전에 아래쪽 줄 맨 오른쪽 <code>5V</code> 핀이 비어 있는지 반드시 확인하세요.
        </div>
      </div>

      <div class="c3-box">
        <h3>핵심 주의사항 4가지</h3>
        <ol class="c3-cautions">
          <li class="c3-caution is-danger">
            <strong>1. 앞면↔뒷면 반전 주의 (5V 직결 위험)</strong>
            <p>구매처 핀맵(<code>HW-466AB</code> 글씨 면)은 보드 <strong>뒷면</strong> 기준입니다. 칩이 위를 보게(앞면) 놓고 USB-C를 오른쪽으로 두면 <code>5V·GND·3V3·4</code>가 <strong>아래쪽 줄</strong>, <code>5·6·7·8·9</code>가 <strong>위쪽 줄</strong>에 옵니다. 반대로 꽂으면 OLED <code>SDA</code>가 <code>5V</code>에 직결되어 OLED가 손상될 수 있습니다.</p>
          </li>
          <li class="c3-caution">
            <strong>2. I2C <code>SCK</code> vs SPI <code>SCK</code> 구분</strong>
            <p>4핀 OLED의 <code>SCK</code>는 I2C 클록(<code>SCL</code>)이며, SuperMini 핀맵에서 <code>GPIO 4</code> 옆에 적힌 <code>SCK</code>는 <strong>SPI 클록</strong>입니다. 코드에서 <code>Wire.begin()</code> 기본값은 <code>GPIO 8/9</code>이며, 대체 핀을 쓸 때는 <code>Wire.begin(4, 5);</code>를 반드시 명시해야 합니다.</p>
          </li>
          <li class="c3-caution">
            <strong>3. 핀 헤더 방향 및 납땜</strong>
            <p>브레드보드에 꽂아 쓸 때는 <strong>긴 핀이 아래로 향하게</strong> 납땜해야 브레드보드 내부 접점에 제대로 닿습니다. 핀 헤더가 위로 향하도록 납땜된 상태라면 브레드보드 대신 <strong>암(Female) 점퍼선</strong>으로 위쪽 핀에 직접 연결하세요.</p>
          </li>
          <li class="c3-caution">
            <strong>4. 전선 색상 관례</strong>
            <p>역전압 혼동을 막기 위해 <code>VDD(3V3) = 빨간색</code>, <code>GND = 검은색</code>으로 통일하는 것을 권장합니다. 신호선도 <code>SDA = 파란색</code>, <code>SCK(SCL) = 노란색</code>처럼 구분하면 배선 검수가 훨씬 빨라집니다.</p>
          </li>
        </ol>
      </div>

      <div class="c3-box">
        <h3>Arduino I2C 초기화 코드 예시</h3>
        <p class="c3-subcopy">아래 <a href="#robot/code">04 · 표정 코드 올리기</a> 스케치의 <code>Wire.begin(21, 22);</code>(DevKitC V4용)를 SuperMini 배선 모드에 맞게 <code>Wire.begin();</code> 또는 <code>Wire.begin(4, 5);</code>로 바꿔 사용하세요.</p>
        <div class="code" id="robot-supermini-code">
          <button type="button" class="copy" aria-live="polite" data-copy="robot-supermini-code">복사</button>
          <pre tabindex="0" aria-label="ESP32-C3 SuperMini Arduino I2C 초기화 코드"><code>${esc(INIT_SNIPPET)}</code></pre>
        </div>
      </div>
    </section>`;
  };

  window.mountSuperMiniWiring = function (root) {
    if (!root) return;
    const stage = root.querySelector('[data-c3-stage]');
    const banner = root.querySelector('[data-c3-banner]');
    const bannerTitle = root.querySelector('[data-c3-banner-title]');
    const bannerBody = root.querySelector('[data-c3-banner-body]');
    const screenSubs = root.querySelectorAll('[data-c3-screen-sub]');
    const tableHeading = root.querySelector('[data-c3-table-heading]');
    const tbody = root.querySelector('[data-c3-tbody]');
    const codeLine = root.querySelector('[data-c3-code-line]');
    const clearBtn = root.querySelector('[data-c3-clear]');
    const tabs = [...root.querySelectorAll('[data-c3-mode]')];
    const wireLayers = {
      def: root.querySelectorAll('[data-c3-wires="def"]'),
      alt: root.querySelectorAll('[data-c3-wires="alt"]')
    };

    let currentMode = 'def';
    let lockedWire = null;

    function clearHighlight() {
      stage.classList.remove('is-dimmed');
      root.querySelectorAll('.c3-wire.is-hl').forEach(el => el.classList.remove('is-hl'));
      tbody.querySelectorAll('tr.is-hl').forEach(tr => {
        tr.classList.remove('is-hl');
        tr.setAttribute('aria-pressed', 'false');
      });
      clearBtn.hidden = !lockedWire;
    }

    function highlightWire(wire) {
      if (!wire) { clearHighlight(); return; }
      stage.classList.add('is-dimmed');
      wireLayers[currentMode].forEach(layer => layer.querySelectorAll('.c3-wire').forEach(el => el.classList.toggle('is-hl', el.dataset.wire === wire)));
      tbody.querySelectorAll('tr').forEach(tr => {
        const hit = tr.dataset.wire === wire;
        tr.classList.toggle('is-hl', hit);
        tr.setAttribute('aria-pressed', String(hit && lockedWire === wire));
      });
      clearBtn.hidden = !lockedWire;
    }

    function setMode(modeKey) {
      if (!MODES[modeKey]) return;
      currentMode = modeKey;
      lockedWire = null;
      const mode = MODES[modeKey];
      tabs.forEach(btn => btn.setAttribute('aria-selected', String(btn.dataset.c3Mode === modeKey)));
      Object.entries(wireLayers).forEach(([k, layers]) => layers.forEach(g => {
        const hide = k !== modeKey;
        g.toggleAttribute('hidden', hide);
        g.setAttribute('aria-hidden', String(hide));
      }));
      banner.className = 'c3-banner c3-banner-' + mode.tone;
      bannerTitle.textContent = mode.bannerTitle;
      bannerBody.innerHTML = mode.bannerBody;
      screenSubs.forEach(t => { t.textContent = mode.screenSub; });
      tableHeading.textContent = mode.tableHeading;
      tbody.innerHTML = renderRows(modeKey);
      codeLine.textContent = mode.codeLine;
      clearHighlight();
    }

    function toggleLock(wire) {
      if (!wire) return;
      if (lockedWire === wire) {
        lockedWire = null;
        clearHighlight();
      } else {
        lockedWire = wire;
        highlightWire(wire);
      }
    }

    // 작은 화면에서는 배선표를 그림보다 먼저 둔다. CSS 로 순서만 바꾸면 Tab·읽기 순서가 어긋나므로 요소를 실제로 옮긴다
    const tableBox = root.querySelector('[data-c3-table-box]');
    const pinStrip = root.querySelector('[data-c3-strip]');
    const narrow = window.matchMedia('(max-width: 680px)');
    const header = document.querySelector('.top');
    const inView = el => {
      const r = el.getBoundingClientRect(), sticky = header && getComputedStyle(header).position === 'sticky' ? header.getBoundingClientRect().bottom : 0;
      return r.top >= sticky + 8 && r.bottom <= window.innerHeight - 8;
    };
    // 읽던 행만 따라간다. 초점을 남겨 둔 채 직접 다른 곳으로 스크롤했으면 화면을 되돌리지 않는다
    // 스크롤 이벤트만으로는 누가 움직였는지 알 수 없다. 마지막에 온 것이 사용자의 스크롤 입력이면 사용자가, 폭 변경이면 재배치가 움직인 것으로 본다
    let away = false, resizedAt = -Infinity, inputAt = -Infinity;
    const SCROLL_KEYS = ['PageUp', 'PageDown', 'Home', 'End', 'ArrowUp', 'ArrowDown', ' '];
    const scrolling = () => performance.now() - inputAt < 300;  // 부드러운 스크롤이 아직 움직이는 중
    const life = new AbortController(), alive = () => root.isConnected || (life.abort(), false);
    window.addEventListener('resize', () => { if (alive()) resizedAt = performance.now(); }, { signal: life.signal });
    const onInput = e => {
      if (!alive() || e.defaultPrevented) return;
      if (e.type === 'keydown' && !SCROLL_KEYS.includes(e.key)) return;
      if (e.type === 'pointerdown' && e.target !== document.documentElement) return;  // 스크롤 막대
      inputAt = performance.now();
    };
    for (const type of ['wheel', 'touchmove', 'keydown', 'pointerdown']) window.addEventListener(type, onInput, { signal: life.signal, passive: true });
    window.addEventListener('scroll', () => {
      if (!alive() || (resizedAt > inputAt && performance.now() - resizedAt < 250)) return;  // 폭이 바뀌며 저절로 밀린 스크롤
      if (tableBox.contains(document.activeElement)) away = !inView(document.activeElement);
    }, { signal: life.signal, passive: true });
    tableBox.addEventListener('focusin', () => { away = false; });
    function placeTable() {
      if (!alive()) return;
      const focused = tableBox.contains(document.activeElement) ? document.activeElement : null, follow = focused && !away;
      (narrow.matches ? banner : pinStrip).after(tableBox);
      focused?.focus({ preventScroll: true });
      if (!follow) { if (focused) away = true; return; }
      // 표가 옮겨지고 새 폭으로 다시 배치된 다음에, 고정 헤더를 뺀 화면 가운데로 데려온다
      requestAnimationFrame(() => {
        if (document.activeElement !== focused || inView(focused)) return;
        if (scrolling()) { away = true; return; }  // 사용자가 스크롤하는 중이면 끼어들지 않는다
        const r = focused.getBoundingClientRect(), top = header.getBoundingClientRect().bottom;
        window.scrollBy({ top: r.top + r.height / 2 - (top + window.innerHeight) / 2, behavior: 'instant' });
      });
    }
    narrow.addEventListener('change', placeTable, { signal: life.signal });
    placeTable();

    tabs.forEach(btn => {
      btn.addEventListener('click', () => setMode(btn.dataset.c3Mode));
    });

    clearBtn.addEventListener('click', e => {
      e.stopPropagation();
      lockedWire = null;
      clearHighlight();
    });

    root.addEventListener('mouseover', e => {
      if (lockedWire) return;
      const target = e.target.closest('.c3-wire, [data-c3-tbody] tr[data-wire]');
      if (target && root.contains(target)) highlightWire(target.dataset.wire);
    });

    root.addEventListener('mouseout', e => {
      if (lockedWire) return;
      const from = e.target.closest('.c3-wire, [data-c3-tbody] tr[data-wire]');
      if (!from) return;
      const to = e.relatedTarget?.closest?.('.c3-wire, [data-c3-tbody] tr[data-wire]');
      if (from !== to) clearHighlight();
    });

    root.addEventListener('click', e => {
      const target = e.target.closest('.c3-wire, [data-c3-tbody] tr[data-wire]');
      if (target && root.contains(target)) {
        e.stopPropagation();
        toggleLock(target.dataset.wire);
        return;
      }
      if (lockedWire && !e.target.closest('[data-c3-mode], [data-c3-clear]')) {
        lockedWire = null;
        clearHighlight();
      }
    });

    tbody.addEventListener('keydown', e => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const tr = e.target.closest('tr[data-wire]');
      if (!tr) return;
      e.preventDefault();
      toggleLock(tr.dataset.wire);
    });
  };
})();
