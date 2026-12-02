'use client';

import { useState, useCallback, useRef } from 'react';

// ─── 型別定義 ─────────────────────────────────────────────────────────────────

interface VideoInfo {
  title: string;
  thumbnail: string;
  duration: number;
  uploader: string;
  view_count: number;
}

type Format = 'mp4' | 'mp3' | 'webm';
type Quality = '360' | '720' | '1080' | 'best';
type Status =
  | 'idle'
  | 'fetching'
  | 'ready'
  | 'downloading'
  | 'completed'
  | 'error';

// ─── 工具函式 ─────────────────────────────────────────────────────────────────

function formatDuration(seconds: number): string {
  if (!seconds) return '--:--';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function formatViewCount(count: number): string {
  if (!count) return '';
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M 次觀看`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(0)}K 次觀看`;
  return `${count} 次觀看`;
}

// ─── 主元件 ──────────────────────────────────────────────────────────────────

export function DownloadForm() {
  const [url, setUrl] = useState('');
  const [format, setFormat] = useState<Format>('mp4');
  const [quality, setQuality] = useState<Quality>('720');
  const [status, setStatus] = useState<Status>('idle');
  const [progress, setProgress] = useState(0);
  const [progressText, setProgressText] = useState('');
  const [videoInfo, setVideoInfo] = useState<VideoInfo | null>(null);
  const [error, setError] = useState('');
  const [jobId, setJobId] = useState<string | null>(null);  // F10：追蹤 jobId

  const sseRef = useRef<EventSource | null>(null);

  const resetState = () => {
    setStatus('idle');
    setProgress(0);
    setProgressText('');
    setVideoInfo(null);
    setError('');
    setJobId(null);
    if (sseRef.current) {
      sseRef.current.close();
      sseRef.current = null;
    }
  };

  // ─── 取得影片資訊 ────────────────────────────────────────────────────────

  const fetchInfo = useCallback(async () => {
    if (!url.trim()) return;
    setStatus('fetching');
    setError('');
    setVideoInfo(null);
    setJobId(null);

    try {
      const res = await fetch('/api/info', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: url.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? '無法取得影片資訊');
      setVideoInfo(data);
      setStatus('ready');
    } catch (e: any) {
      setError(e.message);
      setStatus('error');
    }
  }, [url]);

  const handleUrlKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') fetchInfo();
  };

  // ─── 開始下載 ────────────────────────────────────────────────────────────

  const startDownload = useCallback(async () => {
    setStatus('downloading');
    setProgress(0);
    setProgressText('正在初始化...');
    setError('');
    setJobId(null);

    // 關閉舊的 SSE 連線
    if (sseRef.current) {
      sseRef.current.close();
      sseRef.current = null;
    }

    try {
      const res = await fetch('/api/download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: url.trim(), format, quality }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? '下載啟動失敗');

      const id = data.jobId as string;
      setJobId(id);  // F10：儲存 jobId 供後續下載連結使用

      // 連接 SSE 進度串流
      const sse = new EventSource(`/api/progress/${id}`);
      sseRef.current = sse;

      sse.onmessage = (event) => {
        try {
          const d = JSON.parse(event.data);
          setProgress(d.percent ?? 0);
          if (d.text) setProgressText(d.text);

          if (d.status === 'completed') {
            setProgress(100);
            setProgressText('下載完成！');
            setStatus('completed');
            sse.close();
            sseRef.current = null;
          } else if (d.status === 'failed') {
            setError(d.error ?? '下載失敗，請稍後再試');
            setStatus('error');
            sse.close();
            sseRef.current = null;
          }
        } catch {
          // JSON 解析失敗時忽略
        }
      };

      sse.onerror = () => {
        // EventSource 會在伺服器於 completed/failed 後關閉串流時觸發 error。
        // 若這條 SSE 已不是目前任務的連線，代表狀態已由 onmessage 處理，不能再覆寫成錯誤。
        if (sseRef.current !== sse) return;
        setError('下載進度連線中斷，請重新整理頁面後再試');
        setStatus('error');
        sse.close();
        sseRef.current = null;
      };
    } catch (e: any) {
      setError(e.message);
      setStatus('error');
    }
  }, [url, format, quality, status]);

  // ─── 重置（再下一個）────────────────────────────────────────────────────

  const handleReset = () => {
    resetState();
    setUrl('');
  };

  // ─── 渲染 ────────────────────────────────────────────────────────────────

  return (
    <div className="w-full max-w-xl mx-auto animate-fade-in">

      {/* ── 卡片主體 ── */}
      <div className="glass-card p-8 space-y-6">

        {/* 標題 */}
        <div className="text-center space-y-1">
          <h1 className="text-3xl font-bold text-white tracking-tight">
            🎬 YT Downloader
          </h1>
          <p className="text-sm text-gray-400">
            個人學習用途 · 支援 MP4 / MP3 / WebM
          </p>
        </div>

        {/* ── URL 輸入區 ── */}
        <div className="space-y-2">
          <label className="text-xs font-medium text-gray-400 uppercase tracking-wider">
            YouTube 影片網址
          </label>
          <div className="flex gap-2">
            <input
              id="youtube-url-input"
              type="url"
              placeholder="https://www.youtube.com/watch?v=..."
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={handleUrlKeyDown}
              disabled={status === 'fetching' || status === 'downloading'}
              className="input-field flex-1"
            />
            <button
              id="fetch-info-btn"
              onClick={fetchInfo}
              disabled={!url.trim() || status === 'fetching' || status === 'downloading'}
              className="btn-secondary px-4 whitespace-nowrap"
              title="取得影片資訊"
            >
              {status === 'fetching' ? (
                <span className="spin inline-block">⏳</span>
              ) : (
                '🔍'
              )}
            </button>
          </div>
        </div>

        {/* ── 影片資訊預覽 ── */}
        {videoInfo && (
          <div className="animate-slide-up rounded-xl overflow-hidden"
               style={{ background: 'rgba(0,0,0,0.25)', border: '1px solid rgba(255,255,255,0.08)' }}>
            <div className="flex gap-4 p-4">
              {videoInfo.thumbnail && (
                <img
                  src={videoInfo.thumbnail}
                  alt={videoInfo.title}
                  className="w-28 h-20 object-cover rounded-lg flex-shrink-0"
                  onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                />
              )}
              <div className="flex-1 min-w-0 space-y-1.5">
                <p className="text-white font-semibold text-sm leading-snug line-clamp-2">
                  {videoInfo.title}
                </p>
                <div className="flex flex-wrap gap-x-3 gap-y-0.5">
                  <span className="text-xs text-gray-400">{videoInfo.uploader}</span>
                  {videoInfo.duration > 0 && (
                    <span className="text-xs text-gray-500">⏱ {formatDuration(videoInfo.duration)}</span>
                  )}
                  {videoInfo.view_count > 0 && (
                    <span className="text-xs text-gray-500">👁 {formatViewCount(videoInfo.view_count)}</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── 格式與畫質選擇 ── */}
        {(status === 'ready' || status === 'downloading' || status === 'completed') && (
          <div className="grid grid-cols-2 gap-3 animate-slide-up">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-gray-400 uppercase tracking-wider">
                格式
              </label>
              <select
                id="format-select"
                value={format}
                onChange={(e) => setFormat(e.target.value as Format)}
                disabled={status === 'downloading' || status === 'completed'}
                className="select-field"
              >
                <option value="mp4">🎥 MP4 影片</option>
                <option value="mp3">🎵 MP3 音訊</option>
                <option value="webm">📹 WebM 影片</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-gray-400 uppercase tracking-wider">
                畫質
              </label>
              <select
                id="quality-select"
                value={quality}
                onChange={(e) => setQuality(e.target.value as Quality)}
                disabled={format === 'mp3' || status === 'downloading' || status === 'completed'}
                className="select-field"
              >
                <option value="360">360p</option>
                <option value="720">720p HD</option>
                <option value="1080">1080p FHD</option>
                <option value="best">最高畫質</option>
              </select>
            </div>
          </div>
        )}

        {/* ── 下載按鈕 ── */}
        {status === 'ready' && (
          <button
            id="start-download-btn"
            onClick={startDownload}
            className="btn-primary w-full animate-slide-up"
          >
            ⬇️ 開始下載
          </button>
        )}

        {/* ── 下載進度區 ── */}
        {status === 'downloading' && (
          <div className="space-y-3 animate-fade-in">
            <div className="flex items-center justify-between">
              <span className="badge-downloading">
                <span className="spin inline-block w-3 h-3 border border-indigo-400 border-t-transparent rounded-full" />
                下載中
              </span>
              <span className="text-white font-bold text-lg tabular-nums">
                {progress.toFixed(1)}%
              </span>
            </div>
            <div className="progress-bar-track">
              <div
                className="progress-bar-fill"
                style={{ width: `${progress}%` }}
              />
            </div>
            {progressText && (
              <p className="text-xs text-gray-500 font-mono truncate">
                {progressText}
              </p>
            )}
          </div>
        )}

        {/* ── 完成狀態 ── */}
        {status === 'completed' && jobId && (
          <div className="space-y-3 animate-slide-up">
            <div className="flex items-center gap-2 p-3 rounded-xl"
                 style={{ background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.2)' }}>
              <span className="text-2xl">✅</span>
              <div>
                <p className="text-green-400 font-semibold text-sm">下載完成！</p>
                <p className="text-gray-400 text-xs">檔案已準備好，點擊下方按鈕儲存</p>
              </div>
            </div>

            {/* F10：儲存到電腦按鈕 */}
            <a
              id="save-to-computer-btn"
              href={`/api/files/${jobId}`}
              download
              className="btn-success w-full no-underline"
            >
              ⬇️ 儲存到電腦
            </a>

            <button
              id="download-another-btn"
              onClick={handleReset}
              className="btn-secondary w-full text-sm"
            >
              🔄 下載另一個影片
            </button>
          </div>
        )}

        {/* ── 錯誤狀態 ── */}
        {status === 'error' && error && (
          <div className="animate-slide-up space-y-3">
            <div className="p-4 rounded-xl"
                 style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)' }}>
              <div className="flex items-start gap-2">
                <span className="text-xl flex-shrink-0">❌</span>
                <div>
                  <p className="text-red-400 font-semibold text-sm mb-1">發生錯誤</p>
                  <p className="text-gray-300 text-xs leading-relaxed">{error}</p>
                </div>
              </div>
            </div>
            <button
              id="retry-btn"
              onClick={videoInfo ? () => setStatus('ready') : fetchInfo}
              disabled={!url.trim()}
              className="btn-secondary w-full text-sm"
            >
              🔄 重試
            </button>
          </div>
        )}

      </div>

      {/* ── 底部說明 ── */}
      <p className="text-center text-xs text-gray-600 mt-4">
        僅供個人學習用途 · 請勿下載受版權保護的內容
      </p>
    </div>
  );
}

