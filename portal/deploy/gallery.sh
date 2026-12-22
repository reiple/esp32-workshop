#!/usr/bin/env bash
# 갤러리 관리. 공개 사진과 영상은 서버 ~/esp32-toy/media 에 둔다.
#
#   bash deploy/gallery.sh add <영상 파일> --date 2026-12-12 --title "표정 표시" [--desc "설명"] [--desc-file 파일] [--quest robot] [--id 2026-12-12-face]
#   bash deploy/gallery.sh add-photo <JPEG 파일> --date 2026-12-22 --title "OLED 글자 표시" [같은 옵션]
#   bash deploy/gallery.sh edit <id> [--date ..] [--title ..] [--desc ..|--desc-file ..] [--quest ..|--quest ""]
#   bash deploy/gallery.sh remove <id>
#   bash deploy/gallery.sh list
#
# add 는 영상을 웹용 MP4(H.264, 긴 변 최대 1280px, 위치정보 등 메타데이터 제거)와 포스터 JPG 로 바꿔 올린다.
# 변환에는 로컬 Docker 의 작은 ffmpeg 이미지(esp32-toy-ffmpeg)를 쓴다. 처음 한 번 만든다.
# GALLERY_DIR=<로컬 폴더> 를 주면 서버 대신 그 폴더를 쓴다(테스트용).
set -euo pipefail
cd "$(dirname "$0")/.."

