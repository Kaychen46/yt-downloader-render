/**
 * app/api/info/route.ts
 * 取得 YouTube 影片元資料 API
 * POST /api/info
 */

import { NextRequest, NextResponse } from 'next/server';
import { getVideoInfo } from '@/lib/ytdlp';
import { validateYouTubeURL } from '@/lib/validators';
import { formatDownloadError } from '@/lib/download-errors';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { url } = body;

    if (!url || typeof url !== 'string') {
      return NextResponse.json(
        { error: '請提供 YouTube 影片網址' },
        { status: 400 }
      );
    }

    if (!validateYouTubeURL(url)) {
      return NextResponse.json(
        { error: '無效的 YouTube 網址，請確認格式是否正確' },
        { status: 400 }
      );
    }

    const info = await getVideoInfo(url);
    return NextResponse.json(info);
  } catch (error: any) {
    console.error('[/api/info] error:', error);
    return NextResponse.json(
      { error: formatDownloadError(error.message || '無法取得影片資訊，請稍後再試') },
      { status: 500 }
    );
  }
}

