/**
 * lib/store.ts
 * In-Memory Job Store — 輕量型記憶體任務管理器
 *
 * 修正項目：
 * F5：create() 初始 status 改為 'pending'（語義正確，尚未開始下載）
 * F6：complete() 加入 filename 參數並賦值至 Job
 * F7：cleanup() 同步清除磁碟實體檔案，防止無限累積
 */

import { EventEmitter } from 'events';
import fs from 'fs/promises';
import path from 'path';

export interface Job {
  id: string;
  status: 'pending' | 'downloading' | 'completed' | 'failed';
  progress: number;
  progressText: string;
  filename?: string;  // F6：由 complete() 賦值
  error?: string;
  logs: string[];
  createdAt: number;
}

export interface ProgressEvent {
  percent: number;
  status: Job['status'];
  text?: string;
  filename?: string;
  error?: string;
}

class JobStore extends EventEmitter {
  private jobs = new Map<string, Job>();

  /**
   * 建立新任務
   * F5：初始 status 為 'pending'，startDownloading() 後才改為 'downloading'
   */
  create(id: string): Job {
    const job: Job = {
      id,
      status: 'pending',  // F5 修正
      progress: 0,
      progressText: '',
      logs: [],
      createdAt: Date.now(),
    };
    this.jobs.set(id, job);
    return job;
  }

  get(id: string): Job | undefined {
    return this.jobs.get(id);
  }

  /** 標記任務正式開始下載（spawn 成功後呼叫）*/
  startDownloading(id: string) {
    const job = this.jobs.get(id);
    if (!job) return;
    job.status = 'downloading';
    this.emit(`progress:${id}`, {
      percent: 0,
      status: 'downloading',
    } satisfies ProgressEvent);
  }

  updateProgress(id: string, percent: number, text: string) {
    const job = this.jobs.get(id);
    if (!job) return;
    job.progress = percent;
    job.progressText = text;
    job.logs.push(text);
    this.emit(`progress:${id}`, {
      percent,
      text,
      status: 'downloading',
    } satisfies ProgressEvent);
  }

  /**
   * 標記任務完成
   * F6：接收 filename 並儲存，讓後續的 /api/files/[id] 可以找到實體檔案
   */
  complete(id: string, filename: string) {
    const job = this.jobs.get(id);
    if (!job) return;
    job.status = 'completed';
    job.progress = 100;
    job.filename = filename;  // F6 修正
    this.emit(`progress:${id}`, {
      percent: 100,
      status: 'completed',
      filename,
    } satisfies ProgressEvent);
  }

  fail(id: string, error: string) {
    const job = this.jobs.get(id);
    if (!job) return;
    job.status = 'failed';
    job.error = error;
    this.emit(`progress:${id}`, {
      percent: job.progress,
      status: 'failed',
      error,
    } satisfies ProgressEvent);
  }

  addLog(id: string, log: string) {
    const job = this.jobs.get(id);
    if (job) job.logs.push(log);
  }

  /**
   * 清理超過 1 小時的舊任務
   * F7：同時清除磁碟實體檔案，防止 downloads/ 目錄無限增長
   */
  cleanup() {
    const ONE_HOUR = 60 * 60 * 1000;
    const now = Date.now();
    const downloadDir =
      process.env.DOWNLOAD_DIR ?? path.join(process.cwd(), 'downloads');

    for (const [id, job] of this.jobs) {
      if (now - job.createdAt > ONE_HOUR) {
        this.jobs.delete(id);

        // F7：刪除對應的磁碟檔案
        if (job.filename) {
          const filePath = path.join(downloadDir, job.filename);
          fs.unlink(filePath).catch(() => {
            // 若檔案不存在則靜默忽略
          });
        }
      }
    }
  }
}

/**
 * Next.js 開發模式的 HMR 問題修正：
 * 每次熱重載都會重新執行此模組，造成 jobStore 被重置為空的新實例。
 * 解決方式：將單例掛載到 Node.js 的 global 物件上，HMR 重載後可複用同一份資料。
 */
declare global {
  // eslint-disable-next-line no-var
  var __jobStore: JobStore | undefined;
}

if (!global.__jobStore) {
  global.__jobStore = new JobStore();
  // 每 10 分鐘自動清理一次（記憶體 + 磁碟）
  setInterval(() => global.__jobStore!.cleanup(), 10 * 60 * 1000);
}

export const jobStore = global.__jobStore;

