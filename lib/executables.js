const fs = require('fs');
const path = require('path');

function defaultFfmpegCandidates(env = process.env, cwd = process.cwd()) {
  const candidates = [
    path.join(cwd, 'tools', 'ffmpeg.exe'),
    path.join(cwd, 'bin', 'ffmpeg.exe'),
  ];

  if (env.LOCALAPPDATA) {
    candidates.push(
      path.join(env.LOCALAPPDATA, 'ffmpeg', 'bin', 'ffmpeg.exe'),
      path.join(env.LOCALAPPDATA, 'Programs', 'ffmpeg', 'bin', 'ffmpeg.exe'),
      path.join(
        env.LOCALAPPDATA,
        'quickwork',
        'agent',
        '_internal',
        'vendor',
        'ffmpeg',
        'win32-x64',
        'ffmpeg.exe',
      ),
    );
  }

  return candidates;
}

function resolveFfmpegPath(options = {}) {
  const env = options.env ?? process.env;
  const exists = options.exists ?? fs.existsSync;
  const platform = options.platform ?? process.platform;
  const cwd = options.cwd ?? process.cwd();
  const candidates = options.candidates ?? defaultFfmpegCandidates(env, cwd);

  if (env.FFMPEG_PATH && exists(env.FFMPEG_PATH)) return env.FFMPEG_PATH;
  if (platform === 'win32') {
    const discovered = candidates.find((candidate) => exists(candidate));
    if (discovered) return discovered;
  }
  return null;
}

function resolveYtDlpPath(options = {}) {
  const env = options.env ?? process.env;
  const exists = options.exists ?? fs.existsSync;
  const cwd = options.cwd ?? process.cwd();
  const candidates = options.candidates ?? [
    path.join(cwd, 'tools', 'yt-dlp.exe'),
    path.join(cwd, 'bin', 'yt-dlp.exe'),
    env.LOCALAPPDATA && path.join(env.LOCALAPPDATA, 'yt-dlp', 'yt-dlp.exe'),
    env.LOCALAPPDATA && path.join(env.LOCALAPPDATA, 'Microsoft', 'WinGet', 'Links', 'yt-dlp.exe'),
  ].filter(Boolean);

  if (env.YTDLP_PATH && exists(env.YTDLP_PATH)) return env.YTDLP_PATH;
  return candidates.find((candidate) => exists(candidate)) ?? 'yt-dlp';
}

module.exports = { resolveFfmpegPath, resolveYtDlpPath };

