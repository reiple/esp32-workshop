# ESP32 Workshop

ESP32 DevKitC와 0.96인치 OLED, 터치 센서, 빔 스플리터 큐브로 작은 장난감을 만드는 개인 공방 프로젝트입니다.

**프로젝트 포털: https://esp32.reiden.net** — 2D 도트 RPG 스타일로 퀘스트(프로젝트), 부품창고, 배선도, 예제 코드, 진행 지도를 한곳에 모았습니다.

## 진행 중인 퀘스트

| 퀘스트 | 내용 | 준비물 |
|---|---|---|
| 투명 큐브 디스플레이 | OLED 화면을 50:50 빔 스플리터 큐브에 비춰 공중에 뜬 글자 만들기 | DevKitC, OLED(I2C), 큐브 |
| OLED 표정 로봇 | OLED에 눈을 그리고 터치(TTP223)로 표정 바꾸기, 3D 출력 케이스에 조립 | DevKitC, OLED(I2C), TTP223, BOBO 3.0 케이스 |
| AMOLED 대시보드 | Waveshare ESP32-S3 1.64인치 AMOLED 터치 보드로 정보 화면 만들기 | ESP32-S3 AMOLED (12/18 도착 예정) |

진행 상황과 부품 현황은 포털에서, 완성한 결과물 영상은 포털의 **갤러리**에서 볼 수 있습니다. 케이스는 포털의 **주요 인물**에 소개된 3D 프린팅 장인 Zoltas님께 출력을 맡깁니다.

## 폴더

| 경로 | 내용 |
|---|---|
| [`portal/`](portal/) | 포털 웹사이트, Notion 동기화 서비스, 배포·테스트 스크립트 ([README](portal/README.md)) |
| [`reference/ESP32-Toy.html`](reference/ESP32-Toy.html) | 포털의 출발점이 된 단일 파일 시안 (도트 그림 원본) |
| [`CHANGELOG.md`](CHANGELOG.md) | 변경 기록 |
| `gallery-inbox/` | 갤러리에 올릴 원본 영상을 두는 곳 (커밋하지 않음) |

## 구성 한눈에

- **부품 정보의 원본:** Notion 데이터베이스 "ESP32 부품창고"입니다. 서버가 1시간마다 읽어 포털 부품창고에 반영합니다.
- **호스팅:** DigitalOcean droplet(personal-server)입니다. 같은 서버의 live-talk 프로젝트 Caddy가 HTTPS를 맡고, 포털은 별도 Docker compose 프로젝트로 실행됩니다.
- **배포:** `portal/deploy/deploy.sh` 하나로 테스트, 이미지 전송, 서버 반영, 공개 주소 확인, 실패 시 자동 롤백까지 진행합니다.

자세한 운영 방법은 [portal/README.md](portal/README.md)에 있습니다.
