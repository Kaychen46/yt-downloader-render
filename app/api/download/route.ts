/**
 * app/api/download/route.ts
 * 啟動下載任務 API
 * POST /api/download
 */

import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { startDownload } from '@/lib/ytdlp';
import { jobStore } from '@/lib/store';
import { validateYouTubeURL } from '@/lib/validators';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { url, format = 'mp4', quality = '720' } = body;

    // 驗證 URL
    if (!url || typeof url !== 'string') {
      return NextResponse.json(
        { error: '請提供 YouTube 影片網址' },
        { status: 400 }
      );
    }

    if (!validateYouTubeURL(url)) {
      return NextResponse.json(
        { error: '無效的 YouTube 網址' },
        { status: 400 }
      );
    }

    // 驗證格式參數
    const validFormats = ['mp4', 'mp3', 'webm'];
    const validQualities = ['360', '720', '1080', 'best'];

    if (!validFormats.includes(format)) {
      return NextResponse.json(
        { error: `不支援的格式：${format}` },
        { status: 400 }
      );
    }

    if (!validQualities.includes(quality)) {
      return NextResponse.json(
        { error: `不支援的畫質：${quality}` },
        { status: 400 }
      );
    }

    // 建立任務並啟動下載
    const jobId = randomUUID();
    jobStore.create(jobId);          // status: 'pending'
    startDownload(jobId, { url, format, quality });  // 非同步啟動

    return NextResponse.json({ jobId });
  } catch (error: any) {
    console.error('[/api/download] error:', error);
    return NextResponse.json(
      { error: error.message || '下載啟動失敗，請稍後再試' },
      { status: 500 }
    );
  }
}

