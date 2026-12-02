FROM node:24-bookworm-slim AS base

# ─────────────────────────────────────────────────────────────────────────────
# 安裝 ffmpeg 和 yt-dlp
# F11 修正：使用 yt-dlp 官方 Linux standalone 二進位，不需要 Python / pip
#            容器體積更小、啟動更快、避免 --break-system-packages 風險
# ─────────────────────────────────────────────────────────────────────────────
RUN apt-get update \
  && apt-get install -y --no-install-recommends ffmpeg curl ca-certificates \
  && rm -rf /var/lib/apt/lists/* \
  && curl -L \
     "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_linux" \
     -o /usr/local/bin/yt-dlp \
  && chmod +x /usr/local/bin/yt-dlp \
  && yt-dlp --version

# ─────────────────────────────────────────────────────────────────────────────
# 安裝 Node.js 依賴
# ─────────────────────────────────────────────────────────────────────────────
WORKDIR /app

COPY package.json pnpm-lock.yaml ./
RUN corepack enable \
  && corepack prepare pnpm@9.15.0 --activate \
  && pnpm install --frozen-lockfile --prod=false

# ─────────────────────────────────────────────────────────────────────────────
# 建置 Next.js
# ─────────────────────────────────────────────────────────────────────────────
COPY . .
RUN NODE_ENV=development npm run build

# ─────────────────────────────────────────────────────────────────────────────
# 執行環境設定
# ─────────────────────────────────────────────────────────────────────────────
RUN mkdir -p /app/downloads

ENV NODE_ENV=production
ENV PORT=10000
ENV DOWNLOAD_DIR=/app/downloads

EXPOSE 10000

CMD ["sh", "-c", "npm start -- -p ${PORT:-10000}"]

---YAML---
services:
  - type: web
    name: yt-downloader
    runtime: docker
    plan: free
    dockerfilePath: ./Dockerfile
    dockerContext: .
    healthCheckPath: /api/health
    autoDeploy: true
    envVars:
      - key: DOWNLOAD_DIR
        value: /app/downloads
      - key: YTDLP_EXTRACTOR_ARGS
        value: youtube:player_client=android
      - key: AUTH_PASSWORD
        sync: false
      - key: AUTH_SECRET
        sync: false
