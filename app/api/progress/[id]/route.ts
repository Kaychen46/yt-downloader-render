/**
 * app/api/progress/[id]/route.ts
 * SSE（Server-Sent Events）即時進度推送 API
 * GET /api/progress/:jobId
 *
 * 使用 SSE 取代輪詢，即時推送下載進度給瀏覽器，減少 HTTP 請求開銷。
 */

import { NextRequest } from 'next/server';
import { jobStore } from '@/lib/store';

export const runtime = 'nodejs';

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const jobId = params.id;
  const job = jobStore.get(jobId);

  if (!job) {
    return new Response('任務不存在', { status: 404 });
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      const sendEvent = (data: object) => {
        try {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(data)}\n\n`)
          );
        } catch {
          // controller 已關閉，忽略
        }
      };

      // 立即送出當前狀態（讓前端馬上同步）
      sendEvent({
        percent: job.progress,
        status: job.status,
        text: job.progressText,
        filename: job.filename,
        error: job.error,
      });

      // 若任務已結束（如重新連線），直接關閉
      if (job.status === 'completed' || job.status === 'failed') {
        controller.close();
        return;
      }

      // 監聽進度事件
      const listener = (data: object) => {
        sendEvent(data);
        const d = data as any;
        if (d.status === 'completed' || d.status === 'failed') {
          jobStore.removeListener(`progress:${jobId}`, listener);
          try { controller.close(); } catch { /* 已關閉 */ }
        }
      };

      jobStore.on(`progress:${jobId}`, listener);

      // 客戶端斷線時清理
      req.signal.addEventListener('abort', () => {
        jobStore.removeListener(`progress:${jobId}`, listener);
        try { controller.close(); } catch { /* 已關閉 */ }
      });
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',  // 禁用 Nginx 緩衝，確保即時推送
    },
  });
}

