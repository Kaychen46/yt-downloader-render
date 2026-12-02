/**
 * lib/validators.ts
 * YouTube URL 驗證器
 * 防止 SSRF 攻擊，嚴格限制只接受 youtube.com / youtu.be domain
 */

const YOUTUBE_PATTERNS = [
  /^https?:\/\/(www\.)?youtube\.com\/watch\?v=[\w-]{11}/,
  /^https?:\/\/youtu\.be\/[\w-]{11}/,
  /^https?:\/\/(www\.)?youtube\.com\/shorts\/[\w-]{11}/,
  /^https?:\/\/(www\.)?youtube\.com\/live\/[\w-]{11}/,
];

const ALLOWED_HOSTS = [
  'www.youtube.com',
  'youtube.com',
  'youtu.be',
  'm.youtube.com',
];

/**
 * 驗證是否為合法 YouTube URL
 * 防止 SSRF — 僅允許 youtube.com / youtu.be domain
 */
export function validateYouTubeURL(url: string): boolean {
  if (!url || typeof url !== 'string') return false;
  try {
    const parsed = new URL(url);
    if (!ALLOWED_HOSTS.includes(parsed.hostname)) return false;
    if (!['http:', 'https:'].includes(parsed.protocol)) return false;
    return YOUTUBE_PATTERNS.some((p) => p.test(url));
  } catch {
    return false;
  }
}

/**
 * 從 URL 提取 Video ID
 * 修正 F1：原始文件正則 live\/ 後多了一個多餘空格，導致永遠無法提取 ID
 */
export function extractVideoId(url: string): string | null {
  const match = url.match(/(?:v=|youtu\.be\/|shorts\/|live\/)([\w-]{11})/);
  return match?.[1] ?? null;
}

