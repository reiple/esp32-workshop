# ESP32 Toy 포털 이미지: 비루트 nginx(uid 101, :8080)로 정적 파일만 서빙
FROM nginxinc/nginx-unprivileged:1.29-alpine

ARG VERSION=dev
LABEL org.opencontainers.image.title="esp32-toy-web" \
      org.opencontainers.image.description="ESP32 Toy 도트 공방 포털" \
      org.opencontainers.image.version="${VERSION}"

ENV NGINX_ENTRYPOINT_QUIET_LOGS=1

COPY nginx/default.conf /etc/nginx/conf.d/default.conf
COPY nginx/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY site/ /usr/share/nginx/html/
# 배포 스크립트가 공개 주소에서 이번 태그가 떴는지 확인하는 용도
USER root
RUN printf '%s\n' "${VERSION}" > /usr/share/nginx/html/version.txt \
 && mkdir -p /usr/share/nginx/html/data && chown 1000:1000 /usr/share/nginx/html/data
# ↑ 동기화 볼륨이 웹에 먼저 붙어도 동기화(uid 1000)가 쓸 수 있도록 같은 소유자로 둔다
USER 101

EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
