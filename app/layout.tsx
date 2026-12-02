import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'YT Downloader — 個人 YouTube 影片下載器',
  description: '個人學習用途的 YouTube 影片與音訊下載工具，支援 MP4、MP3、WebM 格式。',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-TW" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen antialiased">
        {children}
      </body>
    </html>
  );
}

