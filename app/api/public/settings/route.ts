import { NextResponse } from 'next/server';
import { sqlClient } from '@/lib/db';
export async function GET(){try{const [s]=await sqlClient()`SELECT title,subtitle,accent_color,status FROM settings WHERE id=1`;return NextResponse.json(s||{});}catch{return NextResponse.json({title:'LUGHA QUEST 2026',subtitle:'Arabic Language Day Competition',status:'Draft',accent_color:'#d7a84b'});}}
