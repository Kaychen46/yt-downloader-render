const test = require('node:test');
const assert = require('node:assert/strict');

const { buildFormatArg } = require('../lib/format-selection');

test('uses a progressive fallback when MP3 has no standalone audio format', () => {
  assert.equal(
    buildFormatArg('mp3', '720'),
    'bestaudio/best[height<=720]/best',
  );
});

test('keeps the requested height for MP4 downloads', () => {
  assert.equal(
    buildFormatArg('mp4', '720'),
    'bestvideo[height<=720]+bestaudio/best[height<=720]',
  );
});

