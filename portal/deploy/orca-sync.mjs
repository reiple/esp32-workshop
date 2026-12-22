// Orca의 Notion rows 응답 두 개를 표준 입력으로 받는다. 기본은 검증만 수행한다.
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import vm from 'node:vm';
import { transform, suspicious } from '../sync/notion-sync.mjs';

export const SOURCE = 'collection://43504e18-6042-8181-a90f-000b7718f0fb';
const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const context = { window: {}, URL };
for (const file of ['data', 'guard']) vm.runInNewContext(read('../site/assets/js/' + file + '.js'), context);
const { PartGuard, TOY } = context.window;

function requireValid(ok) {
  if (!ok) throw Error('invalid or incomplete inventory');
}

function page(row) {
  const p = {};
  for (const key of ['이름', '코드', '규격', '메모', '링크 이름']) {
    requireValid(typeof row[key] === 'string');
    p[key] = { rich_text: [{ plain_text: row[key] }] };
  }
  for (const key of ['분류', '상태', '구매처']) {
    requireValid(typeof row[key] === 'string');
    p[key] = { select: { name: row[key] } };
  }
  for (const key of ['가격', '순서']) {
    requireValid(row[key] == null || Number.isFinite(row[key]));
    p[key] = { number: row[key] };
  }
  const quests = JSON.parse(row.퀘스트 ?? '[]');
  requireValid(Array.isArray(quests) && quests.every(q => typeof q === 'string'));
  p.퀘스트 = { multi_select: quests.map(name => ({ name })) };
  const start = row['date:도착 예정:start'];
  if (start) {
    requireValid(typeof start === 'string' && new Date(start.slice(0, 10)).toISOString().slice(0, 10) === start.slice(0, 10));
    p['도착 예정'] = { date: { start } };
  }
  requireValid(typeof row.링크 === 'string');
  if (row.링크) {
    const url = new URL(row.링크);
    requireValid(url.protocol === 'https:' && !url.username && !url.password);
    p.링크 = { url: row.링크 };
  }
  return { properties: p };
}

export function prepare({ source, rows, index }) {
  requireValid(source === SOURCE);
  for (const q of [rows, index]) {
    requireValid(q.has_more === false && !q.next_cursor && Array.isArray(q.results) && q.results.length > 0);
  }
  const codes = new Set(index.results.map(r => r.코드));
  requireValid(codes.size === index.results.length && codes.size === rows.results.length);
  for (const row of rows.results) requireValid(row.코드?.trim() && codes.delete(row.코드));
  const result = transform(rows.results.map(page));
  requireValid(!result.skipped && !result.warnings.length && !suspicious(result, 0));
  const parts = PartGuard.cleanAll(result.parts, TOY);
  requireValid(parts && parts.every((p, i) => p.quests.length === result.parts[i].quests.length));
  return { version: 1, source: 'notion', syncedAt: new Date().toISOString(),
    count: parts.length, skipped: 0, warnings: [], parts: structuredClone(parts) };
}

// Git Bash의 ssh는 Windows ssh-agent 키를 쓰지 못하므로 PATH에 맡기지 않는다.
export function sshCommand(platform = process.platform, env = process.env) {
  return platform === 'win32'
    ? (env.SystemRoot || 'C:\\Windows') + '\\System32\\OpenSSH\\ssh.exe' : 'ssh';
}

export function publish(out, spawn = spawnSync) {
  // 고정된 설치 코드만 명령행에 싣고, 검사된 공개 JSON은 stdin으로만 전달한다.
  const script = read('./server/install-parts.mjs').replaceAll("'", "'\\''");
  const command = "cd ~/esp32-toy && flock -n . docker compose exec -T esp32-toy-sync " +
    "node --input-type=module -e '" + script + "' publish " + SOURCE.slice('collection://'.length);
  const proc = spawn(sshCommand(), ['-T', '-o', 'BatchMode=yes', 'personal-server', command],
    { input: JSON.stringify(out) + '\n', timeout: 30000, stdio: ['pipe', 'inherit', 'inherit'] });
  requireValid(proc.status === 0);
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  try {
    const mode = process.argv[2] || '--check';
    requireValid(['--check', '--publish'].includes(mode) && process.argv.length <= 3);
    let input = '';
    for await (const chunk of process.stdin.setEncoding('utf8')) input += chunk;
    const out = prepare(JSON.parse(input));
    if (mode === '--publish') publish(out);
    console.log(mode, out.count, out.syncedAt);
  } catch {
    console.error('동기화 실패: 조회 완전성, 공개 필드 형식 및 SSH 게시 결과를 확인하세요.');
    process.exitCode = 1;
  }
}
