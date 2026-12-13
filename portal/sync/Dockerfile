# ESP32 Toy 포털 Notion 동기화: 1시간마다 부품창고 데이터베이스를 읽어 /data/parts.json 을 갱신
FROM node:24-alpine

ARG VERSION=dev
LABEL org.opencontainers.image.title="esp32-toy-sync" \
      org.opencontainers.image.description="Notion 부품창고 → 포털 parts.json 동기화" \
      org.opencontainers.image.version="${VERSION}"

WORKDIR /app
COPY notion-sync.mjs health.mjs ./
# 빈 named volume 이 처음 붙을 때 이 디렉터리의 소유자(node)를 물려받는다
RUN mkdir -p /data && chown node:node /data

USER node
ENV NODE_ENV=production OUT_DIR=/data STATE_FILE=/tmp/sync-state.json
HEALTHCHECK --interval=1m --timeout=10s --start-period=30s --start-interval=3s --retries=3 CMD ["node", "/app/health.mjs"]
CMD ["node", "/app/notion-sync.mjs"]
