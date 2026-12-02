import { NextRequest, NextResponse } from 'next/server';
import {
  getAuthConfig,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from '@/lib/auth';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  let config: { password: string; secret: string };
  try {
    config = getAuthConfig({
      AUTH_PASSWORD: process.env.AUTH_PASSWORD,
      AUTH_SECRET: process.env.AUTH_SECRET,
      NODE_ENV: process.env.NODE_ENV,
    });
  } catch {
    return NextResponse.json(
      { authenticated: false, error: '伺服器尚未設定登入環境變數' },
      { status: 500 },
    );
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const authenticated = await verifySessionToken(token, { secret: config.secret });
  return NextResponse.json({ authenticated });
}

