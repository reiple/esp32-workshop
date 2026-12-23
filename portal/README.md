# ESP32 Toy 도트 공방 포털

ESP32 Toy 프로젝트의 2D 도트 RPG풍 포털입니다. **https://esp32.reiden.net** (v1.3.0)

상단 메뉴는 5개이고, 그룹 메뉴(▾)를 누르면 하위 메뉴가 펼쳐집니다(Esc·바깥 클릭으로 닫힘).

| 상단 메뉴 | 하위 메뉴 | 내용 |
|---|---|---|
| **작업실** ▾ | 작업실 홈 | 공방의 다음 할 일, 공방 진행도와 이 브라우저의 체크, 최근 결과물, 도전 과제, 최근 기록, 부품 현황, 도착 예정(배송 중일 때), 바로가기 |
| | **부품창고** | 아이템 슬롯 그리드. 검색, 상태(보유·배송 대기·출력 요청)·분류·퀘스트 필터, 상세 창. **매일 오전 9시에 Notion과 동기화** |
| | 배선도 | DevKitC V4 핀맵. 사용 중인 핀, 사용 금지·주의 핀, 모듈별 연결표 |
| | 개발일지 | 주문·수령·작업 기록 |
| | 자료실 | 공식 문서, 라이브러리, 제작 자료 링크 |
| **모험** ▾ | 퀘스트 | 프로젝트별 공방 진행도와 근거 기록, 개인 체크(이 브라우저에 저장), 준비물, 관련 수련, 결과물 영상 |
| | 수련장 | Arduino IDE 설정부터 I2C 스캔, OLED, 큐브용 화면 반전, 터치 입력까지 예제 코드 |
| | 월드맵 | 부품 수령과 공방 진행도로 자동으로 열리는 챕터 지도 |
| **도전 과제** ▾ | 첫번째 로봇 · M5Stack 도전 · OpenGlass AI 안경 클립 · CoreS3 SE Muse Gadgets | 터치 표정 로봇(`#robot`, 본문 `robot.js`, 조립 `robot-model.js`, SuperMini 배선 `robot-wiring.js`) · CoreS3 SE 프로젝트(`#m5stack`, `m5stack.js`) · 안경 카메라와 iPhone 음성 답변(`#openglass`, `openglass.js`) · Muse 설치·페어링·한글 자막(`#muse-cores3`, `muse-cores3.js`). 파일은 `site/assets/js/`에서 관리 |
| **주요 인물** | | 공방을 돕는 인물 소개. 3D 프린팅 장인 **Zoltas님**(케이스 출력 담당)의 상상 초상화, 소개, 특기, 맡긴 의뢰 목록 |
| **갤러리** | | 작업 결과물 사진·영상과 설명을 날짜별로. 퀘스트와 연결하면 퀘스트 카드에 결과물 링크가 생김 |

정적 HTML·CSS·JS(빌드 도구·외부 라이브러리 없음)와 한글 픽셀 글꼴 Galmuri로 만들었습니다. 도트 그림은 canvas로, 로봇 배선 그림은 SVG로 그립니다. CSP가 `script-src 'self'`라서 인라인 스크립트와 인라인 이벤트 핸들러를 쓰지 않습니다.

## 폴더

```
portal/
├─ site/                 포털 정적 파일 (index.html, assets/{css,js,fonts}, favicon.svg)
│  └─ assets/js/         data.js(내장 데이터) · pixel.js(도트 그림) · app.js(라우터·화면)
├─ nginx/                웹 컨테이너 설정 (보안 헤더, 캐시, /data/ 동기화 결과)
├─ Dockerfile            웹 이미지: 비루트 nginx(uid 101, :8080)
├─ sync/                 Notion 동기화 이미지: node:24-alpine(uid 1000), 외부 패키지 없음
├─ deploy/               서버용 compose · 배포 스크립트 · 토큰 입력 스크립트 · Caddy 블록
└─ tests/                데이터·동기화 단위 테스트, 컨테이너 스모크, 브라우저 E2E, 가짜 Notion API
```

## 내용 고치기

### 부품: Notion에서 고치면 다음 동기화 때 반영 (매일 오전 9시)

부품창고의 원본은 Notion 데이터베이스 **ESP32 부품창고**("ESP32 표정 로봇 부품 목록" 페이지 안)입니다. Orca의 Notion 연결 또는 서버 내부 통합 중 한 경로로 `data/parts.json`을 갱신합니다. 화면 아래에 데이터 출처(“Notion 동기화 · 시각” 또는 “내장 데이터”)가 표시됩니다.

