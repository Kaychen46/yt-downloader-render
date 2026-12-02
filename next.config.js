/** @type {import('next').NextConfig} */
const nextConfig = {
  // 允許 YouTube 縮圖的外部圖片域名
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'i.ytimg.com' },
      { protocol: 'https', hostname: 'img.youtube.com' },
      { protocol: 'https', hostname: '*.ytimg.com' },
    ],
  },
  // 延長 API timeout（大檔案下載需要）
  experimental: {
    serverActions: {
      bodySizeLimit: '10mb',
    },
  },
};

module.exports = nextConfig;

