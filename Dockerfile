FROM node:24-bookworm-slim AS base

# ─────────────────────────────────────────────────────────────────────────────
# 安裝 ffmpeg 和 yt-dlp
# F11 修正：使用 yt-dlp 官方 Linux standalone 二進位，不需要 Python / pip
#            容器體積更小、啟動更快、避免 --break-system-packages 風險
# ─────────────────────────────────────────────────────────────────────────────
RUN apt-get update \
  && apt-get install -y --no-install-recommends \
     ffmpeg curl ca-certificates git python3 make g++ pkg-config \
     libcairo2-dev libpango1.0-dev libjpeg62-turbo-dev libgif-dev librsvg2-dev \
  && curl -L \
     "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_linux" \
     -o /usr/local/bin/yt-dlp \
  && chmod +x /usr/local/bin/yt-dlp \
  && yt-dlp --version \
  && git clone --depth 1 --branch 2.0.2 \
     https://github.com/Brainicism/bgutil-ytdlp-pot-provider.git \
     /opt/bgutil-ytdlp-pot-provider \
  && cd /opt/bgutil-ytdlp-pot-provider/server \
  && npm ci \
  && npx tsc \
  && mkdir -p /opt/yt-dlp-plugins/bgutil-ytdlp-pot-provider \
  && cp -r /opt/bgutil-ytdlp-pot-provider/plugin/* \
     /opt/yt-dlp-plugins/bgutil-ytdlp-pot-provider/ \
  && rm -rf /var/lib/apt/lists/*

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
# Next.js production builds must run with the standard production environment.
# Dev dependencies remain installed above via pnpm --prod=false.
RUN NODE_ENV=production npm run build

# ─────────────────────────────────────────────────────────────────────────────
# 執行環境設定
# ─────────────────────────────────────────────────────────────────────────────
RUN mkdir -p /app/downloads

ENV NODE_ENV=production
ENV PORT=10000
ENV DOWNLOAD_DIR=/app/downloads
ENV YTDLP_PLUGIN_DIR=/opt/yt-dlp-plugins
ENV YTDLP_POT_SCRIPT=/opt/bgutil-ytdlp-pot-provider/server/build/generate_once.js

EXPOSE 10000

CMD ["sh", "-c", "npm start -- -p ${PORT:-10000}"]

