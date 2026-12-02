import { NextResponse } from 'next/server';
import { NextRequest } from 'next/server';
import { SESSION_COOKIE_NAME, shouldUseSecureCookie } from '@/lib/auth';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  const response = NextResponse.json({ authenticated: false });
  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: '',
    httpOnly: true,
    sameSite: 'lax',
    secure: shouldUseSecureCookie({
      protocol: request.nextUrl.protocol,
      forwardedProto: request.headers.get('x-forwarded-proto') ?? '',
    }),
    path: '/',
    maxAge: 0,
  });
  return response;
}

