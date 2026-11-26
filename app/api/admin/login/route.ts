import { NextResponse } from 'next/server';
import { makeSession, sessionCookieName } from '@/lib/auth';
export async function POST(req: Request) {
  const { password } = await req.json();
  if (!process.env.ADMIN_PASSWORD || password !== process.env.ADMIN_PASSWORD) return NextResponse.json({error:'Incorrect password'}, {status:401});
  const res = NextResponse.json({ok:true});
  res.cookies.set(sessionCookieName, makeSession(), {httpOnly:true,secure:process.env.NODE_ENV === 'production',sameSite:'strict',path:'/',maxAge:8*60*60});
  return res;
}
