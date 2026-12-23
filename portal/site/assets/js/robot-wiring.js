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

        <p class="c3-scroll-hint" aria-hidden="true">← 작은 화면에서는 배선도를 좌우로 밀어 전체를 확인하세요 →</p>
        <div class="c3-stage" data-c3-stage>
          <svg viewBox="0 0 860 445" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="ESP32-C3 SuperMini HW-466AB와 0.96인치 4핀 I2C OLED 배선도 (앞면·칩 위쪽, 안테나 왼쪽, USB-C 오른쪽)">
            <defs>
              <filter id="c3-glow-cyan" x="-30%" y="-30%" width="160%" height="160%">
                <feDropShadow dx="0" dy="0" stdDeviation="2.5" flood-color="#74f5ce" flood-opacity="0.75"/>
              </filter>
            </defs>

            <!-- Breadboard Base -->
            <rect x="24" y="88" width="812" height="270" rx="10" fill="#eceff4" stroke="#94a3b8" stroke-width="1.5"/>
            <line x1="46" y1="103" x2="814" y2="103" stroke="#ef4444" stroke-width="2" stroke-opacity="0.6"/>
            <line x1="46" y1="120" x2="814" y2="120" stroke="#3b82f6" stroke-width="2" stroke-opacity="0.6"/>
            <line x1="46" y1="326" x2="814" y2="326" stroke="#ef4444" stroke-width="2" stroke-opacity="0.6"/>
            <line x1="46" y1="343" x2="814" y2="343" stroke="#3b82f6" stroke-width="2" stroke-opacity="0.6"/>
            <rect x="25" y="216" width="810" height="16" fill="#d8dee9"/>
            <text x="386" y="227" text-anchor="middle" font-size="9.5" fill="#475569" font-family="ui-monospace, Consolas, monospace" font-weight="700">BREADBOARD CENTER TRENCH</text>

            <!-- LEFT: OLED 0.96" -->
            <g>
              <rect x="64" y="138" width="196" height="176" rx="8" fill="#12508f" stroke="#0c3c6e" stroke-width="2"/>
              <circle cx="80" cy="154" r="8" fill="#eceff4" stroke="#cbd5e1" stroke-width="2.5"/>
              <circle cx="244" cy="154" r="8" fill="#eceff4" stroke="#cbd5e1" stroke-width="2.5"/>
              <circle cx="80" cy="298" r="8" fill="#eceff4" stroke="#cbd5e1" stroke-width="2.5"/>
              <circle cx="244" cy="298" r="8" fill="#eceff4" stroke="#cbd5e1" stroke-width="2.5"/>

              <g font-family="ui-monospace, Consolas, monospace" font-size="10.5" font-weight="700" text-anchor="middle">
                <circle cx="117" cy="156" r="5.5" fill="#e2e8f0" stroke="#475569" stroke-width="1.5"/>
                <text x="117" y="175" fill="#ffffff">GND</text>
                <circle cx="147" cy="156" r="5.5" fill="#e2e8f0" stroke="#475569" stroke-width="1.5"/>
                <text x="147" y="175" fill="#ffffff">VDD</text>
                <circle cx="177" cy="156" r="5.5" fill="#e2e8f0" stroke="#475569" stroke-width="1.5"/>
                <text x="177" y="175" fill="#ffffff">SCK</text>
                <circle cx="207" cy="156" r="5.5" fill="#e2e8f0" stroke="#475569" stroke-width="1.5"/>
                <text x="207" y="175" fill="#ffffff">SDA</text>
              </g>

              <rect x="78" y="185" width="168" height="106" rx="4" fill="#070b16" stroke="#334155" stroke-width="1.5"/>
              <rect x="135" y="291" width="54" height="23" rx="2" fill="#1e293b"/>

              <g filter="url(#c3-glow-cyan)">
                <rect x="114" y="216" width="32" height="36" rx="10" fill="#74f5ce"/>
                <rect x="178" y="216" width="32" height="36" rx="10" fill="#74f5ce"/>
                <circle cx="125" cy="227" r="4" fill="#eef1ff"/>
                <circle cx="189" cy="227" r="4" fill="#eef1ff"/>
                <text data-c3-screen-sub x="162" y="276" text-anchor="middle" font-size="10" fill="#74f5ce" font-family="ui-monospace, Consolas, monospace">${def.screenSub}</text>
              </g>
              <rect x="92" y="320" width="140" height="20" rx="4" fill="#eceff4"/>
              <text x="162" y="334" text-anchor="middle" font-size="11.5" font-weight="700" fill="#1e293b">OLED 0.96" (4핀 I2C)</text>
            </g>

            <!-- RIGHT: ESP32-C3 SuperMini (FRONT VIEW, CHIP UP, ANTENNA LEFT, USB-C RIGHT) -->
            <g>
              <text x="515" y="229" text-anchor="end" font-size="10.5" font-weight="700" fill="#334155">안테나 →</text>
              <rect x="524" y="148" width="234" height="152" rx="7" fill="#1a1f29" stroke="#334155" stroke-width="2"/>
              <!-- Ceramic Antenna (Left) -->
              <rect x="526" y="200" width="18" height="48" rx="2" fill="#dc2626" stroke="#fca5a5" stroke-width="1"/>
              <path d="M531 206 L539 206 L539 214 L531 214 L531 222 L539 222 L539 230 L531 230 L531 238 L539 238" fill="none" stroke="#fde68a" stroke-width="1.3"/>
              <!-- Crystal & Chip -->
              <rect x="549" y="192" width="13" height="10" rx="2" fill="#d4af37" stroke="#92400e" stroke-width="1"/>
              <g transform="translate(592, 224) rotate(45)">
                <rect x="-20" y="-20" width="40" height="40" rx="2" fill="#2d3748" stroke="#64748b" stroke-width="1.2"/>
                <text x="0" y="3" text-anchor="middle" font-size="7.5" fill="#cbd5e1" font-family="ui-monospace, Consolas, monospace" font-weight="700">ESP32-C3</text>
              </g>
              <!-- Buttons (RST / BOOT) -->
              <rect x="646" y="193" width="18" height="18" rx="2" fill="#cbd5e1" stroke="#64748b" stroke-width="1"/>
              <circle cx="655" cy="202" r="4.5" fill="#475569"/>
              <rect x="646" y="237" width="18" height="18" rx="2" fill="#cbd5e1" stroke="#64748b" stroke-width="1"/>
              <circle cx="655" cy="246" r="4.5" fill="#475569"/>
              <!-- USB-C (Right) -->
              <rect x="708" y="193" width="66" height="62" rx="5" fill="#94a3b8" stroke="#475569" stroke-width="1.8"/>
              <rect x="716" y="200" width="52" height="48" rx="3" fill="#cbd5e1" opacity="0.55"/>
              <text x="741" y="228" text-anchor="middle" font-size="11" font-weight="800" fill="#0f172a" font-family="ui-monospace, Consolas, monospace">USB-C</text>

              <!-- TOP ROW PINS & INNER LABELS: 21, 20, 10, 9(SCL), 8(SDA), 7, 6, 5 -->
              <g font-family="ui-monospace, Consolas, monospace" font-size="10" font-weight="700" text-anchor="middle">
                <circle cx="546" cy="160" r="5" fill="#e2e8f0" stroke="#475569" stroke-width="1.3"/>
                <circle cx="572" cy="160" r="5" fill="#e2e8f0" stroke="#475569" stroke-width="1.3"/>
                <circle cx="598" cy="160" r="5" fill="#e2e8f0" stroke="#475569" stroke-width="1.3"/>
                <circle cx="624" cy="160" r="5" fill="#e2e8f0" stroke="#475569" stroke-width="1.3"/>
                <circle cx="650" cy="160" r="5" fill="#e2e8f0" stroke="#475569" stroke-width="1.3"/>
                <circle cx="676" cy="160" r="5" fill="#e2e8f0" stroke="#475569" stroke-width="1.3"/>
                <circle cx="702" cy="160" r="5" fill="#e2e8f0" stroke="#475569" stroke-width="1.3"/>
                <circle cx="728" cy="160" r="5" fill="#e2e8f0" stroke="#475569" stroke-width="1.3"/>

                <text x="546" y="180" fill="#cbd5e1">21</text>
                <text x="572" y="180" fill="#cbd5e1">20</text>
                <text x="598" y="180" fill="#cbd5e1">10</text>

                <rect x="613" y="169" width="22" height="15" rx="3" fill="#ccfbf1" stroke="#0d9488" stroke-width="1"/>
                <text x="624" y="180" fill="#115e59">9</text>

                <rect x="639" y="169" width="22" height="15" rx="3" fill="#ccfbf1" stroke="#0d9488" stroke-width="1"/>
                <text x="650" y="180" fill="#115e59">8</text>

                <text x="676" y="180" fill="#cbd5e1">7</text>
                <text x="702" y="180" fill="#cbd5e1">6</text>

                <rect x="717" y="169" width="22" height="15" rx="3" fill="#fef08a" stroke="#ca8a04" stroke-width="1"/>
                <text x="728" y="180" fill="#854d0e">5</text>
              </g>

              <!-- BOTTOM ROW PINS & INNER LABELS: 0, 1, 2, 3, 4, 3V3, GND, 5V -->
              <g font-family="ui-monospace, Consolas, monospace" font-size="10" font-weight="700" text-anchor="middle">
                <circle cx="546" cy="288" r="5" fill="#e2e8f0" stroke="#475569" stroke-width="1.3"/>
                <circle cx="572" cy="288" r="5" fill="#e2e8f0" stroke="#475569" stroke-width="1.3"/>
                <circle cx="598" cy="288" r="5" fill="#e2e8f0" stroke="#475569" stroke-width="1.3"/>
                <circle cx="624" cy="288" r="5" fill="#e2e8f0" stroke="#475569" stroke-width="1.3"/>
                <circle cx="650" cy="288" r="5" fill="#e2e8f0" stroke="#475569" stroke-width="1.3"/>
                <circle cx="676" cy="288" r="5" fill="#e2e8f0" stroke="#475569" stroke-width="1.3"/>
                <circle cx="702" cy="288" r="5" fill="#e2e8f0" stroke="#475569" stroke-width="1.3"/>
                <circle cx="728" cy="288" r="5" fill="#e2e8f0" stroke="#475569" stroke-width="1.3"/>

                <text x="546" y="274" fill="#cbd5e1">0</text>
                <text x="572" y="274" fill="#cbd5e1">1</text>
                <text x="598" y="274" fill="#cbd5e1">2</text>
                <text x="624" y="274" fill="#cbd5e1">3</text>

                <rect x="640" y="263" width="20" height="15" rx="3" fill="#dbeafe" stroke="#2563eb" stroke-width="1"/>
                <text x="650" y="274" fill="#1e40af">4</text>

                <rect x="664" y="263" width="24" height="15" rx="3" fill="#fee2e2" stroke="#dc2626" stroke-width="1"/>
                <text x="676" y="274" fill="#991b1b" font-size="9">3V3</text>

                <rect x="690" y="263" width="24" height="15" rx="3" fill="#e2e8f0" stroke="#334155" stroke-width="1"/>
                <text x="702" y="274" fill="#0f172a" font-size="9">GND</text>

                <rect x="717" y="263" width="22" height="15" rx="3" fill="#fecaca" stroke="#b91c1c" stroke-width="1"/>
                <text x="728" y="274" fill="#991b1b" font-size="9">5V</text>
              </g>

              <rect x="424" y="320" width="198" height="20" rx="4" fill="#eceff4"/>
              <text x="523" y="334" text-anchor="middle" font-size="11" font-weight="700" fill="#1e293b">ESP32-C3 SuperMini (앞면·칩 위쪽)</text>
            </g>

            <!-- MODE A: DEFAULT I2C (GPIO 8=SDA, GPIO 9=SCL) -->
            <g data-c3-wires="def">
              <g class="c3-wire" data-wire="sck">
                <path d="M 177 152 L 177 44 Q 177 32 189 32 L 612 32 Q 624 32 624 44 L 624 156" fill="none" stroke="#0d1124" stroke-width="8" stroke-linecap="round"/>
                <path d="M 177 152 L 177 44 Q 177 32 189 32 L 612 32 Q 624 32 624 44 L 624 156" fill="none" stroke="#eab308" stroke-width="4.5" stroke-linecap="round"/>
                <circle cx="177" cy="156" r="5" fill="#eab308" stroke="#0d1124" stroke-width="1.5"/>
                <circle cx="624" cy="160" r="5" fill="#eab308" stroke="#0d1124" stroke-width="1.5"/>
                <rect x="326" y="20" width="172" height="22" rx="11" fill="#422006" stroke="#eab308" stroke-width="1.2"/>
                <text x="412" y="34.5" text-anchor="middle" font-size="10.5" font-weight="700" fill="#fef08a" font-family="ui-monospace, Consolas, monospace">SCK → GPIO 9 / SCL (노랑)</text>
              </g>
              <g class="c3-wire" data-wire="sda">
                <path d="M 207 152 L 207 72 Q 207 60 219 60 L 638 60 Q 650 60 650 72 L 650 156" fill="none" stroke="#0d1124" stroke-width="8" stroke-linecap="round"/>
                <path d="M 207 152 L 207 72 Q 207 60 219 60 L 638 60 Q 650 60 650 72 L 650 156" fill="none" stroke="#3b82f6" stroke-width="4.5" stroke-linecap="round"/>
                <circle cx="207" cy="156" r="5" fill="#3b82f6" stroke="#0d1124" stroke-width="1.5"/>
                <circle cx="650" cy="160" r="5" fill="#3b82f6" stroke="#0d1124" stroke-width="1.5"/>
                <rect x="356" y="49" width="172" height="22" rx="11" fill="#172554" stroke="#3b82f6" stroke-width="1.2"/>
                <text x="442" y="63.5" text-anchor="middle" font-size="10.5" font-weight="700" fill="#bfdbfe" font-family="ui-monospace, Consolas, monospace">SDA → GPIO 8 / SDA (파랑)</text>
              </g>
              <g class="c3-wire" data-wire="vdd">
                <path d="M 147 152 L 147 104 Q 147 94 157 94 L 348 94 Q 360 94 360 106 L 360 374 Q 360 386 372 386 L 664 386 Q 676 386 676 374 L 676 292" fill="none" stroke="#eceff4" stroke-width="7.5" stroke-linecap="round"/>
                <path d="M 147 152 L 147 104 Q 147 94 157 94 L 348 94 Q 360 94 360 106 L 360 374 Q 360 386 372 386 L 664 386 Q 676 386 676 374 L 676 292" fill="none" stroke="#ef4444" stroke-width="4.5" stroke-linecap="round"/>
                <circle cx="147" cy="156" r="5" fill="#ef4444" stroke="#0d1124" stroke-width="1.5"/>
                <circle cx="676" cy="288" r="5" fill="#ef4444" stroke="#0d1124" stroke-width="1.5"/>
                <rect x="424" y="375" width="136" height="21" rx="10.5" fill="#450a0a" stroke="#ef4444" stroke-width="1.2"/>
                <text x="492" y="389" text-anchor="middle" font-size="10.5" font-weight="700" fill="#fecaca" font-family="ui-monospace, Consolas, monospace">VDD → 3V3 (빨강)</text>
              </g>
              <g class="c3-wire" data-wire="gnd">
                <path d="M 117 152 L 117 82 Q 117 72 127 72 L 376 72 Q 388 72 388 84 L 388 404 Q 388 416 400 416 L 690 416 Q 702 416 702 404 L 702 292" fill="none" stroke="#cbd5e1" stroke-width="7.5" stroke-linecap="round"/>
                <path d="M 117 152 L 117 82 Q 117 72 127 72 L 376 72 Q 388 72 388 84 L 388 404 Q 388 416 400 416 L 690 416 Q 702 416 702 404 L 702 292" fill="none" stroke="#1e293b" stroke-width="4.5" stroke-linecap="round"/>
                <circle cx="117" cy="156" r="5" fill="#1e293b" stroke="#f8fafc" stroke-width="1.5"/>
                <circle cx="702" cy="288" r="5" fill="#1e293b" stroke="#f8fafc" stroke-width="1.5"/>
                <rect x="504" y="405" width="136" height="21" rx="10.5" fill="#0f172a" stroke="#94a3b8" stroke-width="1.2"/>
                <text x="572" y="419" text-anchor="middle" font-size="10.5" font-weight="700" fill="#f1f5f9" font-family="ui-monospace, Consolas, monospace">GND → GND (검정)</text>
              </g>
              <rect x="748" y="299" width="76" height="22" rx="4" fill="#1e293b" stroke="#f87171" stroke-width="1"/>
              <text x="786" y="313.5" text-anchor="middle" font-size="10" font-weight="700" fill="#fecaca">5V 미사용</text>
            </g>

            <!-- MODE B: ALT I2C (GPIO 4=SDA, GPIO 5=SCL) -->
            <g data-c3-wires="alt" hidden aria-hidden="true">
              <g class="c3-wire" data-wire="sck">
                <path d="M 177 152 L 177 46 Q 177 34 189 34 L 716 34 Q 728 34 728 46 L 728 156" fill="none" stroke="#0d1124" stroke-width="8" stroke-linecap="round"/>
                <path d="M 177 152 L 177 46 Q 177 34 189 34 L 716 34 Q 728 34 728 46 L 728 156" fill="none" stroke="#eab308" stroke-width="4.5" stroke-linecap="round"/>
                <circle cx="177" cy="156" r="5" fill="#eab308" stroke="#0d1124" stroke-width="1.5"/>
                <circle cx="728" cy="160" r="5" fill="#eab308" stroke="#0d1124" stroke-width="1.5"/>
                <rect x="394" y="22" width="136" height="22" rx="11" fill="#422006" stroke="#eab308" stroke-width="1.2"/>
                <text x="462" y="36.5" text-anchor="middle" font-size="10.5" font-weight="700" fill="#fef08a" font-family="ui-monospace, Consolas, monospace">SCK → GPIO 5 (노랑)</text>
              </g>
              <g class="c3-wire" data-wire="sda">
                <path d="M 207 152 L 207 112 Q 207 102 217 102 L 320 102 Q 332 102 332 114 L 332 362 Q 332 374 344 374 L 638 374 Q 650 374 650 362 L 650 292" fill="none" stroke="#eceff4" stroke-width="7.5" stroke-linecap="round"/>
                <path d="M 207 152 L 207 112 Q 207 102 217 102 L 320 102 Q 332 102 332 114 L 332 362 Q 332 374 344 374 L 638 374 Q 650 374 650 362 L 650 292" fill="none" stroke="#3b82f6" stroke-width="4.5" stroke-linecap="round"/>
                <circle cx="207" cy="156" r="5" fill="#3b82f6" stroke="#0d1124" stroke-width="1.5"/>
                <circle cx="650" cy="288" r="5" fill="#3b82f6" stroke="#0d1124" stroke-width="1.5"/>
                <rect x="410" y="363" width="136" height="20" rx="10" fill="#172554" stroke="#3b82f6" stroke-width="1.2"/>
                <text x="478" y="376.5" text-anchor="middle" font-size="10.5" font-weight="700" fill="#bfdbfe" font-family="ui-monospace, Consolas, monospace">SDA → GPIO 4 (파랑)</text>
              </g>
              <g class="c3-wire" data-wire="vdd">
                <path d="M 147 152 L 147 86 Q 147 76 157 76 L 348 76 Q 360 76 360 88 L 360 390 Q 360 402 372 402 L 664 402 Q 676 402 676 390 L 676 292" fill="none" stroke="#eceff4" stroke-width="7.5" stroke-linecap="round"/>
                <path d="M 147 152 L 147 86 Q 147 76 157 76 L 348 76 Q 360 76 360 88 L 360 390 Q 360 402 372 402 L 664 402 Q 676 402 676 390 L 676 292" fill="none" stroke="#ef4444" stroke-width="4.5" stroke-linecap="round"/>
                <circle cx="147" cy="156" r="5" fill="#ef4444" stroke="#0d1124" stroke-width="1.5"/>
                <circle cx="676" cy="288" r="5" fill="#ef4444" stroke="#0d1124" stroke-width="1.5"/>
                <rect x="442" y="391" width="134" height="20" rx="10" fill="#450a0a" stroke="#ef4444" stroke-width="1.2"/>
                <text x="509" y="404.5" text-anchor="middle" font-size="10.5" font-weight="700" fill="#fecaca" font-family="ui-monospace, Consolas, monospace">VDD → 3V3 (빨강)</text>
              </g>
              <g class="c3-wire" data-wire="gnd">
                <path d="M 117 152 L 117 66 Q 117 56 127 56 L 376 56 Q 388 56 388 68 L 388 416 Q 388 428 400 428 L 690 428 Q 702 428 702 416 L 702 292" fill="none" stroke="#cbd5e1" stroke-width="7.5" stroke-linecap="round"/>
                <path d="M 117 152 L 117 66 Q 117 56 127 56 L 376 56 Q 388 56 388 68 L 388 416 Q 388 428 400 428 L 690 428 Q 702 428 702 416 L 702 292" fill="none" stroke="#1e293b" stroke-width="4.5" stroke-linecap="round"/>
                <circle cx="117" cy="156" r="5" fill="#1e293b" stroke="#f8fafc" stroke-width="1.5"/>
                <circle cx="702" cy="288" r="5" fill="#1e293b" stroke="#f8fafc" stroke-width="1.5"/>
                <rect x="514" y="417" width="134" height="20" rx="10" fill="#0f172a" stroke="#94a3b8" stroke-width="1.2"/>
                <text x="581" y="430.5" text-anchor="middle" font-size="10.5" font-weight="700" fill="#f1f5f9" font-family="ui-monospace, Consolas, monospace">GND → GND (검정)</text>
              </g>
              <rect x="748" y="299" width="76" height="22" rx="4" fill="#1e293b" stroke="#f87171" stroke-width="1"/>
              <text x="786" y="313.5" text-anchor="middle" font-size="10" font-weight="700" fill="#fecaca">5V 미사용</text>
            </g>
          </svg>
        </div>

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
        <p class="c3-scroll-hint" aria-hidden="true">← 도식도 좌우로 밀어 순서대로 확인하세요 →</p>
        <div class="c3-flip-scroll">
          <svg class="c3-flip-svg" viewBox="0 0 740 154" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="구매처 뒷면 핀맵을 앞면 브레드보드 장착 방향으로 변환하는 3단계 도식">
            <!-- Step 1: Back View -->
            <text x="105" y="20" text-anchor="middle" font-size="11" font-weight="700" fill="#eef1ff">① 구매처 핀맵 (뒷면)</text>
            <rect x="75" y="30" width="60" height="14" rx="3" fill="#94a3b8"/>
            <text x="105" y="40" text-anchor="middle" font-size="8.5" font-weight="800" fill="#0f172a">USB-C</text>
            <rect x="65" y="42" width="80" height="92" rx="5" fill="#1e242b" stroke="#475569" stroke-width="1.5"/>
            <text x="105" y="83" text-anchor="middle" font-size="9" font-weight="700" fill="#cbd5e1">HW-466AB</text>
            <text x="105" y="97" text-anchor="middle" font-size="8.5" fill="#94a3b8">(글씨 면)</text>
            <text x="58" y="57" text-anchor="end" font-size="9.5" font-weight="700" fill="#ff7d8c">5V·G·3.3·4</text>
            <text x="58" y="126" text-anchor="end" font-size="9" fill="#94a3b8">... 0</text>
            <text x="152" y="57" text-anchor="start" font-size="9.5" font-weight="700" fill="#74f5ce">5·6·7·8·9</text>
            <text x="152" y="126" text-anchor="start" font-size="9" fill="#94a3b8">... 21</text>

            <!-- Arrow 1 -->
            <text x="235" y="76" text-anchor="middle" font-size="10.5" font-weight="700" fill="#8fb4ff">좌우 뒤집기</text>
            <text x="235" y="93" text-anchor="middle" font-size="16" fill="#8fb4ff">→</text>
            <text x="235" y="109" text-anchor="middle" font-size="9.5" fill="#b4bfdd">(앞면 보기)</text>

            <!-- Step 2: Front View (USB-C top) -->
            <text x="355" y="20" text-anchor="middle" font-size="11" font-weight="700" fill="#eef1ff">② 앞면 (칩 위쪽)</text>
            <rect x="325" y="30" width="60" height="14" rx="3" fill="#94a3b8"/>
            <text x="355" y="40" text-anchor="middle" font-size="8.5" font-weight="800" fill="#0f172a">USB-C</text>
            <rect x="315" y="42" width="80" height="92" rx="5" fill="#1e242b" stroke="#475569" stroke-width="1.5"/>
            <rect x="342" y="75" width="26" height="26" rx="2" fill="#334155" stroke="#64748b"/>
            <text x="355" y="91" text-anchor="middle" font-size="8" font-weight="700" fill="#e2e8f0">칩</text>
            <text x="308" y="57" text-anchor="end" font-size="9.5" font-weight="700" fill="#74f5ce">5·6·7·8·9</text>
            <text x="308" y="126" text-anchor="end" font-size="9" fill="#94a3b8">... 21</text>
            <text x="402" y="57" text-anchor="start" font-size="9.5" font-weight="700" fill="#ff7d8c">5V·G·3.3·4</text>
            <text x="402" y="126" text-anchor="start" font-size="9" fill="#94a3b8">... 0</text>

            <!-- Arrow 2 -->
            <text x="488" y="76" text-anchor="middle" font-size="10.5" font-weight="700" fill="#8fb4ff">시계방향 90°</text>
            <text x="488" y="93" text-anchor="middle" font-size="16" fill="#8fb4ff">→</text>
            <text x="488" y="109" text-anchor="middle" font-size="9.5" fill="#b4bfdd">(장착 방향)</text>

            <!-- Step 3: Mounted orientation -->
            <text x="630" y="20" text-anchor="middle" font-size="11" font-weight="700" fill="#74f5ce">③ 브레드보드 실제 방향</text>
            <text x="624" y="44" text-anchor="middle" font-size="9.5" font-weight="700" fill="#74f5ce">위쪽 줄: 21 ... 9(SCL) · 8(SDA) · 7 · 6 · 5</text>
            <rect x="570" y="55" width="108" height="58" rx="5" fill="#1e242b" stroke="#74f5ce" stroke-width="1.5"/>
            <rect x="572" y="72" width="10" height="24" rx="1" fill="#dc2626"/>
            <rect x="656" y="69" width="28" height="30" rx="3" fill="#94a3b8"/>
            <text x="670" y="87" text-anchor="middle" font-size="8" font-weight="800" fill="#0f172a">USB</text>
            <text x="618" y="87" text-anchor="middle" font-size="8.5" font-weight="700" fill="#e2e8f0">칩 위쪽</text>
            <text x="624" y="133" text-anchor="middle" font-size="9.5" font-weight="700" fill="#ff7d8c">아래쪽 줄: 0 ... 4 · 3V3 · GND · 5V</text>
          </svg>
        </div>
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
    const screenSub = root.querySelector('[data-c3-screen-sub]');
    const tableHeading = root.querySelector('[data-c3-table-heading]');
    const tbody = root.querySelector('[data-c3-tbody]');
    const codeLine = root.querySelector('[data-c3-code-line]');
    const clearBtn = root.querySelector('[data-c3-clear]');
    const tabs = [...root.querySelectorAll('[data-c3-mode]')];
    const wireLayers = {
      def: root.querySelector('[data-c3-wires="def"]'),
      alt: root.querySelector('[data-c3-wires="alt"]')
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
      const layer = wireLayers[currentMode];
      layer.querySelectorAll('.c3-wire').forEach(el => el.classList.toggle('is-hl', el.dataset.wire === wire));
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
      Object.entries(wireLayers).forEach(([k, g]) => {
        const hide = k !== modeKey;
        g.toggleAttribute('hidden', hide);
        g.setAttribute('aria-hidden', String(hide));
      });
      banner.className = 'c3-banner c3-banner-' + mode.tone;
      bannerTitle.textContent = mode.bannerTitle;
      bannerBody.innerHTML = mode.bannerBody;
      screenSub.textContent = mode.screenSub;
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
    function placeTable() {
      if (!root.isConnected) { narrow.removeEventListener('change', placeTable); return; }
      const focused = tableBox.contains(document.activeElement) ? document.activeElement : null;
      (narrow.matches ? banner : pinStrip).after(tableBox);
      focused?.focus({ preventScroll: true });
    }
    narrow.addEventListener('change', placeTable);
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
