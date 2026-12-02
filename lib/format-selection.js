function buildFormatArg(format, quality) {
  if (format === 'mp3') {
    // Android client 可能只提供 progressive format；讓 yt-dlp 先找獨立音訊，
    // 找不到時退回可抽取音訊的影片格式。
    return 'bestaudio/best[height<=720]/best';
  }

  if (format === 'webm') {
    const heightMap = {
      '360': 'bestvideo[ext=webm][height<=360]+bestaudio[ext=webm]/best[height<=360]',
      '720': 'bestvideo[ext=webm][height<=720]+bestaudio[ext=webm]/best[height<=720]',
      '1080': 'bestvideo[ext=webm][height<=1080]+bestaudio[ext=webm]/best[height<=1080]',
      best: 'bestvideo[ext=webm]+bestaudio[ext=webm]/bestvideo+bestaudio/best',
    };
    return heightMap[quality] ?? heightMap['720'];
  }

  const heightMap = {
    '360': 'bestvideo[height<=360]+bestaudio/best[height<=360]',
    '720': 'bestvideo[height<=720]+bestaudio/best[height<=720]',
    '1080': 'bestvideo[height<=1080]+bestaudio/best[height<=1080]',
    best: 'bestvideo+bestaudio/best',
  };
  return heightMap[quality] ?? heightMap['720'];
}

module.exports = { buildFormatArg };

