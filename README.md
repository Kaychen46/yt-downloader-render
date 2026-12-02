# 🎬 YT Downloader

個人學習用途的 YouTube 影片下載器。
技術棧：**Next.js 14** + **yt-dlp** + **Docker**

> ⚠️ **免責聲明**：本工具僅供個人學習研究使用，請勿下載受版權保護的內容。

---

## 功能特色

- 🎥 支援 MP4 / MP3 / WebM 格式下載
- 📊 SSE 即時進度條（無需輪詢）
- 🖼️ 影片縮圖與資訊預覽
- 🔒 嚴格 URL 驗證（防止 SSRF）
- 🔒 登入密碼保護
- 🐳 Docker / Render 一鍵部署
- 🧹 自動清理超過 1 小時的舊任務與檔案

---

## 快速啟動

### 方法一：Docker（推薦，零環境配置）

```bash
git clone <your-repo>
cd yt-downloader
cp .env.example .env
# 編輯 .env，至少設定 AUTH_PASSWORD 與 AUTH_SECRET
docker compose up --build
```

開啟瀏覽器訪問 → **http://localhost:9999**，登入密碼就是 `.env` 的 `AUTH_PASSWORD`。

### 方法三：部署到 Render 免費 Web Service

本專案已附上 `render.yaml` 與 Dockerfile，可直接用 Render 的 Blueprint 部署：

1. 將整個專案推送到 GitHub（可以使用 private repository）。
2. 在 Render Dashboard 選擇 **New → Blueprint**，連接該 repository。
3. Render 會讀取 `render.yaml`，建立 Docker Web Service。
4. 在 Render 的 Environment 設定 `AUTH_PASSWORD` 與 `AUTH_SECRET`：
   - `AUTH_PASSWORD`：你登入網站要輸入的密碼。
   - `AUTH_SECRET`：至少 32 字元的隨機字串，只供伺服器簽署登入 Cookie。
5. 如果 YouTube 顯示「Sign in to confirm you're not a bot」，請在 Render 的 Environment 新增 `YTDLP_COOKIES_B64` Secret。它必須是 Netscape/Mozilla 格式 `cookies.txt` 的 base64；不要把 Cookie 檔或 base64 值提交到 GitHub。
6. 部署完成後，使用 Render 提供的 `https://<服務名稱>.onrender.com` 網址登入。

Render 免費方案注意事項：

- 閒置 15 分鐘後會休眠，下一次請求需要等待服務喚醒。
- 免費服務的檔案系統是暫存的，重新部署、重啟或休眠後，`downloads/` 裡的檔案可能消失。
- 本版本適合「下載完成後立即儲存到自己的電腦」；不適合把 Render 當永久檔案倉庫。
- 若要長期保存下載檔案，需要外部物件儲存，或改用支援 Persistent Disk 的付費方案。

### 方法二：本機開發

**1. 安裝 Node.js 依賴**
```bash
npm install
```

**2. 安裝 yt-dlp 與 ffmpeg**

- macOS：
  ```bash
  brew install yt-dlp ffmpeg
  ```

- Ubuntu/Debian：
  ```bash
  sudo apt install ffmpeg
  pip install yt-dlp
  ```

- Windows：
  ```powershell
  winget install yt-dlp
  winget install Gyan.FFmpeg
  ```

**3. 設定環境變數（選用）**
```bash
cp .env.example .env
```

**4. 啟動開發伺服器**
```bash
npm run dev -- -p 9999
```

開啟瀏覽器訪問 → **http://localhost:9999**

---

## 環境需求

| 工具 | 版本 | 說明 |
|------|------|------|
| Node.js | 20+ | `nvm install 20` |
| yt-dlp | 最新版 | `pip install yt-dlp` 或 Docker |
| ffmpeg | 4.0+ | 影音合併必需 |
| Docker | 24+ | 選用，建議使用 |

### 網頁登入環境變數

Production 必須設定：

| 變數 | 說明 |
|------|------|
| `AUTH_PASSWORD` | 網頁登入密碼，不要提交到 Git |
| `AUTH_SECRET` | 簽署登入 Cookie 的隨機密鑰，不要提交到 Git |
| `YTDLP_EXTRACTOR_ARGS` | 預設為 `youtube:player_client=mweb`。有 Cookie 時，舊設定若只指定不支援 Cookie 的 Android 或 iOS client，會改用 `mweb`。 |
| `YTDLP_COOKIES_B64` | 選用的 YouTube Netscape Cookie 檔 base64；只放在 Render Secret，不要提交到 Git |

若使用 [Render Secret File](https://render.com/docs/configure-environment-variables#secret-files)，可將 `YTDLP_COOKIES_FILE` 指向 `/etc/secrets/` 下的檔案。搜尋和下載會各自使用一份暫存副本，並在 yt-dlp 結束後刪除。若網站顯示 yt-dlp 已收到 Cookie，但 YouTube 仍要求登入，請先確認 YouTube 的登入狀態和影片存取權限。[yt-dlp 的 YouTube Cookie 說明](https://github.com/yt-dlp/yt-dlp/wiki/Extractors#exporting-youtube-cookies)

---

## 專案結構

```
yt-downloader/
├── app/
│   ├── api/
│   │   ├── info/          # 取得影片資訊
│   │   ├── download/      # 啟動下載任務
│   │   ├── progress/[id]/ # SSE 進度推送
│   │   └── files/[id]/    # 檔案下載
│   ├── layout.tsx
│   └── page.tsx
├── components/
│   └── download-form.tsx  # 主介面元件
├── lib/
│   ├── validators.ts      # URL 驗證
│   ├── store.ts           # In-Memory Job Store
│   └── ytdlp.ts           # yt-dlp 封裝
├── downloads/             # 下載暫存目錄
├── Dockerfile
├── render.yaml          # Render Blueprint 設定
└── docker-compose.yml
```

---

## 注意事項

- 下載完成的檔案會保存在 `downloads/` 目錄，**超過 1 小時後自動清理**
- 單一容器最大記憶體限制為 **1GB**，單次下載最大檔案為 **2GB**
- 本機 Docker 使用 `localhost:9999`；Render 會由平台提供 HTTPS 網址並注入 `PORT`，不需要在網址中輸入 port
- 不要把 `.env`、`AUTH_PASSWORD` 或 `AUTH_SECRET` 提交到公開 repository

