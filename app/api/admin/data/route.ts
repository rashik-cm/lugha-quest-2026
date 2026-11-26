import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/auth';
import { sqlClient } from '@/lib/db';
export async function GET() {
 if(!await isAdmin()) return NextResponse.json({error:'Unauthorized'},{status:401});
 try { const sql=sqlClient(); const [settings]=await sql`SELECT * FROM settings WHERE id=1`; const results=await sql`SELECT id,name,institution,category,started_at,submitted_at,score,total FROM participants ORDER BY submitted_at DESC NULLS LAST, started_at DESC LIMIT 500`; const questions=await sql`SELECT id,category,question,options,answer FROM questions ORDER BY category,id`; return NextResponse.json({settings,results,questions}); }
 catch(e){return NextResponse.json({error:e instanceof Error?e.message:'Database error'},{status:500});}
}
