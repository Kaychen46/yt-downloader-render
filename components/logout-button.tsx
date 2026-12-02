'use client';

import { useState } from 'react';

export function LogoutButton() {
  const [loading, setLoading] = useState(false);

  async function logout() {
    setLoading(true);
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.assign('/login');
  }

  return (
    <button
      type="button"
      onClick={logout}
      disabled={loading}
      className="text-xs text-gray-400 hover:text-white transition-colors"
    >
      {loading ? '登出中…' : '登出'}
    </button>
  );
}

