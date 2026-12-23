/* CHALLENGE 04 — M5Stack CoreS3 SE Muse Gadgets */
(function () {
  'use strict';

  const sdk = 'https://github.com/meta/muse-gadget-sdk/blob/0d5efcbf06197ea103fce8cad13862e32791a7a5/esp32/';
  const boardDocs = 'https://docs.m5stack.com/en/core/CoreS3-SE';

  window.museCores3Challenge = function (ext, hasPart) {
    return `
<article class="muse-cores3" aria-label="CoreS3 SE 제작 기록">
  <nav class="panel actions" aria-label="Muse Gadgets 제작 단계">
    <a class="btn" href="#muse-cores3/board">보드 선정</a>
    <a class="btn" href="#muse-cores3/connect">USB 연결</a>
    <a class="btn" href="#muse-cores3/install">백업과 설치</a>
    <a class="btn" href="#muse-cores3/pair">토큰과 페어링</a>
    <a class="btn" href="#muse-cores3/korean">한글 자막</a>
    <a class="btn" href="#muse-cores3/extend">음성 출력과 휴대</a>
  </nav>

  <section class="panel" id="muse-cores3-board" aria-labelledby="muse-cores3-board-title">
    <h2 id="muse-cores3-board-title">1. CoreS3 SE를 고른 이유</h2>
    <p>공방이 보유한 부품을 Muse 지원 목록과 대조했습니다. M5Stack CoreS3 SE는 납땜이나 배선 없이 공식 <code>muse-m5stack-cores3</code> 타깃으로 전체 터치 UI와 음성 입력을 사용할 수 있었습니다.</p>
    <ul>
      <li><strong>메모리</strong> ESP32-S3, 16 MB 플래시, 8 MB Quad PSRAM</li>
      <li><strong>화면과 터치</strong> 2인치 320×240 ILI9342C LCD, FT6336U 터치 컨트롤러</li>
      <li><strong>오디오</strong> AW88298 스피커 앰프, ES7210 듀얼 마이크 입력</li>
      <li><strong>전원과 I/O</strong> AXP2101 PMU, AW9523B I/O 확장기</li>
    </ul>
    <p>위 구성은 일반 CoreS3와 같습니다. SE 구성에서 빠진 카메라·IMU·근접 센서·지자기 센서·하단 배터리는 USB 전원으로 진행한 Muse 실습에 필요하지 않았습니다.</p>
    <div class="actions">
      <a class="btn btn-gold" href="${hasPart ? '#inventory/item-m5-cores3-se' : '#inventory'}">${hasPart ? '부품창고에서 CoreS3 SE 보기' : '부품창고 열기'}</a>
      ${ext(boardDocs, 'CoreS3 SE 하드웨어 문서', 'btn')}
    </div>
  </section>

  <section class="panel" id="muse-cores3-connect" aria-labelledby="muse-cores3-connect-title">
    <h2 id="muse-cores3-connect-title">2. USB로 다운로드 모드에 들어가기</h2>
    <ol>
      <li>데이터 전송용 USB-C 케이블로 보드를 PC에 연결합니다.</li>
      <li>하단 <strong>Reset</strong> 버튼을 2~3초 눌러 내부 초록 LED가 켜지면 손을 뗍니다. 보드가 다운로드 모드로 들어갑니다.</li>
      <li>Windows 장치 관리자에서 새 COM 포트와 USB VID:PID <code>303A:1001</code>을 확인합니다.</li>
    </ol>
  </section>

  <section class="panel" id="muse-cores3-install" aria-labelledby="muse-cores3-install-title">
    <h2 id="muse-cores3-install-title">3. 전체 플래시 백업과 공식 펌웨어 설치</h2>
    <ol>
      <li>설치 전에 esptool로 <code>0x0</code>부터 <code>0x1000000</code>바이트(16 MB)를 읽어 전체 플래시를 백업하고 검증했습니다. 백업은 기기 설정을 담을 수 있으므로 로컬에 보관합니다.</li>
      <li>Meta의 M5Stack CoreS3 공식 프리빌드를 설치했습니다. 실습에서 확인한 버전은 <code>1.0.0+g0d5efcbf</code>입니다.</li>
      <li>재부팅한 뒤 8 MB PSRAM, 320×240 LCD 초기화와 콘솔의 <code>muse: ready</code>를 확인했습니다. BLE에는 <code>MuseGadget-XXXXXX</code> 형식으로 나타났습니다.</li>
    </ol>
    <div class="actions">
      ${ext('https://meta.github.io/muse-gadget-sdk/', 'Meta 공식 설치 도구', 'btn')}
    </div>
  </section>

  <section class="panel" id="muse-cores3-pair" aria-labelledby="muse-cores3-pair-title">
    <h2 id="muse-cores3-pair-title">4. SDK 토큰 저장과 Muse 앱 연결</h2>
    <ol>
      <li><strong>SDK 토큰 설정</strong> 페이지에서 자신의 토큰을 발급합니다.</li>
      <li>보드의 시리얼 콘솔에 <code>&gt;sdk_token=mgst_...</code>을 입력합니다. 점 세 개는 발급한 토큰의 나머지 부분으로 바꿉니다. 보드가 토큰을 NVS에 저장하고 <code>@sdk_token ok</code>를 응답한 다음 자동 재부팅했습니다.</li>
      <li>Muse 앱에서 <strong>Settings → Devices → Developer mode → Allow community devices</strong>를 켰습니다. <strong>Settings → Devices → Add Device</strong>에서 보드를 선택하고 화면의 안내를 따라 페어링을 마쳤습니다.</li>
    </ol>
    <div class="actions">
      ${ext('https://gadgets.muse.ai/settings/sdk-tokens', 'SDK 토큰 설정', 'btn')}
    </div>
  </section>

  <section class="panel" id="muse-cores3-korean" aria-labelledby="muse-cores3-korean-title">
    <h2 id="muse-cores3-korean-title">5. 연결 설정을 보존하며 한글 자막 수정</h2>
    <p>공식 프리빌드에서 한국어 입력은 전달됐지만 한글 글리프가 없어 자막이 깨졌습니다. 같은 SDK 커밋 <code>0d5efcbf</code>에 GNU Unifont를 추가해 앱만 다시 올렸습니다.</p>
    <h3>빌드 설정</h3>
    <p>Linux 컨테이너 <code>espressif/idf:v6.0.3</code>에서 <code>esp32/</code>의 ESP32-S3 빌드에 아래 설정을 순서대로 적용했습니다.</p>
    <ol>
      <li><code>sdkconfig.defaults</code></li>
      <li><code>devices/sdkconfig.muse</code></li>
      <li><code>devices/sdkconfig.muse-m5stack-cores3</code></li>
      <li><code>devices/sdkconfig.muse-cjk</code></li>
    </ol>
    <p><code>CONFIG_MUSE_CJK_FONT=y</code>가 활성화되어 GNU Unifont가 약 1.2 MB 추가됩니다. <strong class="warn-text"><code>muse-cjk-noto</code>에는 한글 글리프가 없으므로 한글 자막용 빌드에 사용하지 않습니다.</strong></p>
    <h3>앱 영역만 쓰기</h3>
    <ol>
      <li>기존 프리빌드·새 빌드·실기에서 읽은 파티션 테이블이 모두 일치하는지 비교했습니다. 다시 작업할 때도 테이블을 대조하고 현재 부팅 슬롯을 확인한 뒤 진행합니다. OTA 업데이트 후에는 한글 글꼴이 빠진 펌웨어가 <code>0x420000</code> 슬롯에서 부팅될 수 있으며, 이때 <code>0x20000</code>에만 쓰면 새 한글 빌드로 부팅되지 않습니다.</li>
      <li><code>erase-flash</code> 없이 <code>0x20000</code>에 앱 바이너리만 <code>write-flash</code>하고 같은 주소를 <code>verify-flash</code>로 검증했습니다. 이번 빌드에서 쓴 범위는 <code>0x20000~0x390FFF</code>였습니다.</li>
      <li>NVS의 페어링 정보·Wi-Fi 설정·SDK 토큰을 모두 보존했습니다. 재부팅 후 재페어링 없이 자동 재연결됐고, <strong>PWR</strong> 버튼을 누른 채 한국어로 말하자 화면에 한글 자막이 정상 표시됐습니다.</li>
    </ol>
    <div class="actions">
      ${ext(sdk + 'devices/sdkconfig.muse-cjk', '한글 폰트 설정 원본', 'btn')}
      ${ext(sdk + 'partitions_muse.csv', '파티션 배치 원본', 'btn')}
    </div>
  </section>

  <section class="panel" id="muse-cores3-extend" aria-labelledby="muse-cores3-extend-title">
    <h2 id="muse-cores3-extend-title">6. 음성 출력과 이동 중 사용</h2>
    <h3>스피커로 답변 듣기</h3>
    <p>기본 푸시투톡은 음성을 입력받고 답변을 텍스트 자막으로 표시합니다. 스피커로 실시간 답변을 들으려면 펌웨어 빌드에서 실험적 옵션 <code>CONFIG_MUSE_REALTIME_VOICE=y</code>를 켭니다. 이 모드에서 <strong>PWR</strong>를 짧게 누르면 통화를 시작하거나 종료하고, 길게 누르면 음성 메모를 녹음합니다.</p>
    <h3>핫스팟과 배터리</h3>
    <p>Muse 연결에 Wi-Fi가 필요합니다. 밖에서는 보드의 <strong>Settings → Wi-Fi</strong>에 휴대폰 모바일 핫스팟을 등록합니다.</p>
    <p>CoreS3 SE에는 배터리가 들어 있지 않습니다. USB-C 보조배터리를 연결하거나 아래 공식 모듈을 납땜 없이 결합할 수 있습니다. 세 모듈의 실기 장착은 확인 전입니다.</p>
    <ul>
      <li><strong>M5GO Battery Bottom3</strong> · 500 mAh, CoreS3 시리즈용</li>
      <li><strong>Module13.2 Battery M120</strong> · 1500 mAh, 외출용으로 추천</li>
      <li><strong>DinBase</strong> · 500 mAh</li>
    </ul>
    <p>구형 Core1·Core2용 Bottom·Bottom2는 제품 세대와 핀 배치가 다르므로 이 구성에서는 호환 모듈로 사용하지 않습니다.</p>
    <div class="actions">
      ${ext(sdk + 'README.md', 'Muse SDK 사용 안내', 'btn')}
      ${ext('https://docs.m5stack.com/en/base/Base_M5GO_Bottom3', 'Bottom3 문서', 'btn')}
      ${ext('https://docs.m5stack.com/en/module/Module13.2_Battery', 'M120 문서', 'btn')}
    </div>
  </section>
</article>`;
  };
})();
