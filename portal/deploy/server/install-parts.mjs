// SSH 표준 입력 전용. 같은 볼륨 안에서 rename하고 이전 성공본은 nginx 비공개 경로에 둔다.
import { readFile, writeFile, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';

export async function install(dir, body) {
  const next = JSON.parse(body);
  if (next.version !== 1 || next.source !== 'notion' || !Array.isArray(next.parts) ||
      !next.count || next.count !== next.parts.length || next.skipped !== 0 ||
      next.warnings.length || !Number.isFinite(Date.parse(next.syncedAt))) throw Error('invalid payload');
  const file = join(dir, 'parts.json');
  const prior = await readFile(file, 'utf8').catch(e => {
    if (e.code !== 'ENOENT') throw e;
  });
  if (prior !== undefined) {
    const old = JSON.parse(prior);
    if (!Array.isArray(old.parts) || old.parts.length !== old.count || next.count < old.count ||
        !(Date.parse(next.syncedAt) > Date.parse(old.syncedAt))) throw Error('unsafe replacement');
  }
  const tmp = join(dir, '.parts.tmp');
  // flock 안에서 이전 프로세스가 남긴 임시 파일의 권한을 물려받지 않는다.
  await rm(tmp, { force: true });
  try {
    if (prior !== undefined) {
      await writeFile(tmp, prior, { mode: 0o600 });
      await rename(tmp, join(dir, '.parts.previous'));
    }
    await writeFile(tmp, body, { mode: 0o644 });
    await rename(tmp, file);
  } finally {
    await rm(tmp, { force: true });
  }
}

if (process.argv[1] === 'publish') {
  try {
    if (process.env.NOTION_TOKEN || process.env.NOTION_DATA_SOURCE_ID !== process.argv[2]) throw Error();
    let body = '';
    for await (const chunk of process.stdin.setEncoding('utf8')) body += chunk;
    await install('/data', body);
  } catch {
    console.error('게시 거부: 서버 설정, 입력, 이전 건수 및 시각 확인 필요');
    process.exitCode = 1;
  }
}
