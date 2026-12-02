const fs = require('fs');
const os = require('os');
const path = require('path');

const DEFAULT_EXTRACTOR_ARGS = 'youtube:player_client=mweb';
// See yt-dlp's INNERTUBE_CLIENTS definitions in extractor/youtube/_base.py.
const COOKIE_UNSUPPORTED_CLIENTS = new Set(['android', 'android_vr', 'ios']);
const PLAYER_CLIENT_ARG = /(^youtube:|;)\s*player[_-]client\s*=\s*([^;]+)/i;

function getExtractorArgs(env = process.env, hasCookieFile = false) {
  const args = String(env.YTDLP_EXTRACTOR_ARGS || '').trim() || DEFAULT_EXTRACTOR_ARGS;
  if (!hasCookieFile || acceptsCookies(args)) return args;

  // Older Render services can still have an override from a previous deploy.
  return args.replace(PLAYER_CLIENT_ARG, '$1player-client=mweb');
}

function acceptsCookies(extractorArgs) {
  const clients = extractorArgs.match(PLAYER_CLIENT_ARG)?.[2]
    .toLowerCase().split(/[+,]/).map((client) => client.trim()).filter(Boolean) ?? [];
  return clients.length === 0 || clients.some((client) => !COOKIE_UNSUPPORTED_CLIENTS.has(client));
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
  let raw = '';
  if (configuredPath) {
    try {
      raw = fs.readFileSync(configuredPath, 'utf8');
    } catch (error) {
      if (error.code !== 'ENOENT') return null;
    }
  }

  if (!raw) {
    const encoded = String(env.YTDLP_COOKIES_B64 || '').trim();
    raw = encoded ? Buffer.from(encoded, 'base64').toString('utf8') : String(env.YTDLP_COOKIES || '');
  }
  if (!isNetscapeCookieFile(raw)) return null;

  // yt-dlp can rewrite its cookie file on exit. Give each process its own copy.
  const cookieDir = fs.mkdtempSync(path.join(tempDir, 'yt-dlp-cookies-'));
  const cookiePath = path.join(cookieDir, 'cookies.txt');
  try {
    fs.writeFileSync(cookiePath, raw.trimStart().replace(/\r\n/g, '\n'), {
      encoding: 'utf8',
      mode: 0o600,
      flag: 'wx',
    });
  } catch {
    removeCookieFile(cookiePath);
    return null;
  }
  return cookiePath;
}

function removeCookieFile(cookiePath) {
  if (!cookiePath) return;
  try {
    fs.rmSync(cookiePath, { force: true });
    fs.rmdirSync(path.dirname(cookiePath));
  } catch {
    console.warn('Unable to remove a temporary yt-dlp cookie file');
  }
}

function hasCookieConfiguration(env = process.env) {
  return [env.YTDLP_COOKIES_FILE, env.YTDLP_COOKIES_B64, env.YTDLP_COOKIES]
    .some((value) => Boolean(String(value || '').trim()));
}

function getCookieArgs(cookieFile, extractorArgs = '') {
  return cookieFile && acceptsCookies(extractorArgs) ? ['--cookies', cookieFile] : [];
}

module.exports = {
  DEFAULT_EXTRACTOR_ARGS,
  getExtractorArgs,
  hasCookieConfiguration,
  getCookieArgs,
  isNetscapeCookieFile,
  removeCookieFile,
  resolveCookieFile,
};

