#!/usr/bin/env bash
# personal-server 의 ~/esp32-toy/set-notion-token.sh (deploy.sh 가 올린다)
# Notion 통합 토큰을 서버에서 직접 입력받아 ~/esp32-toy/.env 에 넣고 동기화 컨테이너를 다시 올린다.
# 토큰은 화면에 보이지 않고, 로컬 PC·셸 기록·로그에 남지 않는다.
#
#   (PowerShell 등 내 터미널에서)  ssh -t personal-server "bash ~/esp32-toy/set-notion-token.sh"
set -euo pipefail
cd "$(dirname "$0")"

if [[ ! -t 0 ]]; then echo "터미널에서 실행하세요: ssh -t personal-server \"bash ~/esp32-toy/set-notion-token.sh\"" >&2; exit 1; fi
read -rsp "Notion 통합 토큰 (입력이 화면에 보이지 않습니다): " token; echo
token="${token//[[:space:]]/}"
case "$token" in
  ntn_*|secret_*) ;;
  "") echo "토큰이 비어 있어 아무것도 바꾸지 않았습니다." >&2; exit 1 ;;
  *) echo "Notion 토큰 형식(ntn_… 또는 secret_…)이 아니라 아무것도 바꾸지 않았습니다." >&2; exit 1 ;;
esac

umask 077
touch .env
grep -v '^NOTION_TOKEN=' .env > .env.tmp || true
printf 'NOTION_TOKEN=%s\n' "$token" >> .env.tmp
mv .env.tmp .env
chmod 600 .env
unset token
echo "토큰을 저장했습니다 (~/esp32-toy/.env, 권한 600). 동기화 컨테이너를 다시 올립니다…"

docker compose up -d --force-recreate --wait --wait-timeout 60 esp32-toy-sync </dev/null || true
sleep 3
echo "--- 동기화 로그"
docker compose logs --no-log-prefix --tail 8 esp32-toy-sync </dev/null
if docker compose logs --no-log-prefix --tail 20 esp32-toy-sync </dev/null | grep -q '동기화 완료'; then
  echo "성공: https://esp32.reiden.net 부품창고가 Notion 데이터로 바뀌었습니다."
else
  echo "동기화가 아직 성공하지 않았습니다. 위 로그를 확인하세요 (데이터베이스를 통합에 '연결'했는지 확인)." >&2
  exit 1
fi
