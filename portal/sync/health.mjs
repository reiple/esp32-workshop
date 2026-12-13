// 동기화 컨테이너 헬스체크
// 정상: 토큰이 없어 대기 중 / 마지막 성공이 MAX_AGE_HOURS(기본 3시간) 안 / 시작한 지 3시간이 안 됨
// 비정상: 상태 파일이 없거나, 3시간 넘게 한 번도 성공하지 못함
// (Notion 이 잠깐 실패해도 포털 배포가 실패·롤백되지 않도록 "오래 실패"만 비정상으로 본다)
import { readFileSync } from 'node:fs';

const file = process.env.STATE_FILE || '/tmp/sync-state.json';
const maxAge = Number(process.env.MAX_AGE_HOURS || 3) * 3600000;
try {
  const s = JSON.parse(readFileSync(file, 'utf8'));
  if (s.tokenMissing) process.exit(0);
  const recent = t => t && Date.now() - Date.parse(t) < maxAge;
  if (recent(s.lastSuccess) || (!s.lastSuccess && recent(s.startedAt))) process.exit(0);
  console.error('동기화 실패:', s.lastError || '성공 기록이 오래됨');
  process.exit(1);
} catch (e) {
  console.error('상태 파일을 읽지 못함:', e.message);
  process.exit(1);
}
