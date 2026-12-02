import { NextRequest, NextResponse } from 'next/server';
import {
  createSessionToken,
  getAuthConfig,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  shouldUseSecureCookie,
} from '@/lib/auth';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  let config: { password: string; secret: string };
  try {
    config = getAuthConfig({
      AUTH_PASSWORD: process.env.AUTH_PASSWORD,
      AUTH_SECRET: process.env.AUTH_SECRET,
      NODE_ENV: process.env.NODE_ENV,
    });
  } catch {
    return NextResponse.json(
      { error: '伺服器尚未設定 AUTH_PASSWORD 與 AUTH_SECRET' },
      { status: 500 },
    );
  }

  try {
    const body = await request.json();
    if (typeof body?.password !== 'string' || body.password !== config.password) {
      return NextResponse.json({ error: '密碼錯誤' }, { status: 401 });
    }

    const token = await createSessionToken({ secret: config.secret });
    const response = NextResponse.json({ authenticated: true });
    response.cookies.set({
      name: SESSION_COOKIE_NAME,
      value: token,
      httpOnly: true,
      sameSite: 'lax',
      secure: shouldUseSecureCookie({
        protocol: request.nextUrl.protocol,
        forwardedProto: request.headers.get('x-forwarded-proto') ?? '',
      }),
      path: '/',
      maxAge: SESSION_MAX_AGE_SECONDS,
    });
    return response;
  } catch {
    return NextResponse.json({ error: '登入資料格式錯誤' }, { status: 400 });
  }
}

