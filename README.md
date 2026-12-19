# ESP32 Workshop

ESP32 DevKitC와 0.96인치 OLED, 터치 센서, 빔 스플리터 큐브로 작은 장난감을 만드는 개인 공방 프로젝트입니다.

**프로젝트 포털: https://esp32.reiden.net** — 2D 도트 RPG 스타일로 퀘스트(프로젝트), 부품창고, 배선도, 예제 코드, 진행 지도, 결과물 영상을 한곳에 모았습니다.

## 진행 중인 퀘스트

| 퀘스트 | 내용 | 준비물 | 상태 |
|---|---|---|---|
| 투명 큐브 디스플레이 | OLED 화면을 50:50 빔 스플리터 큐브에 비춰 공중에 뜬 글자 만들기 | DevKitC, OLED(I2C), 큐브 | 준비물 보유 |
| OLED 표정 로봇 | OLED에 눈을 그리고 터치(TTP223)로 표정 바꾸기, 3D 출력 케이스에 조립 | DevKitC, OLED(I2C), TTP223, BOBO 3.0 케이스 | 눈 표정 표시 성공(12/12, 갤러리 영상), 케이스 출력 의뢰 중 |
| AMOLED 대시보드 | Waveshare ESP32-S3 1.64인치 AMOLED 터치 보드로 정보 화면 만들기 | ESP32-S3 AMOLED | 보드 배송 대기(12/18 도착 예정) |

케이스는 포털의 **주요 인물**에 소개된 3D 프린팅 장인 Zoltas님께 출력을 맡깁니다. 자세한 진행 상황은 포털에서 확인하세요.

## 포털 메뉴

| 상단 메뉴 | 하위 메뉴 |
|---|---|
| 작업실 ▾ | 작업실 홈 · 부품창고 · 배선도 · 개발일지 · 자료실 |
| 공방 일지 ▾ | 퀘스트 · 수련장 · 월드맵 |
| 도전 과제 ▾ | 첫번째 로봇 (`#robot`) |
| 주요 인물 | Zoltas님(3D 프린팅 장인) |
| 갤러리 | 날짜별 작업 결과물 영상 |

## 폴더

| 경로 | 내용 |
|---|---|
| [`portal/`](portal/) | 포털 웹사이트, Notion 동기화 서비스, 배포·갤러리·테스트 스크립트 ([README](portal/README.md)) |
| [`reference/ESP32-Toy.html`](reference/ESP32-Toy.html) | 포털의 출발점이 된 단일 파일 시안 (도트 그림 원본) |
| [`CHANGELOG.md`](CHANGELOG.md) | 변경 기록 |
| `gallery-inbox/` | 갤러리에 올릴 원본 영상을 두는 곳 (커밋하지 않음) |

## 구성 한눈에

- **부품 정보:** 원본은 Notion 데이터베이스 "ESP32 부품창고"입니다. 서버가 1시간마다 읽어 포털 부품창고에 반영합니다. Notion 토큰을 넣기 전까지는 포털에 들어 있는 내장 데이터를 씁니다.
- **결과물 영상:** 공개 저장소에 넣지 않고 서버에만 둡니다. `portal/deploy/gallery.sh`로 변환해서 올리며, 이때 촬영 위치 같은 메타데이터를 지웁니다. 재배포 없이 바로 반영됩니다.
- **호스팅:** DigitalOcean droplet(personal-server)입니다. 같은 서버의 live-talk 프로젝트 Caddy가 HTTPS를 맡고, 포털은 별도 Docker compose 프로젝트로 실행됩니다.
- **배포:** `portal/deploy/deploy.sh` 하나로 테스트, 이미지 전송, 서버 반영, 공개 주소 확인을 하고, 실패하면 자동으로 롤백합니다.
- **검토:** 변경은 PR로 올리고, Hermes Agent의 읽기 전용 리뷰를 거쳐 머지합니다.

## 남은 일

- [ ] **Notion 토큰 설정:** 설정하면 부품창고 자동 동기화가 켜집니다. 방법은 [portal/README.md](portal/README.md)의 "처음 한 번: Notion 통합 연결"에 있습니다.
- [ ] **갤러리를 Notion "작업 결과물" 페이지와 연동할지 결정:** 명령 한 번으로 가져오기(추천)와 1시간마다 자동 동기화 중에서 고릅니다. 둘 다 위 토큰이 필요합니다.
- [ ] 갤러리 설명에서 문단 사이 간격 넓히기(CSS)
- [ ] reiple/live-talk 저장소: live.reiden.net은 `feat/host-rig-selection` 브랜치로 운영 중입니다. 다음에 main을 머지하기 전에 이 브랜치를 먼저 main에 합쳐야 합니다.

자세한 운영 방법은 [portal/README.md](portal/README.md)에 있습니다.