| Notion 속성 | 규칙 |
|---|---|
| 이름 · 상태 · 분류 | 필수. 상태는 보유 / 배송 대기 / 출력 요청, 분류는 목록 값만 |
| 코드 | 포털 내부 ID(영문 소문자·숫자·하이픈). 월드맵이 참조하므로 기존 값은 바꾸지 말 것. 새 부품은 비워도 됨 |
| 규격 · 메모 · 구매처 | 자유 입력 / 자유 입력 / 쿠팡·알리익스프레스·3D 프린팅 |
| 도착 예정 · 가격 · 링크 | 날짜 / 원 단위 정수 / https 주소(링크 이름을 비우면 구매처 이름으로 표시) |
| 퀘스트 · 순서 | 사용하는 퀘스트, 부품창고 표시 순서 |

**서버 내부 통합의 안전장치** — 다음 경우에는 기존 데이터를 그대로 둡니다.
- Notion을 읽지 못할 때
- 건너뛴 행이 2개를 넘고 전체의 25% 이상일 때(속성 이름 변경, 대량 입력 실수)
- 부품 수가 직전의 절반 미만으로 줄 때

서버 내부 통합에서는 작성 중인 행 한두 개(상태가 비어 있음)는 그 행만 빠집니다. Orca 경로에서는 초안 한 행이라도 상태가 비거나 코드가 누락되면 전체 게시를 중단하고 마지막 성공본을 유지합니다. 두 경로 모두 동기화 결과가 없으면 `site/assets/js/data.js`의 내장 데이터를 씁니다.

### Orca Notion MCP로 게시하기 (서버 토큰 없음)

Orca 자동화에서 매 실행마다 다음 절차를 수행합니다. 게시 도구 자체는 예약하지 않습니다.

1. `collection://43504e18-6042-8181-a90f-000b7718f0fb`를 확인하고 Notion `query_data_sources`의 `mode=rows`, `limit=100`으로 필터 없이 두 번 조회합니다. 첫 조회의 `filter_properties`는 `이름, 상태, 분류, 코드, 규격, 구매처, 퀘스트, 메모, 링크, 링크 이름, 도착 예정, 가격, 순서`이고 두 번째는 `코드`만 선택합니다.
2. 두 JSON 응답에서 시스템 `url`(Notion 페이지 주소)을 제외합니다. 사용자 속성 `링크`는 유지합니다. 원본 collection URL을 `source`, 첫 응답을 `rows`, 두 번째 응답을 `index`로 묶습니다. 각 응답은 `results`와 `has_more`를 포함해야 합니다. 잘림, 오류, 추가 페이지가 있으면 중단합니다. 코드가 비어 있거나 중복되거나 두 조회가 다르면 게시하지 않습니다.
3. 저장소 루트에서 위 객체 전체를 UTF-8 JSON으로 `node portal/deploy/orca-sync.mjs --check`의 표준 입력에 전달합니다. 성공하면 같은 입력으로 `node portal/deploy/orca-sync.mjs --publish`를 실행합니다. 원본을 로그나 저장소에 남기지 않습니다. Windows PowerShell에서는 UTF-8 변환 손실을 피하도록 Node의 `spawnSync`에 `input: JSON.stringify(payload)`를 지정할 수 있습니다.
4. `https://esp32.reiden.net/data/parts.json`의 HTTP 200, `syncedAt`과 `count`가 게시 결과와 일치하는지 확인합니다. 화면 검사는 `node portal/tests/e2e.mjs https://esp32.reiden.net --live`로 실행합니다.

기존 변환기와 포털 검사기를 거쳐 공개 필드만 SSH로 전송합니다. 서버는 기존 sync 컨테이너에서 파일을 원자 교체합니다. 내부 통합이 켜져 있거나 건수가 감소하거나 시각이 이전보다 늦지 않으면 중단합니다. 실제 삭제는 원본 확인 후 별도 검토합니다. SSH 연결이 끊기면 재시도 전에 공개 시각을 확인합니다.

롤백 시 자동화를 멈추고 `personal-server`의 `~/esp32-toy`에서 `docker compose exec -T esp32-toy-sync sh -c 'cd /data && cp .parts.previous .restore.tmp && chmod 644 .restore.tmp && mv .restore.tmp parts.json'`을 실행합니다. 첫 게시 전 파일이 없었다면 이전본도 없습니다. 이때만 `docker compose exec -T esp32-toy-sync mv /data/parts.json /data/.parts.withdrawn`으로 내장 목록에 복귀할 수 있습니다.

