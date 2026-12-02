const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const dockerfile = fs.readFileSync(path.join(__dirname, '..', 'Dockerfile'), 'utf8');
const renderYaml = fs.readFileSync(path.join(__dirname, '..', 'render.yaml'), 'utf8');

test('Render Dockerfile downloads the standalone Linux yt-dlp binary', () => {
  assert.match(dockerfile, /releases\/latest\/download\/yt-dlp_linux/);
  assert.doesNotMatch(dockerfile, /releases\/latest\/download\/yt-dlp"/);
});

test('Render Docker build keeps dev dependencies available for Next.js compilation', () => {
  assert.match(dockerfile, /pnpm install --frozen-lockfile --prod=false/);
  assert.match(dockerfile, /NODE_ENV=production npm run build/);
});

test('Render uses a cookie-compatible client with a PO token provider', () => {
  assert.match(renderYaml, /player_client=mweb/);
  assert.match(dockerfile, /bgutil-ytdlp-pot-provider/);
  assert.match(dockerfile, /YTDLP_PLUGIN_DIR/);
  assert.match(renderYaml, /YTDLP_COOKIES_B64/);
});

