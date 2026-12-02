const test = require('node:test');
const assert = require('node:assert/strict');

test('identifies a YouTube CDN timeout with an actionable network message', () => {
  const { formatDownloadError } = require('../lib/download-errors');
  const raw = "ERROR: [download] Got error: Connection to rr1---sn.googlevideo.com timed out. Giving up after 10 retries";

  assert.equal(
    formatDownloadError(raw),
    '無法連線到 YouTube 媒體伺服器（googlevideo.com）。請檢查防火牆、DNS、VPN/代理或改用其他網路後重試。',
  );
});

test('preserves unrelated yt-dlp errors', () => {
  const { formatDownloadError } = require('../lib/download-errors');
  assert.equal(formatDownloadError('ERROR: [youtube] Video unavailable'), 'ERROR: [youtube] Video unavailable');
});

test('turns YouTube bot checks into an actionable cookie message', () => {
  const { formatDownloadError } = require('../lib/download-errors');
  const message = formatDownloadError(
    "ERROR: [youtube] qMWApdv0OIc: Sign in to confirm you're not a bot",
  );

  assert.match(message, /YTDLP_COOKIES_B64/);
  assert.doesNotMatch(message, /Sign in to confirm/);
});

test('distinguishes invalid settings from cookies supplied to yt-dlp', () => {
  const { formatDownloadError } = require('../lib/download-errors');
  const raw = "ERROR: [youtube] Sign in to confirm you're not a bot";
  assert.match(formatDownloadError(raw, 'invalid'), /格式不正確|無法讀取/);
  assert.match(formatDownloadError(raw, 'ready'), /已提供.*仍要求/);
});

test('does not confuse a private video with a server-wide verification failure', () => {
  const { formatDownloadError } = require('../lib/download-errors');
  const raw = 'ERROR: [youtube] Private video. Sign in if you have been granted access to this video. Use --cookies-from-browser';
  assert.match(formatDownloadError(raw, 'ready'), /私人影片/);
  assert.doesNotMatch(formatDownloadError(raw, 'ready'), /YTDLP_COOKIES_B64/);
});

