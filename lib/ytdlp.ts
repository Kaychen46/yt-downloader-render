/**
 * lib/ytdlp.ts
 * yt-dlp 核心封裝模組
 *
 * 修正項目：
 * F2：getVideoInfo() 加入 stderr 捕捉，失敗時回傳真實錯誤訊息
 * F3：startDownload() 同時監聽 stdout + stderr，確保所有進度都能捕捉
 * F4：修正 webm 格式的 --merge-output-format 被錯誤設為 mp4
 * F8：startDownload() 完成時找到實際輸出檔名並傳給 store
 */

import { spawn, type ChildProcess } from 'child_process';
import path from 'path';
import fs from 'fs';
import { jobStore } from './store';
import { resolveFfmpegPath, resolveYtDlpPath } from './executables';
import { formatDownloadError } from './download-errors';
import { buildFormatArg } from './format-selection';
import {
  getCookieArgs,
  getExtractorArgs,
  resolveCookieFile,
} from './ytdlp-config';

const DOWNLOAD_DIR =
  process.env.DOWNLOAD_DIR ?? path.join(process.cwd(), 'downloads');

// 確保下載目錄存在（啟動時建立）
if (!fs.existsSync(DOWNLOAD_DIR)) {
  fs.mkdirSync(DOWNLOAD_DIR, { recursive: true });
}

/**
 * 解析 yt-dlp 可執行檔的路徑
 * Windows 上 Next.js 的 subprocess 可能繼承不到完整的使用者 PATH，
 * 因此先嘗試已知的安裝位置，再退回到 PATH 中的 yt-dlp
 */
function resolveYtDlp(): string {
  return resolveYtDlpPath();
}

/**
 * 解析 Node.js 可執行檔路徑，供 yt-dlp --js-runtimes 使用
 * yt-dlp 新版本需要 JS runtime 來解析 YouTube 頁面
 */
function resolveNodeJs(): string | null {
  // 優先使用執行中的 Node.js 本身
  if (process.execPath && fs.existsSync(process.execPath)) {
    return process.execPath;
  }
  return null;
}

const YTDLP_BIN = resolveYtDlp();
const NODE_BIN = resolveNodeJs();
const FFMPEG_BIN = resolveFfmpegPath();
const YTDLP_PROXY = process.env.YTDLP_PROXY;
const YTDLP_SOCKET_TIMEOUT = process.env.YTDLP_SOCKET_TIMEOUT ?? '20';
const YTDLP_RETRIES = process.env.YTDLP_RETRIES ?? '3';
// YouTube 近期對部分 web/web_safari 串流啟用 SABR/PO token，
// 會讓影片資訊可以取得，但實際影音 URL 回覆 HTTP 403。
// Android client 對這類影片仍會提供可下載的串流；允許環境變數覆寫，
// 以便遇到需要其他 client 的影片時調整。
const YTDLP_EXTRACTOR_ARGS = getExtractorArgs(process.env);
const YTDLP_COOKIE_FILE = resolveCookieFile(process.env);
const YTDLP_COOKIE_ARGS = getCookieArgs(YTDLP_COOKIE_FILE, YTDLP_EXTRACTOR_ARGS);
const YTDLP_PLUGIN_DIR = process.env.YTDLP_PLUGIN_DIR;
const YTDLP_POT_SCRIPT = process.env.YTDLP_POT_SCRIPT;
const YTDLP_PLUGIN_ARGS = [
  ...(YTDLP_PLUGIN_DIR ? ['--plugin-dirs', YTDLP_PLUGIN_DIR] : []),
  ...(YTDLP_POT_SCRIPT
    ? ['--extractor-args', `youtubepot-bgutilscript:script_path=${YTDLP_POT_SCRIPT}`]
    : []),
];


export interface DownloadRequest {
  url: string;
  format: 'mp4' | 'mp3' | 'webm';
  quality: '360' | '720' | '1080' | 'best';
}

export interface VideoInfo {
  title: string;
  thumbnail: string;
  duration: number;
  uploader: string;
  view_count: number;
  formats: { quality: string; ext: string; filesize?: number }[];
}

// ─── 影片資訊查詢 ─────────────────────────────────────────────────────────────

/**
 * 取得影片元資料（不下載）
 * F2 修正：同時收集 stderr，錯誤時回傳 yt-dlp 的真實訊息
 */
