#!/usr/bin/env bash
# ESP32 Toy 포털 배포: 검사 → 빌드 → 로컬 스모크·브라우저 테스트 → 이미지 전송(docker load) → 서버 compose up → 공개 주소 확인
#
#   bash deploy/deploy.sh          # portal 폴더 어디서 불러도 된다
#
# 공개 주소에서 이번 태그(version.txt)와 첫 화면을 확인하지 못하면 직전 태그로 자동 롤백한다.
# 서버에는 현재 태그와 직전 태그 이미지 두 개만 남긴다.
#
# 환경 변수
#   SSH_HOST   기본 personal-server (~/.ssh/config 별칭)
#   SSH        ssh 실행 파일. Windows 에서는 ssh-agent 를 쓰는 C:/Windows/System32/OpenSSH/ssh.exe 가 기본
#   PUBLIC_URL 기본 https://esp32.reiden.net
#   SKIP_E2E=1 브라우저 E2E 를 건너뛴다 (Chrome/Edge 가 없는 환경)
set -euo pipefail
cd "$(dirname "$0")/.."

SSH_HOST="${SSH_HOST:-personal-server}"
if [[ -z "${SSH:-}" ]]; then
  if [[ -x /c/Windows/System32/OpenSSH/ssh.exe ]]; then SSH=/c/Windows/System32/OpenSSH/ssh.exe
  elif [[ -x /mnt/c/Windows/System32/OpenSSH/ssh.exe ]]; then SSH=/mnt/c/Windows/System32/OpenSSH/ssh.exe
  else SSH=ssh; fi
fi
PUBLIC_URL="${PUBLIC_URL:-https://esp32.reiden.net}"
TAG="${IMAGE_TAG:-$(date +%Y%m%d-%H%M%S)}"
valid_tag() { [[ "${1:-}" =~ ^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$ ]]; }
valid_tag "$TAG" || { echo "IMAGE_TAG 형식이 올바르지 않습니다: $TAG" >&2; exit 1; }
IMAGE="esp32-toy-web:${TAG}"
SYNC_IMAGE="esp32-toy-sync:${TAG}"
remote() { "$SSH" -o BatchMode=yes "$SSH_HOST" "$@"; }

echo "[1/7] 데이터 검사"
node --test tests/

echo "[2/7] 이미지 빌드 ${IMAGE}, ${SYNC_IMAGE} (linux/amd64)"
docker build --pull -q --platform linux/amd64 --build-arg VERSION="$TAG" -t "$IMAGE" . >/dev/null
docker build --pull -q --platform linux/amd64 --build-arg VERSION="$TAG" -t "$SYNC_IMAGE" sync >/dev/null

echo "[3/7] 로컬 스모크 테스트 (웹 · 동기화)"
bash tests/smoke.sh "$IMAGE"
bash tests/sync-smoke.sh "$IMAGE" "$SYNC_IMAGE"

if [[ "${SKIP_E2E:-}" != 1 ]]; then
  echo "[4/7] 브라우저 E2E (CSP 적용 상태)"
  E2E_NAME="esp32-toy-e2e-$$"
  docker run -d --rm --name "$E2E_NAME" -p 127.0.0.1:18082:8080 --read-only --tmpfs /tmp:size=8m --cap-drop ALL "$IMAGE" >/dev/null
  trap 'docker rm -f "$E2E_NAME" >/dev/null 2>&1 || true' EXIT
  sleep 1
  node tests/e2e.mjs http://127.0.0.1:18082 | tail -3
  docker rm -f "$E2E_NAME" >/dev/null; trap - EXIT
else
  echo "[4/7] 브라우저 E2E 건너뜀 (SKIP_E2E=1)"
fi

echo "[5/7] 서버로 이미지 전송"
docker save "$IMAGE" "$SYNC_IMAGE" | gzip -1 | remote 'gunzip | docker load' >/dev/null

