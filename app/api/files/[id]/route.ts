/**
 * app/api/files/[id]/route.ts
 * 檔案下載 API — 補齊原架構文件的最關鍵缺漏（F9）
 * GET /api/files/:jobId
 *
 * 讓使用者可以從瀏覽器直接下載已完成的影片/音訊檔案。
 * 使用串流回傳，避免大檔案佔用過多伺服器記憶體。
 */

import { NextRequest, NextResponse } from 'next/server';
import { jobStore } from '@/lib/store';
import path from 'path';
import fs from 'fs';

export const runtime = 'nodejs';

const DOWNLOAD_DIR =
  process.env.DOWNLOAD_DIR ?? path.join(process.cwd(), 'downloads');

const MIME_MAP: Record<string, string> = {
  mp4: 'video/mp4',
  mp3: 'audio/mpeg',
  webm: 'video/webm',
  m4a: 'audio/mp4',
  ogg: 'audio/ogg',
  mkv: 'video/x-matroska',
};

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const jobId = params.id;

  // 1. 確認任務存在
  const job = jobStore.get(jobId);
  if (!job) {
    return NextResponse.json({ error: '任務不存在' }, { status: 404 });
  }

  // 2. 確認任務已完成
  if (job.status !== 'completed') {
    return NextResponse.json(
      { error: `任務尚未完成（目前狀態：${job.status}）` },
      { status: 400 }
    );
  }

  // 3. 確認有 filename
  if (!job.filename) {
    return NextResponse.json(
      { error: '找不到下載檔案名稱，可能已被清理' },
      { status: 404 }
    );
  }

  // 4. 確認實體檔案存在
  const filePath = path.join(DOWNLOAD_DIR, job.filename);
  if (!fs.existsSync(filePath)) {
    return NextResponse.json(
      { error: '檔案不存在或已被自動清理（超過 1 小時）' },
      { status: 404 }
    );
  }

  // 5. 以 ReadableStream 串流回傳，避免大檔案佔用記憶體
  const stat = fs.statSync(filePath);
  const ext = path.extname(job.filename).slice(1).toLowerCase();
  const mimeType = MIME_MAP[ext] ?? 'application/octet-stream';

  // 使用 Node.js 的 fs.createReadStream 串流傳輸
  const fileStream = fs.createReadStream(filePath);
  const nodeStream = new ReadableStream({
    start(controller) {
      fileStream.on('data', (chunk) => {
        controller.enqueue(
          chunk instanceof Buffer ? chunk : Buffer.from(chunk)
        );
      });
      fileStream.on('end', () => controller.close());
      fileStream.on('error', (err) => controller.error(err));
    },
    cancel() {
      fileStream.destroy();
    },
  });

  return new Response(nodeStream, {
    headers: {
      'Content-Type': mimeType,
      // attachment 觸發瀏覽器另存新檔對話框
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(job.filename)}`,
      'Content-Length': String(stat.size),
      'Cache-Control': 'no-cache',
    },
  });
}