export async function getVideoInfo(url: string): Promise<VideoInfo> {
  return new Promise((resolve, reject) => {
    const args = [
      '--dump-json',
      '--no-playlist',
      '--no-warnings',
    '--socket-timeout', YTDLP_SOCKET_TIMEOUT,
    '--retries', YTDLP_RETRIES,
    '--extractor-args', YTDLP_EXTRACTOR_ARGS,
    ...YTDLP_PLUGIN_ARGS,
    ...YTDLP_COOKIE_ARGS,
    ...(NODE_BIN ? ['--js-runtimes', `node:${NODE_BIN}`] : []),
      ...(YTDLP_PROXY ? ['--proxy', YTDLP_PROXY] : []),
      url,
    ];

    const proc = spawn(YTDLP_BIN, args, { timeout: 30_000 });
    let stdout = '';
    let stderr = '';  // F2：收集 stderr

    proc.stdout.on('data', (chunk: Buffer) => { stdout += chunk.toString(); });
    proc.stderr.on('data', (chunk: Buffer) => { stderr += chunk.toString(); });  // F2

    proc.on('close', (code) => {
      if (code !== 0) {
        // F2：回傳真實錯誤訊息，而非通用的 'yt-dlp failed'
        const errMsg = stderr.trim() || 'yt-dlp 執行失敗，請確認影片連結是否正確';
        return reject(new Error(errMsg));
      }
      try {
        const data = JSON.parse(stdout);
        resolve({
          title: data.title ?? '未知標題',
          thumbnail: data.thumbnail ?? '',
          duration: data.duration ?? 0,
          uploader: data.uploader ?? '未知頻道',
          view_count: data.view_count ?? 0,
          formats: (data.formats ?? [])
            .filter((f: any) => f.vcodec !== 'none' || f.acodec !== 'none')
            .map((f: any) => ({
              quality: f.format_note || f.resolution || '未知',
              ext: f.ext,
              filesize: f.filesize ?? f.filesize_approx,
            })),
        });
      } catch {
        reject(new Error('無法解析影片資訊，請稍後再試'));
      }
    });

    proc.on('error', (err) => {
      if ((err as any).code === 'ENOENT') {
        reject(new Error('找不到 yt-dlp，請確認已安裝並加入 PATH'));
      } else {
        reject(err);
      }
    });
  });
}

// ─── 下載任務 ─────────────────────────────────────────────────────────────────

/**
 * 在 downloads/ 目錄中尋找以 jobId 開頭的已完成檔案
 * F8：用於 complete() 時取得實際輸出檔名
 */
function findOutputFile(jobId: string): string | null {
  try {
    const files = fs.readdirSync(DOWNLOAD_DIR);
    const found = files.find(
      (f) => f.startsWith(jobId) && !f.endsWith('.part') && !f.endsWith('.ytdl')
    );
    return found ?? null;
  } catch {
    return null;
  }
}

/**
 * 清理單一任務留下的未完成暫存檔，避免失敗工作持續佔用磁碟空間。
 */
function cleanupPartialFiles(jobId: string): void {
  try {
    const files = fs.readdirSync(DOWNLOAD_DIR);
    for (const file of files) {
      if (!file.startsWith(`${jobId}.`)) continue;
      if (!file.endsWith('.part') && !file.endsWith('.ytdl')) continue;
      try {
        fs.unlinkSync(path.join(DOWNLOAD_DIR, file));
      } catch {
        // 清理失敗不應覆蓋原始下載錯誤
      }
    }
  } catch {
    // 下載目錄無法讀取時保留原始錯誤資訊
  }
}

/**
 * 等待輸出檔案完成寫入。
 * yt-dlp 結束後，Windows 的檔案 flush/重新命名可能仍需要短暫時間；
 * 在檔案大小穩定前回報 completed 會讓瀏覽器拿到 0 bytes 或不完整檔案。
 */
