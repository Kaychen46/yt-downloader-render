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

test('uses a cookie-compatible client for an existing legacy override when cookies are available', () => {
  const env = { YTDLP_EXTRACTOR_ARGS: 'youtube:player-client=android_vr,ios;lang=zh-TW' };
  assert.equal(getExtractorArgs(env, false), env.YTDLP_EXTRACTOR_ARGS);
  const args = getExtractorArgs(env, true);
  assert.equal(args, 'youtube:player-client=mweb;lang=zh-TW');
  assert.deepEqual(getCookieArgs('cookies.txt', args), ['--cookies', 'cookies.txt']);
});

test('gives concurrent processes separate cookie files and leaves the original alone', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'yt-dlp-cookie-isolation-'));
  const source = path.join(root, 'source.txt');
  const contents = '# Netscape HTTP Cookie File\n.youtube.com\tTRUE\t/\tFALSE\t0\tSID\ttest\n';
  try {
    fs.writeFileSync(source, contents);
    const env = { YTDLP_COOKIES_FILE: source };
    const a = resolveCookieFile(env, root);
    const b = resolveCookieFile(env, root);
    assert.notEqual(a, b);
    fs.writeFileSync(a, 'modified by yt-dlp');
    assert.equal(fs.readFileSync(b, 'utf8'), contents);
    assert.equal(fs.readFileSync(source, 'utf8'), contents);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('rejects a mounted file without a Netscape cookie header', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'yt-dlp-cookie-invalid-'));
  const source = path.join(root, 'source.txt');
  try {
    fs.writeFileSync(source, 'bad file');
    assert.equal(resolveCookieFile({ YTDLP_COOKIES_FILE: source }, root), null);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

