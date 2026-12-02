const fs = require('fs');
const os = require('os');
const path = require('path');

// These clients are useful fallbacks when YouTube blocks the normal web client
// on a cloud/datacenter IP. The value can still be overridden in Render.
const DEFAULT_EXTRACTOR_ARGS =
  'youtube:player_client=android_vr';

function getExtractorArgs(env = process.env) {
  return String(env.YTDLP_EXTRACTOR_ARGS || DEFAULT_EXTRACTOR_ARGS).trim();
}

function isNetscapeCookieFile(text) {
  return /^#\s*(?:HTTP Cookie File|Netscape HTTP Cookie File)(?:\r?\n|$)/.test(
    String(text || '').trimStart(),
  );
}

/**
 * Resolve an optional cookie file without ever logging its contents.
 * Render users can provide a Netscape/Mozilla cookie file as base64 in the
 * YTDLP_COOKIES_B64 secret. Local Docker users may instead mount a file and
 * set YTDLP_COOKIES_FILE.
 */
function resolveCookieFile(env = process.env, tempDir = os.tmpdir()) {
  const configuredPath = String(env.YTDLP_COOKIES_FILE || '').trim();
  if (configuredPath) {
    const resolved = path.resolve(configuredPath);
    if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
      // Render Secret Files are mounted read-only. yt-dlp may refresh the
      // Netscape file on exit, so always copy a configured file to a private,
      // writable temp file before passing it to yt-dlp.
      const cookiePath = path.join(tempDir, `yt-dlp-cookies-${process.pid}.txt`);
      fs.copyFileSync(resolved, cookiePath);
      try {
        fs.chmodSync(cookiePath, 0o600);
      } catch {
        // Windows may not support POSIX chmod semantics; the file is still local.
      }
      return cookiePath;
    }
  }

  const encoded = String(env.YTDLP_COOKIES_B64 || '').trim();
  const raw = encoded
    ? Buffer.from(encoded, 'base64').toString('utf8')
    : String(env.YTDLP_COOKIES || '');

  if (!raw.trim() || !isNetscapeCookieFile(raw)) return null;

  const cookiePath = path.join(tempDir, `yt-dlp-cookies-${process.pid}.txt`);
  fs.writeFileSync(cookiePath, raw.replace(/\r?\n/g, '\n'), {
    encoding: 'utf8',
    mode: 0o600,
  });
  try {
    fs.chmodSync(cookiePath, 0o600);
  } catch {
    // Windows may not support POSIX chmod semantics; the file is still local.
  }
  return cookiePath;
}

function getCookieArgs(cookieFile) {
  return cookieFile ? ['--cookies', cookieFile] : [];
}

module.exports = {
  DEFAULT_EXTRACTOR_ARGS,
  getExtractorArgs,
  getCookieArgs,
  isNetscapeCookieFile,
  resolveCookieFile,
};