async function waitForStableFile(filePath: string, timeoutMs = 30_000): Promise<fs.Stats> {
  const deadline = Date.now() + timeoutMs;
  let previousSize = -1;
  let stableReads = 0;

  while (Date.now() < deadline) {
    try {
      const stat = fs.statSync(filePath);
      if (stat.isFile() && stat.size > 0) {
        if (stat.size === previousSize) {
          stableReads += 1;
          if (stableReads >= 2) return stat;
        } else {
          previousSize = stat.size;
          stableReads = 0;
        }
      }
    } catch {
      // 檔案尚未建立完成，繼續等待
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  throw new Error('輸出檔案仍在寫入或大小為 0，請稍後再試。');
}

/**
 * 啟動下載任務（非同步，透過 jobStore 追蹤進度）
 *
 * F3：同時監聽 stdout 與 stderr，確保所有進度輸出都能捕捉
 * F4：修正 webm 的 --merge-output-format
 * F8：完成時找到實際輸出檔名並傳給 jobStore.complete()
 */
export function startDownload(
  jobId: string,
  opts: DownloadRequest
): ChildProcess {
  const outputTemplate = path.join(DOWNLOAD_DIR, `${jobId}.%(ext)s`);

  // F4 修正：webm 使用正確的 merge 格式
  const mergeFormat =
    opts.format === 'mp3' ? 'mp3'
    : opts.format === 'webm' ? 'webm'
    : 'mp4';

  const args = [
    '--no-playlist',
    '--restrict-filenames',
    '--newline',
    '--socket-timeout', YTDLP_SOCKET_TIMEOUT,
    '--retries', YTDLP_RETRIES,
    '--fragment-retries', YTDLP_RETRIES,
    '--extractor-args', YTDLP_EXTRACTOR_ARGS,
    ...YTDLP_PLUGIN_ARGS,
    ...YTDLP_COOKIE_ARGS,
    '--progress-template',
    'download:%(progress._percent_str)s %(progress._speed_str)s %(progress._eta_str)s',
    // yt-dlp 新版需要 JS runtime 來解析 YouTube 頁面
    // 若找到 Node.js 則指定使用，避免 WARNING 並提升相容性
    ...(NODE_BIN ? ['--js-runtimes', `node:${NODE_BIN}`] : []),
    ...(FFMPEG_BIN ? ['--ffmpeg-location', FFMPEG_BIN] : []),
    ...(YTDLP_PROXY ? ['--proxy', YTDLP_PROXY] : []),
    '-f', buildFormatArg(opts.format, opts.quality),
    '-o', outputTemplate,
    ...(opts.format === 'mp3'
      ? ['--extract-audio', '--audio-format', 'mp3', '--audio-quality', '0']
      : []),
    // MP3 是抽取/轉檔格式，不是 yt-dlp 的影音合併格式；傳入 mp3 會直接報錯。
    ...(opts.format === 'mp3'
      ? []
      : ['--merge-output-format', mergeFormat]),
    '--max-filesize', '2G',
    opts.url,
  ];

  const proc = spawn(YTDLP_BIN, args, { timeout: 600_000 });

  // 標記任務為正式下載中
  jobStore.startDownloading(jobId);

  // F3：進度解析函式，同時用於 stdout 和 stderr
  let stderrBuffer = '';
  const handleProgressData = (data: Buffer) => {
    const chunk = data.toString();
    const lines = chunk.trim().split('\n');
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;

      const percentMatch = trimmed.match(/([\d.]+)%/);
      if (percentMatch) {
        const percent = Math.min(parseFloat(percentMatch[1]), 100);
        jobStore.updateProgress(jobId, percent, trimmed);
      }
    }
  };

  const handleStderr = (data: Buffer) => {
    const chunk = data.toString();
    stderrBuffer += chunk;
    handleProgressData(data);  // stderr 也可能包含進度
  };

  proc.stdout.on('data', handleProgressData);
  proc.stderr.on('data', handleStderr);

  proc.on('close', async (code) => {
    if (code === 0) {
      const filename = findOutputFile(jobId);
      if (!filename) {
        cleanupPartialFiles(jobId);
        jobStore.fail(jobId, 'yt-dlp 已結束，但找不到實際輸出檔案，請確認 ffmpeg、磁碟權限與剩餘空間。');
        return;
      }

      try {
        await waitForStableFile(path.join(DOWNLOAD_DIR, filename));
      } catch (error) {
        cleanupPartialFiles(jobId);
        jobStore.fail(
          jobId,
          error instanceof Error
            ? error.message
            : 'yt-dlp 已結束，但輸出檔案無法讀取。'
        );
        return;
      }

      jobStore.complete(jobId, filename);
    } else {
      // 回傳真實錯誤訊息（包含 stderr 內容）
      const errDetail = stderrBuffer.trim().split('\n').pop()?.trim() || '';
      cleanupPartialFiles(jobId);
      jobStore.fail(jobId, formatDownloadError(errDetail || `yt-dlp 結束碼：${code}`));
    }
  });

  proc.on('error', (err) => {
    if ((err as any).code === 'ENOENT') {
      cleanupPartialFiles(jobId);
      jobStore.fail(jobId, '找不到 yt-dlp，請確認已安裝');
    } else {
      cleanupPartialFiles(jobId);
      jobStore.fail(jobId, formatDownloadError(err.message));
    }
  });

  return proc;
}

