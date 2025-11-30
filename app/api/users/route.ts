import { NextRequest, NextResponse } from 'next/server';
import { getAllUsers, banks } from '@/lib/db';

export async function GET(req: NextRequest) {
  return NextResponse.json({
    users: getAllUsers(),
    banks,
  });
}
