import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/server';

export async function GET(_: Request, { params }: { params: Promise<{ doc: string }> }) {
  const { db } = await requireUser();
  const { data: d } = await db.from('documents').select('name,path').eq('id', (await params).doc).single();
  const signed = d && (await db.storage.from('documents').createSignedUrl(d.path, 60, { download: d.name })).data;
  return signed ? NextResponse.redirect(signed.signedUrl) : new NextResponse('File not available', { status: 404 });
}
