// Notion "ESP32 부품창고" 데이터베이스 → 포털 data/parts.json 동기화 (외부 패키지 없음)
//
// 환경 변수
//   NOTION_TOKEN           Notion 내부 통합 토큰 (없으면 동기화하지 않고 대기만 한다)
//   NOTION_DATA_SOURCE_ID  부품창고 데이터 소스 ID
//   NOTION_VERSION         기본 2025-09-03 (data_sources API)
//   NOTION_API_BASE        기본 https://api.notion.com (테스트용 가짜 서버 주소로 바꿀 수 있다)
//   OUT_DIR                기본 /data  (parts.json 을 쓰는 곳, 웹 컨테이너가 읽기 전용으로 공유)
//   STATE_FILE             기본 /tmp/sync-state.json (헬스체크가 읽는다)
//   INTERVAL_MINUTES       기본 60
//   RUN_ONCE=1             한 번만 동기화하고 끝낸다 (테스트·수동 실행)
//
// 원칙: Notion 을 읽지 못하거나 결과가 비정상이면 parts.json 을 건드리지 않는다 (마지막 성공본 유지).
import { writeFile, rename, mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const STATUS = { '보유': 'owned', '배송 대기': 'shipping', '출력 요청': 'printing' };
export const CATEGORY = { '개발보드': 'board', '디스플레이': 'display', '센서': 'sensor', '광학': 'optics', '프로토타이핑': 'proto', '케이스': 'case' };
export const QUEST = { '투명 큐브 디스플레이': 'cube', 'OLED 표정 로봇': 'robot', 'AMOLED 대시보드': 'amoled' };
const ID_RE = /^[a-z0-9][a-z0-9-]{0,40}$/;
const UUID_RE = /^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i;
const LIMIT = { name: 120, spec: 240, note: 1000, source: 80, urlLabel: 80, url: 2048 };

function isSafeHttpsUrl(raw) {
  if (typeof raw !== 'string' || !raw || raw.length > LIMIT.url || /[\s\u0000-\u001f]/.test(raw)) return false;
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' && !u.username && !u.password;
  } catch { return false; }
}
const clip = (s, max, warnings, label) => {
  if (s.length <= max) return s;
  warnings.push(`${label} 길이 초과(${s.length}자) → ${max}자로 자름`);
  return s.slice(0, max);
};

/* ---------- Notion 속성 값 꺼내기 ---------- */
const text = p => !p ? '' : (p.title || p.rich_text || []).map(t => t.plain_text ?? t.text?.content ?? '').join('').trim();
const select = p => p?.select?.name ?? '';
const multi = p => (p?.multi_select || []).map(o => o.name);
const num = p => (typeof p?.number === 'number' ? p.number : null);
const url = p => (typeof p?.url === 'string' ? p.url.trim() : '');
const date = p => p?.date?.start ?? '';

/** Notion 페이지 하나 → 포털 부품. 쓸 수 없으면 { error } */
export function toPart(page) {
  const P = page.properties || {};
  const name = text(P['이름']);
  if (!name) return { error: '이름 없음' };
  const statusLabel = select(P['상태']), categoryLabel = select(P['분류']);
  if (!Object.hasOwn(STATUS, statusLabel)) return { error: `${name}: 상태 "${statusLabel || '비어 있음'}"는 보유/배송 대기/출력 요청 중 하나여야 함` };
  if (!Object.hasOwn(CATEGORY, categoryLabel)) return { error: `${name}: 분류 "${categoryLabel || '비어 있음'}"를 알 수 없음` };

  const warnings = [];
  const safeName = clip(name, LIMIT.name, warnings, name.slice(0, 20));
  const code = text(P['코드']);
  let id = code;
  if (!ID_RE.test(code)) {
    id = 'n-' + String(page.id || '').replace(/-/g, '').slice(-10);
    if (code) warnings.push(`${safeName}: 코드 "${code}" 형식이 맞지 않아 ${id} 사용`);
  }
  const part = {
    id, name: safeName,
    spec: clip(text(P['규격']), LIMIT.spec, warnings, `${safeName} 규격`),
    status: STATUS[statusLabel],
    category: CATEGORY[categoryLabel],
    source: clip(select(P['구매처']) || '미정', LIMIT.source, warnings, `${safeName} 구매처`),
    quests: []
  };
  for (const q of multi(P['퀘스트'])) {
    if (Object.hasOwn(QUEST, q)) part.quests.push(QUEST[q]); else warnings.push(`${safeName}: 알 수 없는 퀘스트 "${q}" 무시`);
  }
  const note = text(P['메모']); if (note) part.note = clip(note, LIMIT.note, warnings, `${safeName} 메모`);
  const link = url(P['링크']);
  if (link) {
    if (isSafeHttpsUrl(link)) part.url = link; else warnings.push(`${safeName}: 허용되지 않는 링크 무시 (자격증명 없는 https 주소만 허용)`);
  }
  const linkLabel = text(P['링크 이름']); if (part.url && linkLabel) part.urlLabel = clip(linkLabel, LIMIT.urlLabel, warnings, `${safeName} 링크 이름`);
  const eta = date(P['도착 예정']);
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(eta);
  if (m) { part.eta = `${+m[2]}/${+m[3]}`; part.etaDate = `${m[1]}-${m[2]}-${m[3]}`; }
  const price = num(P['가격']);
  if (price !== null) {
    if (Number.isInteger(price) && price > 0) part.price = price; else warnings.push(`${safeName}: 가격 ${price} 무시 (양의 정수만)`);
  }
  const order = num(P['순서']);
  return { part, order: order ?? Number.MAX_SAFE_INTEGER, warnings };
}

