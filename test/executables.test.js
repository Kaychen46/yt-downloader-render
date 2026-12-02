const test = require('node:test');
const assert = require('node:assert/strict');

test('resolves ffmpeg from an existing Windows application candidate when PATH is empty', () => {
  const { resolveFfmpegPath } = require('../lib/executables');
  const candidate = 'C:\\Apps\\vendor\\ffmpeg.exe';

  assert.equal(
    resolveFfmpegPath({
      env: {},
      platform: 'win32',
      candidates: [candidate],
      exists: (file) => file === candidate,
    }),
    candidate,
  );
});

test('honors an explicit FFMPEG_PATH before discovered candidates', () => {
  const { resolveFfmpegPath } = require('../lib/executables');
  const configured = 'D:\\Tools\\ffmpeg.exe';

  assert.equal(
    resolveFfmpegPath({
      env: { FFMPEG_PATH: configured },
      platform: 'win32',
      candidates: ['C:\\Apps\\vendor\\ffmpeg.exe'],
      exists: (file) => file === configured,
    }),
    configured,
  );
});

test('resolves project-local yt-dlp before falling back to PATH', () => {
  const { resolveYtDlpPath } = require('../lib/executables');
  const localTool = 'C:\\project\\tools\\yt-dlp.exe';

  assert.equal(
    resolveYtDlpPath({
      env: {},
      cwd: 'C:\\project',
      candidates: [localTool],
      exists: (file) => file === localTool,
    }),
    localTool,
  );
});