echo "[6/7] 서버에서 컨테이너 올리기"
# 서버 ufw 가 짧은 시간의 연속 ssh 접속을 제한하므로, compose 파일 쓰기·직전 태그 읽기·up 을 한 번의 접속으로 한다.
# 스크립트를 stdin 으로 넘기므로 docker 명령은 </dev/null 로 stdin 을 읽지 못하게 한다.
# up <태그>            : 새 compose 를 쓰고(직전 것은 compose.yml.prev 로 보관) 올린다
# up <태그> rollback   : compose.yml.prev 로 되돌려 올린다 (직전 배포의 서비스 구성 그대로)
up() {
  valid_tag "$1" || { echo "잘못된 IMAGE_TAG 형식: $1" >&2; return 1; }
  { printf 'set -e\nmkdir -p ~/esp32-toy/media && chmod 755 ~/esp32-toy/media && cd ~/esp32-toy\n'
    printf 'echo "PREV=$(sed -n "s/^IMAGE_TAG=//p" .env 2>/dev/null || true)"\n'
    if [[ "${2:-}" == rollback ]]; then
      printf '[ -f compose.yml.prev ] && cp compose.yml.prev compose.yml\n'
    else
      printf '[ -f compose.yml ] && cp compose.yml compose.yml.prev\n'
      printf "cat > compose.yml <<'__COMPOSE__'\n"; cat deploy/compose.yml; printf '__COMPOSE__\n'
    fi
    printf "cat > set-notion-token.sh <<'__TOKEN_SH__'\n"; cat deploy/server/set-notion-token.sh; printf '__TOKEN_SH__\nchmod 700 set-notion-token.sh\n'
    # .env 의 다른 값(NOTION_TOKEN 등)은 그대로 두고 IMAGE_TAG 만 바꾼다 (umask 077 + 기존 임시파일 제거로 .env.tmp 가 일시적으로도 타 사용자에게 열리지 않게)
    printf "( umask 077; rm -f .env.tmp; touch .env; grep -v '^IMAGE_TAG=' .env > .env.tmp || true; printf 'IMAGE_TAG=%%s\\\\n' '%s' >> .env.tmp; mv .env.tmp .env; chmod 600 .env )\n" "$1"
    printf 'docker compose up -d --remove-orphans --wait --wait-timeout 60 </dev/null\n'
    printf "docker compose ps --format '      {{.Name}} {{.Image}} {{.Status}}' </dev/null\n"
  } | remote 'bash -s'
}
# PREV 는 compose up 전에 출력되므로 up 이 실패해도 읽을 수 있다
up_ok=1
out=$(up "$TAG") || up_ok=0
PREV=$(sed -n 's/^PREV=//p' <<<"$out" | head -n 1 | tr -d '\r')
if [[ -n "$PREV" ]] && ! valid_tag "$PREV"; then
  echo "      경고: 서버 .env 의 직전 태그 형식이 올바르지 않아 무시합니다" >&2
  PREV=""
fi
grep -v '^PREV=' <<<"$out" || true
echo "      직전 태그: ${PREV:-없음}"

# 공개 주소에서 /version.txt 가 기대 태그이고 첫 화면이 앱을 불러오는지 확인
verify() {
  local want="$1" live=""
  for i in $(seq 1 10); do
    live=$(curl -fsS -m 10 "${PUBLIC_URL}/version.txt" 2>/dev/null | tr -d '\r\n' || true)
    if [[ "$live" == "$want" ]] && curl -fsS -m 10 "${PUBLIC_URL}/" | grep -q 'assets/js/app.js'; then return 0; fi
    sleep 3
  done
  live=$(tr -s '[:space:]' ' ' <<<"$live")
  (( ${#live} > 40 )) && live="${live:0:40}…"
  echo "      공개 주소의 태그: ${live:-응답 없음} (기대 ${want})" >&2
  return 1
}

echo "[7/7] 공개 주소 확인 ${PUBLIC_URL}"
if [[ $up_ok == 1 ]] && verify "$TAG"; then
  # 현재와 직전 태그만 남기고 정리
  remote "for r in esp32-toy-web esp32-toy-sync; do docker images \$r --format '{{.Tag}}' | grep -vxF -e '$TAG' -e '${PREV:-$TAG}' | sed \"s/^/\$r:/\" | xargs -r docker rmi >/dev/null 2>&1 || true; done"
  echo "[deploy] 완료: ${PUBLIC_URL} (${TAG})"
  exit 0
fi

[[ $up_ok == 1 ]] || echo "[deploy] 서버에서 컨테이너를 올리지 못했습니다 (compose up 또는 헬스체크 실패)" >&2
if [[ -n "$PREV" && "$PREV" != "$TAG" ]]; then
  echo "[deploy] 직전 태그 ${PREV} 로 되돌립니다" >&2
  if up "$PREV" rollback | grep -v '^PREV=' && verify "$PREV"; then
    echo "[deploy] 롤백 완료: ${PUBLIC_URL} 은 ${PREV} 로 동작 중" >&2
  else
    echo "[deploy] 롤백 후에도 공개 주소를 확인하지 못했습니다. 서버를 직접 확인하세요" >&2
  fi
else
  echo "[deploy] 되돌릴 직전 태그가 없습니다. caddy 설정과 DNS 를 확인하세요" >&2
fi
exit 1