HOST=${DEPLOY_HOST:-personal-server}
# SSH 를 따로 주지 않으면 Windows OpenSSH(ssh-agent 에 키가 있음), 없으면 ssh
if [ -z "${SSH:-}" ]; then SSH=/c/Windows/System32/OpenSSH/ssh.exe; [ -x "$SSH" ] || SSH=ssh; fi
URL=${PUBLIC_URL:-https://esp32.reiden.net}
FFMPEG_IMAGE=esp32-toy-ffmpeg:1
MAGICK_IMAGE=esp32-toy-imagemagick:1
log() { printf '[gallery] %s\n' "$*"; }
die() { printf '[gallery] 오류: %s\n' "$*" >&2; exit 1; }
docker() { MSYS_NO_PATHCONV=1 command docker "$@"; }
winpath() { if command -v cygpath >/dev/null; then cygpath -m "$1"; else printf '%s' "$1"; fi; }

cmd=${1:-}; shift || true
WORK=$(mktemp -d); trap 'rm -rf "$WORK"' EXIT

# ---- 서버 쪽 작업 (로컬 시험 모드에서도 같은 스크립트를 bash 로 돌린다) ----
# 목록 읽기: 첫 줄에 상태와 해시. EXISTS <sha256> / MISSING / BAD(파일이 아닌 것)
READ_SCRIPT='f="$1/gallery.json"
if [ -f "$f" ]; then echo "EXISTS $(sha256sum < "$f" | cut -c1-64)"; cat "$f"
elif [ -e "$f" ]; then echo BAD; else echo MISSING; fi'
# 반영: 잠금 → 읽은 뒤 목록이 바뀌었으면 중단 → 새 영상·포스터 → 목록 원자 교체 → 예전 목록에만 있던 파일 삭제.
# 새 파일은 이름에 내용 해시가 있어 기존 파일을 덮지 않는다. 목록 교체 전에 실패하면 쓰이지 않는 새 파일만 남는다.
APPLY_SCRIPT='set -euo pipefail
cd "$1"; want=$2
# 잠금: flock 이 있으면(서버) 프로세스가 끝나면 저절로 풀리는 파일 잠금, 없으면(로컬 시험) mkdir 잠금.
# 시간만 보고 남의 잠금을 지우지 않는다. mkdir 잠금이 남아 있으면 .lock 폴더를 직접 지운다.
if command -v flock >/dev/null; then
  exec 9>.gallery.lock; flock -w 30 9 || { echo "다른 작업이 진행 중입니다(.gallery.lock)"; exit 3; }; unlock=:
else
  for i in $(seq 1 30); do mkdir .lock 2>/dev/null && break; [ "$i" = 30 ] && { echo "다른 작업이 진행 중입니다(.lock, 남은 잠금이면 직접 지우세요)"; exit 3; }; sleep 1; done
  unlock="rmdir .lock"
fi
t=$(mktemp -d .in.XXXXXX); trap '"'"'rm -rf "$t"; $unlock'"'"' EXIT
tar xf - -C "$t"
now=none; [ -f gallery.json ] && now=$(sha256sum < gallery.json | cut -c1-64)
[ "$now" = "$want" ] || { echo "목록을 읽은 뒤 서버 목록이 바뀌었습니다. 다시 실행하세요"; exit 4; }
name_ok() { [[ $1 =~ ^[a-z0-9][a-z0-9-]{0,80}\.(mp4|jpg)$ ]]; }
for f in "$t"/*; do n=${f##*/}; case $n in gallery.json|delete.list) ;; *) name_ok "$n" || { echo "허용하지 않는 파일 이름: $n"; exit 5; } ;; esac; done
[ -s "$t/gallery.json" ] || { echo "새 목록이 비어 있습니다"; exit 5; }
for f in "$t"/*.mp4 "$t"/*.jpg; do [ -e "$f" ] || continue; chmod 644 "$f"; mv -f "$f" .; done
chmod 644 "$t/gallery.json"; mv -f "$t/gallery.json" gallery.json
if [ -f "$t/delete.list" ]; then while IFS= read -r n; do name_ok "$n" && rm -f -- "$n"; done < "$t/delete.list"; fi
echo "반영 완료 · 파일 $(ls | wc -l)개 · $(du -sh . | cut -f1)"'

remote() { # remote <스크립트> <인자...> : 서버(또는 GALLERY_DIR)에서 스크립트 실행, 표준 입력 전달
  local script=$1; shift
  if [ -n "${GALLERY_DIR:-}" ]; then mkdir -p "$GALLERY_DIR"; bash -c "$script" _ "$GALLERY_DIR" "$@"
  else
    # 표준 입력은 tar 가 쓰므로 스크립트는 base64 로 명령줄에 싣는다 (인자는 해시뿐이라 따옴표가 필요 없다)
    local b64; b64=$(printf %s "$script" | base64 | tr -d '\n')
    "$SSH" -o BatchMode=yes "$HOST" "mkdir -p ~/esp32-toy/media && chmod 755 ~/esp32-toy/media && bash -c \"\$(echo $b64 | base64 -d)\" _ ~/esp32-toy/media $*"
  fi
}
BASE= SRC=  # 읽을 때의 서버 목록 해시(없으면 none)와 그 내용 파일(없으면 -)
fetch_json() {
  remote "$READ_SCRIPT" < /dev/null > "$WORK/read.out" || die "서버 목록을 읽지 못했습니다 (SSH 실패). 아무것도 바꾸지 않았습니다"
  local head; head=$(head -1 "$WORK/read.out" | tr -d '\r')
  case "$head" in
    "EXISTS "*) BASE=${head#EXISTS }; tail -n +2 "$WORK/read.out" > "$WORK/current.json"; SRC="$WORK/current.json" ;;
    MISSING) BASE=none; : > "$WORK/current.json"; SRC=- ;;
    *) die "서버 목록 상태를 알 수 없습니다: ${head:-(응답 없음)}" ;;
  esac
  [[ $BASE =~ ^([0-9a-f]{64}|none)$ ]] || die "서버 목록 해시가 이상합니다: $BASE"
}
json_edit() { mkdir -p "$WORK/up"; node deploy/gallery-json.mjs "$SRC" "$WORK/up" "$@"; }
push_dir() {
  [ -z "${GALLERY_BEFORE_PUSH:-}" ] || eval "$GALLERY_BEFORE_PUSH"   # 시험용: 읽기와 반영 사이에 끼어들기
  tar cf - -C "$WORK/up" . | remote "$APPLY_SCRIPT" "$BASE" || die "서버에 반영하지 못했습니다 (위 메시지 참고)"
}
verify() {
  [ -n "${GALLERY_DIR:-}" ] && return 0
  local body; body=$(curl -fsS "$URL/media/gallery.json") || die "공개 주소에서 gallery.json 을 읽지 못했습니다 (서버 목록은 이미 바뀌었습니다)"
  if [ -n "${1:-}" ]; then printf '%s' "$body" | grep -qF "\"$1\"" || die "공개 목록에 $1 이 보이지 않습니다 (서버 목록은 이미 바뀌었습니다)"; fi
  if [ -n "${2:-}" ]; then
    local code; code=$(curl -s -o /dev/null -w '%{http_code}' -r 0-1023 "$URL/media/$2")
    [ "$code" = 206 ] || die "미디어를 받지 못했습니다 (HTTP $code, 서버 목록은 이미 바뀌었습니다)"
  fi
  log "공개 주소 확인: $URL/#gallery${1:+/$1}"
}

# ---- 옵션 ----
DATE= TITLE= DESC= DESC_SET= QUEST= QUEST_SET= ID= FILE=
parse() {
  while [ $# -gt 0 ]; do
    case "$1" in
      --date) DATE=$2; shift 2 ;;
      --title) TITLE=$2; shift 2 ;;
      --desc) DESC=$2; DESC_SET=1; shift 2 ;;
      --desc-file) DESC=$(cat "$2"); DESC_SET=1; shift 2 ;;
      --quest) QUEST=$2; QUEST_SET=1; shift 2 ;;
      --id) ID=$2; shift 2 ;;
      -*) die "알 수 없는 옵션 $1" ;;
      *) [ -z "$FILE" ] || die "인자가 너무 많습니다: $1"; FILE=$1; shift ;;
    esac
  done
}
jstr() { node -e 'process.stdout.write(JSON.stringify(process.argv[1]))' "$1"; }
convert_media() {
  docker run --rm --network none -v "$IN_DIR:/in:ro" -v "$OUT_DIR:/out" "$@"
}

case "$cmd" in
  list)
    fetch_json; node deploy/gallery-json.mjs "$SRC" - list ;;

  add|add-photo)
    parse "$@"
    [ -f "$FILE" ] || die "파일이 없습니다: ${FILE:-(없음)}"
    [[ $DATE =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ ]] || die "--date 는 YYYY-MM-DD"
    [ -n "$TITLE" ] || die "--title 이 필요합니다"
    fetch_json
    if [ -z "$ID" ]; then n=1; while grep -qF "\"$DATE-$n\"" "$WORK/current.json"; do n=$((n + 1)); done; ID="$DATE-$n"; fi
    [[ $ID =~ ^[a-z0-9][a-z0-9-]{0,60}$ ]] || die "--id 는 영문 소문자·숫자·하이픈"

    log "변환: $(basename "$FILE") ($(du -h "$FILE" | cut -f1))"
    mkdir -p "$WORK/up" "$WORK/conv"; chmod 777 "$WORK/conv"
    IN_DIR=$(winpath "$(cd "$(dirname "$FILE")" && pwd)"); IN_NAME=$(basename "$FILE"); OUT_DIR=$(winpath "$WORK/conv")
    ITEM="{\"id\":$(jstr "$ID"),\"date\":$(jstr "$DATE"),\"title\":$(jstr "$TITLE"),\"desc\":$(jstr "$DESC")${QUEST:+,\"quest\":$(jstr "$QUEST")}"

    if [ "$cmd" = add-photo ]; then
      if ! docker image inspect "$MAGICK_IMAGE" >/dev/null 2>&1; then
        log "ImageMagick 이미지 만들기 (처음 한 번)"
        printf 'FROM alpine:3.22\nRUN apk add --no-cache imagemagick imagemagick-jpeg\nUSER 1000\nWORKDIR /out\n' | docker build -q -t "$MAGICK_IMAGE" - >/dev/null
      fi
      convert_media "$MAGICK_IMAGE" magick "jpeg:/in/$IN_NAME" -auto-orient -colorspace sRGB -strip -quality 95 /out/photo.jpg
      read -r W H <<<"$(convert_media "$MAGICK_IMAGE" magick identify -format '%w %h' /out/photo.jpg)"
      [[ ${W:-} =~ ^[1-9][0-9]*$ && ${H:-} =~ ^[1-9][0-9]*$ ]] || die '변환한 사진의 크기를 읽지 못했습니다'
      HASH=$(sha256sum "$WORK/conv/photo.jpg" | cut -c1-8)
      PHOTO="$ID-$HASH.jpg"
      cp "$WORK/conv/photo.jpg" "$WORK/up/$PHOTO"
      ORIENT=landscape; [ "$H" -gt "$W" ] && ORIENT=portrait
      log "결과: ${W}x${H} · $(du -h "$WORK/up/$PHOTO" | cut -f1)"
      json_edit add "$ITEM,\"image\":\"$PHOTO\",\"orientation\":\"$ORIENT\"}"
      push_dir; verify "$ID" "$PHOTO"
      exit 0
    fi

    if ! docker image inspect "$FFMPEG_IMAGE" >/dev/null 2>&1; then
      log "ffmpeg 이미지 만들기 (처음 한 번)"
      printf 'FROM alpine:3.22\nRUN apk add --no-cache ffmpeg\nUSER 1000\nWORKDIR /out\n' | docker build -q -t "$FFMPEG_IMAGE" - >/dev/null
    fi
    ff() { convert_media "$FFMPEG_IMAGE" "$@"; }
    # 긴 변 최대 1280px, H.264 + AAC, 메타데이터(촬영 위치 등) 제거, 웹 재생용 faststart
    ff ffmpeg -hide_banner -loglevel error -y -i "/in/$IN_NAME" -map 0:v:0 -map 0:a:0? -map_metadata -1 -map_chapters -1 \
      -vf "scale='if(gte(iw,ih),min(1280,iw),-2)':'if(gte(iw,ih),-2,min(1280,ih))',fps=30" \
      -c:v libx264 -preset slow -crf 26 -pix_fmt yuv420p -profile:v high -c:a aac -b:a 96k -ac 2 \
      -movflags +faststart /out/video.mp4
    # 포스터: 1초 지점, 영상이 그보다 짧으면(파일이 안 생김) 첫 프레임
    ff ffmpeg -hide_banner -loglevel error -y -ss 1 -i /out/video.mp4 -frames:v 1 -q:v 4 /out/poster.jpg || true
    [ -s "$WORK/conv/poster.jpg" ] || ff ffmpeg -hide_banner -loglevel error -y -i /out/video.mp4 -frames:v 1 -q:v 4 /out/poster.jpg
    [ -s "$WORK/conv/poster.jpg" ] || die "포스터를 만들지 못했습니다"
    read -r W H SECS <<<"$(ff ffprobe -v error -select_streams v:0 -show_entries stream=width,height:format=duration -of default=nw=1:nk=1 /out/video.mp4 | tr '\n' ' ')"
    [[ ${W:-} =~ ^[0-9]+$ && ${H:-} =~ ^[0-9]+$ && ${SECS:-} =~ ^[0-9.]+$ ]] || die "변환한 영상 정보를 읽지 못했습니다 ($W $H $SECS)"
    HASH=$(sha256sum "$WORK/conv/video.mp4" | cut -c1-8)
    VIDEO="$ID-$HASH.mp4"; POSTER="$ID-$HASH.jpg"
    cp "$WORK/conv/video.mp4" "$WORK/up/$VIDEO"; cp "$WORK/conv/poster.jpg" "$WORK/up/$POSTER"
    ORIENT=landscape; [ "$H" -gt "$W" ] && ORIENT=portrait
    log "결과: ${W}x${H} · $(printf '%.0f' "$SECS")초 · $(du -h "$WORK/up/$VIDEO" | cut -f1)"
    json_edit add "$ITEM,\"video\":\"$VIDEO\",\"poster\":\"$POSTER\",\"seconds\":$(printf '%.0f' "$SECS"),\"orientation\":\"$ORIENT\"}"
    push_dir; verify "$ID" "$VIDEO" ;;

  edit)
    parse "$@"; ID=$FILE; [ -n "$ID" ] || die "edit <id>"
    PATCH="{"; add() { [ "$PATCH" = "{" ] || PATCH+=","; PATCH+="\"$1\":$2"; }
    [ -n "$DATE" ] && add date "$(jstr "$DATE")"
    [ -n "$TITLE" ] && add title "$(jstr "$TITLE")"
    [ -n "$DESC_SET" ] && add desc "$(jstr "$DESC")"
    [ -n "$QUEST_SET" ] && add quest "$(jstr "$QUEST")"
    PATCH+="}"; [ "$PATCH" != "{}" ] || die "바꿀 항목이 없습니다"
    fetch_json; json_edit edit "$ID" "$PATCH"; push_dir; verify "$ID" ;;

  remove)
    ID=${1:-}; [ -n "$ID" ] || die "remove <id>"
    fetch_json; json_edit remove "$ID"; push_dir; verify ;;

  *) sed -n '2,12p' "$0" | sed 's/^# \{0,1\}//'; exit 1 ;;
esac
