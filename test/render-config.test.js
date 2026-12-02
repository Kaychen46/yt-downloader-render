const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const dockerfile = fs.readFileSync(path.join(__dirname, '..', 'Dockerfile'), 'utf8');

test('Render Dockerfile downloads the standalone Linux yt-dlp binary', () => {
  assert.match(dockerfile, /releases\/latest\/download\/yt-dlp_linux/);
  assert.doesNotMatch(dockerfile, /releases\/latest\/download\/yt-dlp"/);
});

test('Render Docker build keeps dev dependencies available for Next.js compilation', () => {
  assert.match(dockerfile, /pnpm install --frozen-lockfile --prod=false/);
  assert.match(dockerfile, /NODE_ENV=development npm run build/);
});

