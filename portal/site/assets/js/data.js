/* ESP32 Toy 포털 데이터
 * 부품 기록 원본: Notion "ESP32 표정 로봇 부품 목록" (2026-12-13 확인)
 * 이 파일만 고치면 모든 화면에 반영된다. 상태 값: owned(보유) / shipping(배송 대기) / printing(출력 요청)
 */
window.TOY = {
  version: '1.3.0',
  updated: '2026.12.13',

  status: {
    owned:    { label: '보유',      rank: 'S', color: 'mint' },
    shipping: { label: '배송 대기', rank: 'A', color: 'gold' },
    printing: { label: '출력 요청', rank: 'B', color: 'violet' }
  },

  categories: {
    board:   '개발보드',
    display: '디스플레이',
    sensor:  '센서',
    optics:  '광학',
    proto:   '프로토타이핑',
    case:    '케이스'
  },

  parts: [
    { id: 'devkitc', name: 'ESP32 DevKitC V4', spec: 'WROOM-32E · USB-C', status: 'owned', category: 'board',
      source: '쿠팡', url: 'https://link.coupang.com/a/jq0HvQKSaW', quests: ['cube', 'robot'] },
    { id: 'oled-i2c', name: 'OLED 0.96인치 4핀', spec: 'LINJIN · SSD1306 · I2C · 128×64', status: 'owned', category: 'display',
      source: '쿠팡', url: 'https://link.coupang.com/a/jq0GdW8nam', quests: ['cube', 'robot'] },
    { id: 'oled-btn', name: 'OLED 0.96인치 버튼 모듈', spec: 'I2C · 128×64 · 버튼 4개', note: '칩이 SH1106일 수 있음 · 확인 필요', status: 'owned', category: 'display',
      source: '쿠팡', url: 'https://link.coupang.com/a/jq0EEWRtbo', quests: [] },
    { id: 'ttp223', name: 'TTP223 터치 센서', spec: 'H398 · 정전식 1채널', status: 'owned', category: 'sensor',
      source: '쿠팡', url: 'https://link.coupang.com/a/jq0v87vsyG', quests: ['robot'] },
    { id: 'breadboard', name: '무납땜 브레드보드 키트', spec: '830홀 · 400홀 · 점퍼선 126개', status: 'owned', category: 'proto',
      source: '쿠팡', url: 'https://link.coupang.com/a/jq0DfhVRF6', quests: ['cube', 'robot'] },
    { id: 'beamsplitter', name: '큐브 빔 스플리터', spec: '50:50 · 25.4mm', note: '12/7 주문 · 12/13 수령', price: 14785, status: 'owned', category: 'optics',
      source: '알리익스프레스', quests: ['cube'] },
    { id: 'oled-spi', name: 'OLED 0.96인치 7핀', spec: 'SSD1306 · SPI · 128×64', note: '12/7 주문 · 12/9 발송', eta: '12/18', status: 'shipping', category: 'display',
      source: '알리익스프레스', quests: [] },
    { id: 'oled-i2c-2', name: 'OLED 0.96인치 4핀 (추가분)', spec: 'SSD1306 · I2C · 128×64', note: '7핀 OLED와 합계 7,993원', eta: '12/18', status: 'shipping', category: 'display',
      source: '알리익스프레스', quests: [] },
    { id: 'amoled-s3', name: 'Waveshare ESP32-S3 AMOLED', spec: '1.64인치 AMOLED · 터치', note: '12/6 주문', eta: '12/18', price: 39185, status: 'shipping', category: 'board',
      source: '알리익스프레스', quests: ['amoled'] },
    { id: 'bobo-case', name: 'BOBO 3.0 케이스', spec: 'OLED 0.96인치 한 화면 + TTP223용', status: 'printing', category: 'case',
      source: '3D 프린팅', url: 'https://makerworld.com/en/models/2894614', urlLabel: 'MakerWorld', quests: ['robot'] },
    { id: 'wroom-case', name: 'WROOM-32 케이스', spec: '개발보드 보호용', status: 'printing', category: 'case',
      source: '3D 프린팅', quests: [] }
  ],

  /* 퀘스트의 record 는 모두에게 보이는 공방 진행도다. 갤러리나 개발일지에 확인된 기록이 있는 단계만 근거 주소와 함께 적는다.
   * step 은 steps 의 순서(0부터). 방문자가 직접 누르는 체크는 각자의 브라우저에만 저장되며 여기와 섞이지 않는다 */
  quests: [
    { id: 'cube', name: '투명 큐브 디스플레이', tag: 'MAIN', summary: 'OLED 화면을 빔 스플리터 큐브에 비춰 공중에 떠 있는 글자를 만듭니다.',
      steps: ['OLED에 흰색 테스트 문구 표시', '큐브와 OLED의 위치를 바꿔 가며 반사상 확인', '글자 좌우 방향과 밝기 조정'],
      record: [], guide: 'mirror' },
    { id: 'robot', name: 'OLED 표정 로봇', tag: 'MAIN', summary: 'OLED에 눈을 그리고, 터치하면 표정이 바뀌는 작은 로봇을 만듭니다.',
      steps: ['I2C 주소 검색 후 눈 모양 출력', 'GPIO4 터치에 표정 변경 연결', '케이스에 넣어 조립'],
      record: [{ step: 0, date: '2026.12.12', source: '갤러리 ‘표정 표시’', href: '#gallery/2026-12-12-face' }], guide: 'touch' },
    { id: 'amoled', name: 'AMOLED 대시보드', tag: 'SIDE', summary: 'ESP32-S3 AMOLED 터치 보드로 정보 화면을 만듭니다.',
      steps: ['보드 모델명 확인', '제조사 화면 예제 실행', '터치로 정보 화면 전환'],
      record: [], guide: null }
  ],

  /* 주요 인물: crafts.category 의 부품(예: 케이스)은 이 인물의 의뢰 목록과 부품창고 상세 창에 연결된다 */
  people: [
    { id: 'zoltas', name: 'Zoltas님', title: '3D 프린팅 장인', role: '케이스 제작',
      portrait: 'zoltas', home: '노즐이 쉬지 않는 필라멘트 공방',
      quote: '도면만 맡겨 주세요. 한 층 한 층 쌓아서, 손에 꼭 맞는 케이스로 돌려드릴게요.',
      intro: [
        '공방에 필요한 케이스를 3D 프린터로 빚어내는 장인입니다. 도면 파일 한 장만 건네면 필라멘트를 한 층씩 쌓아 올려, 보드와 화면이 꼭 들어맞는 단단한 집을 만들어 줍니다.',
        '부품창고에서 분류가 ‘케이스’이고 상태가 ‘출력 요청’인 항목은 모두 Zoltas님의 작업대로 향합니다. 완성된 케이스를 받으면 상태를 ‘보유’로 바꿔 의뢰를 마무리하세요.'
      ],
      skills: [
        ['적층의 손길', '도면을 한 층씩 쌓아 실물 케이스로 만듭니다'],
        ['맞춤 감각', '보드·화면·센서 자리가 들어맞는지 꼼꼼히 살핍니다'],
        ['장인의 마감', '출력물을 다듬어 조립하기 좋게 건넵니다']
      ],
      crafts: { category: 'case' } }
  ],

  /* 월드맵: 각 장(chapter)은 퀘스트 진행도나 부품 상태로 열린다 */
  roadmap: [
    { id: 'c1', name: '시작의 마을', desc: '보드와 화면, 센서를 손에 넣고 개발 환경을 준비합니다.', unlock: { parts: ['devkitc', 'oled-i2c', 'ttp223', 'breadboard'] } },
    { id: 'c2', name: '빛의 동굴', desc: '빔 스플리터 큐브로 투명 디스플레이를 완성합니다.', unlock: { quest: 'cube' } },
    { id: 'c3', name: '표정의 숲', desc: '터치에 반응하는 OLED 표정 로봇을 만듭니다.', unlock: { quest: 'robot' } },
    { id: 'c4', name: '배송의 항구', desc: '주문한 SPI OLED와 AMOLED 보드를 받습니다.', unlock: { parts: ['oled-spi', 'oled-i2c-2', 'amoled-s3'] } },
    { id: 'c5', name: '수정 탑', desc: 'AMOLED 터치 대시보드를 완성합니다.', unlock: { quest: 'amoled' } }
  ],

  wiring: [
    { id: 'i2c', name: 'OLED 4핀 · I2C', color: 'mint', links: [['VCC', '3V3'], ['GND', 'GND'], ['SCL', 'GPIO22'], ['SDA', 'GPIO21']] },
    { id: 'spi', name: 'OLED 7핀 · SPI', color: 'violet', links: [['D0 (CLK)', 'GPIO18'], ['D1 (MOSI)', 'GPIO23'], ['RES', 'GPIO17'], ['DC', 'GPIO16'], ['CS', 'GPIO5']], note: '전원 핀(VCC/GND) 규격은 모듈 인쇄를 확인' },
    { id: 'touch', name: 'TTP223 · 터치', color: 'gold', links: [['VCC', '3V3'], ['GND', 'GND'], ['I/O', 'GPIO4']] }
  ],

  log: [
    { date: '2026.12.23', title: '화면 1차 손질', body: '지난 도착일 정리 · 부품 상세 창 버튼 순서 · 모바일 배선표 먼저 보기' },
    { date: '2026.12.22', title: '갤러리에 사진 추가', body: 'BOBO 3.0 케이스에 OLED를 장착한 사진 · 부품 상세에서 원본 모델과 장착 사진으로 연결' },
    { date: '2026.12.21', title: '도전 과제 ‘OpenGlass AI 안경 클립’ 추가', body: '부품 구매부터 사진, 음성 답변, 케이스까지 5단계' },
    { date: '2026.12.19', title: '도전 과제 ‘M5Stack 도전’ 추가', body: 'CoreS3 SE 프로젝트 3가지와 예상 동작 애니메이션' },
    { date: '2026.12.19', title: 'ESP32-C3 SuperMini 배선도 추가', body: '0.96인치 OLED 연결 · 핀맵 · 주의 사항' },
    { date: '2026.12.19', title: '부품창고에 참고 사진 표시', body: '공방 실사진과 제품 사진, 사진 출처' },
    { date: '2026.12.19', title: '도전 과제 ‘첫번째 로봇’ 추가', body: '제작 가이드 · 실사진 3D 조립 예상도' },
    { date: '2026.12.13', title: '갤러리 · 하위 메뉴 (v1.3)', body: '작업 결과물 영상을 날짜별로 · 메뉴를 작업실/공방 일지로 묶음' },
    { date: '2026.12.13', title: '주요 인물 메뉴 추가 (v1.2)', body: '3D 프린팅 장인 Zoltas님 합류 · 케이스 출력 의뢰 연결' },
    { date: '2026.12.13', title: '부품창고 Notion 자동 동기화 (v1.1)', body: 'Notion "ESP32 부품창고" DB를 1시간마다 반영' },
    { date: '2026.12.13', title: 'ESP32 Toy 포털 v1.0 오픈', body: '8개 메뉴 · 부품창고 · 월드맵 · 수련장' },
    { date: '2026.12.13', title: '큐브 빔 스플리터 수령', body: '25.4mm · 반사상 테스트 준비' },
    { date: '2026.12.09', title: 'SPI OLED 발송', body: '12월 18일 도착 예정' },
    { date: '2026.12.07', title: '광학 부품과 SPI OLED 주문', body: '50:50 큐브 · SSD1306 7핀' },
    { date: '2026.12.06', title: 'AMOLED 터치 보드 주문', body: 'Waveshare ESP32-S3' }
  ],

  links: [
    { group: '공식 문서', items: [
      ['ESP-IDF 프로그래밍 가이드', 'https://docs.espressif.com/projects/esp-idf/en/stable/esp32/'],
      ['Arduino ESP32 문서', 'https://docs.espressif.com/projects/arduino-esp32/en/latest/'],
      ['ESP32 DevKitC V4 사용자 가이드', 'https://docs.espressif.com/projects/esp-dev-kits/en/latest/esp32/esp32-devkitc/user_guide.html'],
      ['ESP32 데이터시트', 'https://www.espressif.com/sites/default/files/documentation/esp32_datasheet_en.pdf']
    ] },
    { group: '라이브러리', items: [
      ['Adafruit SSD1306', 'https://github.com/adafruit/Adafruit_SSD1306'],
      ['Adafruit SH110X (SH1106)', 'https://github.com/adafruit/Adafruit_SH110X'],
      ['U8g2 (여러 OLED 칩 지원)', 'https://github.com/olikraus/u8g2']
    ] },
    { group: '제작 자료', items: [
      ['BOBO 3.0 케이스 (MakerWorld)', 'https://makerworld.com/en/models/2894614'],
      ['Notion 부품 목록 (소유자 전용)', 'https://app.notion.com/p/43504e18604281e781b6ed84ca89def0']
    ] }
  ]
};
