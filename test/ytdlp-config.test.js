const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const {
  DEFAULT_EXTRACTOR_ARGS,
  getCookieArgs,
  getExtractorArgs,
  resolveCookieFile,
} = require('../lib/ytdlp-config');

test('uses anti-bot fallback clients by default', () => {
  assert.equal(getExtractorArgs({}), DEFAULT_EXTRACTOR_ARGS);
  assert.match(DEFAULT_EXTRACTOR_ARGS, /mweb/);
});

test('turns a Netscape cookie secret into a private temporary file', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'yt-dlp-config-'));
  const cookieText = '# Netscape HTTP Cookie File\n.youtube.com\tTRUE\t/\tFALSE\t0\tSID\ttest\n';

  try {
    const cookieFile = resolveCookieFile(
      { YTDLP_COOKIES_B64: Buffer.from(cookieText, 'utf8').toString('base64') },
      tempDir,
    );
    assert.ok(cookieFile);
    assert.deepEqual(getCookieArgs(cookieFile), ['--cookies', cookieFile]);
    assert.equal(fs.readFileSync(cookieFile, 'utf8'), cookieText);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('does not pass cookies to android_vr because that client rejects cookies', () => {
  assert.deepEqual(
    getCookieArgs('/tmp/youtube-cookies.txt', 'youtube:player_client=android_vr'),
    [],
  );
});

test('copies a configured read-only cookie file to a writable temporary file', () => {
  const sourceDir = fs.mkdtempSync(path.join(os.tmpdir(), 'yt-dlp-cookie-source-'));
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'yt-dlp-cookie-temp-'));
  const sourcePath = path.join(sourceDir, 'youtube-cookies.txt');
  const cookieText = '# Netscape HTTP Cookie File\n.youtube.com\tTRUE\t/\tFALSE\t0\tSID\ttest\n';

  try {
    fs.writeFileSync(sourcePath, cookieText, 'utf8');
    const cookieFile = resolveCookieFile({ YTDLP_COOKIES_FILE: sourcePath }, tempDir);
    assert.ok(cookieFile);
    assert.notEqual(cookieFile, sourcePath);
    assert.equal(fs.readFileSync(cookieFile, 'utf8'), cookieText);
  } finally {
    fs.rmSync(sourceDir, { recursive: true, force: true });
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('ignores invalid cookie content instead of sending it to yt-dlp', () => {
  assert.equal(
    resolveCookieFile({ YTDLP_COOKIES_B64: Buffer.from('not a cookie file').toString('base64') }),
    null,
  );
});

