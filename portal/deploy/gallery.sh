#!/usr/bin/env bash
# 갤러리(작업 결과물 영상) 관리. 영상은 공개 저장소·Docker 이미지에 넣지 않고 서버 ~/esp32-toy/media 에 둔다.
#
#   bash deploy/gallery.sh add <영상 파일> --date 2026-12-12 --title "표정 표시" [--desc "설명"] [--desc-file 파일] [--quest robot] [--id 2026-12-12-face]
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
SSH=${SSH:-/c/Windows/System32/OpenSSH/ssh.exe}
[ -x "$SSH" ] || SSH=ssh
URL=${PUBLIC_URL:-https://esp32.reiden.net}
FFMPEG_IMAGE=esp32-toy-ffmpeg:1
log() { printf '[gallery] %s\n' "$*"; }
die() { printf '[gallery] 오류: %s\n' "$*" >&2; exit 1; }
docker() { MSYS_NO_PATHCONV=1 command docker "$@"; }
winpath() { if command -v cygpath >/dev/null; then cygpath -m "$1"; else printf '%s' "$1"; fi; }

cmd=${1:-}; shift || true
WORK=$(mktemp -d); trap 'rm -rf "$WORK"' EXIT

# ---- 현재 목록 가져오기 / 올리기 (서버는 SSH 접속 1번씩) ----
fetch_json() {
  if [ -n "${GALLERY_DIR:-}" ]; then cat "$GALLERY_DIR/gallery.json" 2>/dev/null || true
  else "$SSH" -o BatchMode=yes "$HOST" 'cat ~/esp32-toy/media/gallery.json 2>/dev/null || true'; fi > "$WORK/current.json"
}
# $WORK/up 의 파일(영상·포스터·gallery.json)을 올리고, 목록에 없는 영상·포스터는 지운다
push_dir() {
  chmod 644 "$WORK"/up/* 2>/dev/null || true
  local script='set -e; cd "$1"; t=$(mktemp -d .in.XXXXXX); tar xf - -C "$t"; chmod 644 "$t"/*
    for f in "$t"/*.mp4 "$t"/*.jpg; do [ -e "$f" ] && mv -f "$f" .; done
    mv -f "$t/gallery.json" gallery.json; rmdir "$t"
    for f in *.mp4 *.jpg; do [ -e "$f" ] || continue; grep -qF "\"$f\"" gallery.json || rm -f -- "$f"; done
    echo "남은 파일: $(ls | wc -l)개, $(du -sh . | cut -f1)"'
  if [ -n "${GALLERY_DIR:-}" ]; then
    mkdir -p "$GALLERY_DIR"; tar cf - -C "$WORK/up" . | bash -c "$script" _ "$GALLERY_DIR"
  else
    # 표준 입력은 tar 가 쓰므로 스크립트는 base64 로 명령줄에 싣는다
    local b64; b64=$(printf %s "$script" | base64 | tr -d '\n')
    tar cf - -C "$WORK/up" . | "$SSH" -o BatchMode=yes "$HOST" \
      "mkdir -p ~/esp32-toy/media && chmod 755 ~/esp32-toy/media && bash -c \"\$(echo $b64 | base64 -d)\" _ ~/esp32-toy/media"
  fi
}
json_edit() { mkdir -p "$WORK/up"; node deploy/gallery-json.mjs "$WORK/current.json" "$WORK/up/gallery.json" "$@"; }
verify() {
  [ -n "${GALLERY_DIR:-}" ] && return 0
  local body; body=$(curl -fsS "$URL/media/gallery.json") || die "공개 주소에서 gallery.json 을 읽지 못했습니다"
  if [ -n "${1:-}" ]; then printf '%s' "$body" | grep -qF "\"$1\"" || die "공개 목록에 $1 이 보이지 않습니다"; fi
  if [ -n "${2:-}" ]; then
    local code; code=$(curl -s -o /dev/null -w '%{http_code}' -r 0-1023 "$URL/media/$2")
    [ "$code" = 206 ] || die "영상을 받지 못했습니다 (HTTP $code)"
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

case "$cmd" in
  list)
    fetch_json; node deploy/gallery-json.mjs "$WORK/current.json" - list ;;

  add)
    parse "$@"
    [ -f "$FILE" ] || die "영상 파일이 없습니다: ${FILE:-(없음)}"
    [[ $DATE =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ ]] || die "--date 는 YYYY-MM-DD"
    [ -n "$TITLE" ] || die "--title 이 필요합니다"
    fetch_json
    if [ -z "$ID" ]; then n=1; while grep -qF "\"$DATE-$n\"" "$WORK/current.json"; do n=$((n + 1)); done; ID="$DATE-$n"; fi
    [[ $ID =~ ^[a-z0-9][a-z0-9-]{0,60}$ ]] || die "--id 는 영문 소문자·숫자·하이픈"

    if ! docker image inspect "$FFMPEG_IMAGE" >/dev/null 2>&1; then
      log "ffmpeg 이미지 만들기 (처음 한 번)"
      printf 'FROM alpine:3.22\nRUN apk add --no-cache ffmpeg\nUSER 1000\nWORKDIR /out\n' | docker build -q -t "$FFMPEG_IMAGE" - >/dev/null
    fi
    log "변환: $(basename "$FILE") ($(du -h "$FILE" | cut -f1))"
    mkdir -p "$WORK/up" "$WORK/conv"; chmod 777 "$WORK/conv"
    IN_DIR=$(winpath "$(cd "$(dirname "$FILE")" && pwd)"); IN_NAME=$(basename "$FILE"); OUT_DIR=$(winpath "$WORK/conv")
    ff() { docker run --rm --network none -v "$IN_DIR:/in:ro" -v "$OUT_DIR:/out" "$FFMPEG_IMAGE" "$@"; }
    # 긴 변 최대 1280px, H.264 + AAC, 메타데이터(촬영 위치 등) 제거, 웹 재생용 faststart
    ff ffmpeg -hide_banner -loglevel error -y -i "/in/$IN_NAME" -map 0:v:0 -map 0:a:0? -map_metadata -1 -map_chapters -1 \
      -vf "scale='if(gte(iw,ih),min(1280,iw),-2)':'if(gte(iw,ih),-2,min(1280,ih))',fps=30" \
      -c:v libx264 -preset slow -crf 26 -pix_fmt yuv420p -profile:v high -c:a aac -b:a 96k -ac 2 \
      -movflags +faststart /out/video.mp4
    ff ffmpeg -hide_banner -loglevel error -y -ss 1 -i /out/video.mp4 -frames:v 1 -q:v 4 /out/poster.jpg \
      || ff ffmpeg -hide_banner -loglevel error -y -i /out/video.mp4 -frames:v 1 -q:v 4 /out/poster.jpg
    read -r W H SECS <<<"$(ff ffprobe -v error -select_streams v:0 -show_entries stream=width,height:format=duration -of default=nw=1:nk=1 /out/video.mp4 | tr '\n' ' ')"
    [[ ${W:-} =~ ^[0-9]+$ && ${H:-} =~ ^[0-9]+$ && ${SECS:-} =~ ^[0-9.]+$ ]] || die "변환한 영상 정보를 읽지 못했습니다 ($W $H $SECS)"
    HASH=$(sha256sum "$WORK/conv/video.mp4" | cut -c1-8)
    VIDEO="$ID-$HASH.mp4"; POSTER="$ID-$HASH.jpg"
    cp "$WORK/conv/video.mp4" "$WORK/up/$VIDEO"; cp "$WORK/conv/poster.jpg" "$WORK/up/$POSTER"
    ORIENT=landscape; [ "$H" -gt "$W" ] && ORIENT=portrait
    log "결과: ${W}x${H} · $(printf '%.0f' "$SECS")초 · $(du -h "$WORK/up/$VIDEO" | cut -f1)"
    ITEM="{\"id\":$(jstr "$ID"),\"date\":$(jstr "$DATE"),\"title\":$(jstr "$TITLE"),\"desc\":$(jstr "$DESC"),\"video\":\"$VIDEO\",\"poster\":\"$POSTER\",\"seconds\":$(printf '%.0f' "$SECS"),\"orientation\":\"$ORIENT\"${QUEST:+,\"quest\":$(jstr "$QUEST")}}"
    json_edit add "$ITEM"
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
