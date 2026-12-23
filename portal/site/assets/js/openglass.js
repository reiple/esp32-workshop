/* CHALLENGE 03 — OpenGlass AI 안경 클립 */
(function () {
  'use strict';

  const openGlass = 'https://github.com/BasedHardware/OpenGlass/blob/19f077757813265515b83e291807ce34a60751e8/';
  const omiRev = '5cd451aff83342f8434717ecd7536a69f92527c3';
  const omi = 'https://github.com/BasedHardware/omi/blob/' + omiRev + '/';
  const stl = 'https://storage.googleapis.com/scott-misc/openglass_case.stl';
  const oldStl = 'https://raw.githubusercontent.com/BasedHardware/omi/' + omiRev + '/omiGlass/hardware/openglass-old/';
  const seeed = 'https://wiki.seeedstudio.com/xiao_esp32s3_getting_started/';

  window.openGlassChallenge = function (ext, todo) {
    return `
<div class="openglass">
  <aside class="panel" aria-label="진행 현황">
    <p><strong>현재는 부품 구매 전입니다.</strong> 공개 자료 확인과 원본 펌웨어 컴파일만 끝냈습니다. 첫 실습은 납땜 없이 PC의 USB-C 데이터 케이블이나 USB-C 보조배터리로 진행합니다.</p>
    <p class="fine">공개 자료와 판매처 확인일 2026-12-21 (한국 시간). 보드 업로드·촬영, PC·iPhone 실기 수신, AI 호출·이어폰 재생, 출력물 실측·장착, LiPo 연결·충전·사용 시간은 미확인입니다.</p>
    <nav class="actions" aria-label="OpenGlass 단계">
      <a class="btn" href="#openglass/parts">1. 원본과 구매</a>
      <a class="btn" href="#openglass/photo">2. 빌드와 사진</a>
      <a class="btn" href="#openglass/answer">3. 음성 답변</a>
      <a class="btn" href="#openglass/menu">4. 메뉴판 번역</a>
      <a class="btn" href="#openglass/case">5. 케이스와 전원</a>
    </nav>
  </aside>

  <section class="panel" id="openglass-parts" aria-labelledby="openglass-parts-title">
    <h2 id="openglass-parts-title">1. 저장소 확인과 국내 구매 목록</h2>
    ${todo(`Sense의 출고 수량과 카메라 모델을 확인해 보드부터 확보합니다. 배터리 주문은 케이스와 전원을 검토할 때까지 보류합니다.`,
      `보드 SKU·센서·구성품과 케이블을 확인하고 작업자에게 전달할 STL을 확보합니다.`)}
    <details class="evidence"><summary>확인한 저장소와 버전</summary>
    <p><strong>현황</strong> OpenGlass 공개 <code>main</code>은 <code>19f0777</code> (2025-09-21 −07:00, README 수정)입니다. README에 Omi 이전과 기존 저장소 지원 종료가 명시돼 있습니다. 펌웨어는 <code>firmware/firmware.ino</code>, Expo 앱은 루트 <code>App.tsx</code>와 <code>sources/</code>에 있습니다. README의 <code>npm start</code>, Expo 웹 localhost, <code>keys.ts</code>는 당시 데모 실행 안내입니다. ${ext(openGlass + 'README.md', '원본 README')} · ${ext('https://github.com/BasedHardware/OpenGlass/commit/19f077757813265515b83e291807ce34a60751e8', '마지막 커밋')} · ${ext(openGlass + 'App.tsx', '앱 진입점')}</p>
    <p>후속 Omi <code>main</code>은 확인 시점에 <code>5cd451a</code> (2026-12-20 UTC)였습니다. <code>omiGlass/</code> 아래에 Expo 데모, 별도 펌웨어와 하드웨어가 있고, 배포용 모바일 앱의 사진 수신 코드는 Flutter <code>app/</code>에 있습니다. OpenGlass 클립 파일은 <code>omiGlass/hardware/openglass-old/</code>에도 있습니다. ${ext(omi + 'omiGlass/README.md', '후속 저장소 README')} · ${ext('https://docs.omi.me/doc/hardware/omiGlass', 'Omi 개발자 문서')}</p>
    </details>
    <h3>구매할 부품</h3>
    <ul>
      <li><strong>Seeed Studio XIAO ESP32-S3 Sense 113991115</strong> 한 개. 카메라·마이크 확장보드와 안테나 포함 여부, 출고 가능한 수량과 카메라 센서 모델을 문의합니다. 판매처에 따라 OV3660 또는 OV5640 등 생산분이 다를 수 있습니다. 파츠웍 EN00005099는 주문 버튼과 평균 발송 약 3일을 표시하며 국내 실재고 수량은 공개하지 않습니다. 디바이스마트 14991199는 재고확보 중, 에듀이노 P-SC0029는 품절(12월 18일 답변 기준 재입고 미정)입니다. ${ext('https://partswork.co.kr/content/time/view?it_id=EN00005099', '파츠웍')} · ${ext('https://www.devicemart.co.kr/goods/view?no=14991199', '디바이스마트')} · ${ext('https://m.eduino.kr/product/detail.html?product_no=10526', '에듀이노')} · ${ext('https://m.eduino.kr/board/product2/read.html?board_no=6&no=34772&spread_flag=T', '판매처 재고 답변')}</li>
      <li><strong>EEMB LP502030 3.7V 250mAh</strong>는 원본 지정품입니다. 동일 EEMB 품목의 국내 실재고는 확인하지 못했습니다. 국내 대체 후보인 디바이스마트 DTP502030 3.7V 250mAh KC 모델(12710296)은 평균 준비 4~5일 표시이며 재고 수량과 보드 호환은 미확인입니다. 실제 판매 팩의 보호회로(PCM), 두께·폭·길이(보호회로와 리드 포함), 플러그 규격·극성, 4.2V 단셀 충전 조건과 허용 충·방전 전류를 확인하고 5단계에서 구매를 결정합니다. ${ext('https://www.amazon.com/dp/B08VRZTHDL', '원본 지정 EEMB 상품')} · ${ext('https://device.report/m/9f6caa456f704ab3d906e54aaf77c5ce47ecba4a4e837ce578ff5faa1', 'EEMB 사양서 사본')} · ${ext('https://www.devicemart.co.kr/goods/view?no=12710296', '국내 대체 후보')}</li>
      <li><strong>USB 전원과 클립</strong> PC용 USB-C 데이터 케이블, 휴대 시험용 5V USB-C 보조배터리, 안경과 출력할 마운트를 준비합니다. 소지한 케이블로 PC에서 포트가 나타나는지 먼저 확인합니다. ${ext(stl, 'OpenGlass 마운트 STL')}</li>
    </ul>
  </section>

  <section class="panel" id="openglass-photo" aria-labelledby="openglass-photo-title">
    <h2 id="openglass-photo-title">2. Arduino 업로드와 PC·iPhone 사진 수신</h2>
    ${todo(`PC에서 사진을 받은 뒤 iPhone에서 Omi를 시험합니다. JPEG가 깨지면 원본이 한 알림에 최대 202바이트(순번 2 + 데이터 200)를 보내므로 협상된 ATT MTU에서 알림 페이로드가 충분한지도 확인합니다. 바로 수신되지 않으면 PC 중계로 3단계를 검증합니다. USB 보조배터리로 옮기면 절전 자동 차단과 재연결도 확인합니다.`,
      `안경 카메라 사진 한 장을 PC에 저장하고 iPhone에서도 같은 사진을 열어, 직접 수신인지 PC 중계인지 기록합니다.`)}
    <p>원본 메인 README에는 최신 코어 설치 안내가 있지만, 스케치의 <code>I2S.h</code>와 기존 PDM API에는 펌웨어 README에 지정된 2.0.17을 사용합니다. Espressif 3.x에서 I2S가 재설계돼 이 경로는 별도 이식과 검증이 필요합니다.</p>
    <details class="evidence"><summary>컴파일을 확인한 환경과 문서</summary>
    <p><strong>현황</strong> Windows 11 Pro x64, Arduino CLI 1.6.1, Espressif Arduino-ESP32 2.0.17, <code>XIAO_ESP32S3</code> 및 <code>PSRAM=opi</code>에서 원본을 수정 없이 컴파일했습니다. 플래시 969,089바이트, 전역 변수 48,604바이트입니다. ${ext(openGlass + 'firmware/readme.md', '펌웨어 빌드 문서')} · ${ext(openGlass + 'firmware/firmware.ino', '스케치')} · ${ext('https://docs.espressif.com/projects/arduino-esp32/en/latest/migration_guides/2.x_to_3.0.html', 'Espressif 마이그레이션 안내')}</p>
    </details>
    <ol>
      <li>Arduino IDE 환경설정의 추가 보드 관리자 URL에 Espressif 인덱스를 추가합니다. 보드 관리자에서 <strong>esp32 2.0.17</strong>을 선택합니다. ${ext('https://raw.githubusercontent.com/espressif/arduino-esp32/gh-pages/package_esp32_index.json', '보드 관리자 URL')}</li>
      <li>안테나와 카메라 확장보드를 장착합니다. LiPo를 분리한 상태로 데이터 케이블을 꽂고 <strong>XIAO_ESP32S3</strong>, 실제 COM 포트, <strong>도구 → PSRAM → OPI PSRAM</strong>을 고릅니다. <code>firmware/firmware.ino</code>를 열어 확인(컴파일) 후 업로드합니다. 포트가 보이지 않으면 데이터 케이블과 Seeed의 부트로더 진입 안내를 확인합니다. ${ext(seeed, 'Seeed 보드 설정과 복구')}</li>
      <li>PC에서 Bluetooth가 켜진 Chrome 또는 Edge를 사용합니다. 원본 웹 데모를 시험하려면 저장소 루트에서 <code>npm install</code>, <code>npm run web</code>을 실행하고 PC에서 터미널의 localhost 주소를 엽니다. 키 없이 연결과 사진 썸네일을 확인합니다. 원본은 브라우저 코드에서 Node의 <code>fs</code>를 가져오므로 번들에서 막히면 아래 GATT 흐름만 구현한 사진 수신기로 진행합니다. ${ext(openGlass + 'package.json', 'Expo 51 및 실행 스크립트')} · ${ext(openGlass + 'sources/modules/useDevice.ts', '웹 BLE 연결 코드')} · ${ext(openGlass + 'sources/app/DeviceView.tsx', '사진 썸네일 코드')} · ${ext('https://developer.mozilla.org/en-US/docs/Web/API/Web_Bluetooth_API', 'Web Bluetooth 보안 컨텍스트')}</li>
    </ol>
    <pre><code>arduino-cli compile --fqbn esp32:esp32:XIAO_ESP32S3:PSRAM=opi firmware</code></pre>
    <p><strong>사진 한 장 수신</strong> <code>OpenGlass</code>를 연결하고 서비스 <code>19B10000-E8F2-537E-4F6C-D104768A1214</code>의 <code>19B10005</code> 알림을 먼저 구독합니다. 같은 UUID 접미사를 쓰는 <code>19B10006</code>에 <code>0xFF</code>(1장)를 씁니다. 알림 앞 2바이트의 리틀엔디언 순번을 확인하며 JPEG를 합치고, 2바이트 종료 표지 <code>FF FF</code>에서 사진을 열어 봅니다. 누락된 순번이 있으면 프레임을 버리고 다시 찍습니다. 원본 웹 데모는 <code>0x05</code>를 써서 5초 간격으로 수신합니다. ${ext(openGlass + 'firmware/firmware.ino', '사진 제어와 JPEG 전송')}</p>
    <h3>iPhone에서 선택할 경로</h3>
    <ul>
      <li><strong>Omi iOS 앱</strong>은 Omi Glass 페어링과 1인칭 사진을 공식 안내합니다. 모바일 소스에는 이미지 특성과 이름으로 OpenGlass를 감지하는 분기, <code>0x05</code> 촬영 제어, <code>FF FF</code> 종료와 펌웨어 2.1.1부터 첫 패킷의 방향 바이트를 처리하는 코드가 있습니다. 원본 펌웨어가 내보내는 버전은 1.0.1이고 방향 바이트가 없습니다. 앱 버전·원본 보드 조합에서 검색, 연결, 실제 이미지 수신을 순서대로 확인해야 합니다. ${ext('https://apps.apple.com/us/app/omi-smart-meeting-notes/id6502156163', 'Omi iPhone 앱')} · ${ext(omi + 'app/lib/services/devices/connectors/omi_connection.dart#L1112', 'OpenGlass 수신')} · ${ext(omi + 'app/lib/services/devices/connectors/omiglass_connection.dart#L508', 'OmiGlass 수신')} · ${ext(omi + 'app/lib/services/devices/connectors/device_connection.dart#L136', '커넥터 선택')}</li>
      <li><strong>직접 연결</strong>은 iPhone용 Core Bluetooth 앱에서 위 GATT 구독·쓰기·JPEG 조립을 구현하는 경로입니다. React Native를 쓴다면 <code>react-native-ble-plx</code>를 연결한 네이티브 개발 빌드와 iOS Bluetooth 권한이 필요합니다. 원본 Expo 코드는 패키지 의존성이 있어도 실제 연결에 <code>navigator.bluetooth</code>를 쓰므로 Expo Go나 iPhone Safari로 옮겨서는 동작하지 않습니다. ${ext('https://developer.apple.com/documentation/corebluetooth', 'Apple Core Bluetooth')} · ${ext('https://github.com/dotintent/react-native-ble-plx', 'React Native BLE')} · ${ext('https://docs.expo.dev/develop/development-builds/introduction/', 'Expo 개발 빌드')} · ${ext('https://caniuse.com/web-bluetooth', '브라우저 지원표')}</li>
      <li><strong>PC 중계</strong>는 iPhone 앱 개발 전 사용할 후보입니다. PC가 BLE로 받은 JPEG를 같은 Wi-Fi의 로컬 서버에서 제공하고, iPhone Safari로 PC의 주소에 접속해 사진을 봅니다. Safari는 사진과 결과 표시를 맡으며 Bluetooth 연결은 PC가 유지합니다. 폰에서 <code>localhost</code>는 폰 자체를 가리킵니다.</li>
    </ul>
  </section>

  <section class="panel" id="openglass-answer" aria-labelledby="openglass-answer-title">
    <h2 id="openglass-answer-title">3. “이게 뭐야?” 묻고 한국어 답 듣기</h2>
    ${todo(`iPhone 화면의 “이게 뭐야?” 버튼을 눌러 새 사진 한 장 → 서버 비전 → 한국어 답 → iPhone TTS → 연결한 이어폰 순으로 시험합니다. 음성 질문은 이 흐름이 되면 iPhone 마이크와 STT를 연결합니다. 안경 버튼이나 내장 마이크 연동은 이후 확장입니다.`,
      `다른 물건을 두 번 찍어 최신 사진에 맞는 한국어 답을 각각 이어폰에서 듣고, 앱 번들과 저장소에 서비스 키가 없는지 확인합니다.`)}
    <details class="evidence"><summary>원본의 질의 흐름과 종료된 모델</summary>
    <p><strong>현황</strong> 원본은 Ollama의 <code>moondream:1.8b-v2-fp16</code>으로 사진 설명을 만들고, Groq의 <code>llama3-70b-8192</code>에 설명과 입력한 질문을 넘깁니다. 응답은 OpenAI <code>tts-1</code>과 브라우저 Web Audio로 재생합니다. 소스에 모델 지정 없이 JSON을 보내는 전사 함수와 <code>gpt-4o</code> 텍스트 질의 함수가 있지만 기본 화면은 텍스트 질문을 받고 두 함수를 호출하지 않습니다. 전사와 <code>/v1/images/descriptions</code> 예제는 아래 공식 API로 대체합니다. Groq 모델은 2025-08-30 종료됐습니다. ${ext(openGlass + 'sources/agent/Agent.ts', '기본 질의 흐름')} · ${ext(openGlass + 'sources/agent/imageDescription.ts', 'Ollama 사진 설명')} · ${ext(openGlass + 'sources/modules/groq-llama3.ts', 'Groq 모델 호출')} · ${ext(openGlass + 'sources/modules/openai.ts', 'OpenAI 함수')} · ${ext('https://console.groq.com/docs/deprecations', 'Groq 종료 내역')}</p>
    </details>
    <details class="evidence"><summary>비전·음성 인식·음성 합성 후보</summary>
    <ul>
      <li><strong>OpenAI</strong>는 Responses API에 이미지와 질문을 보내고 텍스트를 받습니다(예: <code>gpt-5.4-mini</code>). 음성 질문 파일은 <code>gpt-transcribe</code> 후보입니다. 클라우드 합성은 Realtime의 <code>gpt-realtime-2.1-mini</code>가 새 경로입니다. 원본 <code>tts-1</code> 및 <code>gpt-4o-mini-tts</code>는 2027-01-06 종료 예정입니다. ${ext('https://developers.openai.com/api/docs/guides/images-vision', 'OpenAI 비전')} · ${ext('https://developers.openai.com/api/docs/guides/speech-to-text', '파일 전사')} · ${ext('https://developers.openai.com/api/docs/guides/text-to-speech', '음성 합성과 이전 안내')}</li>
      <li><strong>Claude</strong>의 Messages API(예: Claude Sonnet 5.5)는 JPEG와 질문을 받아 텍스트 답을 생성하므로 Ollama 사진 설명과 Groq 텍스트 질의를 한 요청으로 대체할 수 있습니다. 해당 API의 입력은 텍스트·이미지, 출력은 텍스트이므로 STT·TTS는 별도로 연결합니다. ${ext('https://platform.claude.com/docs/en/build-with-claude/vision', 'Claude 비전')} · ${ext('https://platform.claude.com/docs/en/models/sonnet-5-5/overview', 'Sonnet 입출력')}</li>
      <li><strong>Gemini</strong>는 이미지와 질문에서 텍스트 답을 만들고(예: <code>gemini-3.8-flash</code>), 녹음 파일 입력으로 전사도 요청할 수 있습니다. 한국어 음성은 별도 TTS 모델(예: <code>gemini-3.8-flash-lite-tts</code>)을 호출합니다. ${ext('https://aistudio.google.com/docs/models/gemini-3.8-flash', 'Gemini 멀티모달 입출력')} · ${ext('https://aistudio.google.com/docs/audio', '오디오 전사')} · ${ext('https://aistudio.google.com/docs/speech-generation', '한국어 음성 합성')}</li>
      <li><strong>iOS 시스템 TTS</strong>는 네이티브 앱에서 <code>AVSpeechSynthesizer</code>에 한국어 답을 넘기고 <code>AVSpeechSynthesisVoice(language: "ko-KR")</code>를 선택합니다. PC 중계형 웹은 iPhone에서 재생 버튼으로 서버 음성을 틀거나, 응답 텍스트를 iOS 단축어의 텍스트 말하기에 넘기는 방식부터 시험합니다. 제어 센터에서 이어폰이 출력으로 선택됐는지 확인합니다. ${ext('https://developer.apple.com/documentation/avfaudio/avspeechsynthesizer', 'Apple 음성 합성')} · ${ext('https://developer.apple.com/documentation/avfaudio/avaudiosession/currentroute', '오디오 출력 확인')}</li>
    </ul>
    </details>
    <p><strong>키 보관</strong> 원본 <code>sources/keys.ts</code>는 <code>EXPO_PUBLIC_*</code>를 읽고 Expo가 이 값을 앱·웹 번들에 넣습니다. 키는 서버 환경변수나 git에서 제외한 서버·로컬 스크립트 전용 설정으로 보관합니다. iPhone 앱과 웹은 사진·질문만 서버에 보내고 텍스트 또는 음성 결과를 받습니다. ${ext(openGlass + 'sources/keys.ts', '원본 키 코드')} · ${ext('https://docs.expo.dev/guides/environment-variables/', 'Expo 변수 공개 범위')}</p>
  </section>

  <section class="panel" id="openglass-menu" aria-labelledby="openglass-menu-title">
    <h2 id="openglass-menu-title">4. 메뉴판 번역</h2>
    ${todo(`글자가 화면을 채우게 찍고 반사를 피합니다. “보이는 항목명과 가격을 원문과 함께 한국어로 읽어줘. 흐리면 확인이 필요하다고 말해줘”로 질문합니다. 글자가 작으면 메뉴판을 나눠 찍습니다. 사람 얼굴이 들어가는 촬영은 동의를 받습니다.`,
      `항목 세 개의 이름·가격이 메뉴판과 일치하고, 가려진 항목은 추정 대신 재촬영을 요청하는지 확인합니다.`)}
    <p><strong>현황</strong> 실물 메뉴판 촬영과 번역은 준비 단계입니다.</p>
  </section>

  <section class="panel" id="openglass-case" aria-labelledby="openglass-case-title">
    <h2 id="openglass-case-title">5. 케이스와 배터리</h2>
    ${todo(`동료에게 원본 STL과 실제 안경 치수를 전달합니다. 케이스만 먼저 맞춰 보고 LiPo는 대행 결과가 확인된 뒤 결정합니다.`,
      `클립이 안경을 손상시키지 않고 고정되며 렌즈·USB 포트가 열려 있어야 합니다. 책상에서 전원, 촬영, 출력물 간섭과 온도를 확인한 뒤 착용합니다. LiPo를 추가한다면 충전·부하·고정 시험 기록도 남깁니다.`)}
    <p>실제 출력과 안경·보드·셀 실측은 미확인입니다.</p>
    <details class="evidence"><summary>STL 파일 확인 기록</summary>
    <p><strong>현황</strong> 원본 STL 다운로드를 HTTP 200으로 확인했습니다. 207,484바이트 이진 STL이며 Omi의 <code>old_openglass_case.stl</code>과 SHA-256이 같습니다. 같은 폴더의 두 별도 모델도 HTTP 200을 확인했습니다. 원본 파일의 외곽은 mm로 불러올 때 약 40.68 × 24.50 × 36.00mm입니다.</p>
    </details>
    <p>${ext(stl, '동료에게 보낼 원본 openglass_case.stl')} · ${ext(oldStl + 'old_openglass_case.stl', '동일 파일의 Omi 사본')} · ${ext(oldStl + 'Clip.stl', 'Omi Clip.stl')} · ${ext(oldStl + 'Top%20with%20clip.stl', 'Omi Top with clip.stl')}</p>
    <h3>동료에게 전달할 출력 조건</h3>
    <p>원본 STL을 Bambu Studio에 100% 크기로 불러옵니다. 안경 다리의 폭·두께와 보드·렌즈 돌출을 재서 맞물림 여유를 먼저 확인합니다. PLA로 맞춤을 보고 실제 클립은 PETG를 후보로 합니다. 0.4mm 노즐, 0.20mm 레이어, 벽 3줄, 채움 15~20%를 시작값으로 씁니다. 넓고 평평한 면을 베드 쪽에 놓는 방향부터 비교하고, 반복해서 휘는 클립 뿌리가 층 사이로 벌어지는 방향을 피합니다. 미리보기에서 떠 있는 턱에만 필요 시 베드 접촉 트리 서포트를 줍니다. 클립 슬롯·렌즈 구멍 안에 갇히는 서포트는 막고 접지면이 좁으면 브림을 씁니다. ${ext('https://medesignlab.me.wisc.edu/3d-printing/bambu-studio/', 'Bambu Studio 서포트 설정')}</p>
    <h3>납땜 대행 또는 검증된 무납땜 전원</h3>
    <p>USB-C 보조배터리를 쓰면 얼굴 옆에 LiPo를 둘 필요 없이 검증을 이어갈 수 있습니다. 내장 LiPo가 필요할 때는 Seeed의 해당 보드 리비전 회로도와 팩 사양을 대행처에 함께 전달합니다. 대행 범위는 보호된 1셀 팩과 지정 배터리 패드의 적합성, 충전 전류와 촬영 시 피크 부하, 커넥터 실측 극성, 절연·당김 방지, 착용 전 벤치 충전·온도 시험까지입니다. 미리 납땜된 GPIO 헤더에는 배터리 잭이 포함되지 않습니다. 팩과 보드에 맞는 제조사 검증형 무납땜 조합을 확보할 때만 해당 조합을 검토합니다. ${ext(seeed + '#battery-usage', 'Seeed 배터리 사양과 연결 위치')}</p>
  </section>
</div>`;
  };
})();