### 대안: 서버에서 직접 Notion 통합 연결 (기본 1시간 주기)

1. https://www.notion.so/profile/integrations 에서 **내부(Internal) 통합**을 만듭니다(예: `ESP32 Toy Sync`). 기능은 **콘텐츠 읽기만** 켜고, Internal Integration Secret(`ntn_…`)을 복사합니다.
2. Notion에서 "ESP32 표정 로봇 부품 목록" 페이지의 `•••` → **연결** → 만든 통합을 추가합니다.
3. 내 터미널(PowerShell 등)에서 다음을 실행하고 토큰을 붙여넣습니다. 입력은 화면에 보이지 않고, 서버 `~/esp32-toy/.env`(권한 600)에만 저장됩니다.
   ```
   ssh -t personal-server "bash ~/esp32-toy/set-notion-token.sh"
   ```

### 운영 명령

| 할 일 | 명령 |
|---|---|
| 로그 보기 | `ssh personal-server "cd ~/esp32-toy && docker compose logs --tail 20 esp32-toy-sync"` |
| 바로 다시 동기화 | `ssh personal-server "cd ~/esp32-toy && docker compose restart esp32-toy-sync"` |
| 주기 바꾸기 | 서버 `~/esp32-toy/.env`에 `SYNC_INTERVAL_MINUTES=30`을 추가하고 `docker compose up -d` |
| 토큰 바꾸기 | 위 3번 명령을 다시 실행 |

### 갤러리 사진과 영상 올리기

공개 사진과 영상은 서버 `~/esp32-toy/media`에 보관합니다(웹 컨테이너가 읽기 전용으로 붙임). 올리기·고치기·지우기는 재배포 없이 바로 반영됩니다.

```bash
# 원본 영상(아이폰 .mov 등)은 저장소의 gallery-inbox/ 에 두면 커밋되지 않는다
bash deploy/gallery.sh add ../gallery-inbox/IMG_2554.mov --date 2026-12-12 --title "표정 표시" \
  --desc "설명 (빈 줄로 문단 나눔)" --quest robot          # --desc-file 설명.txt 도 가능, --id 로 주소 지정 가능
bash deploy/gallery.sh add-photo ../gallery-inbox/oled.jpg --date 2026-12-22 \
  --title "OLED 글자 표시" --quest robot --id oled-photo
bash deploy/gallery.sh list
bash deploy/gallery.sh edit 2026-12-12-1 --title "새 제목" --desc "..." --quest ""   # 빈 값은 지움
bash deploy/gallery.sh remove 2026-12-12-1
```

- **사진:** `add-photo`는 로컬 Docker의 ImageMagick으로 JPEG의 EXIF 방향을 픽셀에 적용하고 메타데이터를 지운 공개 사본을 만듭니다. 원본 크기와 종횡비를 유지합니다.
- **add가 하는 일:**
  - 로컬 Docker의 ffmpeg 이미지(`esp32-toy-ffmpeg`, 처음 한 번 자동 생성)로 영상을 웹용 MP4로 바꿉니다. H.264와 AAC를 쓰고, 긴 변은 최대 1280px, 30fps이며 faststart로 만듭니다.
  - **촬영 위치(GPS) 같은 메타데이터를 지우고**, 포스터 이미지를 만듭니다.
  - 파일 이름에 내용 해시를 붙여 서버로 올립니다(SSH 2번).
  - 공개 주소에서 목록과 영상을 받아지는지 확인합니다.
- **안전장치:**
  - **목록 읽기:** 서버 목록을 읽지 못하거나(SSH 실패), 목록이 손상됐거나(빈 파일, 깨진 JSON, 틀린 항목, 겹치는 id) 하면 아무것도 바꾸지 않고 멈춥니다.
  - **잠금:** 서버에서 `flock`으로 잠급니다(프로세스가 끝나면 자동으로 풀림). 읽은 뒤 다른 작업이 목록을 바꿨으면(해시 불일치) 반영하지 않습니다.
  - **반영 순서:** 새 파일, 목록 원자 교체, 삭제 순서로 반영합니다. 목록을 바꾸기 전에 실패하면 쓰이지 않는 새 파일만 남습니다.
  - **지우는 범위:** 이번 작업으로 목록에서 빠진 영상과 포스터만 지웁니다. 이 도구가 관리하지 않는 파일은 건드리지 않습니다.
  - **반영 뒤 확인 실패:** 공개 주소 확인이 실패해도 서버 목록은 이미 바뀐 상태입니다. 메시지에 그렇게 표시되니 `list`로 확인하세요.
