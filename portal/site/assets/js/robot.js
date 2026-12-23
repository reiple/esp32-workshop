/* 첫번째 로봇 — 표와 그림은 같은 배선 목록을 사용한다. */
window.robotGuide = function (esc, ext, todo) {
  const sketch = String.raw`#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

constexpr int TOUCH_PIN = 4;
constexpr bool USE_SERVO = false;
constexpr int SERVO_PIN = 18;
Adafruit_SSD1306 oled(128, 64, &Wire, -1);
int face = 0;
bool held = false;

void showFace() {
  oled.clearDisplay();
  for (int x : {40, 88}) {
    if (face == 0) {
      oled.fillRoundRect(x-9, 16, 18, 32, 8, SSD1306_WHITE);
    } else if (face == 1) {
      for (int i = 0; i < 5; ++i) {
        oled.drawLine(x-14, 36+i, x, 22+i, SSD1306_WHITE);
        oled.drawLine(x, 22+i, x+14, 36+i, SSD1306_WHITE);
      }
    } else {
      oled.fillRect(x-14, 30, 28, 5, SSD1306_WHITE);
    }
  }
  oled.display();
}

void moveEar(int us) {
  if (USE_SERVO) ledcWrite(SERVO_PIN, us * 65535UL / 20000);
}

void setup() {
  Serial.begin(115200);
  pinMode(TOUCH_PIN, INPUT);
  Wire.begin(21, 22);
  delay(1000);  // 패드에서 손을 떼고 기다리기
  int addr = 0;
  for (int a : {0x3C, 0x3D}) {
    Wire.beginTransmission(a);
    if (Wire.endTransmission() == 0) {
      addr = a;
      break;
    }
  }
  if (!addr || !oled.begin(SSD1306_SWITCHCAPVCC, addr, true, false)) {
    Serial.println("OLED ERROR");
    while (true) delay(1000);
  }
  Serial.printf("OLED 0x%02X\n", addr);
  showFace();
  if (USE_SERVO && !ledcAttach(SERVO_PIN, 50, 16)) {
    Serial.println("PWM ERROR");
    while (true) delay(1000);
  }
  moveEar(1500);
}

void loop() {
  bool touched = digitalRead(TOUCH_PIN) == HIGH;
  if (touched != held) {
    delay(30);
    if ((digitalRead(TOUCH_PIN) == HIGH) != touched) return;
    held = touched;
    Serial.println(held ? "DOWN" : "UP");
    if (held) {
      face = (face + 1) % 3;
      showFace();
      moveEar(face == 1 ? 1600 : face == 2 ? 1400 : 1500);
    }
  }
  delay(10);
}`;
  const pins = [
    ['OLED', 'VCC', '3V3'], ['OLED', 'GND', 'GND'],
    ['OLED', 'SDA', 'GPIO21'], ['OLED', 'SCL', 'GPIO22'],
    ['TTP223', 'VCC', '3V3'], ['TTP223', 'GND', 'GND'], ['TTP223', 'I/O', 'GPIO4']
  ];
  const steps = [
    ['kit', '준비물 확인'], ['wire', '전원과 배선'], ['ide', '개발 환경 설정'],
    ['code', '표정 코드 올리기'], ['case', '몸체 조립'], ['servo', '선택 · 귀 움직이기'],
    ['help', '문제 해결'], ['refs', '공식 자료']
  ];
  const section = (i, body) => `<section id="robot-${steps[i][0]}" class="panel lesson" tabindex="-1">
    <h2><em>0${i + 1}</em> · ${steps[i][1]}</h2>${body}</section>`;
  return `<div class="robot">
  <div class="panel robot-demo">
    <canvas class="sprite" data-mascot aria-hidden="true"></canvas>
    <div><span class="eyebrow">완성하면</span>
    <h2>손끝으로 눈을 바꿔 보세요</h2>
    <p>기본 눈 → 웃는 눈 → 졸린 눈 → 기본 눈. 길게 눌러도 한 번만 바뀌고 손을 뗐다 다시 대면 다음 표정으로 넘어갑니다.</p></div>
  </div>
  ${window.robotModel(ext)}
  <div class="toc panel"><a href="#robot/model">3D · 조립 예상도</a>${steps.map(([id, name], i) => `<a href="#robot/${id}">0${i+1} · ${name}</a>${id === 'wire' ? '<a href="#robot/supermini">C3 · SuperMini 배선도</a>' : ''}`).join('')}</div>
  ${section(0, `${todo('보유품을 꺼내 놓고, 따로 준비할 것 중 없는 것을 구합니다. 두 모듈에 핀이 달려 있는지도 봅니다.', '아래 준비물이 모두 있고, 모듈의 핀에 점퍼선을 끼울 수 있습니다.')}
    <h3>공방 보유품</h3>
    <ul>
      <li>ESP32 DevKitC V4 (WROOM-32E, USB-C)와 WROOM-32 보호 케이스</li>
      <li>0.96인치 SSD1306 OLED (128×64, I2C 4핀)와 TTP223 터치 모듈</li>
      <li>브레드보드와 점퍼선. 보드 핀에 바로 꽂으려면 암 단자가 필요합니다.</li>
    </ul>
    <h3>따로 준비 · 없으면 구매</h3>
    <p>PC와 데이터 전송용 USB-C 케이블, 단단한 종이 받침, 절연 테이프와 탈착식 고정 패드가 필요합니다. 모듈에 구멍만 있다면 전원을 빼고 핀 헤더를 납땜하거나 핀이 달린 제품을 쓰세요.</p>
    <p>기본형에는 모터가 필요 없습니다. 움직이는 귀를 달 때만 <a href="#robot/servo">서보와 별도 전원</a>을 준비하세요.</p>`)}
  ${section(1, `${todo('USB를 뽑은 상태에서 배선표대로 두 모듈을 연결합니다.', '배선표 7줄과 실제 연결이 모두 같고, 두 모듈의 VCC와 GND가 뒤바뀌지 않았습니다.')}
    <p><strong>USB를 뽑고 시작하세요.</strong> 보드는 USB로만 급전하고 5V·3V3 핀에 외부 전원을 넣지 마세요. 두 모듈 모두 3.3V 동작을 지원하는지 확인합니다. GPIO에 5V 신호나 5V 풀업을 연결하지 마세요.</p>
    <p>브레드보드의 + 레일에 3V3, − 레일에 GND를 연결합니다. 두 모듈의 VCC와 GND를 각각 같은 레일에 꽂으세요. 중간에 끊긴 레일은 같은 쪽 절반만 사용합니다. 보드가 넓으면 밖에 놓고 점퍼선으로 연결하세요.</p>
    <div class="robot-wires">
      <svg viewBox="0 0 330 248" role="img" aria-label="ESP32와 두 모듈의 연결 개념도. 각 선의 양 끝은 배선표와 같습니다.">
        <rect x="2" y="2" width="106" height="244" fill="#143f43"/>
        <rect x="222" y="2" width="106" height="131" fill="#27395c"/>
        <rect x="222" y="141" width="106" height="105" fill="#512c44"/>
        <g fill="#ffcf71"><text x="55" y="22">ESP32</text><text x="275" y="22">OLED</text><text x="275" y="162">TTP223</text></g>
        ${pins.map(([, pin, gpio], i) => {
          const y = 45 + i * 26 + (i >= 4 ? 35 : 0);
          const color = gpio === '3V3' ? '#ff909a' : gpio === 'GND' ? '#b4bfdd' : '#74f5ce';
          return `<g fill="${color}"><text x="55" y="${y+5}">${gpio}</text>
            <path stroke="${color}" stroke-width="3" d="M100 ${y}h130"/>
            <circle cx="100" cy="${y}" r="4"/><circle cx="230" cy="${y}" r="4"/>
            <text x="275" y="${y+5}">${pin}</text></g>`;
        }).join('')}
      </svg>
      <table><caption>핀 이름 기준 배선표</caption><thead><tr><th>모듈</th><th>핀</th><th>ESP32</th></tr></thead>
      <tbody>${pins.map(row => `<tr>${row.map(v => `<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table>
    </div>
    <p>그림은 연결 관계만 보여 줍니다. 실제 핀 순서는 <a href="#pinout">배선도</a>와 기판 글씨를 대조하세요. OLED의 SCK는 I2C형에서 SCL, 터치의 OUT은 I/O에 해당합니다. 특히 VCC와 GND가 뒤바뀌지 않았는지 확인하세요.</p>
    <p class="c3-wire-callout"><strong>ESP32-C3 SuperMini(HW-466AB)를 쓰시나요?</strong> DevKitC V4와 핀 배치·I2C 기본 핀이 다릅니다. 바로 아래 <a href="#robot/supermini">C3 · SuperMini ↔ 0.96" OLED 배선도</a>에서 앞면 기준 배선과 주의사항을 확인하세요.</p>`)}
  ${window.robotSuperMiniWiring(esc)}
  ${section(2, `${todo('Arduino IDE 2에 esp32 3.x 보드 패키지와 OLED 라이브러리를 설치합니다.', '도구 메뉴에서 ESP32 Dev Module과 새로 나타난 포트를 선택했습니다.')}
    <ol>
      <li>${ext('https://www.arduino.cc/en/software/', 'Arduino IDE 2')}를 설치합니다. 환경설정의 추가 보드 매니저 URL에 아래 주소를 한 줄로 추가하세요.<br><code>https://espressif.github.io/arduino-esp32/package_esp32_index.json</code></li>
      <li>보드 매니저에서 Espressif Systems의 <strong>esp32 3.x</strong>를 설치하고 도구 → 보드에서 <strong>ESP32 Dev Module</strong>을 선택합니다.</li>
      <li>라이브러리 매니저에서 Adafruit SSD1306과 Adafruit GFX Library를 설치합니다. 의존성 설치를 물으면 Adafruit BusIO까지 모두 설치하세요.</li>
      <li>배선을 다시 확인하고 PC에 USB를 꽂습니다. 도구 → 포트에서 새로 나타난 포트를 선택하세요. 전원을 켠 직후 1초 동안 터치 패드에 손을 대지 마세요.</li>
    </ol>`)}
  ${section(3, `${todo('아래 코드를 검증하고 업로드한 뒤 패드를 세 번 눌렀다 뗍니다.', '누를 때마다 한 번씩 기본 눈 → 웃는 눈 → 졸린 눈 → 기본 눈으로 바뀝니다.')}
    <p>새 스케치의 내용을 모두 지우고 아래 코드를 붙여 넣으세요. 먼저 ✓ 검증을 누른 뒤 → 업로드합니다. 처음에는 <code>USE_SERVO = false</code>를 유지하세요.</p>
    <div class="code"><button type="button" class="copy" aria-live="polite" data-copy="robot-code">복사</button><pre tabindex="0" aria-label="전체 Arduino 스케치"><code>${esc(sketch)}</code></pre></div>
    <ol>
      <li>시리얼 모니터를 115200 baud로 열고 EN을 누릅니다. OLED 0x3C 또는 OLED 0x3D와 둥근 눈 두 개를 확인하세요.</li>
      <li>패드를 2초간 누르면 DOWN 한 번과 웃는 눈이 나옵니다. 손을 떼면 UP이 출력되고 표정은 유지됩니다.</li>
      <li>두 번 더 눌렀다 떼세요. 졸린 눈을 거쳐 기본 눈으로 돌아오면 조립할 준비가 됐습니다.</li>
    </ol>`)}
  ${section(4, `${todo('USB를 뽑고 받침을 만든 다음 화면과 센서를 임시로 고정합니다.', '케이블을 꽂아도 넘어지지 않고, 눌린 선이 없으며, 세 표정이 다시 나옵니다.')}
    <p>WROOM-32 보호 케이스는 BOBO 3.0과 별개입니다. 내부 치수와 고정 홀 위치가 확인되지 않아 화면과 센서를 외부 받침에 붙이는 방식으로 만듭니다.</p>
    <ol>
      <li>USB를 뽑고 배선 사진을 찍습니다. 케이스에 보드를 가볍게 대어 USB-C 플러그, EN·BOOT 버튼, 핀과 뚜껑 사이의 여유를 확인하세요. 걸리면 억지로 닫지 말고 보드를 절연 받침에 고정합니다.</li>
      <li>두꺼운 종이를 ㄴ자로 접어 넓은 바닥과 앞판을 만듭니다. 보드와 브레드보드는 뒤쪽 바닥에 놓고 USB가 옆으로 빠지도록 합니다. 케이블을 꽂아도 넘어지지 않는지 먼저 확인하세요.</li>
      <li>OLED 기판 가장자리를 앞판에, 터치 패드는 손이 닿는 윗부분에 감지면이 바깥을 향하도록 임시 고정합니다. 유리와 납땜부를 누르지 말고 뒷면은 절연하세요.</li>
      <li>점퍼선을 다시 꽂고 짧게 여유를 두어 받침에 묶습니다. 뚜껑에 눌린 선이 없는지 보고 USB를 연결해 세 표정을 다시 확인한 뒤 전원을 빼고 고정을 마무리합니다.</li>
    </ol>`)}
  ${section(5, `${todo('원할 때만 합니다. 두 전원을 모두 분리하고 서보와 별도 5V 전원을 연결합니다.', '웃을 때와 졸릴 때 귀가 반대쪽으로 기울고, 걸리거나 윙윙거리지 않습니다.')}
    <p>추가로 5V 위치 제어형 마이크로 서보 1개(3.3V 신호, 50Hz, 1400~1600µs 지원), 혼과 나사, 종이 귀, 고정대, 서보의 정지 전류(stall current)를 감당할 별도 5V 정전압 전원을 준비합니다.</p>
    <ol>
      <li>두 전원을 모두 분리합니다. 서보 신호선은 GPIO18, 전원선은 외부 +5V, 접지선은 외부 −에 연결하고 외부 −와 ESP32 GND를 잇습니다. 선 색보다 제품 핀표를 따르세요. <strong>외부 +5V는 서보에만 연결합니다.</strong></li>
      <li>혼을 빼고 서보 몸체를 고정합니다. 코드의 <code>USE_SERVO = false</code>를 <code>USE_SERVO = true</code>로 바꿔 다시 업로드하고 서보 전원을 켭니다. 기본 눈에서 1500µs 중앙 위치를 잡습니다.</li>
      <li>두 전원을 끈 뒤 축을 돌리지 않고 가벼운 종이 귀를 혼에 붙여 장착합니다. 다시 켜고 손을 치운 뒤 터치하세요. 웃을 때와 졸릴 때 귀가 반대쪽으로 기웁니다. 걸리거나 윙윙거리면 즉시 끄고 간섭을 없애세요.</li>
    </ol>`)}
  ${section(6, `
    <p><strong>포트가 없거나 업로드가 멈춥니다.</strong> 데이터 케이블과 포트를 바꿔 보고 USB 변환 칩에 맞는 드라이버를 확인하세요. Connecting에서 멈추면 BOOT를 누른 채 업로드하고 쓰기가 시작되면 놓습니다.</p>
    <p><strong>OLED ERROR가 뜹니다.</strong> 전원을 빼고 전원 극성, 레일 단절, SDA와 SCL을 확인하세요. 주소가 뜨는데 화면이 비면 SSD1306 128×64 모델인지 확인합니다.</p>
    <p><strong>두 번 눌러야 바뀝니다.</strong> DOWN과 UP이 누를 때마다 번갈아 나오면 토글 모드입니다. TTP223 모듈 설명서에서 순간 동작(Direct)과 터치 시 HIGH 설정을 확인하세요. 조립 후 오작동하면 패드 주변 금속과 전선을 치우고 손을 뗀 채 재시작합니다.</p>
    <p><strong>서보를 달면 재부팅됩니다.</strong> 양쪽 전원을 끄고 서보를 빼서 기본형부터 다시 확인하세요. 별도 전원의 전류 용량과 공통 GND를 점검합니다. ledcAttach 컴파일 오류는 esp32 코어가 3.x인지 확인하세요.</p>`)}
  ${section(7, `<p>공식 보드와 보유한 USB-C 보드는 커넥터와 배치가 다를 수 있습니다. 센서도 실제 칩의 세부 모델과 모듈 표기를 우선하세요.</p>
  <details class="evidence"><summary>근거로 쓴 제조사 문서와 예제</summary><ul>
    <li>Espressif · ${ext('https://docs.espressif.com/projects/esp-dev-kits/en/latest/esp32/esp32-devkitc/user_guide.html', 'DevKitC V4 핀과 전원')} · ${ext('https://docs.espressif.com/projects/arduino-esp32/en/latest/api/i2c.html', 'I2C 기본 핀')} · ${ext('https://docs.espressif.com/projects/arduino-esp32/en/latest/installing.html', '보드 설치')} · ${ext('https://docs.espressif.com/projects/arduino-esp32/en/latest/api/ledc.html', 'LEDC PWM')}</li>
    <li>Adafruit · ${ext('https://github.com/adafruit/Adafruit_SSD1306/blob/master/examples/ssd1306_128x64_i2c/ssd1306_128x64_i2c.ino', 'SSD1306 128×64 I2C 예제')} · ${ext('https://learn.adafruit.com/using-servos-with-circuitpython/hardware', '서보 외부 전원과 접지')}</li>
    <li>Tontek · ${ext('https://www.tontek.com.tw/uploads/product/42/TTP223N-BA6_V1.0_EN.pdf', 'TTP223N-BA6 동작 모드와 초기 안정화 (PDF)')}</li>
  </ul></details>`)}
  </div>`;
};
