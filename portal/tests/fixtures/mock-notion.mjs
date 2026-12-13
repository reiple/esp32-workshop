// 테스트용 가짜 Notion API (POST /v1/data_sources/:id/query 만 흉내 낸다)
//   node tests/fixtures/mock-notion.mjs [포트]      # 컨테이너 스모크 테스트에서 단독 실행
// MOCK_MODE: ok(기본) | 429-once | 401 | empty | invalid-only
// 데이터는 포털 내장 data.js 에서 만들고, "동기화 후 바뀐 상황"을 흉내 내도록 조금 고친다:
//   - OLED 7핀(oled-spi)이 도착해 보유로 바뀜
//   - 새 부품 "점퍼선 M-F 40p"(배송 대기, 12/20) 추가
//   - 상태가 비어 있는 잘못된 행 1개(건너뛰어야 함), 보관(archived)된 행 1개(무시해야 함)
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { pathToFileURL } from 'node:url';

export const TOKEN = 'test-token';
export const DATA_SOURCE_ID = '43504e18-6042-8181-a90f-000b7718f0fb';

const LABEL = {
  status: { owned: '보유', shipping: '배송 대기', printing: '출력 요청' },
  category: { board: '개발보드', display: '디스플레이', sensor: '센서', optics: '광학', proto: '프로토타이핑', case: '케이스' },
  quest: { cube: '투명 큐브 디스플레이', robot: 'OLED 표정 로봇', amoled: 'AMOLED 대시보드' }
};
const rt = s => (s ? [{ type: 'text', plain_text: s, text: { content: s } }] : []);

function page(p, i) {
  const m = /^(\d+)\/(\d+)$/.exec(p.eta || '');
  return {
    object: 'page', id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`, archived: false, in_trash: false,
    properties: {
      '이름': { type: 'title', title: rt(p.name) },
      '코드': { type: 'rich_text', rich_text: rt(p.id) },
      '순서': { type: 'number', number: i },
      '상태': { type: 'select', select: p.status ? { name: LABEL.status[p.status] } : null },
      '분류': { type: 'select', select: { name: LABEL.category[p.category] } },
      '규격': { type: 'rich_text', rich_text: rt(p.spec) },
      '메모': { type: 'rich_text', rich_text: rt(p.note) },
      '구매처': { type: 'select', select: p.source ? { name: p.source } : null },
      '링크': { type: 'url', url: p.url || null },
      '링크 이름': { type: 'rich_text', rich_text: rt(p.urlLabel) },
      '도착 예정': { type: 'date', date: m ? { start: `2026-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`, end: null } : null },
      '가격': { type: 'number', number: p.price ?? null },
      '퀘스트': { type: 'multi_select', multi_select: (p.quests || []).map(q => ({ name: LABEL.quest[q] })) }
    }
  };
}

export function buildPages() {
  const ctx = { window: {} };
  vm.runInNewContext(readFileSync(new URL('../../site/assets/js/data.js', import.meta.url), 'utf8'), ctx);
  const parts = ctx.window.TOY.parts.map(p => ({ ...p }));
  parts.find(p => p.id === 'oled-spi').status = 'owned';
  delete parts.find(p => p.id === 'oled-spi').eta;
  parts.push({ id: 'jumper-mf', name: '점퍼선 M-F 40p', spec: '20cm · 암-수', status: 'shipping', category: 'proto', source: '알리익스프레스', eta: '12/20', quests: [] });
  parts.push({ id: 'broken', name: '상태 없는 행', spec: '', status: '', category: 'proto', source: '', quests: [] });
  const pages = parts.map((p, i) => page(p, i + 1));
  const archived = page({ id: 'old-part', name: '보관된 부품', spec: '', status: 'owned', category: 'proto', quests: [] }, 99);
  archived.archived = true; archived.in_trash = true;
  pages.push(archived);
  return pages;
}

export function startMock({ port = 0, mode = 'ok', pageSize = 5 } = {}) {
  const pages = buildPages();
  const calls = [];
  let failedOnce = false;
  const server = createServer((req, res) => {
    let body = '';
    req.on('data', c => { body += c; });
    req.on('end', () => {
      calls.push({ method: req.method, url: req.url, auth: req.headers.authorization, version: req.headers['notion-version'], body });
      const send = (code, obj, headers = {}) => { res.writeHead(code, { 'content-type': 'application/json', ...headers }); res.end(JSON.stringify(obj)); };
      if (req.method !== 'POST' || req.url !== `/v1/data_sources/${DATA_SOURCE_ID}/query`) return send(404, { object: 'error', code: 'object_not_found', message: 'not found' });
      if (mode === '401' || req.headers.authorization !== `Bearer ${TOKEN}`) return send(401, { object: 'error', code: 'unauthorized', message: 'API token is invalid.' });
      if (!req.headers['notion-version']) return send(400, { object: 'error', code: 'missing_version', message: 'Notion-Version header missing' });
      if (mode === '429-once' && !failedOnce) { failedOnce = true; return send(429, { object: 'error', code: 'rate_limited', message: 'slow down' }, { 'retry-after': '0' }); }
      let list = pages;
      if (mode === 'empty') list = [];
      if (mode === 'invalid-only') list = pages.filter(p => !p.properties['상태'].select);
      const start = Number(JSON.parse(body || '{}').start_cursor || 0);
      const slice = list.slice(start, start + pageSize);
      const more = start + pageSize < list.length;
      send(200, { object: 'list', results: slice, has_more: more, next_cursor: more ? String(start + pageSize) : null });
    });
  });
  return new Promise(r => server.listen(port, '0.0.0.0', () => r({ server, calls, port: server.address().port })));
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const { port } = await startMock({ port: Number(process.argv[2] || 8080), mode: process.env.MOCK_MODE || 'ok' });
  console.log(`가짜 Notion API: :${port} (${process.env.MOCK_MODE || 'ok'})`);
}
