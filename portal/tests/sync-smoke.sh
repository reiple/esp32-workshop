#!/usr/bin/env bash
# 동기화 컨테이너 스모크 테스트: 서버와 같은 구성(가짜 Notion → sync → 공유 볼륨 → web)을 Docker 로 재현한다.
#   bash tests/sync-smoke.sh esp32-toy-web:<태그> esp32-toy-sync:<태그>
# 끝나면 web 을 띄운 채로 두지 않는다. SYNC_E2E=0 이면 브라우저 확인을 건너뛴다.
set -euo pipefail
WEB="${1:?웹 이미지가 필요합니다}"; SYNC="${2:?동기화 이미지가 필요합니다}"
cd "$(dirname "$0")/.."
# Git Bash 가 /portal 같은 컨테이너 경로를 Windows 경로로 바꾸지 않게 docker 에만 MSYS_NO_PATHCONV 를 건다
docker() { MSYS_NO_PATHCONV=1 command docker "$@"; }
HOST_DIR="$(pwd -W 2>/dev/null || pwd)"
ID="esp32sync$$"; NET="$ID-net"; VOL="$ID-data"; PORT="${SYNC_SMOKE_PORT:-18083}"
HARDEN=(--read-only --cap-drop ALL --security-opt no-new-privileges:true)
fail=0
ok()   { echo "ok   $*"; }
bad()  { echo "FAIL $*"; fail=1; }
cleanup() { docker rm -f "$ID-mock" "$ID-sync" "$ID-web" "$ID-notoken" >/dev/null 2>&1 || true; docker network rm "$NET" >/dev/null 2>&1 || true; docker volume rm "$VOL" >/dev/null 2>&1 || true; }
trap cleanup EXIT

docker network create "$NET" >/dev/null
docker volume create "$VOL" >/dev/null
docker run -d --name "$ID-mock" --network "$NET" --network-alias mock -v "$HOST_DIR:/portal:ro" node:24-alpine \
  node /portal/tests/fixtures/mock-notion.mjs 8080 >/dev/null
sleep 1

# 웹을 먼저 띄운다: 빈 볼륨을 웹 쪽이 먼저 초기화해도 동기화(uid 1000)가 쓸 수 있어야 한다
docker run -d --name "$ID-web" "${HARDEN[@]}" --tmpfs /tmp:size=8m -v "$VOL:/usr/share/nginx/html/data:ro" -p "127.0.0.1:$PORT:8080" "$WEB" >/dev/null
sleep 1
docker run -d --name "$ID-sync" --network "$NET" "${HARDEN[@]}" --tmpfs /tmp:size=4m --memory 64m -v "$VOL:/data" \
  -e NOTION_TOKEN=test-token -e NOTION_DATA_SOURCE_ID=43504e18-6042-8181-a90f-000b7718f0fb -e NOTION_API_BASE=http://mock:8080 \
  "$SYNC" >/dev/null

health=""
for i in $(seq 1 20); do
  health=$(docker inspect -f '{{.State.Health.Status}}' "$ID-sync")
  [[ "$health" == healthy ]] && break; sleep 2
done
[[ "$health" == healthy ]] && ok "동기화 컨테이너 healthy" || { bad "동기화 컨테이너 상태: $health"; docker logs "$ID-sync"; }
docker logs "$ID-sync" 2>&1 | grep -q '동기화 완료: 부품 12개, 건너뜀 1' && ok "로그: 부품 12개, 건너뜀 1" || { bad "동기화 로그가 예상과 다름"; docker logs "$ID-sync"; }
[[ "$(docker exec "$ID-sync" id -u)" == 1000 ]] && ok "동기화는 비루트(uid 1000)" || bad "동기화가 루트로 실행됨"

for i in $(seq 1 20); do curl -fsS -o /dev/null "http://127.0.0.1:$PORT/healthz" 2>/dev/null && break; sleep 0.5; done

hdr=$(curl -sS -D - -o /dev/null "http://127.0.0.1:$PORT/data/parts.json")
grep -q ' 200' <<<"$(head -1 <<<"$hdr")" && ok "웹이 /data/parts.json 서빙" || bad "/data/parts.json 응답: $(head -1 <<<"$hdr")"
grep -qi 'cache-control: no-cache' <<<"$hdr" && ok "parts.json 캐시 안 함" || bad "parts.json 캐시 헤더 없음"
grep -qi 'content-type: application/json' <<<"$hdr" && ok "parts.json JSON 형식" || bad "parts.json content-type"
count=$(curl -sS "http://127.0.0.1:$PORT/data/parts.json" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).parts.length))')
[[ "$count" == 12 ]] && ok "parts.json 부품 12개" || bad "parts.json 부품 수 $count"
code=$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PORT/data/parts.json.tmp")
[[ "$code" == 404 ]] && ok "임시 파일 노출 안 함" || bad "parts.json.tmp → $code"
docker exec "$ID-web" sh -c 'touch /usr/share/nginx/html/data/x' 2>/dev/null && bad "웹이 데이터 볼륨에 쓸 수 있음" || ok "웹은 데이터 볼륨을 읽기만 함"

docker run -d --name "$ID-notoken" "${HARDEN[@]}" --tmpfs /tmp:size=4m "$SYNC" >/dev/null
for i in $(seq 1 15); do h=$(docker inspect -f '{{.State.Health.Status}}' "$ID-notoken"); [[ "$h" == healthy ]] && break; sleep 2; done
[[ "$h" == healthy ]] && docker logs "$ID-notoken" 2>&1 | grep -q 'NOTION_TOKEN 이 없어' \
  && ok "토큰 없으면 대기 상태로 healthy (포털은 내장 데이터)" || bad "토큰 없는 동기화 상태: $h"

if [[ "${SYNC_E2E:-1}" != 0 ]]; then
  node tests/e2e.mjs "http://127.0.0.1:$PORT" --synced | tail -1 | grep -q ' 0 실패' && ok "브라우저: 동기화 데이터 표시" \
    || { bad "브라우저 동기화 확인 실패"; node tests/e2e.mjs "http://127.0.0.1:$PORT" --synced | grep FAIL; }
fi

[[ $fail == 0 ]] && echo "동기화 스모크 테스트 통과" || { echo "동기화 스모크 테스트 실패"; exit 1; }
