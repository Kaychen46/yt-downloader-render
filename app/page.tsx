import { DownloadForm } from '@/components/download-form';
import { LogoutButton } from '@/components/logout-button';

export default function Home() {
  return (
    <main
      className="min-h-screen flex flex-col items-center justify-center p-4"
      style={{
        background:
          'radial-gradient(ellipse at 20% 50%, rgba(99,102,241,0.15) 0%, transparent 50%), radial-gradient(ellipse at 80% 50%, rgba(139,92,246,0.1) 0%, transparent 50%), linear-gradient(135deg, #0f0f1a 0%, #12121f 50%, #0f0f1a 100%)',
        minHeight: '100dvh',
      }}
    >
      {/* 背景裝飾光圈 */}
      <div
        aria-hidden="true"
        className="fixed inset-0 overflow-hidden pointer-events-none"
      >
        <div
          className="absolute top-1/4 -left-32 w-96 h-96 rounded-full opacity-20 animate-pulse-slow"
          style={{ background: 'radial-gradient(circle, #6366f1, transparent)' }}
        />
        <div
          className="absolute bottom-1/4 -right-32 w-96 h-96 rounded-full opacity-15 animate-pulse-slow"
          style={{
            background: 'radial-gradient(circle, #8b5cf6, transparent)',
            animationDelay: '1.5s',
          }}
        />
      </div>

      <div className="w-full max-w-xl">
        <div className="flex justify-end mb-3">
          <LogoutButton />
        </div>
        <DownloadForm />
      </div>
    </main>
  );
}

