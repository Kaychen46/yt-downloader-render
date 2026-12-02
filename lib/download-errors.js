function formatDownloadError(error, cookieStatus = 'missing') {
  const message = String(error ?? '').trim();
  if (/private video|this video is private/i.test(message)) {
    return '這是 YouTube 私人影片，請確認用來存取影片的帳號已獲授權。';
  }
  if (/sign in to confirm your age|age.restricted/i.test(message)) {
    return 'YouTube 對這支影片設有年齡限制，請在 YouTube 確認帳號是否可觀看。';
  }
  if (/YouTube account cookies.*(?:no longer valid|expired|rotated)/i.test(message)) {
    return 'yt-dlp 回報 YouTube 登入已失效，請由網站管理員更新 Render 的 Cookie 設定。';
  }
  if (/sign in to confirm|not a bot/i.test(message)) {
    if (cookieStatus === 'invalid') {
      return 'YouTube 要求登入驗證。Render 的 Cookie 格式不正確或無法讀取，請檢查設定。';
    }
    if (cookieStatus === 'ready') {
      return '已提供 Cookie 給下載程式，但 YouTube 仍要求登入驗證。請由網站管理員確認登入狀態。';
    }
    return 'YouTube 要求登入驗證。此服務尚未載入 YouTube Cookie，請由網站管理員檢查 Render 的 YTDLP_COOKIES_B64 或 Secret File 設定。';
  }
  if (/no supported javascript runtime|javascript runtime.*not found/i.test(message)) {
    return 'yt-dlp 找不到可用的 JavaScript runtime。請使用 Node.js 22+ 或 Deno 2.3+，並重新啟動程式。';
  }
  if (/node(?:\.js)?[^\n]*(?:version|requires|unsupported)|requires node\.js/i.test(message)) {
    return '目前 Node.js 版本不符合 yt-dlp 的 YouTube 解析要求，請升級至 Node.js 22+。';
  }
  if (/ffmpeg.*(?:not found|找不到)|找不到 ffmpeg/i.test(message)) {
    return '找不到 ffmpeg。MP4 合併與 MP3 轉檔需要 ffmpeg，請確認 tools/ffmpeg.exe 或 FFMPEG_PATH。';
  }
  if (/googlevideo\.com/i.test(message) && /(timed out|timeout|connection)/i.test(message)) {
    return '無法連線到 YouTube 媒體伺服器（googlevideo.com）。請檢查防火牆、DNS、VPN/代理或改用其他網路後重試。';
  }
  return message || 'yt-dlp 下載失敗，請稍後再試。';
}

module.exports = { formatDownloadError };

