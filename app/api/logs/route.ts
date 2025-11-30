import { NextRequest, NextResponse } from 'next/server';
import { getLogs } from '@/lib/db';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const limit = parseInt(searchParams.get('limit') || '50');

  const logs = getLogs(limit);
  return NextResponse.json(logs);
}
