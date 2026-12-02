'use client';

import { FormEvent, useState } from 'react';

interface LoginFormProps {
  nextPath: string;
  configError: boolean;
}

export function LoginForm({ nextPath, configError }: LoginFormProps) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState(
    configError ? '伺服器尚未設定 AUTH_PASSWORD 與 AUTH_SECRET。' : '',
  );
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? '登入失敗');
      window.location.assign(nextPath);
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : '登入失敗');
      setLoading(false);
    }
  }

  return (
    <main
      className="min-h-screen flex items-center justify-center p-4"
      style={{
        background:
          'radial-gradient(ellipse at 20% 50%, rgba(99,102,241,0.15) 0%, transparent 50%), radial-gradient(ellipse at 80% 50%, rgba(139,92,246,0.1) 0%, transparent 50%), linear-gradient(135deg, #0f0f1a 0%, #12121f 50%, #0f0f1a 100%)',
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="glass-card w-full max-w-sm p-8 space-y-6"
      >
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-bold text-white">🎬 YT Downloader</h1>
          <p className="text-sm text-gray-400">請輸入登入密碼後使用</p>
        </div>

        <label className="block space-y-2">
          <span className="text-xs font-medium text-gray-400 uppercase tracking-wider">
            登入密碼
          </span>
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoFocus
            autoComplete="current-password"
            disabled={loading || configError}
            className="input-field w-full"
            placeholder="請輸入密碼"
          />
        </label>

        {error && (
          <p className="text-sm text-red-400" role="alert">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading || configError || !password}
          className="btn-primary w-full"
        >
          {loading ? '登入中…' : '登入'}
        </button>
      </form>
    </main>
  );
}

