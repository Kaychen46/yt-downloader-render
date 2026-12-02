import { NextRequest, NextResponse } from 'next/server';
import {
  getAuthConfig,
  getSafeNextPath,
  isPublicPath,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from '@/lib/auth';

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  let config: { password: string; secret: string };
  try {
    config = getAuthConfig({
      AUTH_PASSWORD: process.env.AUTH_PASSWORD,
      AUTH_SECRET: process.env.AUTH_SECRET,
      NODE_ENV: process.env.NODE_ENV,
    });
  } catch {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json(
        { error: '伺服器尚未設定 AUTH_PASSWORD 與 AUTH_SECRET' },
        { status: 500 },
      );
    }

    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('error', 'config');
    return NextResponse.redirect(loginUrl);
  }

  const session = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (await verifySessionToken(session, { secret: config.secret })) {
    return NextResponse.next();
  }

  if (pathname.startsWith('/api/')) {
    return NextResponse.json({ error: '需要登入後才能使用此功能' }, { status: 401 });
  }

  const loginUrl = new URL('/login', request.url);
  const nextPath = `${pathname}${request.nextUrl.search}`;
  loginUrl.searchParams.set('next', getSafeNextPath(nextPath));
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ['/:path*'],
};