- **목록 파일:** 목록은 서버 `media/gallery.json`입니다. nginx는 `media/` 바로 아래의 정해진 이름 형식인 `.mp4`와 `.jpg`만 내보냅니다. 하위 폴더, 숨김 파일, 심볼릭 링크는 내보내지 않습니다. 포털과 같은 검사기(`site/assets/js/guard.js`의 `GalleryGuard`)로 검사합니다. 날짜가 없는 값, `media/` 밖을 가리키는 파일, 겹치는 id는 쓰지 않습니다.
- **로컬에서 시험:** `GALLERY_DIR=<폴더>`를 주면 서버 대신 로컬 폴더에 씁니다. 그 폴더를 컨테이너의 `/usr/share/nginx/html/media`에 붙여 확인합니다.

### 공방 진행도 올리기

퀘스트의 **공방 진행도**는 모든 방문자에게 똑같이 보입니다. 홈의 다음 할 일, 레벨, 월드맵도 이 값을 따릅니다. 방문자가 누르는 체크는 각자의 브라우저(`localStorage`)에만 남고 공방 진행도를 바꾸지 않습니다.

단계를 끝내면 갤러리나 개발일지에 기록을 먼저 남기고, `site/assets/js/data.js`에서 그 퀘스트의 `record`에 한 줄을 추가한 뒤 재배포합니다. `step`은 `steps`의 순서(0부터)입니다. 기록이 단계의 내용을 분명히 보여 주지 않으면 적지 않습니다.

```js
record: [{ step: 0, date: '2026.12.12', source: '갤러리 ‘표정 표시’', href: '#gallery/2026-12-12-face' }]
```

### 그 밖의 내용

퀘스트·배선·개발일지·링크와 내장 부품 데이터는 `site/assets/js/data.js`에 있고, 수련장 레슨은 `site/assets/js/app.js`의 `LESSONS`에 있습니다. 주요 인물은 `data.js`의 `people`에 있고, `crafts.category`로 지정한 분류의 부품이 그 인물의 의뢰 목록과 부품 상세 창에 연결됩니다. 초상화(48×48 도트)는 `pixel.js`의 `PORTRAITS`에 그립니다. 이것들은 고친 뒤 재배포해야 반영됩니다.

> `tests/data.test.mjs`는 **내장** 부품 수량(보유 6 · 배송 대기 3 · 출력 요청 2)을 검사합니다. data.js의 부품을 바꾸면 그 기대값도 함께 바꾸세요. Notion 쪽 변경에는 영향이 없습니다.
>
> `tests/fixtures/wiring-main.json`은 확정한 배선 값입니다. C3 그림은 `robot-wiring.js`의 배선표에서 자동으로 그려지므로 좌표를 고칠 필요가 없습니다. 실제 배선을 바꿀 때만 이 파일도 함께 고치세요.

## 부품창고 사진

`site/assets/js/app.js`의 `photos`는 부품 코드별로 검토한 사진과 출처를 연결합니다. Notion은 부품 정보만 동기화합니다. 사진을 추가할 때는 구매 모델과의 차이, 저작자, 원본 페이지, 사용 조건과 가공 내역을 함께 기록하세요. 판매처나 Notion의 임시 이미지 주소를 사진 경로로 쓰지 않습니다.

