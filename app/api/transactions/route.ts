import { NextRequest, NextResponse } from 'next/server';
import { getUserTransactions } from '@/lib/db';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const userId = searchParams.get('userId');

  if (!userId) {
    return NextResponse.json(
      { error: 'userId required' },
      { status: 400 }
    );
  }

  const transactions = getUserTransactions(userId);
  return NextResponse.json(transactions);
}
