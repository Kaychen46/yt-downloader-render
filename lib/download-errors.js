function formatDownloadError(error) {
  const message = String(error ?? '').trim();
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