| 코드 | 사진과 확인 범위 |
|---|---|
| devkitc | 공방 12/12 ‘표정 표시’ 포스터의 USB-C 보드. 세부 리비전 미확인 |
| oled-i2c | 같은 포스터의 4핀 OLED. LINJIN 상표 미확인 |
| oled-i2c-2 | 먼저 사용한 모듈을 참고용으로 공유. 추가분은 별도 품목 |
| breadboard | 같은 포스터의 배선된 보드. 키트 일부만 표시 |
| ttp223 | [Mike Causer](https://github.com/mcauser/micropython-ttp223/blob/master/docs/demo.jpg)의 빨간 1채널 모듈. H398 미확인. 기존 자르기·원근 보정본과 [MIT 고지](site/assets/robot/touch-license.txt) 재사용 |
| beamsplitter | [Geek3의 편광 큐브](https://commons.wikimedia.org/wiki/File:Optical-beam-splitter_big.jpg). 외형 예시이며 50:50 규격을 나타내지 않음. 384px WebP로 축소, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 유지 |
| oled-btn | [Robiz의 0.96인치 4버튼 모듈](https://robiz.net/en-gb/lcd/096oledblue4button) 정면 사진. 오른쪽 버튼 배치 참고용이며 구매품 칩은 미확인 |
| oled-spi | [NelisW의 7핀 GMS096A 앞면](https://github.com/NelisW/myOpenHab/blob/f140112fcbc5798d7e2d19200d96bcd91318a98d/docs/images/GMS096A-oled01.jpg). [CC0](https://github.com/NelisW/myOpenHab/blob/f140112fcbc5798d7e2d19200d96bcd91318a98d/LICENSE). 핀 순서 확인 필요 |
| amoled-s3 | [melastmohican의 Waveshare ESP32-S3-Touch-AMOLED-1.64 실기 테스트](https://github.com/melastmohican/rust-waveshare-esp32s3-touch-amoled164-examples/blob/a2b5f30798be9ff6b8d2b3da4febfa418571178d/waveshare-esp32s3-touch-amoled164.jpg). 이중 라이선스 중 [MIT](site/assets/parts/amoled-license.txt) 적용 |
| bobo-case | [PR-TECH의 BOBO 3.0](https://makerworld.com/en/models/2894614) 검은색 출력 예시. C3 Super Mini용, DevKitC 호환 미확인 |
| wroom-case | [Gagarin의 ESP-WROOM-32 + 0.96인치 OLED 케이스](https://makerworld.com/en/models/1999565) 노랑·흰색 출력 예시. 구매품의 색상을 의미하지 않음 |
| m5-cores3-se | [navarrerock의 MeteoStation 실물 사진](https://github.com/navarrerock/MeteoStation/blob/264c090d79b97caec62a4201ccfe0cd2bb9de217/images/2.jpg)에서 CoreS3 SE 정면을 잘라 사용. [MIT](site/assets/parts/m5-license.txt). 배터리 베이스는 구매 구성에서 제외 |

추가한 여섯 사진은 메타데이터를 제거하고 WebP로 축소했습니다. 버튼 모듈과 두 케이스는 식별을 위한 폭 160px 인용 썸네일만 쓰고 출처와 원본 페이지를 표시합니다. 케이스는 부품 목록에 첨부된 원작자 출력 사진을 사용했습니다. 이 세 사진은 별도의 재배포 허가가 확인되지 않았습니다. 설계 파일의 이용 조건을 사진에 적용하거나 이 저장소에서 사진의 재사용 권한을 부여하지 않습니다.

AMOLED의 [원본 MIT 고지](https://github.com/melastmohican/rust-waveshare-esp32s3-touch-amoled164-examples/blob/a2b5f30798be9ff6b8d2b3da4febfa418571178d/LICENSE-MIT)는 표준 문구와 다른 부분도 원문 그대로 보존했습니다.

공방 포스터는 서버에만 보관하며 한 파일을 CSS로 확대합니다. 갤러리에서 해당 파일이 교체·삭제되면 사진 미등록으로 표시합니다. 새 포스터를 확인하고 파일명과 확대 영역을 함께 갱신하세요.

## 테스트

```bash
# 1) 데이터 무결성 + Notion 동기화(가짜 Notion API로 페이지 나눔·429 재시도·실패 시 유지·급감 방지)
node --test tests/

# 2) 이미지 빌드 후 컨테이너 검사
docker build -t esp32-toy-web:dev . && docker build -t esp32-toy-sync:dev sync
bash tests/smoke.sh esp32-toy-web:dev                             # HTTP·보안 헤더·캐시·비루트
bash tests/sync-smoke.sh esp32-toy-web:dev esp32-toy-sync:dev     # 가짜 Notion → sync → 볼륨 → web → 브라우저

# 3) 브라우저 E2E (Chrome/Edge, 데스크톱·태블릿·모바일 14개 화면 + 상호작용)
docker run -d --rm --name esp32-dev -p 127.0.0.1:18081:8080 esp32-toy-web:dev
node tests/e2e.mjs http://127.0.0.1:18081
node tests/e2e.mjs https://esp32.reiden.net                       # 운영 사이트 (동기화 전이면 112개 통과)
```

`deploy/deploy.sh`가 위 검사를 모두 자동으로 돌립니다.

## 배포

```bash
bash deploy/deploy.sh
```

1. 데이터 검사
2. `linux/amd64` 웹·동기화 이미지 빌드
3. 스모크·동기화·브라우저 테스트
4. `docker save | ssh docker load`
5. 서버 `~/esp32-toy`에서 `docker compose up`
6. 공개 주소의 `/version.txt`가 새 태그인지 확인

컨테이너를 올리지 못하거나 6번 확인에 실패하면, 직전 태그와 직전 compose(`compose.yml.prev`)로 자동 롤백합니다. 서버 `.env`에서는 `IMAGE_TAG`만 바꾸므로 `NOTION_TOKEN`은 유지됩니다. 서버에는 현재·직전 이미지만 남깁니다.

### 서버 구성 (personal-server, DigitalOcean 1 vCPU / 1 GB)

```
브라우저 ──HTTPS──▶ live-talk-caddy-1 (:80/:443, Let's Encrypt)
                       ├─ live.reiden.net  ──▶ web:80              (live-talk)
                       └─ esp32.reiden.net ──▶ esp32-toy-web:8080   (이 포털, ~/esp32-toy)
                                                  ├─ /data/parts.json ◀── esp32-toy-sync ◀── Orca 자동화 (매일 오전 9시)
                                                  └─ /media/  ◀── ~/esp32-toy/media (갤러리 영상, gallery.sh)
```

- **웹 컨테이너:** 호스트 포트를 열지 않고 `live-talk_default` 네트워크에 `esp32-toy-web` 별칭으로 붙습니다.
- **동기화 컨테이너:** 자체 네트워크(인터넷 연결용)만 씁니다.
- **실행 제약:** 두 컨테이너 모두 비루트, 읽기 전용 파일시스템, `cap_drop: ALL`, `no-new-privileges`로 실행됩니다. 메모리 한도는 웹 32MB, 동기화 64MB입니다(실사용 약 5MB / 34MB).
- **서비스 이름:** compose 서비스 이름은 **`web`이 아닌 고유한 이름**이어야 합니다. 서비스 이름이 공유 네트워크의 별칭이 되어 live-talk의 `web`과 겹치기 때문입니다.
- **동기화 헬스체크:** 3시간 넘게 성공하지 못할 때만 비정상으로 봅니다. Notion이 잠깐 장애여도 배포는 롤백되지 않습니다.
- **Caddy 블록:** 원본은 `deploy/Caddyfile.snippet`이고, live-talk 저장소의 `deploy/Caddyfile`에도 같은 내용이 있어야 합니다(reiple/live-talk PR #18).
- **SSH 접속 제한:** 서버 ufw가 짧은 시간의 연속 SSH 접속을 제한해서, 배포 스크립트는 접속을 3번으로 줄였습니다.
- **Windows에서 SSH:** ssh-agent에 키가 올라가 있는 `C:/Windows/System32/OpenSSH/ssh.exe`를 씁니다. Git Bash의 ssh는 암호 걸린 키를 쓰지 못합니다.

### caddy 설정을 바꿀 때 주의

live-talk 배포는 Caddyfile을 새 파일(새 inode)로 교체하지만, caddy 컨테이너는 재생성되지 않습니다. 그래서 실행 중인 caddy는 예전 파일을 계속 봅니다. 컨테이너를 재시작하면 새 파일을 읽는다는 것은 실험으로 확인했습니다. 서버에서 설정을 바꾼 뒤에는 현재 파일을 컨테이너에 넣고, 끊김 없이 reload하세요.

```bash
cd ~/live-talk
docker compose exec -T caddy sh -c 'cat > /tmp/Caddyfile.current' < Caddyfile
docker compose exec -T caddy caddy validate --config /tmp/Caddyfile.current --adapter caddyfile </dev/null
docker compose exec -T caddy caddy reload   --config /tmp/Caddyfile.current --adapter caddyfile </dev/null
```

## 라이선스 메모

픽셀 글꼴 [Galmuri](https://github.com/quiple/galmuri)(v2.40.3)는 SIL Open Font License 1.1을 따릅니다(`site/assets/fonts/OFL.txt`). 배경 장면과 로봇 마스코트는 `reference/ESP32-Toy.html`의 도트 그림을 옮긴 것입니다.