/** Notion 쿼리 결과 페이지들 → { parts, warnings, skipped } */
export function transform(pages) {
  const rows = [], warnings = [];
  let skipped = 0;
  for (const page of pages) {
    if (page.archived || page.in_trash) continue;
    const r = toPart(page);
    if (r.error) { skipped++; warnings.push(r.error + ' → 건너뜀'); continue; }
    warnings.push(...r.warnings);
    rows.push(r);
  }
  rows.sort((a, b) => a.order - b.order || a.part.name.localeCompare(b.part.name, 'ko'));
  const seen = new Set(), parts = [];
  for (const { part } of rows) {
    if (seen.has(part.id)) {
      let n = 2; while (seen.has(`${part.id}-${n}`)) n++;
      warnings.push(`${part.name}: 코드 "${part.id}" 중복 → ${part.id}-${n}`);
      part.id = `${part.id}-${n}`;
    }
    seen.add(part.id);
    parts.push(part);
  }
  return { parts, warnings, skipped };
}

/* ---------- Notion API ---------- */
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function notion(path, body, cfg) {
  for (let attempt = 1; ; attempt++) {
    let res;
    try {
      res = await fetch(cfg.base + path, {
        method: 'POST',
        headers: { Authorization: `Bearer ${cfg.token}`, 'Notion-Version': cfg.version, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(20000)
      });
    } catch (e) {
      if (attempt >= cfg.retries) throw new Error(`Notion 연결 실패: ${e.message}`);
      await sleep(cfg.backoffMs * attempt); continue;
    }
    if (res.ok) return res.json();
    const retryable = res.status === 429 || res.status >= 500;
    if (!retryable || attempt >= cfg.retries) {
      let detail = '';
      try { const j = await res.json(); detail = j.code ? `${j.code}: ${j.message}` : ''; } catch { /* 본문 없음 */ }
      throw new Error(`Notion API ${res.status} ${detail}`.trim());
    }
    const wait = Number(res.headers.get('retry-after')) * 1000 || cfg.backoffMs * attempt;
    await sleep(Math.min(wait, 60000));
  }
}

export async function fetchAllPages(cfg) {
  if (!UUID_RE.test(cfg.dataSourceId)) throw new Error('NOTION_DATA_SOURCE_ID 형식이 올바르지 않음');
  const pages = [];
  let cursor;
  for (let i = 0; i < 20; i++) {  // 100개 × 20 = 2000개까지
    const body = { page_size: 100, ...(cursor ? { start_cursor: cursor } : {}) };
    const r = await notion(`/v1/data_sources/${cfg.dataSourceId}/query`, body, cfg);
    pages.push(...(r.results || []));
    if (!r.has_more) return pages;
    cursor = r.next_cursor;
  }
  throw new Error('결과가 너무 많음 (2000개 초과)');
}

async function writeJsonAtomic(file, data) {
  const tmp = file + '.tmp';
  await writeFile(tmp, JSON.stringify(data, null, 2) + '\n', { mode: 0o644 });
  await rename(tmp, file);
}

/** 결과가 비정상적으로 나빠졌는지 판단한다. 이유 문자열 또는 null.
 *  - 쓸 수 있는 부품 0개
 *  - 건너뛴 행이 2개를 넘고 전체의 25% 이상 (속성 이름 변경·대량 입력 실수)
 *  - 직전 parts.json 보다 부품 수가 절반 미만으로 줄어듦 */
export function suspicious({ parts, skipped }, previousCount) {
  const total = parts.length + skipped;
  if (parts.length === 0) return `쓸 수 있는 부품이 0개 (건너뜀 ${skipped})`;
  if (skipped > 2 && skipped / total >= 0.25) return `건너뛴 행이 ${skipped}/${total}개로 너무 많음`;
  if (previousCount >= 4 && parts.length < previousCount / 2) return `부품 수가 ${previousCount} → ${parts.length}개로 급감`;
  return null;
}

async function previousCount(file) {
  try { return JSON.parse(await readFile(file, 'utf8')).parts.length || 0; } catch { return 0; }
}

/** 한 번 동기화. 성공하면 parts.json 을 바꾸고 요약을 돌려준다. 실패하면 throw (기존 파일 유지) */
export async function syncOnce(cfg) {
  const pages = await fetchAllPages(cfg);
  const result = transform(pages);
  const { parts, warnings, skipped } = result;
  const file = join(cfg.outDir, 'parts.json');
  const why = suspicious(result, await previousCount(file));
  if (why) throw new Error(`${why} → 기존 parts.json 유지 (${warnings.slice(0, 3).join(' / ')})`);
  await mkdir(cfg.outDir, { recursive: true });
  // warnings 는 건너뛴 행 이름·비공개 링크 등이 들어갈 수 있어 공개 parts.json 에 쓰지 않고 로그로만 남긴다
  const out = { version: 1, source: 'notion', syncedAt: new Date().toISOString(), count: parts.length, skipped, parts };
  await writeJsonAtomic(file, out);
  return { ...out, warnings };
}

export function config(env = process.env) {
  return {
    token: (env.NOTION_TOKEN || '').trim(),
    dataSourceId: (env.NOTION_DATA_SOURCE_ID || '').trim(),
    version: env.NOTION_VERSION || '2025-09-03',
    base: (env.NOTION_API_BASE || 'https://api.notion.com').replace(/\/$/, ''),
    outDir: env.OUT_DIR || '/data',
    stateFile: env.STATE_FILE || '/tmp/sync-state.json',
    intervalMs: Math.max(1, Number(env.INTERVAL_MINUTES || 60)) * 60000,
    retries: Number(env.RETRIES || 3),
    backoffMs: Number(env.BACKOFF_MS || 5000),
    once: env.RUN_ONCE === '1'
  };
}

const log = (...a) => console.log(new Date().toISOString(), ...a);

async function main() {
  const cfg = config();
  const state = { tokenMissing: !cfg.token, startedAt: new Date().toISOString(), lastAttempt: null, lastSuccess: null, lastError: null, count: null };
  const saveState = () => writeJsonAtomic(cfg.stateFile, state).catch(e => log('상태 파일 쓰기 실패', e.message));

  if (!cfg.token || !cfg.dataSourceId) {
    log(!cfg.token ? 'NOTION_TOKEN 이 없어 동기화하지 않습니다 (포털은 내장 데이터 사용). 토큰을 넣고 컨테이너를 다시 올리세요.' : 'NOTION_DATA_SOURCE_ID 가 없습니다.');
    state.tokenMissing = true;
    await saveState();
    if (cfg.once) process.exit(1);
    setInterval(() => {}, 1 << 30);  // 대기 (헬스체크는 정상으로 본다)
    return;
  }

  await saveState();  // 첫 동기화가 오래 걸려도 헬스체크가 상태 파일을 읽을 수 있게
  const run = async () => {
    state.lastAttempt = new Date().toISOString();
    try {
      const r = await syncOnce(cfg);
      state.lastSuccess = r.syncedAt; state.lastError = null; state.count = r.count;
      log(`동기화 완료: 부품 ${r.count}개${r.skipped ? `, 건너뜀 ${r.skipped}` : ''}${r.warnings.length ? `, 경고 ${r.warnings.length}` : ''}`);
      r.warnings.forEach(w => log('  경고:', w));
      await saveState();
      return true;
    } catch (e) {
      state.lastError = e.message;
      log('동기화 실패 (기존 데이터 유지):', e.message);
      await saveState();
      return false;
    }
  };

  const ok = await run();
  if (cfg.once) process.exit(ok ? 0 : 1);
  setInterval(run, cfg.intervalMs);
  process.on('SIGTERM', () => process.exit(0));
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) main();
