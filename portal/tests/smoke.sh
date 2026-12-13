#!/usr/bin/env bash
# 컨테이너 스모크 테스트: 이미지를 서버와 같은 제약(read_only, cap_drop ALL, 32MB)으로 띄우고 HTTP 응답을 확인한다.
#   bash tests/smoke.sh esp32-toy-web:<태그>
set -euo pipefail
IMAGE="${1:?이미지 이름이 필요합니다}"
PORT="${SMOKE_PORT:-18080}"
NAME="esp32-toy-smoke-$$"
BASE="http://127.0.0.1:${PORT}"
fail=0

docker run -d --rm --name "$NAME" -p "127.0.0.1:${PORT}:8080" \
  --read-only --tmpfs /tmp:size=8m --cap-drop ALL --security-opt no-new-privileges:true --memory 32m \
  "$IMAGE" >/dev/null
trap 'docker rm -f "$NAME" >/dev/null 2>&1 || true' EXIT

for i in $(seq 1 30); do
  curl -fsS -o /dev/null "$BASE/healthz" 2>/dev/null && break
  sleep 0.5
  [[ $i == 30 ]] && { echo "FAIL 컨테이너가 응답하지 않음"; docker logs "$NAME"; exit 1; }
done

check() { # 설명, 경로, 기대 상태, [헤더 정규식]
  local desc="$1" path="$2" want="$3" hdr="${4:-}" out code
  out=$(curl -sS -D - -o /dev/null -H 'Accept-Encoding: gzip' "$BASE$path")
  code=$(printf '%s' "$out" | head -1 | awk '{print $2}')
  if [[ "$code" != "$want" ]]; then echo "FAIL $desc: $path → $code (기대 $want)"; fail=1; return; fi
  if [[ -n "$hdr" ]] && ! printf '%s' "$out" | grep -qiE "$hdr"; then echo "FAIL $desc: $path 헤더에 /$hdr/ 없음"; fail=1; return; fi
  echo "ok   $desc"
}

check '첫 화면'            /                               200 "content-security-policy: default-src 'self'"
check 'HTML 캐시 안 함'    /index.html                     200 'cache-control: no-cache'
check 'HTML 보안 헤더'     /index.html                     200 'x-content-type-options: nosniff'
check '앱 스크립트'        /assets/js/app.js               200 'content-type: application/javascript'
check '스크립트 gzip'      /assets/js/app.js               200 'content-encoding: gzip'
check '데이터'             /assets/js/data.js              200 'cache-control: public, max-age=3600'
check '도트 그림'          /assets/js/pixel.js             200
check '스타일'             /assets/css/portal.css          200 'content-type: text/css'
check '본문 글꼴'          /assets/fonts/Galmuri11.woff2   200 'content-type: font/woff2'
check '굵은 글꼴'          /assets/fonts/Galmuri11-Bold.woff2 200 'immutable'
check '글꼴 라이선스'      /assets/fonts/OFL.txt           200
check '파비콘'             /favicon.svg                    200 'content-type: image/svg\+xml'
check '헬스체크'           /healthz                        200
check '버전 파일'          /version.txt                    200 'cache-control: no-cache'
check '동기화 전 데이터'   /data/parts.json                204 'cache-control: no-cache'
check '없는 경로'          /nope                           404 "content-security-policy"
check '설정 파일 숨김'     /../etc/passwd                  404

server=$(curl -sS -D - -o /dev/null "$BASE/" | grep -i '^server:' | tr -d '\r')
if [[ "$server" =~ [0-9] ]]; then echo "FAIL 서버 버전 노출: $server"; fail=1; else echo "ok   서버 버전 숨김 ($server)"; fi

body=$(curl -sS "$BASE/")
for f in assets/js/data.js assets/js/pixel.js assets/js/app.js assets/css/portal.css; do
  grep -q "$f" <<<"$body" || { echo "FAIL index.html이 $f 를 불러오지 않음"; fail=1; }
done

user=$(docker exec "$NAME" id -u)
[[ "$user" == 101 ]] && echo "ok   비루트 실행 (uid $user)" || { echo "FAIL 루트로 실행 중 (uid $user)"; fail=1; }

[[ $fail == 0 ]] && echo "스모크 테스트 통과" || { echo "스모크 테스트 실패"; exit 1; }
