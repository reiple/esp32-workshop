# ESP32 Toy 포털 이미지: 비루트 nginx(uid 101, :8080)로 정적 파일만 서빙
FROM nginx:1.31.11-alpine

ARG VERSION=dev
LABEL org.opencontainers.image.title="esp32-toy-web" \
      org.opencontainers.image.description="ESP32 Toy 도트 공방 포털" \
      org.opencontainers.image.version="${VERSION}"

# PID와 요청 처리용 임시 파일은 읽기 전용 루트 대신 /tmp에 둔다.
RUN apk upgrade --no-cache \
 && test "$(id -u nginx)" = 101 \
 && sed -i '/^user[[:space:]]/d; s|^pid[[:space:]].*|pid /tmp/nginx.pid;|' /etc/nginx/nginx.conf \
 && sed -i '/^http {/a\    client_body_temp_path /tmp/client_temp;\n    proxy_temp_path /tmp/proxy_temp;\n    fastcgi_temp_path /tmp/fastcgi_temp;\n    uwsgi_temp_path /tmp/uwsgi_temp;\n    scgi_temp_path /tmp/scgi_temp;' /etc/nginx/nginx.conf

COPY nginx/default.conf /etc/nginx/conf.d/default.conf
COPY nginx/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY site/ /usr/share/nginx/html/
# 배포 스크립트가 공개 주소에서 이번 태그가 떴는지 확인하는 용도
RUN printf '%s\n' "${VERSION}" > /usr/share/nginx/html/version.txt \
 && mkdir -p /usr/share/nginx/html/data && chown 1000:1000 /usr/share/nginx/html/data
# ↑ 동기화 볼륨이 웹에 먼저 붙어도 동기화(uid 1000)가 쓸 수 있도록 같은 소유자로 둔다
USER 101

EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1

# 설정은 빌드에서 완료되므로 시작할 때 설정을 수정하는 스크립트를 건너뛴다.
ENTRYPOINT []
CMD ["nginx", "-g", "daemon off;"]
